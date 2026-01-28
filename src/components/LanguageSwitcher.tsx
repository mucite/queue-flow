import { useTranslation } from 'react-i18next';

export default function LanguageSwitcher() {
    const { i18n } = useTranslation();

    const changeLanguage = (lng: string) => {
        i18n.changeLanguage(lng);
    };

    return (
        <div className="flex items-center gap-1 bg-white/80 backdrop-blur-sm rounded-lg p-1 shadow-md">
            <button
                onClick={() => changeLanguage('en')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                    i18n.language === 'en'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-gray-700 hover:bg-gray-100'
                }`}
            >
                EN
            </button>
            <button
                onClick={() => changeLanguage('am')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                    i18n.language === 'am'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-gray-700 hover:bg-gray-100'
                }`}
            >
                አማ
            </button>
        </div>
    );
}
