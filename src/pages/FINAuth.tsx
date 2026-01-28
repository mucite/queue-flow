import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axiosInstance from '../api/axios';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, AlertCircle, Loader2 } from 'lucide-react';
import Header from '../components/Header';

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

    // Check if this is a callback from VeriFayda
    useEffect(() => {
        const code = searchParams.get('code');
        const state = searchParams.get('state');

        if (code) {
            handleCallback(code, state);
        }
    }, [searchParams]);

    const handleCallback = async (code: string, state: string | null) => {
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
        } catch (err: any) {
            console.error('FIN auth error:', err);
            setError(err.response?.data?.message || 'Authentication failed. Please try again.');
            setLoading(false);
        }
    };

    const initiateAuth = async () => {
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

            const authUrl = `${import.meta.env.VITE_VERIFAYDA_AUTHORIZATION_ENDPOINT}?${params.toString()}`;

            // Redirect to VeriFayda
            window.location.href = authUrl;
        } catch (err: any) {
            console.error('Initiation error:', err);
            setError('Failed to initiate authentication. Please try again.');
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />

            {/* Auth Card */}
            <div className="flex-1 flex items-center justify-center p-4 pt-24">
                <div className="w-full max-w-md">
                    <div className="bg-white rounded-2xl shadow-lg p-8 border border-gray-100">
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
                                    className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white px-6 py-4 rounded-xl font-bold text-lg transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
                                >
                                    <BadgeCheck className="w-7 h-7" strokeWidth={2.5} />
                                    <span>{t('finAuth.button', 'Continue with VeriFayda')}</span>
                                </button>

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

                                {/* Business Login */}
                                <button
                                    onClick={() => navigate('/login')}
                                    className="w-full border-2 border-gray-300 text-gray-700 px-6 py-3 rounded-xl font-semibold hover:bg-gray-50 hover:border-emerald-600 hover:text-emerald-600 transition-all"
                                >
                                    {t('finAuth.businessLogin', 'Staff / Provider / Admin Login')}
                                </button>

                                {/* Footer info */}
                                <div className="pt-4 text-center text-xs text-gray-500">
                                    <p className="flex items-center justify-center gap-2 mb-2">
                                        <BadgeCheck className="w-4 h-4" strokeWidth={2.5} />
                                        {t('finAuth.secure', 'Secured by VeriFayda eSignet')}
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
