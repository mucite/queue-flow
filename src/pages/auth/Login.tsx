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
        <div className="min-h-screen bg-subtle flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-md w-full bg-white border border-line rounded-lg p-6 sm:p-8">
                <div className="text-center mb-8">
                    <h2 className="text-2xl sm:text-3xl text-ink">{t('login.title', 'Customer Sign In')}</h2>
                    <p className="mt-2 text-body">{t('login.subtitle', 'Enter your credentials to continue')}</p>
                </div>

                {(error || errorKey) && (
                    <div className="mb-6 rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800">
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
                        className={`w-full inline-flex items-center justify-center gap-2 rounded-full bg-brand text-white text-sm font-semibold px-5 py-3 transition-colors ${
                            isSubmitting
                                ? 'opacity-50 cursor-not-allowed'
                                : 'hover:bg-brand-dark'
                        }`}
                    >
                        {isSubmitting ? t('common.loading') || 'Loading...' : t('login.signInButton', 'Sign in')}
                    </button>
                </form>

                <div className="mt-4 text-center">
                    <Link to="/forgot-password" className="text-sm font-medium text-brand hover:text-brand-dark">
                        {t('login.forgotPassword', 'Forgot your password?')}
                    </Link>
                </div>

                {/* Sign in is the page; creating an account is the one other
                    door, a button of its own under a rule, the order every
                    sign-in page people already know uses. Every "Book" button
                    on the site lands here rather than on the sign-up form, so a
                    returning customer is never asked to register again. */}
                <div className="mt-6 pt-6 border-t border-line text-center">
                    <Link
                        to="/register"
                        className="inline-block w-full rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-5 py-3 transition-colors"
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
