import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff } from 'lucide-react';
import axiosInstance from '../../api/axios';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { formatPhoneInput } from '../../utils/phoneValidation';
import { validateLogin } from '../../utils/validation';
import { handleLoginError } from '../../utils/errorHandler';

export default function Login() {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [errorKey, setErrorKey] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const navigate = useNavigate();
    const hasHandledSessionExpiry = useRef(false);

    // Check for session expiration on mount
    useEffect(() => {
        if (searchParams.get('sessionExpired') === 'true' && !hasHandledSessionExpiry.current) {
            hasHandledSessionExpiry.current = true;
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setError(t('login.sessionExpired') || 'Your session has expired. Please login again.');
            const newSearchParams = new URLSearchParams(searchParams);
            newSearchParams.delete('sessionExpired');
            setSearchParams(newSearchParams, { replace: true });
        }
    }, [searchParams, setSearchParams, t]);

    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPhone(formatPhoneInput(e.target.value));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (isSubmitting) return;

        const validationResult = validateLogin({ phone, password });
        if (validationResult) {
            const firstError = Object.values(validationResult.errors)[0];
            setError(firstError || t('login.validationError'));
            return;
        }

        setIsSubmitting(true);
        setError('');

        try {
            const res = await axiosInstance.post('/auth/login', { phone, password, role: 'CUSTOMER' });
            const userRole = res.data.role || res.data.user?.role;

            if (userRole !== 'CUSTOMER') {
                setError(t('login.useAdminLogin', 'Please use the Admin/Staff login page'));
                setIsSubmitting(false);
                setTimeout(() => navigate('/business/login'), 2000);
                return;
            }

            localStorage.setItem('role', userRole);
            window.dispatchEvent(new Event('auth-change'));
            navigate('/book');
        } catch (err: any) {
            const { message, translationKey } = handleLoginError(err);

            // Signed up in Telegram, so there is no password to get right. Send
            // them to set one rather than leaving them to retry something that
            // cannot work.
            if (err.response?.data?.error === 'PASSWORD_NOT_SET') {
                navigate('/forgot-password', { state: { phone, reason: 'telegram' } });
                return;
            }

            // Check if this is a staff-assisted booking user without password
            if (err.response?.data?.error === 'STAFF_ASSISTED_ACCOUNT' ||
                err.response?.data?.requiresUpgrade === true) {
                // Redirect to upgrade account page
                navigate('/upgrade-account', { state: { phone } });
                return;
            }

            // If wrong account type (provider/staff/admin), redirect to business login
            if (translationKey === 'adminLogin.wrongAccountType' ||
                translationKey === 'adminLogin.providerPendingApproval') {
                setError('This account requires Business Login. Redirecting...');
                setErrorKey(null);
                setIsSubmitting(false);
                setTimeout(() => navigate('/business/login'), 2000);
                return;
            }

            setError(message);
            setErrorKey(translationKey);
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-md w-full bg-white p-10 rounded-2xl shadow-sm border border-gray-200">
                <div className="text-center mb-8">
                    <h2 className="text-3xl font-extrabold text-gray-900">{t('login.title', 'Customer Sign In')}</h2>
                    <p className="text-gray-500 mt-2">{t('login.subtitle', 'Enter your credentials to continue')}</p>
                </div>

                {(error || errorKey) && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-6 text-sm font-medium">
                        {errorKey ? t(errorKey) : error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('login.phoneLabel')}</label>
                        <input
                            type="text"
                            placeholder={t('login.phonePlaceholder')}
                            className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                            value={phone}
                            onChange={handlePhoneChange}
                            maxLength={10}
                            required
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('login.passwordLabel')}</label>
                        <div className="relative">
                            <input
                                type={showPassword ? "text" : "password"}
                                placeholder={t('login.passwordPlaceholder')}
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

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`w-full p-4 rounded-xl font-bold shadow-sm transition-all ${
                            isSubmitting
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 hover:shadow-md active:scale-[0.98]'
                        }`}
                    >
                        {isSubmitting ? t('common.loading') || 'Loading...' : t('login.signInButton', 'Sign In')}
                    </button>
                </form>

                <div className="mt-3 text-center space-y-2">
                    <Link to="/forgot-password" className="block text-sm font-bold text-emerald-600 hover:text-emerald-700">
                        {t('login.forgotPassword', 'Forgot your password?')}
                    </Link>
                    {/* Someone who joined in Telegram has no password to forget.
                        Saying so here means they never have to fail a login to
                        find out why it cannot succeed. */}
                    <Link
                        to="/forgot-password"
                        state={{ reason: 'telegram' }}
                        className="block text-sm text-gray-500 hover:text-emerald-700"
                    >
                        {t('login.telegramSignup', 'Signed up on Telegram? Set a password')}
                    </Link>
                </div>

                <div className="mt-6 space-y-3">
                    <div className="relative flex items-center gap-3">
                        <div className="flex-1 h-px bg-gray-100" />
                        <span className="text-xs text-gray-400 font-medium whitespace-nowrap">{t('login.noAccount', 'New here?')}</span>
                        <div className="flex-1 h-px bg-gray-100" />
                    </div>
                    <Link
                        to="/register"
                        className="block w-full text-center py-3.5 rounded-xl border-2 border-emerald-500 text-emerald-600 font-bold hover:bg-emerald-50 transition-colors"
                    >
                        {t('login.signUp', 'Create a Free Account →')}
                    </Link>
                </div>

                {/* This was a 12px text-gray-400 link — 2.54:1 against the page, the
                    same grey used for disabled controls. It was also the only route
                    to the business login anywhere in the app, so a returning provider
                    had to spot it to get in. Given its own separated block, with a
                    label naming the audience rather than the internal roles. */}
                <div className="mt-6 pt-5 border-t border-gray-100 text-center">
                    <p className="text-sm text-gray-600">
                        {t('login.businessPrompt', 'Are you a business, staff member or admin?')}
                    </p>
                    <Link
                        to="/business/login"
                        className="mt-2 inline-block text-sm font-bold text-blue-600 hover:text-blue-700 underline transition-colors"
                    >
                        {t('login.businessUser', 'Business login')}
                    </Link>
                </div>
            </div>
            </div>
            <Footer />
        </div>
    );
}
