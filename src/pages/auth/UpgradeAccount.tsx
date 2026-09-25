import { useState } from 'react';
import { Field } from '../../components/ui/Field';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { formatPhoneInput } from '../../utils/phoneValidation';
import { Smartphone } from 'lucide-react';
import IconBadge from '../../components/ui/IconBadge';

export default function UpgradeAccount() {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const phoneFromState = location.state?.phone || '';

    const [step, setStep] = useState<'phone' | 'otp' | 'password'>('phone');
    const [phone, setPhone] = useState(phoneFromState);
    const [otp, setOtp] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);
    const [countdown, setCountdown] = useState(0);

    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPhone(formatPhoneInput(e.target.value));
    };

    const requestOTP = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();

        setError('');
        setSuccess('');
        setLoading(true);

        try {
            await axiosInstance.post('/auth/request-otp', { phone, lang: i18n.language });
            setSuccess(t('otp.otpSent', 'Verification code sent to your phone'));
            setStep('otp');

            // Start a 60-second countdown for resend
            setCountdown(60);
            const interval = setInterval(() => {
                setCountdown(prev => {
                    if (prev <= 1) {
                        clearInterval(interval);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        } catch (err: unknown) {
            setError((axios.isAxiosError(err) ? err.response?.data?.message : undefined) || t('otp.requestError', 'Failed to send verification code'));
        } finally {
            setLoading(false);
        }
    };

    const verifyOTP = async (e: React.FormEvent) => {
        e.preventDefault();

        if (otp.length !== 6) {
            setError(t('otp.invalidLength', 'Verification code must be 6 digits'));
            return;
        }

        setError('');
        setLoading(true);

        try {
            await axiosInstance.post('/auth/verify-otp', { phone, otp });
            setSuccess(t('otp.codeReceivedSetPassword', 'Code received! Now set your password.'));
            setStep('password');
        } catch (err: unknown) {
            setError((axios.isAxiosError(err) ? err.response?.data?.message : undefined) || t('otp.verifyError', 'Invalid or expired verification code'));
        } finally {
            setLoading(false);
        }
    };

    const setPasswordAndLogin = async (e: React.FormEvent) => {
        e.preventDefault();

        if (password !== confirmPassword) {
            setError(t('otp.passwordsDoNotMatch', 'Passwords do not match'));
            return;
        }

        setError('');
        setLoading(true);

        try {
            // Backend accepts recently verified OTPs (within 10 minutes)
            await axiosInstance.post('/auth/upgrade-to-online', { phone, otp, password });
            setSuccess(t('otp.upgradeSuccess', 'Account upgraded successfully! Logging you in...'));
            setTimeout(async () => {
                try {
                    const res = await axiosInstance.post('/auth/login', { phone, password, role: 'CUSTOMER' });
                    localStorage.setItem('role', res.data.role || 'CUSTOMER');
                    window.dispatchEvent(new Event('auth-change'));
                    navigate('/book');
                } catch {
                    navigate('/login', { state: { phone, message: 'Account upgraded! Please login.' } });
                }
            }, 1500);
        } catch (err: unknown) {
            const response = axios.isAxiosError(err) ? err.response : undefined;
            console.error('[Upgrade Error]', {
                status: response?.status,
                message: response?.data?.message,
                data: response?.data,
                payload: { phone, otp: '***', password: '***' }
            });

            // Show specific error message
            const errorMsg: string = response?.data?.message || t('otp.upgradeFailed', 'Failed to set password. Please try again.');
            setError(errorMsg);

            // If OTP expired, suggest going back to step 2
            if (errorMsg.includes('expired') || errorMsg.includes('Invalid')) {
                setError(errorMsg + ' Please verify your phone again.');
                setTimeout(() => setStep('otp'), 3000);
            }

            setLoading(false);
        }
    };

    const handleOtpChange = (value: string) => {
        const digits = value.replace(/\D/g, '').slice(0, 6);
        setOtp(digits);
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
                <div className="max-w-md w-full bg-white p-10 rounded-2xl shadow-sm border border-gray-200">
                    <div className="text-center mb-8">
                        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <IconBadge icon={Smartphone} tone="emerald" size="md" />
                        </div>
                        <h2 className="text-3xl font-extrabold text-gray-900">
                            {step === 'phone' && t('otp.upgradeAccountTitle', 'Setup Online Account')}
                            {step === 'otp' && t('otp.title', 'Verify Your Phone')}
                            {step === 'password' && t('otp.setPasswordTitle', 'Set Your Password')}
                        </h2>
                        <p className="text-gray-500 mt-2">
                            {step === 'phone' && t('otp.phoneRegisteredForStaffOnly')}
                            {step === 'otp' && `${t('otp.enterCode', 'Enter the code sent to')} ${phone}`}
                            {step === 'password' && t('otp.setPasswordSubtitle', 'Create a password to complete your account setup')}
                        </p>
                    </div>

                    {(error || success) && (
                        <div className={`${success ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'} border px-4 py-3 rounded-xl mb-6 text-sm font-medium`}>
                            {success || error}
                        </div>
                    )}

                    {step === 'phone' && (
                        <form onSubmit={requestOTP} className="space-y-5">
                            <Field
                                label={t('login.phoneLabel', 'Phone Number')}
                                placeholder={t('login.phonePlaceholder', '0911223344')}
                                value={phone}
                                onChange={handlePhoneChange}
                                inputMode="tel"
                                autoComplete="tel-national"
                                maxLength={10}
                                required
                            />

                            <button
                                type="submit"
                                disabled={loading || phone.length !== 10}
                                className={`w-full p-4 rounded-xl font-bold shadow-sm transition-all ${
                                    loading || phone.length !== 10
                                        ? 'bg-gray-400 cursor-not-allowed'
                                        : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 hover:shadow-md active:scale-[0.98]'
                                }`}
                            >
                                {loading ? t('otp.sending', 'Sending...') : t('otp.sendCode', 'Send Verification Code')}
                            </button>
                        </form>
                    )}

                    {step === 'otp' && (
                        <form onSubmit={verifyOTP} className="space-y-5">
                            <Field
                                label={t('otp.enterCode', 'Enter 6-digit code')}
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                value={otp}
                                onChange={(e) => handleOtpChange(e.target.value)}
                                placeholder="000000"
                                inputClassName="text-center text-2xl font-semibold tracking-widest"
                                maxLength={6}
                                autoFocus
                                required
                            />

                            <button
                                type="submit"
                                disabled={loading || otp.length !== 6}
                                className={`w-full p-4 rounded-xl font-bold shadow-sm transition-all ${
                                    loading || otp.length !== 6
                                        ? 'bg-gray-400 cursor-not-allowed'
                                        : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 hover:shadow-md active:scale-[0.98]'
                                }`}
                            >
                                {loading ? t('otp.verifying', 'Verifying...') : t('otp.verify', 'Verify Code')}
                            </button>

                            {/* Resend button */}
                            <div className="text-center">
                                {countdown > 0 ? (
                                    <p className="text-sm text-gray-500">
                                        {t('otp.resendIn', { seconds: countdown })}
                                    </p>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => requestOTP()}
                                        disabled={loading}
                                        className="text-sm text-emerald-600 hover:text-emerald-700 font-medium"
                                    >
                                        {t('otp.resendCode', 'Resend Code')}
                                    </button>
                                )}
                            </div>
                        </form>
                    )}

                    {step === 'password' && (
                        <form onSubmit={setPasswordAndLogin} className="space-y-5">
                            <Field
                                label={t('register.passwordLabel', 'Password')}
                                type="password"
                                hint={t('register.passwordRequirements', 'Min 4 characters, any combination')}
                                placeholder={t('register.passwordPlaceholder')}
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                minLength={4}
                                autoCapitalize="off"
                                autoCorrect="off"
                                autoComplete="new-password"
                                required
                            />

                            {/* A reset is one-shot: get it wrong and the only way
                                back is another SMS round trip. The confirm stays
                                here, unlike on sign-up, where a password that was
                                mistyped can simply be reset. */}
                            <Field
                                label={t('otp.confirmPassword', 'Confirm Password')}
                                type="password"
                                value={confirmPassword}
                                onChange={e => setConfirmPassword(e.target.value)}
                                error={confirmPassword && confirmPassword !== password
                                    ? t('register.passwordMismatch', 'Passwords do not match')
                                    : undefined}
                                minLength={4}
                                autoCapitalize="off"
                                autoCorrect="off"
                                autoComplete="new-password"
                                required
                            />

                            <button
                                type="submit"
                                disabled={loading || password !== confirmPassword}
                                className={`w-full p-4 rounded-xl font-bold shadow-sm transition-all ${
                                    loading || password !== confirmPassword
                                        ? 'bg-gray-400 cursor-not-allowed'
                                        : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 hover:shadow-md active:scale-[0.98]'
                                }`}
                            >
                                {loading ? t('otp.settingUp', 'Setting up...') : t('otp.completeSetup', 'Complete Setup & Login')}
                            </button>
                        </form>
                    )}

                    <div className="mt-6 p-3 bg-blue-50 rounded-lg">
                        <p className="text-xs text-blue-800">
                            <span className="font-bold">{t('otp.note', 'Note:')}</span>{' '}
                            {t('otp.upgradeNote', 'After setup, you can book appointments online anytime without visiting the office.')}
                        </p>
                    </div>
                </div>
            </div>
            <Footer />
        </div>
    );
}
