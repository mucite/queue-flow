import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axiosInstance from '../../api/axios';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, AlertCircle, Loader2, AlertTriangle } from 'lucide-react';
import Header from '../../components/layout/Header';

// PKCE helper functions
const generateCodeVerifier = (): string => {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return btoa(String.fromCharCode(...array))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
};

const generateCodeChallenge = async (codeVerifier: string): Promise<string> => {
    const encoder = new TextEncoder();
    const data = encoder.encode(codeVerifier);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const base64String = btoa(String.fromCharCode(...hashArray));
    return base64String
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
};

export default function FINAuth() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Customer login form state
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [loginError, setLoginError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Ref for timeout cleanup
    const timeoutRef = useRef<number | null>(null);

    // Cleanup timeout on unmount
    useEffect(() => {
        return () => {
            if (timeoutRef.current !== null) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, []);

    const handleCallback = useCallback(async (code: string, state: string | null) => {
        setLoading(true);
        setError('');

        try {
            // Retrieve code verifier from session storage
            const codeVerifier = sessionStorage.getItem('fin_code_verifier');

            if (!codeVerifier) {
                throw new Error('Code verifier not found. Please try again.');
            }

            // Exchange code for token or verified data
            const response = await axiosInstance.post('/verifayda/auth', {
                code,
                code_verifier: codeVerifier,
                state
            });

            // Clear session storage
            sessionStorage.removeItem('fin_code_verifier');
            sessionStorage.removeItem('fin_state');

            if (response.data.action === 'login') {
                // ✅ Existing user → Auto-login
                const { token, user } = response.data;

                // Store auth data
                localStorage.setItem('token', token);
                localStorage.setItem('role', user.role);

                // Trigger auth change event
                window.dispatchEvent(new Event('auth-change'));

                // Redirect to dashboard
                if (user.role === 'CUSTOMER') {
                    navigate('/book');
                } else {
                    navigate('/');
                }
            } else if (response.data.action === 'register') {
                // ✅ New user → Show set password page
                const { verifiedData } = response.data;

                // Store verified data temporarily
                sessionStorage.setItem('fin_verified_data', JSON.stringify(verifiedData));

                // Navigate to set password page
                navigate('/fin-auth/set-password');
            }
        } catch (err: unknown) {
            console.error('FIN auth error:', err);
            const errorMessage = err && typeof err === 'object' && 'response' in err
                ? (err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Authentication failed. Please try again.'
                : 'Authentication failed. Please try again.';
            setError(errorMessage);
            setLoading(false);
        }
    }, [navigate]);

    // Check if this is a callback from VeriFayda
    useEffect(() => {
        const code = searchParams.get('code');
        const state = searchParams.get('state');

        if (code) {
            handleCallback(code, state);
        }
    }, [searchParams, handleCallback]);

    const handlePhoneChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const digits = e.target.value.replace(/\D/g, '');
        let formatted = digits;

        if (digits.length > 0 && digits[0] !== '0') {
            formatted = '';
        } else if (digits.length > 1 && !['7', '9'].includes(digits[1])) {
            formatted = digits[0];
        } else {
            formatted = digits.slice(0, 10);
        }

        setPhone(formatted);
    }, []);

    const handleCustomerLogin = useCallback(async (e: React.FormEvent) => {
        e.preventDefault();

        if (isSubmitting) return;

        const phoneRegex = /^(09|07)\d{8}$/;
        if (!phoneRegex.test(phone)) {
            setLoginError(t('login.phoneError', 'Phone number must start with 09 or 07 and be 10 digits long'));
            return;
        }

        if (password.length < 6 || password.length > 12) {
            setLoginError(t('login.passwordError', 'Password must be between 6 and 12 characters'));
            return;
        }

        setIsSubmitting(true);
        setLoginError('');

        try {
            const res = await axiosInstance.post('/auth/login', { phone, password });

            const userRole = res.data.role || res.data.user?.role;

            // Customer login only
            if (userRole !== 'CUSTOMER') {
                setLoginError(t('login.useAdminLogin', 'Please use the Admin/Staff login page'));
                setIsSubmitting(false);
                timeoutRef.current = window.setTimeout(() => navigate('/admin/login'), 2000);
                return;
            }

            localStorage.setItem('role', userRole);
            window.dispatchEvent(new Event('auth-change'));
            navigate('/book');
        } catch (err: unknown) {
            const error = err as { response?: { status?: number; data?: { message?: string } } };
            const status = error.response?.status;
            let message = error.response?.data?.message || t('login.invalidCredentials', 'Invalid credentials');

            if (status === 429) {
                message = error.response?.data?.message || 'Too many login attempts. Please try again later.';
            }

            setLoginError(message);
            setIsSubmitting(false);
        }
    }, [isSubmitting, phone, password, t, navigate]);

    const initiateAuth = useCallback(async () => {
        try {
            setLoading(true);
            setError('');

            // Generate PKCE parameters
            const codeVerifier = generateCodeVerifier();
            const codeChallenge = await generateCodeChallenge(codeVerifier);
            const state = Math.random().toString(36).substring(7);

            // Store for callback
            sessionStorage.setItem('fin_code_verifier', codeVerifier);
            sessionStorage.setItem('fin_state', state);

            // Build authorization URL
            const params = new URLSearchParams({
                client_id: import.meta.env.VITE_VERIFAYDA_CLIENT_ID || '',
                redirect_uri: import.meta.env.VITE_VERIFAYDA_REDIRECT_URI || window.location.origin + '/fin-auth',
                response_type: 'code',
                scope: 'openid profile email',
                acr_values: 'mosip:idp:acr:generated-code mosip:idp:acr:linked-wallet mosip:idp:acr:biometrics',
                claims: JSON.stringify({
                    userinfo: {
                        name: { essential: true },
                        phone: { essential: true },
                        email: { essential: true },
                        picture: { essential: true },
                        gender: { essential: true },
                        birthdate: { essential: true },
                        address: { essential: true }
                    },
                    id_token: {}
                }),
                code_challenge: codeChallenge,
                code_challenge_method: 'S256',
                display: 'page',
                nonce: Math.random().toString(36).substring(7),
                state,
                ui_locales: 'en'
            });

            // Redirect to VeriFayda
            window.location.href = `${import.meta.env.VITE_VERIFAYDA_AUTHORIZATION_ENDPOINT}?${params.toString()}`;
        } catch (err: unknown) {
            console.error('Initiation error:', err);
            setError('Failed to initiate authentication. Please try again.');
            setLoading(false);
        }
    }, []);

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />

            {/* Auth Card */}
            <div className="flex-1 flex items-center justify-center p-4 pt-24">
                <div className="w-full max-w-md">
                    <div className="bg-white rounded-2xl shadow-sm p-8 border border-gray-200">
                        {!loading && !searchParams.get('code') && (
                            <div className="space-y-6">
                                {/* Title */}
                                <div className="text-center">
                                    <h1 className="text-2xl font-bold text-gray-900 mb-2">
                                        {t('finAuth.title', 'Sign in with FIN')}
                                    </h1>
                                    <p className="text-gray-600">
                                        {t('finAuth.subtitle', 'Use your National ID to continue')}
                                    </p>
                                </div>

                                {/* Main CTA */}
                                <button
                                    onClick={initiateAuth}
                                    disabled={loading}
                                    className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white px-6 py-4 rounded-xl font-bold text-lg transition-all shadow-sm hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
                                >
                                    <BadgeCheck className="w-7 h-7" strokeWidth={2.5} />
                                    <span>{t('finAuth.button', 'Continue with VeriFayda')}</span>
                                </button>

                                {/* Footer info */}
                                <div className="text-center text-xs text-gray-500">
                                    <p className="flex items-center justify-center gap-2">
                                        <BadgeCheck className="w-4 h-4" strokeWidth={2.5} />
                                        {t('finAuth.secure', 'Secured by VeriFayda eSignet')}
                                    </p>
                                </div>

                                {/* Divider */}
                                <div className="relative py-4">
                                    <div className="absolute inset-0 flex items-center">
                                        <div className="w-full border-t border-gray-200"></div>
                                    </div>
                                    <div className="relative flex justify-center text-sm">
                                        <span className="px-3 bg-white text-gray-500">
                                            {t('finAuth.or', 'or')}
                                        </span>
                                    </div>
                                </div>

                                {/* Customer Login Form */}
                                <div className="space-y-4">
                                    {/* Warning */}
                                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                                        <div className="flex items-start gap-2">
                                            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                                            <p className="text-xs text-amber-800">
                                                {t('finAuth.loginWarning', 'Traditional login for existing accounts only. New customers must register via VeriFayda above.')}
                                            </p>
                                        </div>
                                    </div>

                                    {loginError && (
                                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                                            {loginError}
                                        </div>
                                    )}

                                    <form onSubmit={handleCustomerLogin} className="space-y-4">
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                                {t('login.phoneLabel', 'Phone Number')}
                                            </label>
                                            <input
                                                type="text"
                                                placeholder={t('login.phonePlaceholder', '0911223344')}
                                                className="w-full border-2 border-gray-50 bg-gray-50/50 p-3 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                                                value={phone}
                                                onChange={handlePhoneChange}
                                                maxLength={10}
                                                required
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                                {t('login.passwordLabel', 'Password')}
                                            </label>
                                            <input
                                                type="password"
                                                placeholder={t('login.passwordPlaceholder', '••••••••')}
                                                className="w-full border-2 border-gray-50 bg-gray-50/50 p-3 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                                                value={password}
                                                onChange={e => setPassword(e.target.value)}
                                                maxLength={12}
                                                required
                                            />
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={isSubmitting}
                                            className={`w-full p-3 rounded-xl font-bold shadow-sm transition-all ${
                                                isSubmitting
                                                    ? 'bg-gray-400 cursor-not-allowed'
                                                    : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 hover:shadow-md active:scale-[0.98]'
                                            }`}
                                        >
                                            {isSubmitting ? t('common.loading', 'Loading...') : t('login.signInButton', 'Sign In')}
                                        </button>
                                    </form>
                                </div>

                                {/* Business Login Link */}
                                <div className="pt-4 text-center text-sm text-gray-600 border-t border-gray-100">
                                    <p>
                                        {t('finAuth.businessUser', 'Staff, Provider, or Admin?')}{' '}
                                        <button
                                            onClick={() => navigate('/admin/login')}
                                            className="text-emerald-600 hover:text-emerald-700 font-bold underline"
                                        >
                                            {t('finAuth.businessLoginLink', 'Business Login →')}
                                        </button>
                                    </p>
                                </div>
                            </div>
                        )}

                        {loading && (
                            <div className="text-center py-12">
                                <Loader2 className="inline-block h-16 w-16 animate-spin text-emerald-600 mb-4" />
                                <p className="text-lg font-semibold text-gray-700">
                                    {t('finAuth.processing', 'Authenticating...')}
                                </p>
                            </div>
                        )}

                        {error && (
                            <div className="bg-red-50 border-2 border-red-200 rounded-xl p-6">
                                <div className="flex items-start gap-3">
                                    <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0" />
                                    <div className="flex-1">
                                        <p className="font-bold text-red-900 mb-1">
                                            {t('finAuth.errorTitle', 'Authentication Failed')}
                                        </p>
                                        <p className="text-sm text-red-700 mb-3">{error}</p>
                                        <button
                                            onClick={() => {
                                                setError('');
                                                navigate('/fin-auth');
                                            }}
                                            className="bg-red-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-red-700 transition"
                                        >
                                            {t('finAuth.tryAgain', 'Try Again')}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
