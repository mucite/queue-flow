import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { X, RefreshCw } from 'lucide-react';

export default function PWAInstallPrompt() {
    const { t } = useTranslation();
    const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
    const [dismissed, setDismissed] = useState(() => {
        // Initialize from localStorage - check if dismissed within last 7 days
        const dismissTime = localStorage.getItem('pwa-install-dismissed-time');
        if (dismissTime) {
            const timeSinceDismiss = Date.now() - parseInt(dismissTime);
            const weekInMs = 7 * 24 * 60 * 60 * 1000; // 7 days
            if (timeSinceDismiss < weekInMs) {
                return true;
            } else {
                // Reset after 7 days
                localStorage.removeItem('pwa-install-dismissed-time');
                return false;
            }
        }
        return false;
    });
    const [showIOSInstructions, setShowIOSInstructions] = useState(false);
    const [showReset, setShowReset] = useState(false);

    // Development: Check for dev override in window object
    useEffect(() => {
        if ((window as any).__FORCE_PWA_PROMPT__ === true) {
            setDismissed(false);
            console.log('[PWA] Dev override: forcing prompt to show');
        }
    }, []);

    // Debug: log PWA state changes with more detail
    useEffect(() => {
        console.log('[PWA Install UI] State:', {
            isInstallable,
            isInstalled,
            isIOS,
            dismissed,
            shouldShowAndroid: isInstallable && !dismissed,
            shouldShowIOS: isIOS && !isInstallable && !dismissed
        });
    }, [isInstallable, isInstalled, isIOS, dismissed]);

    const handleInstall = async () => {
        const installed = await promptInstall();
        if (installed) {
            setDismissed(true);
            localStorage.setItem('pwa-install-dismissed-time', Date.now().toString());
            console.log('[PWA] Install successful');
        }
    };

    const handleDismiss = (e?: React.MouseEvent) => {
        console.log('[PWA] handleDismiss called');
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        const now = Date.now();
        localStorage.setItem('pwa-install-dismissed-time', now.toString());
        setDismissed(true);
        console.log('[PWA] Banner dismissed - will re-show after 7 days', { dismissed: true, time: now });
    };

    const handleShowIOSInstructions = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setShowIOSInstructions(true);
    };

    const handleResetPrompt = () => {
        localStorage.removeItem('pwa-install-dismissed-time');
        setDismissed(false);
        setShowReset(false);
        console.log('[PWA] Prompt reset - banner will show again');
    };

    if (isInstalled) {
        return null;
    }

    // iOS Install Instructions Modal
    if (showIOSInstructions) {
        return (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-xl font-bold text-gray-900">{t('pwaInstall.iosTitle')}</h3>
                        <button
                            type="button"
                            onClick={() => setShowIOSInstructions(false)}
                            className="text-gray-500 hover:text-gray-700"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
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
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setShowIOSInstructions(false);
                            handleDismiss();
                        }}
                        className="mt-6 w-full bg-emerald-600 text-white py-3 rounded-lg font-semibold hover:bg-emerald-700 transition active:bg-emerald-800 touch-manipulation min-h-[44px]"
                    >
                        {t('pwaInstall.gotIt')}
                    </button>
                </div>
            </div>
        );
    }

    // iOS Install Prompt
    if (isIOS && !isInstallable && !dismissed) {
        return (
            <div
                className="fixed left-4 right-4 md:left-auto md:right-4 md:max-w-md bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-2xl shadow-2xl p-4 z-50 animate-slide-up"
                style={{
                    bottom: 'max(1rem, env(safe-area-inset-bottom))',
                    marginBottom: '0'
                }}
            >
                <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 text-3xl">📱</div>
                    <div className="flex-1">
                        <h3 className="font-bold text-lg mb-1">{t('pwaInstall.title')}</h3>
                        <p className="text-sm text-emerald-100 mb-3">
                            {t('pwaInstall.quickAccess')}
                        </p>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={handleShowIOSInstructions}
                                className="flex-1 bg-white text-emerald-600 py-2 px-4 rounded-lg font-semibold text-sm hover:bg-emerald-50 transition active:bg-emerald-100 touch-manipulation min-h-[44px]"
                            >
                                {t('pwaInstall.showMeHow')}
                            </button>
                            <button
                                type="button"
                                onClick={handleDismiss}
                                className="px-4 py-2 text-white hover:bg-emerald-800 rounded-lg font-semibold text-sm transition active:bg-emerald-900 touch-manipulation min-h-[44px]"
                            >
                                {t('pwaInstall.notNow')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Android/Desktop Install Prompt - Mobile Priority
    if (isInstallable && !dismissed) {
        return (
            <div
                className="fixed left-4 right-4 md:left-auto md:right-4 md:bottom-6 md:max-w-md bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-2xl shadow-2xl p-4 z-50 animate-slide-up will-change-transform"
                style={{
                    bottom: 'max(1rem, env(safe-area-inset-bottom))',
                    marginBottom: '0'
                }}
            >
                <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 text-3xl">📱</div>
                    <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-base sm:text-lg mb-1">{t('pwaInstall.title')}</h3>
                        <p className="text-xs sm:text-sm text-emerald-100 mb-3 leading-snug">
                            {t('pwaInstall.androidDesc')}
                        </p>
                        <div className="flex gap-2 flex-wrap">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleInstall();
                                }}
                                className="flex-1 min-w-[100px] bg-white text-emerald-600 py-2 px-3 rounded-lg font-semibold text-xs sm:text-sm hover:bg-emerald-50 active:scale-95 transition touch-manipulation min-h-[44px]"
                            >
                                {t('pwaInstall.installApp')}
                            </button>
                            <button
                                type="button"
                                onClick={handleDismiss}
                                className="px-3 py-2 text-white hover:bg-emerald-800 rounded-lg font-semibold text-xs sm:text-sm transition active:bg-emerald-900 touch-manipulation min-h-[44px]"
                            >
                                {t('pwaInstall.notNow')}
                            </button>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={handleDismiss}
                        className="text-white hover:bg-emerald-800 rounded p-1 transition flex-shrink-0 mt-1"
                        aria-label="Close"
                    >
                        <X className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                </div>
            </div>
        );
    }

    // Reset button (for development/testing) - only show if localStorage has dismiss set and app is installable
    if (!isInstallable && dismissed && !isInstalled && !showReset) {
        return (
            <button
                type="button"
                onClick={() => setShowReset(true)}
                onContextMenu={(e) => {
                    e.preventDefault();
                    handleResetPrompt();
                }}
                className="fixed bottom-20 right-4 p-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-full text-xs z-40 transition"
                title="Right-click to reset PWA prompt"
            >
                <RefreshCw className="w-4 h-4" />
            </button>
        );
    }

    // Reset confirmation
    if (showReset) {
        return (
            <div className="fixed bottom-20 right-4 bg-white border border-gray-200 rounded-lg shadow-lg p-3 z-50 text-sm">
                <p className="text-gray-700 mb-2">Reset PWA prompt?</p>
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={handleResetPrompt}
                        className="px-2 py-1 bg-emerald-600 text-white rounded text-xs font-semibold hover:bg-emerald-700"
                    >
                        Yes
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowReset(false)}
                        className="px-2 py-1 bg-gray-200 text-gray-700 rounded text-xs font-semibold hover:bg-gray-300"
                    >
                        No
                    </button>
                </div>
            </div>
        );
    }

    return null;
}
