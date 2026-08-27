import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';
import { Smartphone } from 'lucide-react';
import IconBadge from '../ui/IconBadge';

interface OTPVerificationModalProps {
    phone: string;
    onVerificationSuccess: () => void;
    onClose: () => void;
}

export default function OTPVerificationModal({ phone, onVerificationSuccess, onClose }: OTPVerificationModalProps) {
    const { t, i18n } = useTranslation();
    const [step, setStep] = useState<'request' | 'verify'>('request');
    const [otp, setOtp] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [countdown, setCountdown] = useState(0);

    const requestOTP = async () => {
        setError('');
        setSuccess('');
        setLoading(true);

        try {
            await axiosInstance.post('/auth/request-otp', { phone, lang: i18n.language });
            setSuccess(t('otp.otpSent', 'Verification code sent to your phone'));
            setStep('verify');

            // Start 60-second countdown for resend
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

    const verifyOTP = async () => {
        if (otp.length !== 6) {
            setError(t('otp.invalidLength', 'Verification code must be 6 digits'));
            return;
        }

        setError('');
        setLoading(true);

        try {
            await axiosInstance.post('/auth/verify-otp', { phone, otp });
            setSuccess(t('otp.verificationSuccess', 'Phone verified successfully!'));

            // Wait 1 second to show success message, then call success handler
            setTimeout(() => {
                onVerificationSuccess();
            }, 1000);
        } catch (err: any) {
            setError(err.response?.data?.message || t('otp.verifyError', 'Invalid or expired verification code'));
        } finally {
            setLoading(false);
        }
    };

    const handleOtpChange = (value: string) => {
        // Only allow digits, max 6 characters
        const digits = value.replace(/\D/g, '').slice(0, 6);
        setOtp(digits);
    };

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="fixed inset-0 bg-black/50" />
            <div className="flex min-h-full items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 relative animate-fadeIn">
                {/* Close button */}
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
                    aria-label="Close"
                >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>

                {/* Header */}
                <div className="text-center mb-6">
                    <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <IconBadge icon={Smartphone} tone="emerald" size="md" />
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900">
                        {t('otp.title', 'Verify Your Phone')}
                    </h3>
                    <p className="text-gray-600 mt-2">
                        {t('otp.subtitle', 'We need to verify your phone number before you can book')}
                    </p>
                </div>

                {/* Phone number display */}
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-4 mb-6 text-center border-2 border-blue-100">
                    <p className="text-xs font-semibold text-blue-600 uppercase tracking-wider mb-1">
                        {t('otp.phoneLabel', 'Phone Number')}
                    </p>
                    <p className="text-2xl font-bold text-gray-900 tracking-wide">
                        {phone || t('otp.noPhone', 'No phone number found')}
                    </p>
                </div>

                {/* Error message */}
                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4 text-sm">
                        {error}
                    </div>
                )}

                {/* Success message */}
                {success && (
                    <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg mb-4 text-sm">
                        {success}
                    </div>
                )}

                {step === 'request' ? (
                    // Step 1: Request OTP
                    <div className="space-y-4">
                        <p className="text-sm text-gray-600 text-center">
                            {t('otp.requestMessage', 'Click the button below to receive a 6-digit verification code via SMS')}
                        </p>
                        <button
                            onClick={requestOTP}
                            disabled={loading}
                            className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                        >
                            {loading ? t('otp.sending', 'Sending...') : t('otp.sendCode', 'Send Verification Code')}
                        </button>
                    </div>
                ) : (
                    // Step 2: Verify OTP
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                {t('otp.enterCode', 'Enter 6-digit code')}
                            </label>
                            <input
                                type="text"
                                inputMode="numeric"
                                value={otp}
                                onChange={(e) => handleOtpChange(e.target.value)}
                                placeholder="000000"
                                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none text-center text-2xl font-bold tracking-widest"
                                maxLength={6}
                                autoFocus
                            />
                        </div>

                        <button
                            onClick={verifyOTP}
                            disabled={loading || otp.length !== 6}
                            className="w-full bg-green-600 text-white py-3 rounded-xl font-bold hover:bg-green-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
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
                                    onClick={requestOTP}
                                    disabled={loading}
                                    className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                                >
                                    {t('otp.resendCode', 'Resend Code')}
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* Info note */}
                <div className="mt-6 p-3 bg-blue-50 rounded-lg">
                    <p className="text-xs text-blue-800">
                        <span className="font-bold">{t('otp.note', 'Note:')}</span>{' '}
                        {t('otp.noteMessage', 'This is a one-time verification. You won\'t need to do this again for future bookings.')}
                    </p>
                </div>
            </div>
            </div>
        </div>
    );
}
