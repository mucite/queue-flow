import { useState, useEffect } from 'react';
import OtpInput from '../../components/ui/OtpInput';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Shield, AlertCircle, RefreshCw } from 'lucide-react';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { useTOTPInput } from '../../hooks/useTOTPInput';
import { getDefaultRoute } from '../../utils/auth';

export default function VerifyTOTP() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [error, setError] = useState('');
    const [isVerifying, setIsVerifying] = useState(false);

    // Get stored data from session
    const tempToken = sessionStorage.getItem('otp_temp_token');
    const phone = sessionStorage.getItem('otp_phone');
    const role = sessionStorage.getItem('otp_role');

    // Redirect if no temp token
    useEffect(() => {
        if (!tempToken || !phone) {
            navigate('/business/login');
        }
    }, [tempToken, phone, navigate]);

    const handleVerify = async (totpCode: string) => {
        if (totpCode.length !== 6) {
            setError(t('verifyTOTP.invalidCode', 'Please enter the complete 6-digit code'));
            return;
        }

        setIsVerifying(true);
        setError('');

        try {
            const res = await axiosInstance.post('/auth/verify-totp', {
                tempToken,
                code: totpCode,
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

            // Honor post-register next= if present (PROVIDER subscribe flow)
            const nextUrl = sessionStorage.getItem('auth_next_url');
            if (nextUrl && nextUrl.startsWith('/') && userRole === 'PROVIDER') {
                sessionStorage.removeItem('auth_next_url');
                navigate(nextUrl);
                return;
            }
            navigate(getDefaultRoute(userRole));
        } catch (err: unknown) {
            const message = (axios.isAxiosError(err) ? err.response?.data?.message : undefined) || t('verifyTOTP.verificationFailed', 'Invalid authentication code');
            setError(message);
            setIsVerifying(false);

            // Clear TOTP inputs on error
            reset();
        }
    };

    // Use the TOTP input hook
    const {
        code: totp,
        inputRefs,
        handleChange: handleTotpChange,
        handleKeyDown,
        handlePaste,
        reset
    } = useTOTPInput({
        length: 6,
        autoSubmit: true,
        onComplete: handleVerify,
        autoFocusFirst: true
    });

    const maskedPhone = phone ? phone.slice(0, 3) + '****' + phone.slice(-2) : '';

    return (
        <div className="min-h-screen bg-subtle flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-md w-full bg-white border border-line rounded-lg p-6 sm:p-8">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="flex justify-center mb-4">
                        <div className="w-12 h-12 bg-emerald-50 rounded-full flex items-center justify-center">
                            <Shield className="w-6 h-6 text-brand" strokeWidth={2} aria-hidden="true" />
                        </div>
                    </div>
                    <h2 className="text-2xl sm:text-3xl text-ink mb-2">
                        {t('verifyTOTP.title', 'Two-Factor Authentication')}
                    </h2>
                    <p className="text-body">
                        {t('verifyTOTP.instructionMessage', 'Enter the 6-digit code from your authenticator app')} · <span className="font-medium text-ink tabular-nums">{maskedPhone}</span>
                    </p>
                </div>

                {/* TOTP Input */}
                <div className="mb-6">
                    <OtpInput
                        label={t('verifyTOTP.codeGroupLabel', 'Six digit verification code')}
                        digits={totp}
                        onChange={handleTotpChange}
                        onKeyDown={handleKeyDown}
                        onPaste={handlePaste}
                        inputRefs={inputRefs}
                        disabled={isVerifying}
                        accent="emerald"
                    />
                </div>

                {/* Error Message */}
                {error && (
                    <div className="mb-6 rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{error}</span>
                    </div>
                )}

                {/* Verify Button */}
                <button
                    type="button"
                    onClick={() => handleVerify(totp.join(''))}
                    disabled={totp.some(d => !d) || isVerifying}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-full bg-brand text-white text-sm font-semibold px-5 py-3 transition-colors mb-6 ${
                        totp.some(d => !d) || isVerifying
                            ? 'opacity-50 cursor-not-allowed'
                            : 'hover:bg-brand-dark'
                    }`}
                >
                    {isVerifying ? (
                        <span className="flex items-center justify-center gap-2">
                            <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                            {t('verifyTOTP.verifying', 'Verifying...')}
                        </span>
                    ) : (
                        t('verifyTOTP.verify', 'Sign in')
                    )}
                </button>

                <p className="mb-6 text-center text-sm text-muted">
                    {t('verifyTOTP.contactAdmin', 'Lost your authenticator? Ask an admin to reset 2FA.')}
                </p>

                {/* Back Link */}
                <div className="text-center">
                    <button
                        type="button"
                        onClick={() => {
                            sessionStorage.clear();
                            navigate('/business/login');
                        }}
                        className="text-sm font-medium text-brand hover:text-brand-dark hover:underline transition-colors"
                    >
                        {t('verifyTOTP.backToLogin', 'Back to login')}
                    </button>
                </div>
            </div>
            </div>
            <Footer />
        </div>
    );
}
