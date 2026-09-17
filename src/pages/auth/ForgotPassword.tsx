import { useState } from 'react';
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

    const inputClass = 'w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all';

    return (
        <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 via-white to-emerald-50">
            <Header />
            <div className="flex-1 flex items-center justify-center px-4 py-12">
                <div className="w-full max-w-md bg-white p-8 rounded-2xl shadow-xl border border-gray-100">
                    <h1 className="text-2xl font-extrabold text-gray-900 mb-1">
                        {settingFirstPassword
                            ? t('forgotPassword.titleSet', 'Set your password')
                            : t('forgotPassword.title', 'Reset your password')}
                    </h1>
                    <p className="text-sm text-gray-600 mb-6">
                        {settingFirstPassword && step === 'PHONE'
                            ? t('forgotPassword.subtitleTelegram', 'You booked through Telegram, so you have no password yet. We will send a code to the same number to set one.')
                            : step === 'PHONE'
                                ? t('forgotPassword.subtitlePhone', 'Enter your phone number and we will send you a code.')
                                : t('forgotPassword.subtitleReset', 'Enter the code we sent, then choose a new password.')}
                    </p>

                    {notice && (
                        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl mb-4 text-sm font-medium">
                            {notice}
                        </div>
                    )}
                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm font-medium" role="alert">
                            {error}
                        </div>
                    )}

                    {step === 'PHONE' ? (
                        <form onSubmit={requestCode} className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {t('login.phoneLabel', 'Phone Number')}
                                </label>
                                <input
                                    type="tel"
                                    inputMode="tel"
                                    placeholder="09xxxxxxxx"
                                    className={inputClass}
                                    value={phone}
                                    onChange={e => setPhone(e.target.value)}
                                    required
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={busy}
                                className="w-full bg-emerald-600 text-white py-3.5 rounded-xl font-bold hover:bg-emerald-700 transition-all disabled:opacity-50"
                            >
                                {busy ? t('common.loading', 'Loading...') : t('forgotPassword.sendCode', 'Send code')}
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={submitReset} className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {t('forgotPassword.codeLabel', 'Verification code')}
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    placeholder="123456"
                                    className={`${inputClass} tracking-[0.4em] text-center font-bold`}
                                    value={otp}
                                    onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                                    required
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {t('forgotPassword.newPassword', 'New password')}
                                </label>
                                <input
                                    type="password"
                                    className={inputClass}
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    minLength={4}
                                    autoCapitalize="off"
                                    autoCorrect="off"
                                    autoComplete="new-password"
                                    required
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {t('register.confirmPasswordLabel', 'Confirm Password')}
                                </label>
                                <input
                                    type="password"
                                    className={inputClass}
                                    value={confirmPassword}
                                    onChange={e => setConfirmPassword(e.target.value)}
                                    minLength={4}
                                    autoCapitalize="off"
                                    autoCorrect="off"
                                    autoComplete="new-password"
                                    required
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={busy}
                                className="w-full bg-emerald-600 text-white py-3.5 rounded-xl font-bold hover:bg-emerald-700 transition-all disabled:opacity-50"
                            >
                                {busy ? t('common.loading', 'Loading...') : t('forgotPassword.submit', 'Set new password')}
                            </button>
                        </form>
                    )}

                    <div className="mt-6 text-center">
                        <Link to="/login" className="text-sm font-bold text-emerald-600 hover:text-emerald-700">
                            &larr; {t('forgotPassword.backToLogin', 'Back to login')}
                        </Link>
                    </div>
                </div>
            </div>
            <Footer />
        </div>
    );
}
