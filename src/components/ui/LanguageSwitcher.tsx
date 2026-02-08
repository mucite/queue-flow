import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export default function LanguageSwitcher() {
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

            console.log(`Language changed to: ${lng}`);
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
            >
                አማ
            </button>
        </div>
    );
}
