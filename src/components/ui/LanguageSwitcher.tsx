import { useTranslation } from 'react-i18next';

export default function LanguageSwitcher() {
    const { i18n } = useTranslation();

    const changeLanguage = (lng: string) => {
        i18n.changeLanguage(lng);
    };

    return (
        <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5 shadow-sm">
            <button
                onClick={() => changeLanguage('en')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-all ${
                    i18n.language === 'en'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-gray-600 hover:bg-gray-200'
                }`}
            >
                EN
            </button>
            <button
                onClick={() => changeLanguage('am')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-all ${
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
