import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Shield, AlertTriangle } from 'lucide-react';
import axiosInstance from '../../api/axios';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { Field } from '../../components/ui/Field';
import { formatPhoneInput } from '../../utils/phoneValidation';
import { handleLoginError } from '../../utils/errorHandler';
import { getDefaultRoute } from '../../utils/auth';
import { validateBusinessLogin } from '../../utils/validation';

export default function AdminLogin() {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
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

    // A plan picked on the pricing page rides through to the sign-up form
    const registerParams = new URLSearchParams();
    for (const key of ['tier', 'billing']) {
        const value = searchParams.get(key);
        if (value) registerParams.set(key, value);
    }
    const registerQuery = registerParams.toString();
    const registerHref = `/provider/register${registerQuery ? `?${registerQuery}` : ''}`;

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
            // No role sent: the account already knows whether it is staff, a
            // provider or an admin, so asking the person to pick it only added
            // a way to get "Incorrect account role" with the right password.
            const res = await axiosInstance.post('/auth/business-login', {
                phone,
                password
            });

            // Check if 2FA is required
            if (res.data.requires2FA || res.data.requiresTOTP) {
                const userRole = res.data.role;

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

            // Staff sign in with a password their provider was given to hand
            // over, so the first thing they do is replace it with their own.
            // Set before auth-change: the app then shows nothing else.
            if (res.data.mustChangePassword) localStorage.setItem('must_change_password', '1');
            else localStorage.removeItem('must_change_password');
            localStorage.setItem('role', userRole);
            window.dispatchEvent(new Event('auth-change'));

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

            if (!message && !translationKey) {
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
            <div className="max-w-md w-full bg-white p-10 rounded-2xl shadow-xs border border-gray-200">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="flex justify-center mb-4">
                        <div className="w-16 h-16 bg-linear-to-br from-emerald-600 to-emerald-500 rounded-2xl flex items-center justify-center shadow-xs">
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

                {(error || errorKey) && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-6 text-sm font-medium flex items-start gap-2">
                        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                        <span>{errorKey ? t(errorKey) : error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    {/* Phone */}
                    <Field
                        label={t('login.phoneLabel', 'Phone Number')}
                        placeholder={t('login.phonePlaceholder', '09XXXXXXXX')}
                        value={phone}
                        onChange={handlePhoneChange}
                        inputMode="tel"
                        autoComplete="tel-national"
                        maxLength={10}
                        required
                    />

                    {/* Password */}
                    <Field
                        label={t('login.passwordLabel', 'Password')}
                        type="password"
                        placeholder={t('login.passwordPlaceholder', '••••••••')}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        autoCapitalize="off"
                        autoCorrect="off"
                        autoComplete="current-password"
                        required
                    />

                    {/* Submit Button */}
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`w-full p-4 rounded-xl font-bold shadow-xs transition-all ${
                            isSubmitting
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-linear-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 hover:shadow-md active:scale-[0.98]'
                        }`}
                    >
                        {isSubmitting ? t('common.loading', 'Loading...') : t('adminLogin.signInButton', 'Continue to verification')}
                    </button>
                </form>

                {/* Log in first, create an account second, the same order every
                    sign-in page people already know uses. The register link used
                    to appear only after choosing "Service Provider" from a
                    dropdown, so a new business landing here saw no way in. */}
                <div className="mt-6 pt-6 border-t border-gray-100 text-center">
                    <Link
                        to={registerHref}
                        className="inline-block w-full p-4 rounded-xl font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-all active:scale-[0.98]"
                    >
                        {t('adminLogin.registerBusiness', 'Register your business')}
                    </Link>
                    <p className="mt-5 text-sm text-gray-600">
                        {t('adminLogin.customerUser', 'Looking to book a service?')}{' '}
                        <Link to="/login" className="text-emerald-600 hover:text-emerald-700 font-semibold">
                            {t('adminLogin.useCustomerLogin', 'Use Customer Login →')}
                        </Link>
                    </p>
                </div>
            </div>
            </div>
            <Footer />
        </div>
    );
}
