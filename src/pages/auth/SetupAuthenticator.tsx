import { useState, useEffect } from 'react';
import OtpInput from '../../components/ui/OtpInput';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Shield, Smartphone, Copy, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { useTOTPInput } from '../../hooks/useTOTPInput';
import { getDefaultRoute } from '../../utils/auth';

export default function SetupAuthenticator() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [qrCodeUrl, setQrCodeUrl] = useState('');
    const [secret, setSecret] = useState('');
    const [error, setError] = useState('');
    const [isVerifying, setIsVerifying] = useState(false);
    const [copiedSecret, setCopiedSecret] = useState(false);

    // Get stored data from session
    const tempToken = sessionStorage.getItem('setup_2fa_token');
    const phone = sessionStorage.getItem('setup_2fa_phone');
    const role = sessionStorage.getItem('setup_2fa_role');

    useEffect(() => {
        // Redirect if no temp token
        if (!tempToken || !phone) {
            navigate('/business/login');
            return;
        }

        // Fetch QR code and secret from backend
        const fetchQRCode = async () => {
            try {
                const response = await axiosInstance.post<{ qrCodeUrl: string; secret: string }>('/auth/setup-2fa', {
                    tempToken
                });

                setQrCodeUrl(response.data.qrCodeUrl);
                setSecret(response.data.secret);
            } catch (err: unknown) {
                console.error('Failed to fetch QR code:', err);
                setError(t('setup2FA.fetchError', 'Failed to generate QR code. Please try again.'));
            }
        };
        fetchQRCode();
    }, [tempToken, phone, navigate, t]);

    const handleVerify = async (totpCode: string) => {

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
            localStorage.setItem('role', userRole);

            // Clear session storage
            sessionStorage.removeItem('setup_2fa_token');
            sessionStorage.removeItem('setup_2fa_phone');
            sessionStorage.removeItem('setup_2fa_role');

            // Trigger auth change event
            window.dispatchEvent(new Event('auth-change'));

            // Navigate to dashboard based on role
            navigate(getDefaultRoute(userRole));
        } catch (err: unknown) {
            const message = (axios.isAxiosError(err) ? err.response?.data?.message : undefined) || t('setup2FA.verificationFailed', 'Invalid verification code. Please try again.');
            setError(message);
            setIsVerifying(false);

            // Clear code inputs on error
            reset();
        }
    };

    // Use the TOTP input hook
    const {
        code: verificationCode,
        inputRefs,
        handleChange: handleCodeChange,
        handleKeyDown,
        handlePaste,
        reset
    } = useTOTPInput({
        length: 6,
        autoSubmit: true,
        onComplete: handleVerify,
        autoFocusFirst: false // We'll focus after QR code loads
    });

    const copySecret = () => {
        navigator.clipboard.writeText(secret);
        setCopiedSecret(true);
        setTimeout(() => setCopiedSecret(false), 2000);
    };

    const maskedPhone = phone ? phone.slice(0, 3) + '****' + phone.slice(-2) : '';

    return (
        <div className="min-h-screen bg-subtle flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-2xl w-full bg-white border border-line rounded-lg p-6 sm:p-8">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="flex justify-center mb-4">
                        <div className="w-12 h-12 bg-emerald-50 rounded-full flex items-center justify-center">
                            <Shield className="w-6 h-6 text-brand" strokeWidth={2} aria-hidden="true" />
                        </div>
                    </div>
                    <h2 className="text-2xl sm:text-3xl text-ink mb-2">
                        {t('setup2FA.title', 'Setup Two-Factor Authentication')}
                    </h2>
                    <p className="text-body">
                        {t('setup2FA.subtitle', 'Secure your account')} <span className="font-medium text-ink tabular-nums">{maskedPhone}</span>
                    </p>
                </div>

                {/* Steps */}
                <div className="mb-8 space-y-6">
                    {/* Step 1: Download App */}
                    <div className="bg-white border border-line rounded-lg p-5">
                        <div className="flex items-start gap-3 mb-3">
                            <div className="w-8 h-8 bg-brand text-white rounded-full flex items-center justify-center text-sm font-semibold shrink-0">
                                1
                            </div>
                            <div>
                                <h3 className="text-base font-semibold text-ink mb-2 flex items-center gap-2">
                                    <Smartphone className="w-4 h-4 text-brand" aria-hidden="true" />
                                    {t('setup2FA.step1Title', 'Download an Authenticator App')}
                                </h3>
                                <p className="text-sm text-body mb-3">
                                    {t('setup2FA.step1Desc', 'Install one of these free apps on your phone:')}
                                </p>
                                <div className="grid grid-cols-2 gap-2 text-sm">
                                    <div className="bg-white rounded-md px-3 py-2 border border-line">
                                        <span className="font-medium text-ink">Google Authenticator</span>
                                    </div>
                                    <div className="bg-white rounded-md px-3 py-2 border border-line">
                                        <span className="font-medium text-ink">Microsoft Authenticator</span>
                                    </div>
                                    <div className="bg-white rounded-md px-3 py-2 border border-line">
                                        <span className="font-medium text-ink">Authy</span>
                                    </div>
                                    <div className="bg-white rounded-md px-3 py-2 border border-line">
                                        <span className="font-medium text-ink">FreeOTP</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Step 2: Scan QR Code */}
                    <div className="bg-white border border-line rounded-lg p-5">
                        <div className="flex items-start gap-3">
                            <div className="w-8 h-8 bg-brand text-white rounded-full flex items-center justify-center text-sm font-semibold shrink-0">
                                2
                            </div>
                            <div className="flex-1">
                                <h3 className="text-base font-semibold text-ink mb-3">
                                    {t('setup2FA.step2Title', 'Scan QR Code')}
                                </h3>

                                {/* QR Code */}
                                {qrCodeUrl ? (
                                    <div className="flex flex-col items-center mb-4">
                                        <div className="bg-white p-4 rounded-lg border border-line">
                                            <img
                                                src={qrCodeUrl}
                                                alt="QR Code"
                                                className="w-48 h-48"
                                            />
                                        </div>
                                        <p className="text-sm text-muted mt-2 text-center">
                                            {t('setup2FA.scanInstruction', 'Open your authenticator app and scan this code')}
                                        </p>
                                    </div>
                                ) : (
                                    <div className="flex justify-center items-center h-56">
                                        <RefreshCw className="w-8 h-8 animate-spin text-brand" aria-hidden="true" />
                                    </div>
                                )}

                                {/* Manual Entry */}
                                {secret && (
                                    <div className="mt-4">
                                        <p className="text-sm text-body mb-2">
                                            {t('setup2FA.manualEntry', "Can't scan? Enter this code manually:")}
                                        </p>
                                        <div className="flex items-center gap-2">
                                            <code className="flex-1 bg-subtle border border-line rounded-md px-3 py-2 text-sm font-mono text-ink break-all">
                                                {secret}
                                            </code>
                                            <button
                                                type="button"
                                                onClick={copySecret}
                                                className="p-2 rounded-md border border-line bg-white text-muted hover:text-ink hover:bg-subtle transition-colors"
                                                title={t('setup2FA.copySecret', 'Copy secret')}
                                            >
                                                {copiedSecret ? (
                                                    <CheckCircle className="w-5 h-5 text-green-700" />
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
                    <div className="bg-white border border-line rounded-lg p-5">
                        <div className="flex items-start gap-3">
                            <div className="w-8 h-8 bg-brand text-white rounded-full flex items-center justify-center text-sm font-semibold shrink-0">
                                3
                            </div>
                            <div className="flex-1">
                                <h3 className="text-base font-semibold text-ink mb-2">
                                    {t('setup2FA.step3Title', 'Enter Verification Code')}
                                </h3>
                                <p className="text-sm text-body mb-4">
                                    {t('setup2FA.step3Desc', 'Enter the 6-digit code shown in your authenticator app')}
                                </p>

                                {/* TOTP Input */}
                                <div className="mb-4">
                                    <OtpInput
                                        label={t('setup2FA.codeGroupLabel', 'Six digit verification code')}
                                        digits={verificationCode}
                                        onChange={handleCodeChange}
                                        onKeyDown={handleKeyDown}
                                        onPaste={handlePaste}
                                        inputRefs={inputRefs}
                                        disabled={isVerifying}
                                        accent="emerald"
                                    />
                                </div>

                                {error && (
                                    <div className="mb-4 rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800 flex items-start gap-2">
                                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                                        <span>{error}</span>
                                    </div>
                                )}

                                {/* Verify Button */}
                                <button
                                    type="button"
                                    onClick={() => handleVerify(verificationCode.join(''))}
                                    disabled={verificationCode.some(d => !d) || isVerifying}
                                    className={`w-full inline-flex items-center justify-center gap-2 rounded-full bg-brand text-white text-sm font-semibold px-5 py-3 transition-colors ${
                                        verificationCode.some(d => !d) || isVerifying
                                            ? 'opacity-50 cursor-not-allowed'
                                            : 'hover:bg-brand-dark'
                                    }`}
                                >
                                    {isVerifying ? (
                                        <span className="flex items-center justify-center gap-2">
                                            <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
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
                <div className="bg-subtle border border-line rounded-lg p-4">
                    <div className="flex items-start gap-3">
                        <CheckCircle className="w-5 h-5 text-brand shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="text-sm text-body">
                            <p className="font-semibold text-ink mb-1">
                                {t('setup2FA.securityTitle', 'Why Two-Factor Authentication?')}
                            </p>
                            <p className="text-sm text-body">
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
                            navigate('/business/login');
                        }}
                        className="text-sm font-medium text-brand hover:text-brand-dark hover:underline transition-colors"
                    >
                        {t('setup2FA.backToLogin', 'Back to login')}
                    </button>
                </div>
            </div>
            </div>
            <Footer />
        </div>
    );
}
