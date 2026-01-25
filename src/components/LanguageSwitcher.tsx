import { useTranslation } from 'react-i18next';

export default function LanguageSwitcher() {
    const { i18n } = useTranslation();

    const changeLanguage = (lng: string) => {
        i18n.changeLanguage(lng);
    };

    return (
        <div className="flex items-center gap-1 bg-white/10 backdrop-blur-sm rounded-lg p-0.5">
            <button
                onClick={() => changeLanguage('en')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                    i18n.language === 'en'
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-white hover:bg-white/20'
                }`}
            >
                EN
            </button>
            <button
                onClick={() => changeLanguage('am')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                    i18n.language === 'am'
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-white hover:bg-white/20'
                }`}
            >
                አማ
            </button>
        </div>
    );
}
