import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export default function PWAInstallPrompt() {
    const { t } = useTranslation();
    const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
    const [dismissed, setDismissed] = useState(false);
    const [showIOSInstructions, setShowIOSInstructions] = useState(false);

    // Check if user has previously dismissed the prompt
    useEffect(() => {
        const isDismissed = localStorage.getItem('pwa-install-dismissed');
        if (isDismissed === 'true') {
            setDismissed(true);
        }
    }, []);

    const handleInstall = async () => {
        const installed = await promptInstall();
        if (installed) {
            setDismissed(true);
        }
    };

    const handleDismiss = () => {
        setDismissed(true);
        localStorage.setItem('pwa-install-dismissed', 'true');
    };

    const handleShowIOSInstructions = () => {
        setShowIOSInstructions(true);
    };

    if (dismissed || isInstalled) {
        return null;
    }

    // iOS Install Instructions Modal
    if (showIOSInstructions) {
        return (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
                    <h3 className="text-xl font-bold text-gray-900 mb-4">{t('pwaInstall.iosTitle')}</h3>
                    <div className="space-y-4 text-sm text-gray-700">
                        <div className="flex items-start gap-3">
                            <div className="flex-shrink-0 w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 font-bold">
                                1
                            </div>
                            <div>
                                <p className="font-semibold">{t('pwaInstall.iosStep1Title')}</p>
                                <p className="text-gray-600">{t('pwaInstall.iosStep1Desc')}</p>
                            </div>
                        </div>
                        <div className="flex items-start gap-3">
                            <div className="flex-shrink-0 w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 font-bold">
                                2
                            </div>
                            <div>
                                <p className="font-semibold">{t('pwaInstall.iosStep2Title')}</p>
                                <p className="text-gray-600">{t('pwaInstall.iosStep2Desc')}</p>
                            </div>
                        </div>
                        <div className="flex items-start gap-3">
                            <div className="flex-shrink-0 w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 font-bold">
                                3
                            </div>
                            <div>
                                <p className="font-semibold">{t('pwaInstall.iosStep3Title')}</p>
                                <p className="text-gray-600">{t('pwaInstall.iosStep3Desc')}</p>
                            </div>
                        </div>
                    </div>
                    <button
                        onClick={() => {
                            setShowIOSInstructions(false);
                            handleDismiss();
                        }}
                        className="mt-6 w-full bg-emerald-600 text-white py-3 rounded-lg font-semibold hover:bg-emerald-700 transition"
                    >
                        {t('pwaInstall.gotIt')}
                    </button>
                </div>
            </div>
        );
    }

    // iOS Install Prompt
    if (isIOS && !isInstallable) {
        return (
            <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-2xl shadow-2xl p-4 z-40 animate-slide-up">
                <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 text-3xl">📱</div>
                    <div className="flex-1">
                        <h3 className="font-bold text-lg mb-1">{t('pwaInstall.title')}</h3>
                        <p className="text-sm text-emerald-100 mb-3">
                            {t('pwaInstall.quickAccess')}
                        </p>
                        <div className="flex gap-2">
                            <button
                                onClick={handleShowIOSInstructions}
                                className="flex-1 bg-white text-emerald-600 py-2 rounded-lg font-semibold text-sm hover:bg-emerald-50 transition"
                            >
                                {t('pwaInstall.showMeHow')}
                            </button>
                            <button
                                onClick={handleDismiss}
                                className="px-4 py-2 text-white hover:bg-emerald-800 rounded-lg font-semibold text-sm transition"
                            >
                                {t('pwaInstall.notNow')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Android/Desktop Install Prompt
    if (isInstallable) {
        return (
            <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-2xl shadow-2xl p-4 z-40 animate-slide-up">
                <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 text-3xl">📱</div>
                    <div className="flex-1">
                        <h3 className="font-bold text-lg mb-1">{t('pwaInstall.title')}</h3>
                        <p className="text-sm text-emerald-100 mb-3">
                            {t('pwaInstall.androidDesc')}
                        </p>
                        <div className="flex gap-2">
                            <button
                                onClick={handleInstall}
                                className="flex-1 bg-white text-emerald-600 py-2 rounded-lg font-semibold text-sm hover:bg-emerald-50 transition"
                            >
                                {t('pwaInstall.installApp')}
                            </button>
                            <button
                                onClick={handleDismiss}
                                className="px-4 py-2 text-white hover:bg-emerald-800 rounded-lg font-semibold text-sm transition"
                            >
                                {t('pwaInstall.notNow')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return null;
}
