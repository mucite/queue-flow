import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';

interface LanguageSwitcherProps {
    variant?: 'compact' | 'expanded' | 'mobile';
}

export default function LanguageSwitcher({ variant = 'compact' }: LanguageSwitcherProps) {
    const { i18n } = useTranslation();
    const [isChanging, setIsChanging] = useState(false);

    const changeLanguage = async (lng: string) => {
        if (i18n.language === lng || isChanging) return;

        try {
            setIsChanging(true);
            await i18n.changeLanguage(lng);

            // Force reload of translation resources if needed
            if (!i18n.hasResourceBundle(lng, 'translation')) {
                await i18n.loadLanguages(lng);
            }
        } catch (error) {
            console.error('Failed to change language:', error);
            // Fallback: reload page to force fresh language load
            if (confirm('Language change failed. Reload page?')) {
                window.location.reload();
            }
        } finally {
            setIsChanging(false);
        }
    };

    // Compact version - for desktop and navbar
    if (variant === 'compact') {
        return (
            <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5 shadow-sm">
                <button
                    onClick={() => changeLanguage('en')}
                    disabled={isChanging}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-all disabled:opacity-50 ${
                        i18n.language === 'en'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'text-gray-600 hover:bg-gray-200'
                    }`}
                    title="Switch to English"
                >
                    EN
                </button>
                <button
                    onClick={() => changeLanguage('am')}
                    disabled={isChanging}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-all disabled:opacity-50 ${
                        i18n.language === 'am'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'text-gray-600 hover:bg-gray-200'
                    }`}
                    title="ወደ አማርኛ ተለወጡ"
                >
                    አማ
                </button>
            </div>
        );
    }

    // Expanded version - for mobile and menu sections
    return (
        <div className="space-y-2">
            <button
                onClick={() => changeLanguage('en')}
                disabled={isChanging}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-all disabled:opacity-50 ${
                    i18n.language === 'en'
                        ? 'bg-emerald-50 text-emerald-700 border-2 border-emerald-600 shadow-sm'
                        : 'bg-gray-50 text-gray-700 border-2 border-transparent hover:border-emerald-200 hover:bg-gray-100'
                }`}
                title="Switch to English"
            >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-lg flex-shrink-0 ${
                    i18n.language === 'en'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-gray-200 text-gray-600'
                }`}>
                    🇺🇸
                </div>
                <div className="flex-1 text-left">
                    <div className="font-semibold">English</div>
                    <div className="text-xs opacity-75">English</div>
                </div>
                {i18n.language === 'en' && (
                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center flex-shrink-0">
                        <Check className="w-3 h-3" aria-hidden="true" />
                    </span>
                )}
            </button>

            <button
                onClick={() => changeLanguage('am')}
                disabled={isChanging}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-all disabled:opacity-50 ${
                    i18n.language === 'am'
                        ? 'bg-emerald-50 text-emerald-700 border-2 border-emerald-600 shadow-sm'
                        : 'bg-gray-50 text-gray-700 border-2 border-transparent hover:border-emerald-200 hover:bg-gray-100'
                }`}
                title="ወደ አማርኛ ተለወጡ"
            >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-lg flex-shrink-0 ${
                    i18n.language === 'am'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-gray-200 text-gray-600'
                }`}>
                    🇪🇹
                </div>
                <div className="flex-1 text-left">
                    <div className="font-semibold">አማርኛ</div>
                    <div className="text-xs opacity-75">Amharic</div>
                </div>
                {i18n.language === 'am' && (
                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center flex-shrink-0">
                        <Check className="w-3 h-3" aria-hidden="true" />
                    </span>
                )}
            </button>
        </div>
    );
}
