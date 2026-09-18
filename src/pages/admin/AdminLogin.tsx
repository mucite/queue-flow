import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Shield, Lock, AlertTriangle, Eye, EyeOff } from 'lucide-react';
import axiosInstance from '../../api/axios';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import Select from '../../components/ui/Select';
import { formatPhoneInput } from '../../utils/phoneValidation';
import { handleLoginError } from '../../utils/errorHandler';
import { getDefaultRoute } from '../../utils/auth';
import { validateBusinessLogin } from '../../utils/validation';

export default function AdminLogin() {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [role, setRole] = useState('STAFF');
    const [error, setError] = useState('');
    const [errorKey, setErrorKey] = useState<string | null>(null); // Store translation key
    const [isSubmitting, setIsSubmitting] = useState(false);
    const navigate = useNavigate();
    const hasHandledSessionExpiry = useRef(false);

    // Check for session expiration on mount
    useEffect(() => {
        const sessionExpired = searchParams.get('sessionExpired');
        if (sessionExpired === 'true' && !hasHandledSessionExpiry.current) {
            hasHandledSessionExpiry.current = true;
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setError(t('login.sessionExpired') || 'Your session has expired. Please login again.');
            const newSearchParams = new URLSearchParams(searchParams);
            newSearchParams.delete('sessionExpired');
            setSearchParams(newSearchParams, { replace: true });
        }
    }, [searchParams, setSearchParams, t]);

    // Stash any post-login redirect target so it survives the TOTP / setup hop
    useEffect(() => {
        const next = searchParams.get('next');
        if (next && next.startsWith('/')) {
            sessionStorage.setItem('auth_next_url', next);
        }
    }, [searchParams]);

    const consumeNextUrl = (userRole: string): string | null => {
        const next = sessionStorage.getItem('auth_next_url');
        if (next && userRole === 'PROVIDER') {
            sessionStorage.removeItem('auth_next_url');
            return next;
        }
        return null;
    };

    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPhone(formatPhoneInput(e.target.value));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (isSubmitting) return;

        // Validate using shared business login schema (consistent with backend)
        const validationResult = validateBusinessLogin({
            phone,
            password
        });

        if (validationResult) {
            // Show first validation error
            const firstError = Object.values(validationResult.errors)[0];
            setError(firstError);
            setErrorKey(null);
            return;
        }

        setIsSubmitting(true);
        setError('');
        setErrorKey(null);

        try {
            const res = await axiosInstance.post('/auth/business-login', {
                phone,
                password,
                role
            });

            // Check if 2FA is required
            if (res.data.requires2FA || res.data.requiresTOTP) {
                const userRole = res.data.role || role;

                // Store temporary token and user info
                sessionStorage.setItem('otp_temp_token', res.data.tempToken || res.data.token);
                sessionStorage.setItem('otp_phone', phone);
                sessionStorage.setItem('otp_role', userRole);

                // Check if this is first-time setup or regular login
                if (res.data.needs2FASetup || res.data.needsSetup) {
                    // First time - setup authenticator
                    sessionStorage.setItem('setup_2fa_token', res.data.tempToken || res.data.token);
                    sessionStorage.setItem('setup_2fa_phone', phone);
                    sessionStorage.setItem('setup_2fa_role', userRole);
                    navigate('/setup-authenticator');
                } else {
                    // Regular login - verify TOTP
                    navigate('/verify-totp');
                }
                return;
            }

            // Fallback: If backend doesn't require 2FA yet, proceed normally
            const userRole = res.data.role || res.data.user?.role;

            // Verify this is actually a privileged account
            if (userRole === 'CUSTOMER') {
                setErrorKey('adminLogin.notAuthorized');
                setError('');
                setIsSubmitting(false);
                return;
            }

            localStorage.setItem('role', userRole);
            window.dispatchEvent(new Event('auth-change'));

            // Staff sign in with a password their provider was given to hand
            // over, so the first thing they do is replace it with their own.
            if (res.data.mustChangePassword) {
                navigate('/change-password', { replace: true });
                return;
            }

            // Honor post-register next= if present, otherwise default route for role
            const nextUrl = consumeNextUrl(userRole);
            navigate(nextUrl || getDefaultRoute(userRole));
        } catch (err: unknown) {
            const { message, translationKey } = handleLoginError(err);

            // A pending or declined application is a state, not an error: send
            // the provider to a page that shows where it stands and what to do
            // next, instead of leaving them with one red line on the form.
            const data = (err as { response?: { data?: { error?: string; providerStatus?: unknown } } })?.response?.data;
            if (data?.providerStatus && (data.error === 'PROVIDER_PENDING' || data.error === 'PROVIDER_DECLINED')) {
                navigate('/business/status', { state: data.providerStatus });
                return;
            }

            // Special handling for provider approval (only if logging in as PROVIDER)
            if (translationKey === 'adminLogin.providerPendingApproval' && role !== 'PROVIDER') {
                setErrorKey('adminLogin.wrongAccountType');
                setError('');
            } else if (!message && !translationKey) {
                // Default fallback for admin login
                setErrorKey('adminLogin.accountDeactivated');
                setError('');
            } else {
                setError(message);
                setErrorKey(translationKey);
            }

            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-md w-full bg-white p-10 rounded-2xl shadow-sm border border-gray-200">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="flex justify-center mb-4">
                        <div className="w-16 h-16 bg-gradient-to-br from-emerald-600 to-emerald-500 rounded-2xl flex items-center justify-center shadow-sm">
                            <Shield className="w-10 h-10 text-white" strokeWidth={2.5} />
                        </div>
                    </div>
                    <h2 className="text-3xl font-extrabold text-gray-900">
                        {t('adminLogin.title', 'Business Login')}
                    </h2>
                    <p className="text-gray-500 mt-2">
                        {t('adminLogin.subtitle', 'Staff, Provider, and Admin Access')}
                    </p>
                </div>

                {/* Security Notice */}
                <div className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                        <Lock className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-amber-900">
                            <p className="font-semibold mb-1">
                                {t('adminLogin.securityNotice', 'Enhanced Security')}
                            </p>
                            <p className="text-xs text-amber-800">
                                {t('adminLogin.securityMessage', 'You will receive a verification code via SMS after entering your credentials.')}
                            </p>
                        </div>
                    </div>
                </div>

                {(error || errorKey) && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-6 text-sm font-medium flex items-start gap-2">
                        <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                        <span>{errorKey ? t(errorKey) : error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    {/* Role Selector */}
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                            {t('adminLogin.roleLabel', 'Account Type')}
                        </label>
                        <Select
                            value={role}
                            onChange={setRole}
                            options={[
                                { value: 'STAFF', label: t('login.roleStaff', 'Staff') },
                                { value: 'PROVIDER', label: t('login.roleProvider', 'Service Provider') },
                                { value: 'ADMIN', label: t('login.roleAdmin', 'Administrator') }
                            ]}
                        />
                    </div>

                    {/* Phone */}
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                            {t('login.phoneLabel', 'Phone Number')}
                        </label>
                        <input
                            type="text"
                            placeholder={t('login.phonePlaceholder', '09XXXXXXXX')}
                            className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                            value={phone}
                            onChange={handlePhoneChange}
                            maxLength={10}
                            required
                        />
                    </div>

                    {/* Password */}
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                            {t('login.passwordLabel', 'Password')}
                        </label>
                        <div className="relative">
                            <input
                                type={showPassword ? "text" : "password"}
                                placeholder={t('login.passwordPlaceholder', '••••••••')}
                                className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 pr-12 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                autoCapitalize="off"
                                autoCorrect="off"
                                autoComplete="current-password"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                tabIndex={-1}
                            >
                                {showPassword ? (
                                    <EyeOff className="w-5 h-5" />
                                ) : (
                                    <Eye className="w-5 h-5" />
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Submit Button */}
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`w-full p-4 rounded-xl font-bold shadow-sm transition-all ${
                            isSubmitting
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 hover:shadow-md active:scale-[0.98]'
                        }`}
                    >
                        {isSubmitting ? t('common.loading', 'Loading...') : t('adminLogin.signInButton', 'Continue to Verification')}
                    </button>
                </form>

                {/* Footer Links */}
                <div className="mt-8 space-y-4 text-center pt-6 border-t border-gray-100">
                    {role === 'PROVIDER' && (
                        <p className="text-sm text-gray-500 font-medium">
                            {t('login.providerPrompt', 'New provider?')}{' '}
                            <Link to="/provider/register" className="text-emerald-600 hover:text-emerald-700 font-bold ml-1">
                                {t('login.providerRegister', 'Register here')}
                            </Link>
                        </p>
                    )}

                    <div className="text-sm text-gray-600 pt-2">
                        <p className="mb-2">{t('adminLogin.customerUser', 'Looking to book a service?')}</p>
                        <Link to="/login" className="text-emerald-600 hover:text-emerald-700 font-bold underline">
                            {t('adminLogin.useCustomerLogin', 'Use Customer Login →')}
                        </Link>
                    </div>
                </div>
            </div>
            </div>
            <Footer />
        </div>
    );
}
