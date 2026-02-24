import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff } from 'lucide-react';
import axiosInstance from '../../api/axios';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { formatPhoneInput } from '../../utils/phoneValidation';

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
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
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
        } catch (err: any) {
            setError(err.response?.data?.message || t('otp.requestError', 'Failed to send verification code'));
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
        } catch (err: any) {
            setError(err.response?.data?.message || t('otp.verifyError', 'Invalid or expired verification code'));
        } finally {
            setLoading(false);
        }
    };

    const setPasswordAndLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (password.length < 6 || password.length > 12) {
            setError(t('register.passwordError', 'Password must be between 6 and 12 characters'));
            return;
        }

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
                } catch (loginErr) {
                    navigate('/login', { state: { phone, message: 'Account upgraded! Please login.' } });
                }
            }, 1500);
        } catch (err: any) {
            console.error('[Upgrade Error]', {
                status: err.response?.status,
                message: err.response?.data?.message,
                data: err.response?.data,
                payload: { phone, otp: '***', password: '***' }
            });

            // Show specific error message
            const errorMsg = err.response?.data?.message || t('otp.upgradeFailed', 'Failed to set password. Please try again.');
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
                            <span className="text-3xl">📱</span>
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
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {t('login.phoneLabel', 'Phone Number')}
                                </label>
                                <input
                                    type="text"
                                    placeholder={t('login.phonePlaceholder', '0911223344')}
                                    className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                                    value={phone}
                                    onChange={handlePhoneChange}
                                    maxLength={10}
                                    required
                                />
                            </div>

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
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {t('otp.enterCode', 'Enter 6-digit code')}
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    value={otp}
                                    onChange={(e) => handleOtpChange(e.target.value)}
                                    placeholder="000000"
                                    className="w-full px-4 py-3 border-2 border-gray-50 bg-gray-50/50 rounded-xl focus:border-emerald-500 focus:bg-white outline-none text-center text-2xl font-bold tracking-widest"
                                    maxLength={6}
                                    autoFocus
                                    required
                                />
                            </div>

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
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {t('register.passwordLabel', 'Password')}
                                </label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        placeholder={t('register.passwordPlaceholder', 'Password (6-12 chars)')}
                                        className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 pr-12 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                                        value={password}
                                        onChange={e => setPassword(e.target.value)}
                                        minLength={6}
                                        maxLength={12}
                                        autoCapitalize="off"
                                        autoCorrect="off"
                                        autoComplete="new-password"
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                        tabIndex={-1}
                                    >
                                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {t('otp.confirmPassword', 'Confirm Password')}
                                </label>
                                <div className="relative">
                                    <input
                                        type={showConfirmPassword ? "text" : "password"}
                                        placeholder={t('otp.confirmPasswordPlaceholder', 'Confirm Password')}
                                        className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 pr-12 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                                        value={confirmPassword}
                                        onChange={e => setConfirmPassword(e.target.value)}
                                        minLength={6}
                                        maxLength={12}
                                        autoCapitalize="off"
                                        autoCorrect="off"
                                        autoComplete="new-password"
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                        tabIndex={-1}
                                    >
                                        {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                    </button>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading || password.length < 6 || password !== confirmPassword}
                                className={`w-full p-4 rounded-xl font-bold shadow-sm transition-all ${
                                    loading || password.length < 6 || password !== confirmPassword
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
