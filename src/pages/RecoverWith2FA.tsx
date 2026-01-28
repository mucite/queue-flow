import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Shield, AlertCircle, RefreshCw, Lock } from 'lucide-react';
import axiosInstance from '../api/axios';
import Header from '../components/Header';
import Footer from '../components/Footer';

export default function RecoverWith2FA() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [backupCode, setBackupCode] = useState('');
    const [error, setError] = useState('');
    const [isVerifying, setIsVerifying] = useState(false);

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
    }, [tempToken, phone, navigate]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!backupCode.trim()) {
            setError(t('recovery.enterCode', 'Please enter a backup code'));
            return;
        }

        setIsVerifying(true);
        setError('');

        try {
            const res = await axiosInstance.post('/auth/use-backup-code', {
                tempToken,
                backupCode: backupCode.trim().toUpperCase(),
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

            // Show warning about remaining codes
            const remaining = res.data.remainingBackupCodes;

            // Redirect based on role
            if (userRole === 'ADMIN') {
                navigate('/admin', {
                    state: {
                        warning: `Account recovered. ${remaining} backup codes remaining. Please setup a new authenticator app immediately.`
                    }
                });
            } else if (userRole === 'STAFF') {
                navigate('/staff', {
                    state: {
                        warning: `Account recovered. ${remaining} backup codes remaining.`
                    }
                });
            } else if (userRole === 'PROVIDER') {
                navigate('/provider', {
                    state: {
                        warning: `Account recovered. ${remaining} backup codes remaining.`
                    }
                });
            } else {
                navigate('/');
            }
        } catch (err: any) {
            const message = err.response?.data?.message || t('recovery.invalidCode', 'Invalid backup code');
            setError(message);
            setIsVerifying(false);
            setBackupCode('');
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
                        <div className="w-16 h-16 bg-gradient-to-br from-amber-600 to-amber-500 rounded-2xl flex items-center justify-center shadow-lg">
                            <Lock className="w-10 h-10 text-white" />
                        </div>
                    </div>
                    <h2 className="text-3xl font-extrabold text-gray-900 mb-2">
                        {t('recovery.title', 'Account Recovery')}
                    </h2>
                    <p className="text-gray-500 text-sm">
                        {t('recovery.subtitle', 'Account')} <span className="font-bold text-amber-600">{maskedPhone}</span>
                    </p>
                </div>

                {/* Info */}
                <div className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                        <Shield className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" strokeWidth={2.5} />
                        <div className="text-sm text-amber-900">
                            <p className="font-semibold mb-1">
                                {t('recovery.infoTitle', 'Lost Access to Authenticator?')}
                            </p>
                            <p className="text-xs text-amber-800">
                                {t('recovery.infoMessage', 'Enter one of your backup codes to regain access. Each code can only be used once.')}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label htmlFor="backupCode" className="block text-sm font-semibold text-gray-700 mb-2">
                            {t('recovery.codeLabel', 'Backup Code')}
                        </label>
                        <input
                            id="backupCode"
                            type="text"
                            value={backupCode}
                            onChange={(e) => setBackupCode(e.target.value.toUpperCase())}
                            placeholder={t('recovery.codePlaceholder', 'A1B2C3D4')}
                            className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none transition-all font-mono text-center text-lg uppercase"
                            disabled={isVerifying}
                            maxLength={8}
                            required
                        />
                        <p className="text-xs text-gray-500 mt-2 text-center">
                            {t('recovery.codeHint', 'Enter the 8-character code from your saved backup codes')}
                        </p>
                    </div>

                    {/* Error Message */}
                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-start gap-2">
                            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Submit Button */}
                    <button
                        type="submit"
                        disabled={!backupCode.trim() || isVerifying}
                        className={`w-full p-4 rounded-xl font-bold shadow-lg transition-all ${
                            !backupCode.trim() || isVerifying
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-gradient-to-r from-amber-600 to-amber-500 text-white hover:from-amber-700 hover:to-amber-600 shadow-amber-200 active:scale-[0.98]'
                        }`}
                    >
                        {isVerifying ? (
                            <span className="flex items-center justify-center gap-2">
                                <RefreshCw className="w-5 h-5 animate-spin" />
                                {t('recovery.verifying', 'Verifying...')}
                            </span>
                        ) : (
                            t('recovery.recover', 'Recover Account')
                        )}
                    </button>
                </form>

                {/* Warning */}
                <div className="mt-6 bg-red-50 border border-red-200 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-red-900">
                            <p className="font-semibold mb-1">
                                {t('recovery.warningTitle', 'Important')}
                            </p>
                            <p className="text-xs text-red-800">
                                {t('recovery.warningMessage', 'After recovery, you will have a limited session. Please setup a new authenticator app immediately.')}
                            </p>
                        </div>
                    </div>
                </div>

                {/* No Codes? */}
                <div className="mt-8 text-center pt-6 border-t border-gray-100">
                    <p className="text-sm text-gray-600 mb-2">
                        {t('recovery.noCodes', "Don't have your backup codes?")}
                    </p>
                    <p className="text-xs text-gray-500">
                        {t('recovery.contactAdmin', 'Contact your administrator for manual account recovery')}
                    </p>
                </div>

                {/* Back Link */}
                <div className="mt-6 text-center">
                    <button
                        type="button"
                        onClick={() => {
                            navigate('/verify-totp');
                        }}
                        className="text-sm text-gray-600 hover:text-amber-600 underline transition"
                    >
                        {t('recovery.backToVerify', '← Back to Authenticator Code')}
                    </button>
                </div>
            </div>
            </div>
            <Footer />
        </div>
    );
}
