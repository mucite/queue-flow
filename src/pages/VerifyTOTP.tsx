import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Shield, AlertCircle, CheckCircle, RefreshCw, Smartphone } from 'lucide-react';
import axiosInstance from '../api/axios';
import Header from '../components/Header';
import Footer from '../components/Footer';

export default function VerifyTOTP() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [totp, setTotp] = useState(['', '', '', '', '', '']);
    const [error, setError] = useState('');
    const [isVerifying, setIsVerifying] = useState(false);
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    // Get stored data from session
    const tempToken = sessionStorage.getItem('otp_temp_token');
    const phone = sessionStorage.getItem('otp_phone');
    const role = sessionStorage.getItem('otp_role');

    useEffect(() => {
        // Redirect if no temp token
        if (!tempToken || !phone) {
            navigate('/admin/login');
            return;
        }

        // Focus first input
        inputRefs.current[0]?.focus();
    }, [tempToken, phone, navigate]);

    const handleTotpChange = (index: number, value: string) => {
        // Only allow digits
        if (value && !/^\d$/.test(value)) return;

        const newTotp = [...totp];
        newTotp[index] = value;
        setTotp(newTotp);
        setError('');

        // Auto-focus next input
        if (value && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }

        // Auto-submit when all filled
        if (index === 5 && value && newTotp.every(digit => digit !== '')) {
            handleVerify(newTotp.join(''));
        }
    };

    const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace' && !totp[index] && index > 0) {
            // Move to previous input on backspace if current is empty
            inputRefs.current[index - 1]?.focus();
        }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').slice(0, 6);

        if (!/^\d+$/.test(pastedData)) return;

        const newTotp = [...totp];
        for (let i = 0; i < pastedData.length && i < 6; i++) {
            newTotp[i] = pastedData[i];
        }
        setTotp(newTotp);

        // Focus last filled input
        const lastIndex = Math.min(pastedData.length, 5);
        inputRefs.current[lastIndex]?.focus();

        // Auto-submit if complete
        if (pastedData.length === 6) {
            handleVerify(pastedData);
        }
    };

    const handleVerify = async (totpCode?: string) => {
        const code = totpCode || totp.join('');

        if (code.length !== 6) {
            setError(t('verifyTOTP.invalidCode', 'Please enter the complete 6-digit code'));
            return;
        }

        setIsVerifying(true);
        setError('');

        try {
            const res = await axiosInstance.post('/auth/verify-totp', {
                tempToken,
                code,
                phone
            });

            // Store auth token and role
            const userRole = res.data.role || res.data.user?.role || role;
            localStorage.setItem('role', userRole);

            // Clear session storage
            sessionStorage.removeItem('otp_temp_token');
            sessionStorage.removeItem('otp_phone');
            sessionStorage.removeItem('otp_role');

            // Trigger auth change event
            window.dispatchEvent(new Event('auth-change'));

            // Redirect based on role
            if (userRole === 'ADMIN') {
                navigate('/admin');
            } else if (userRole === 'STAFF') {
                navigate('/staff');
            } else if (userRole === 'PROVIDER') {
                navigate('/provider');
            } else {
                navigate('/');
            }
        } catch (err: any) {
            const message = err.response?.data?.message || t('verifyTOTP.verificationFailed', 'Invalid authentication code');
            setError(message);
            setIsVerifying(false);

            // Clear TOTP inputs on error
            setTotp(['', '', '', '', '', '']);
            inputRefs.current[0]?.focus();
        }
    };

    const maskedPhone = phone ? phone.slice(0, 3) + '****' + phone.slice(-2) : '';

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-md w-full bg-white p-10 rounded-2xl shadow-xl border border-gray-100">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="flex justify-center mb-4">
                        <div className="w-16 h-16 bg-gradient-to-br from-emerald-600 to-emerald-500 rounded-2xl flex items-center justify-center shadow-lg">
                            <Shield className="w-10 h-10 text-white" strokeWidth={2.5} />
                        </div>
                    </div>
                    <h2 className="text-3xl font-extrabold text-gray-900 mb-2">
                        {t('verifyTOTP.title', 'Two-Factor Authentication')}
                    </h2>
                    <p className="text-gray-500 text-sm">
                        {t('verifyTOTP.subtitle', 'Account')} <span className="font-bold text-emerald-600">{maskedPhone}</span>
                    </p>
                </div>

                {/* Instruction */}
                <div className="mb-6 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                        <Smartphone className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-emerald-900">
                            <p className="font-semibold mb-1">
                                {t('verifyTOTP.instructionTitle', 'Open Your Authenticator App')}
                            </p>
                            <p className="text-xs text-emerald-800">
                                {t('verifyTOTP.instructionMessage', 'Enter the 6-digit code from your authenticator app (Google Authenticator, Microsoft Authenticator, etc.)')}
                            </p>
                        </div>
                    </div>
                </div>

                {/* TOTP Input */}
                <div className="mb-6">
                    <div className="flex gap-3 justify-center mb-4">
                        {totp.map((digit, index) => (
                            <input
                                key={index}
                                ref={el => { inputRefs.current[index] = el; }}
                                type="text"
                                inputMode="numeric"
                                maxLength={1}
                                value={digit}
                                onChange={e => handleTotpChange(index, e.target.value)}
                                onKeyDown={e => handleKeyDown(index, e)}
                                onPaste={index === 0 ? handlePaste : undefined}
                                className="w-12 h-14 text-center text-2xl font-bold border-2 border-gray-200 rounded-xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
                                disabled={isVerifying}
                            />
                        ))}
                    </div>

                    <p className="text-center text-xs text-gray-500">
                        {t('verifyTOTP.codeRefresh', 'Code refreshes every 30 seconds')}
                    </p>
                </div>

                {/* Error Message */}
                {error && (
                    <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-start gap-2">
                        <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                        <span>{error}</span>
                    </div>
                )}

                {/* Verify Button */}
                <button
                    type="button"
                    onClick={() => handleVerify()}
                    disabled={totp.some(d => !d) || isVerifying}
                    className={`w-full p-4 rounded-xl font-bold shadow-lg transition-all mb-6 ${
                        totp.some(d => !d) || isVerifying
                            ? 'bg-gray-400 cursor-not-allowed'
                            : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 shadow-emerald-200 active:scale-[0.98]'
                    }`}
                >
                    {isVerifying ? (
                        <span className="flex items-center justify-center gap-2">
                            <RefreshCw className="w-5 h-5 animate-spin" />
                            {t('verifyTOTP.verifying', 'Verifying...')}
                        </span>
                    ) : (
                        t('verifyTOTP.verify', 'Verify & Sign In')
                    )}
                </button>

                {/* Security Info */}
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-6">
                    <div className="flex items-start gap-3">
                        <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-emerald-900">
                            <p className="font-semibold mb-1">
                                {t('verifyTOTP.securityTitle', 'Secure Authentication')}
                            </p>
                            <p className="text-xs text-emerald-800">
                                {t('verifyTOTP.securityMessage', 'This code is generated offline on your device and changes every 30 seconds for maximum security.')}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Recovery Options */}
                <div className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <div className="text-center">
                        <p className="text-sm text-amber-900 font-semibold mb-3">
                            {t('verifyTOTP.lostAccess', "Lost access to your authenticator app?")}
                        </p>
                        <button
                            type="button"
                            onClick={() => navigate('/recover-2fa')}
                            className="w-full px-4 py-3 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 transition shadow-md mb-2"
                        >
                            {t('verifyTOTP.useBackupCode', 'Use Backup Code')}
                        </button>
                        <p className="text-xs text-amber-800">
                            {t('verifyTOTP.noBackupCode', "Don't have backup codes? Contact your administrator")}
                        </p>
                    </div>
                </div>

                {/* Back Link */}
                <div className="text-center">
                    <button
                        type="button"
                        onClick={() => {
                            sessionStorage.clear();
                            navigate('/admin/login');
                        }}
                        className="text-sm text-gray-600 hover:text-emerald-600 underline transition"
                    >
                        {t('verifyTOTP.backToLogin', '← Back to Login')}
                    </button>
                </div>
            </div>
            </div>
            <Footer />
        </div>
    );
}
