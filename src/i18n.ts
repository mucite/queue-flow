import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import enTranslations from './locales/en.json';
import amTranslations from './locales/am.json';

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    // No explicit `lng` — the LanguageDetector reads the user's saved choice.
    // With no saved choice, detection yields nothing and fallbackLng applies,
    // so English is the default for first-time visitors.
    fallbackLng: 'en',
    debug: false,
    interpolation: {
      escapeValue: false
    },
    detection: {
      order: ['localStorage'],
      caches: ['localStorage']
    },
    resources: {
      en: { translation: enTranslations },
      am: { translation: amTranslations }
    },
    react: {
      useSuspense: false, // Resources are bundled, nothing to wait for
    },
    supportedLngs: ['en', 'am'],
    load: 'currentOnly',
    keySeparator: '.',
    nsSeparator: false,
  });

export default i18n;
