import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Shield, Download, Printer, Copy, CheckCircle, AlertTriangle } from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';

export default function BackupCodes() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const [copied, setCopied] = useState(false);
    const [acknowledged, setAcknowledged] = useState(false);

    // Get backup codes from location state (passed from SetupAuthenticator)
    const backupCodes = location.state?.backupCodes as string[] | undefined;
    const role = location.state?.role as string | undefined;

    useEffect(() => {
        // Redirect if no backup codes
        if (!backupCodes || backupCodes.length === 0) {
            navigate('/admin/login');
        }
    }, [backupCodes, navigate]);

    const handleDownload = () => {
        const text = `ተራ - Tera Backup Codes\n\nThese codes can be used to access your account if you lose your authenticator app.\nEach code can only be used once.\n\nKEEP THESE CODES SAFE AND SECURE!\n\n${backupCodes?.map((code, i) => `${i + 1}. ${code}`).join('\n')}\n\nGenerated: ${new Date().toLocaleString()}`;

        const blob = new Blob([text], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `tera-backup-codes-${Date.now()}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handlePrint = () => {
        const printWindow = window.open('', '', 'height=600,width=800');
        if (printWindow) {
            printWindow.document.write(`
                <html>
                <head>
                    <title>ተራ - Tera Backup Codes</title>
                    <style>
                        body {
                            font-family: Arial, sans-serif;
                            padding: 40px;
                            max-width: 600px;
                            margin: 0 auto;
                        }
                        h1 {
                            color: #059669;
                            border-bottom: 3px solid #059669;
                            padding-bottom: 10px;
                        }
                        .warning {
                            background: #fef3c7;
                            border: 2px solid #f59e0b;
                            padding: 15px;
                            margin: 20px 0;
                            border-radius: 8px;
                        }
                        .codes {
                            background: #f3f4f6;
                            padding: 20px;
                            margin: 20px 0;
                            border-radius: 8px;
                            font-family: monospace;
                            font-size: 16px;
                        }
                        .code-item {
                            margin: 10px 0;
                            padding: 8px;
                            background: white;
                            border-radius: 4px;
                        }
                        .footer {
                            margin-top: 40px;
                            padding-top: 20px;
                            border-top: 1px solid #ddd;
                            font-size: 12px;
                            color: #666;
                        }
                    </style>
                </head>
                <body>
                    <h1>ተራ - Tera Backup Codes</h1>
                    <div class="warning">
                        <strong>⚠️ IMPORTANT:</strong><br>
                        • Each code can only be used once<br>
                        • Keep these codes safe and secure<br>
                        • Do not share these codes with anyone<br>
                        • Store in a secure location (safe, password manager)
                    </div>
                    <div class="codes">
                        ${backupCodes?.map((code, i) => `<div class="code-item">${i + 1}. <strong>${code}</strong></div>`).join('')}
                    </div>
                    <div class="footer">
                        Generated: ${new Date().toLocaleString()}<br>
                        ተራ - Tera Queue Management System
                    </div>
                </body>
                </html>
            `);
            printWindow.document.close();
            printWindow.print();
        }
    };

    const handleCopyAll = () => {
        const text = backupCodes?.join('\n') || '';
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleContinue = () => {
        if (!acknowledged) return;

        // Clear location state to prevent reuse
        navigate('/admin/login', { replace: true });
    };

    if (!backupCodes) {
        return null;
    }

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-2xl w-full bg-white p-10 rounded-2xl shadow-xl border border-gray-100">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="flex justify-center mb-4">
                        <div className="w-16 h-16 bg-gradient-to-br from-amber-600 to-amber-500 rounded-2xl flex items-center justify-center shadow-lg">
                            <Shield className="w-10 h-10 text-white" />
                        </div>
                    </div>
                    <h2 className="text-3xl font-extrabold text-gray-900 mb-2">
                        {t('backupCodes.title', 'Save Your Backup Codes')}
                    </h2>
                    <p className="text-gray-500 text-sm">
                        {t('backupCodes.subtitle', 'Use these codes to recover access if you lose your authenticator')}
                    </p>
                </div>

                {/* Critical Warning */}
                <div className="mb-6 bg-amber-50 border-2 border-amber-300 rounded-xl p-5">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-amber-900">
                            <p className="font-bold mb-2">
                                {t('backupCodes.warning', '⚠️ CRITICAL: Save These Codes Now!')}
                            </p>
                            <ul className="space-y-1 text-xs text-amber-800">
                                <li>• {t('backupCodes.rule1', 'Each code can only be used ONCE')}</li>
                                <li>• {t('backupCodes.rule2', 'You will NOT see these codes again')}</li>
                                <li>• {t('backupCodes.rule3', 'Keep them in a secure location')}</li>
                                <li>• {t('backupCodes.rule4', 'Do NOT share with anyone')}</li>
                            </ul>
                        </div>
                    </div>
                </div>

                {/* Backup Codes Display */}
                <div className="mb-6 bg-gray-50 border-2 border-gray-200 rounded-xl p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-gray-900">
                            {t('backupCodes.codesTitle', 'Your Backup Codes')} ({backupCodes.length})
                        </h3>
                        <button
                            type="button"
                            onClick={handleCopyAll}
                            className="text-sm text-emerald-600 hover:text-emerald-700 font-semibold inline-flex items-center gap-2 transition"
                        >
                            {copied ? (
                                <>
                                    <CheckCircle className="w-4 h-4" />
                                    {t('backupCodes.copied', 'Copied!')}
                                </>
                            ) : (
                                <>
                                    <Copy className="w-4 h-4" />
                                    {t('backupCodes.copyAll', 'Copy All')}
                                </>
                            )}
                        </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        {backupCodes.map((code, index) => (
                            <div
                                key={index}
                                className="bg-white border border-gray-300 rounded-lg px-4 py-3 font-mono text-center"
                            >
                                <span className="text-xs text-gray-500 mr-2">{index + 1}.</span>
                                <span className="text-lg font-bold text-gray-900">{code}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                    <button
                        type="button"
                        onClick={handleDownload}
                        className="flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition shadow-md"
                    >
                        <Download className="w-5 h-5" />
                        {t('backupCodes.download', 'Download')}
                    </button>
                    <button
                        type="button"
                        onClick={handlePrint}
                        className="flex items-center justify-center gap-2 px-4 py-3 bg-gray-600 text-white rounded-xl font-semibold hover:bg-gray-700 transition shadow-md"
                    >
                        <Printer className="w-5 h-5" />
                        {t('backupCodes.print', 'Print')}
                    </button>
                </div>

                {/* Acknowledgment Checkbox */}
                <div className="mb-6 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                    <label className="flex items-start gap-3 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={acknowledged}
                            onChange={(e) => setAcknowledged(e.target.checked)}
                            className="mt-1 w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                        />
                        <span className="text-sm text-emerald-900">
                            <strong>{t('backupCodes.acknowledge', 'I have saved these backup codes')}</strong> {' '}
                            {t('backupCodes.acknowledgeDetail', 'and understand I will not see them again. I have stored them in a secure location.')}
                        </span>
                    </label>
                </div>

                {/* Continue Button */}
                <button
                    type="button"
                    onClick={handleContinue}
                    disabled={!acknowledged}
                    className={`w-full p-4 rounded-xl font-bold shadow-lg transition-all ${
                        acknowledged
                            ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 shadow-emerald-200 active:scale-[0.98]'
                            : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    }`}
                >
                    {t('backupCodes.continue', 'Continue to Dashboard')}
                </button>

                {/* Help Text */}
                <div className="mt-6 text-center text-xs text-gray-500">
                    <p>
                        {t('backupCodes.helpText', 'Lost your codes? Contact your administrator for account recovery.')}
                    </p>
                </div>
            </div>
            </div>
            <Footer />
        </div>
    );
}
