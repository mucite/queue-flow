import { useState } from 'react';
import { Field } from '../../components/ui/Field';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { getErrorMessage } from '../../utils/errorHandler';

/**
 * Recover an account whose password is unknown.
 *
 * Registration takes a password once and stores it hashed, so a typo at signup
 * left the account permanently unreachable — there was no reset path anywhere
 * in the product. Proves ownership with an OTP to the account's own phone.
 */
export default function ForgotPassword() {
    const { t } = useTranslation();
    const navigate = useNavigate();

    // Login sends the phone across when it knows which account this is, so the
    // number is not retyped; `reason` distinguishes "set a password for the
    // first time" from "reset the one you forgot".
    const location = useLocation();
    const handoff = (location.state || {}) as { phone?: string; reason?: string };
    const settingFirstPassword = handoff.reason === 'telegram';

    const [step, setStep] = useState<'PHONE' | 'RESET'>('PHONE');
    const [phone, setPhone] = useState(handoff.phone || '');
    const [otp, setOtp] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [busy, setBusy] = useState(false);

    const requestCode = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setBusy(true);
        try {
            await axiosInstance.post('/auth/request-otp', { phone, purpose: 'PASSWORD_RESET' });
            setNotice(t('forgotPassword.codeSent', 'We sent a 6-digit code to your phone.'));
            setStep('RESET');
        } catch (err) {
            setError(getErrorMessage(err, t('forgotPassword.requestFailed', 'Could not send the code. Please try again.')));
        } finally {
            setBusy(false);
        }
    };

    const submitReset = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (password !== confirmPassword) {
            setError(t('register.passwordMismatch', 'Passwords do not match'));
            return;
        }
        setBusy(true);
        try {
            await axiosInstance.post('/auth/reset-password', { phone, otp, password });
            navigate('/login?reset=1');
        } catch (err) {
            const message = axios.isAxiosError(err)
                ? err.response?.data?.message
                : '';
            setError(message || t('forgotPassword.resetFailed', 'Could not reset the password. Please try again.'));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="min-h-screen flex flex-col bg-subtle">
            <Header />
            <div className="flex-1 flex items-center justify-center px-4 py-12">
                <div className="w-full max-w-md bg-white border border-line rounded-lg p-6 sm:p-8">
                    <h1 className="text-2xl sm:text-3xl text-ink mb-1">
                        {settingFirstPassword
                            ? t('forgotPassword.titleSet', 'Set your password')
                            : t('forgotPassword.title', 'Reset your password')}
                    </h1>
                    <p className="text-body mb-6">
                        {settingFirstPassword && step === 'PHONE'
                            ? t('forgotPassword.subtitleTelegram', 'You booked through Telegram, so you have no password yet. We will send a code to the same number to set one.')
                            : step === 'PHONE'
                                ? t('forgotPassword.subtitlePhone', 'Enter your phone number and we will send you a code.')
                                : t('forgotPassword.subtitleReset', 'Enter the code we sent, then choose a new password.')}
                    </p>

                    {notice && (
                        <div className="mb-4 rounded-lg border px-4 py-3 text-sm bg-emerald-50 border-emerald-200 text-emerald-800">
                            {notice}
                        </div>
                    )}
                    {error && (
                        <div className="mb-4 rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800" role="alert">
                            {error}
                        </div>
                    )}

                    {step === 'PHONE' ? (
                        <form onSubmit={requestCode} className="space-y-4">
                            <Field
                                label={t('login.phoneLabel', 'Phone Number')}
                                type="tel"
                                inputMode="tel"
                                autoComplete="tel-national"
                                placeholder="09xxxxxxxx"
                                value={phone}
                                onChange={e => setPhone(e.target.value)}
                                required
                            />
                            <button
                                type="submit"
                                disabled={busy}
                                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-3 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                {busy ? t('common.loading', 'Loading...') : t('forgotPassword.sendCode', 'Send code')}
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={submitReset} className="space-y-4">
                            <Field
                                label={t('forgotPassword.codeLabel', 'Verification code')}
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                maxLength={6}
                                placeholder="123456"
                                inputClassName="tracking-[0.4em] text-center font-semibold"
                                value={otp}
                                onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                                required
                            />
                            <Field
                                label={t('forgotPassword.newPassword', 'New password')}
                                type="password"
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                minLength={4}
                                autoCapitalize="off"
                                autoCorrect="off"
                                autoComplete="new-password"
                                required
                            />
                            <Field
                                label={t('register.confirmPasswordLabel', 'Confirm Password')}
                                type="password"
                                value={confirmPassword}
                                onChange={e => setConfirmPassword(e.target.value)}
                                minLength={4}
                                autoCapitalize="off"
                                autoCorrect="off"
                                autoComplete="new-password"
                                required
                            />
                            <button
                                type="submit"
                                disabled={busy}
                                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-3 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                {busy ? t('common.loading', 'Loading...') : t('forgotPassword.submit', 'Set new password')}
                            </button>
                        </form>
                    )}

                    <div className="mt-6 text-center">
                        <Link to="/login" className="text-sm font-medium text-brand hover:text-brand-dark">
                            &larr; {t('forgotPassword.backToLogin', 'Back to login')}
                        </Link>
                    </div>
                </div>
            </div>
            <Footer />
        </div>
    );
}
