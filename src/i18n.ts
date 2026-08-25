import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import HttpBackend from 'i18next-http-backend';
import enTranslations from './locales/en.json';
import amTranslations from './locales/am.json';

// Use relative path in development (goes through Vite proxy)
// Use full URL in production (set via env var)
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '';

// Use HTTP backend with static fallback
const useHttpBackend = false; // Set to true once backend is confirmed working

i18n
  .use(HttpBackend)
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
    // Static resources as fallback (will be used if useHttpBackend is false)
    resources: useHttpBackend ? undefined : {
      en: { translation: enTranslations },
      am: { translation: amTranslations }
    },
    backend: useHttpBackend ? {
      loadPath: `${apiBaseUrl}/api/locales/{{lng}}`,
      crossDomain: false,
      requestOptions: {
        mode: 'cors',
        cache: 'default',
      },
    } : undefined,
    react: {
      useSuspense: false, // Disable suspense with static resources
    },
    supportedLngs: ['en', 'am'],
    load: 'currentOnly',
    keySeparator: '.',
    nsSeparator: false,
  });

export default i18n;
