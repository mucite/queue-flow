import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Shield, Smartphone, Copy, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';
import axiosInstance from '../api/axios';
import Header from '../components/Header';
import Footer from '../components/Footer';

export default function SetupAuthenticator() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [qrCodeUrl, setQrCodeUrl] = useState('');
    const [secret, setSecret] = useState('');
    const [verificationCode, setVerificationCode] = useState(['', '', '', '', '', '']);
    const [error, setError] = useState('');
    const [isVerifying, setIsVerifying] = useState(false);
    const [copiedSecret, setCopiedSecret] = useState(false);
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    // Get stored data from session
    const tempToken = sessionStorage.getItem('setup_2fa_token');
    const phone = sessionStorage.getItem('setup_2fa_phone');
    const role = sessionStorage.getItem('setup_2fa_role');

    useEffect(() => {
        // Redirect if no temp token
        if (!tempToken || !phone) {
            navigate('/admin/login');
            return;
        }

        // Fetch QR code and secret from backend
        fetchQRCode();
    }, [tempToken, phone, navigate]);

    const fetchQRCode = async () => {
        try {
            const response = await axiosInstance.post('/auth/setup-2fa', {
                tempToken
            });

            setQrCodeUrl(response.data.qrCodeUrl);
            setSecret(response.data.secret);
        } catch (err: any) {
            console.error('Failed to fetch QR code:', err);
            setError(t('setup2FA.fetchError', 'Failed to generate QR code. Please try again.'));
        }
    };

    const handleCodeChange = (index: number, value: string) => {
        // Only allow digits
        if (value && !/^\d$/.test(value)) return;

        const newCode = [...verificationCode];
        newCode[index] = value;
        setVerificationCode(newCode);
        setError('');

        // Auto-focus next input
        if (value && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }

        // Auto-submit when all filled
        if (index === 5 && value && newCode.every(digit => digit !== '')) {
            handleVerify(newCode.join(''));
        }
    };

    const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace' && !verificationCode[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').slice(0, 6);

        if (!/^\d+$/.test(pastedData)) return;

        const newCode = [...verificationCode];
        for (let i = 0; i < pastedData.length && i < 6; i++) {
            newCode[i] = pastedData[i];
        }
        setVerificationCode(newCode);

        const lastIndex = Math.min(pastedData.length, 5);
        inputRefs.current[lastIndex]?.focus();

        if (pastedData.length === 6) {
            handleVerify(pastedData);
        }
    };

    const handleVerify = async (code?: string) => {
        const totpCode = code || verificationCode.join('');

        if (totpCode.length !== 6) {
            setError(t('setup2FA.invalidCode', 'Please enter the complete 6-digit code'));
            return;
        }

        setIsVerifying(true);
        setError('');

        try {
            const res = await axiosInstance.post('/auth/verify-2fa-setup', {
                tempToken,
                code: totpCode,
                phone
            });

            // Store auth token and role
            const userRole = res.data.role || res.data.user?.role || role;
            const backupCodes = res.data.backupCodes || [];
            localStorage.setItem('role', userRole);

            // Clear session storage
            sessionStorage.removeItem('setup_2fa_token');
            sessionStorage.removeItem('setup_2fa_phone');
            sessionStorage.removeItem('setup_2fa_role');

            // Trigger auth change event
            window.dispatchEvent(new Event('auth-change'));

            // IMPORTANT: Show backup codes before proceeding
            if (backupCodes && backupCodes.length > 0) {
                navigate('/backup-codes', {
                    state: { backupCodes, role: userRole },
                    replace: true
                });
            } else {
                // Fallback: No backup codes (shouldn't happen)
                if (userRole === 'ADMIN') {
                    navigate('/admin');
                } else if (userRole === 'STAFF') {
                    navigate('/staff');
                } else if (userRole === 'PROVIDER') {
                    navigate('/provider');
                } else {
                    navigate('/');
                }
            }
        } catch (err: any) {
            const message = err.response?.data?.message || t('setup2FA.verificationFailed', 'Invalid verification code. Please try again.');
            setError(message);
            setIsVerifying(false);

            // Clear code inputs on error
            setVerificationCode(['', '', '', '', '', '']);
            inputRefs.current[0]?.focus();
        }
    };

    const copySecret = () => {
        navigator.clipboard.writeText(secret);
        setCopiedSecret(true);
        setTimeout(() => setCopiedSecret(false), 2000);
    };

    const maskedPhone = phone ? phone.slice(0, 3) + '****' + phone.slice(-2) : '';

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-2xl w-full bg-white p-10 rounded-2xl shadow-xl border border-gray-100">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="flex justify-center mb-4">
                        <div className="w-16 h-16 bg-gradient-to-br from-emerald-600 to-emerald-500 rounded-2xl flex items-center justify-center shadow-lg">
                            <Shield className="w-10 h-10 text-white" strokeWidth={2.5} />
                        </div>
                    </div>
                    <h2 className="text-3xl font-extrabold text-gray-900 mb-2">
                        {t('setup2FA.title', 'Setup Two-Factor Authentication')}
                    </h2>
                    <p className="text-gray-500 text-sm">
                        {t('setup2FA.subtitle', 'Secure your account')} <span className="font-bold text-emerald-600">{maskedPhone}</span>
                    </p>
                </div>

                {/* Steps */}
                <div className="mb-8 space-y-6">
                    {/* Step 1: Download App */}
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5">
                        <div className="flex items-start gap-3 mb-3">
                            <div className="w-8 h-8 bg-emerald-600 text-white rounded-full flex items-center justify-center font-bold flex-shrink-0">
                                1
                            </div>
                            <div>
                                <h3 className="font-bold text-emerald-900 mb-2 flex items-center gap-2">
                                    <Smartphone className="w-5 h-5" />
                                    {t('setup2FA.step1Title', 'Download an Authenticator App')}
                                </h3>
                                <p className="text-sm text-emerald-800 mb-3">
                                    {t('setup2FA.step1Desc', 'Install one of these free apps on your phone:')}
                                </p>
                                <div className="grid grid-cols-2 gap-2 text-sm">
                                    <div className="bg-white rounded-lg px-3 py-2 border border-emerald-300">
                                        <span className="font-semibold">Google Authenticator</span>
                                    </div>
                                    <div className="bg-white rounded-lg px-3 py-2 border border-emerald-300">
                                        <span className="font-semibold">Microsoft Authenticator</span>
                                    </div>
                                    <div className="bg-white rounded-lg px-3 py-2 border border-emerald-300">
                                        <span className="font-semibold">Authy</span>
                                    </div>
                                    <div className="bg-white rounded-lg px-3 py-2 border border-emerald-300">
                                        <span className="font-semibold">FreeOTP</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Step 2: Scan QR Code */}
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
                        <div className="flex items-start gap-3">
                            <div className="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold flex-shrink-0">
                                2
                            </div>
                            <div className="flex-1">
                                <h3 className="font-bold text-blue-900 mb-3">
                                    {t('setup2FA.step2Title', 'Scan QR Code')}
                                </h3>

                                {/* QR Code */}
                                {qrCodeUrl ? (
                                    <div className="flex flex-col items-center mb-4">
                                        <div className="bg-white p-4 rounded-xl border-2 border-blue-300 shadow-sm">
                                            <img
                                                src={qrCodeUrl}
                                                alt="QR Code"
                                                className="w-48 h-48"
                                            />
                                        </div>
                                        <p className="text-xs text-blue-700 mt-2 text-center">
                                            {t('setup2FA.scanInstruction', 'Open your authenticator app and scan this code')}
                                        </p>
                                    </div>
                                ) : (
                                    <div className="flex justify-center items-center h-56">
                                        <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
                                    </div>
                                )}

                                {/* Manual Entry */}
                                {secret && (
                                    <div className="mt-4">
                                        <p className="text-sm text-blue-800 mb-2">
                                            {t('setup2FA.manualEntry', "Can't scan? Enter this code manually:")}
                                        </p>
                                        <div className="flex items-center gap-2">
                                            <code className="flex-1 bg-white border border-blue-300 rounded-lg px-3 py-2 text-sm font-mono break-all">
                                                {secret}
                                            </code>
                                            <button
                                                type="button"
                                                onClick={copySecret}
                                                className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                                                title={t('setup2FA.copySecret', 'Copy secret')}
                                            >
                                                {copiedSecret ? (
                                                    <CheckCircle className="w-5 h-5" />
                                                ) : (
                                                    <Copy className="w-5 h-5" />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Step 3: Verify */}
                    <div className="bg-purple-50 border border-purple-200 rounded-xl p-5">
                        <div className="flex items-start gap-3">
                            <div className="w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center font-bold flex-shrink-0">
                                3
                            </div>
                            <div className="flex-1">
                                <h3 className="font-bold text-purple-900 mb-2">
                                    {t('setup2FA.step3Title', 'Enter Verification Code')}
                                </h3>
                                <p className="text-sm text-purple-800 mb-4">
                                    {t('setup2FA.step3Desc', 'Enter the 6-digit code shown in your authenticator app')}
                                </p>

                                {/* TOTP Input */}
                                <div className="flex gap-2 justify-center mb-4">
                                    {verificationCode.map((digit, index) => (
                                        <input
                                            key={index}
                                            ref={el => { inputRefs.current[index] = el; }}
                                            type="text"
                                            inputMode="numeric"
                                            maxLength={1}
                                            value={digit}
                                            onChange={e => handleCodeChange(index, e.target.value)}
                                            onKeyDown={e => handleKeyDown(index, e)}
                                            onPaste={index === 0 ? handlePaste : undefined}
                                            className="w-11 h-12 text-center text-xl font-bold border-2 border-purple-300 rounded-lg focus:border-purple-500 focus:ring-2 focus:ring-purple-200 outline-none transition-all"
                                            disabled={isVerifying}
                                        />
                                    ))}
                                </div>

                                {error && (
                                    <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-start gap-2">
                                        <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                                        <span>{error}</span>
                                    </div>
                                )}

                                {/* Verify Button */}
                                <button
                                    type="button"
                                    onClick={() => handleVerify()}
                                    disabled={verificationCode.some(d => !d) || isVerifying}
                                    className={`w-full p-3 rounded-lg font-bold transition-all ${
                                        verificationCode.some(d => !d) || isVerifying
                                            ? 'bg-gray-400 cursor-not-allowed'
                                            : 'bg-gradient-to-r from-purple-600 to-purple-500 text-white hover:from-purple-700 hover:to-purple-600 shadow-lg'
                                    }`}
                                >
                                    {isVerifying ? (
                                        <span className="flex items-center justify-center gap-2">
                                            <RefreshCw className="w-5 h-5 animate-spin" />
                                            {t('setup2FA.verifying', 'Verifying...')}
                                        </span>
                                    ) : (
                                        t('setup2FA.completeSetup', 'Complete Setup')
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Security Info */}
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                        <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-gray-700">
                            <p className="font-semibold mb-1">
                                {t('setup2FA.securityTitle', 'Why Two-Factor Authentication?')}
                            </p>
                            <p className="text-xs text-gray-600">
                                {t('setup2FA.securityMessage', '2FA adds an extra layer of security. Even if someone knows your password, they cannot access your account without the code from your authenticator app.')}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Back Link */}
                <div className="mt-6 text-center">
                    <button
                        type="button"
                        onClick={() => {
                            sessionStorage.clear();
                            navigate('/admin/login');
                        }}
                        className="text-sm text-gray-600 hover:text-emerald-600 underline transition"
                    >
                        {t('setup2FA.backToLogin', '← Back to Login')}
                    </button>
                </div>
            </div>
            </div>
            <Footer />
        </div>
    );
}
