import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { Field } from '../../components/ui/Field';
import { formatPhoneInput } from '../../utils/phoneValidation';
import { validateLogin } from '../../utils/validation';
import { handleLoginError } from '../../utils/errorHandler';

export default function Login() {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [errorKey, setErrorKey] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const navigate = useNavigate();
    const hasHandledSessionExpiry = useRef(false);

    // Check for session expiration on mount
    useEffect(() => {
        if (searchParams.get('sessionExpired') === 'true' && !hasHandledSessionExpiry.current) {
            hasHandledSessionExpiry.current = true;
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
        } catch (err: unknown) {
            const { message, translationKey } = handleLoginError(err);
            const errorData = axios.isAxiosError(err) ? err.response?.data : undefined;

            // Signed up in Telegram, so there is no password to get right. Send
            // them to set one rather than leaving them to retry something that
            // cannot work.
            if (errorData?.error === 'PASSWORD_NOT_SET') {
                navigate('/forgot-password', { state: { phone, reason: 'telegram' } });
                return;
            }

            // Check if this is a staff-assisted booking user without password
            if (errorData?.error === 'STAFF_ASSISTED_ACCOUNT' ||
                errorData?.requiresUpgrade === true) {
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
                    <Field
                        label={t('login.phoneLabel')}
                        placeholder={t('login.phonePlaceholder')}
                        value={phone}
                        onChange={handlePhoneChange}
                        inputMode="tel"
                        autoComplete="tel-national"
                        maxLength={10}
                        required
                    />

                    <Field
                        label={t('login.passwordLabel')}
                        type="password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        autoCapitalize="off"
                        autoCorrect="off"
                        autoComplete="current-password"
                        required
                    />

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`w-full p-4 rounded-xl font-bold shadow-sm transition-all ${
                            isSubmitting
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 hover:shadow-md active:scale-[0.98]'
                        }`}
                    >
                        {isSubmitting ? t('common.loading') || 'Loading...' : t('login.signInButton', 'Sign in')}
                    </button>
                </form>

                <div className="mt-4 text-center">
                    <Link to="/forgot-password" className="text-sm font-semibold text-emerald-600 hover:text-emerald-700">
                        {t('login.forgotPassword', 'Forgot your password?')}
                    </Link>
                </div>

                {/* Sign in is the page; creating an account is the one other
                    door, a button of its own under a rule, the order every
                    sign-in page people already know uses. Every "Book" button
                    on the site lands here rather than on the sign-up form, so a
                    returning customer is never asked to register again. */}
                <div className="mt-6 pt-6 border-t border-gray-100 text-center">
                    <Link
                        to="/register"
                        className="inline-block w-full p-4 rounded-xl font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-all active:scale-[0.98]"
                    >
                        {t('login.createAccount', 'Create new account')}
                    </Link>
                </div>

            </div>
            </div>
            <Footer />
        </div>
    );
}
