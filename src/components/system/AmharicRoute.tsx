import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import type { ReactNode } from 'react';
import amTranslations from '../../locales/am.json';
import enTranslations from '../../locales/en.json';

/**
 * Renders a subtree in Amharic because the URL says so.
 *
 * This is a separate i18next instance rather than i18n.cloneInstance(), and the
 * difference is not cosmetic: a clone shares the already-constructed
 * LanguageDetector, so it writes the language back to localStorage on init no
 * matter what detection options the clone is given. Passing
 * `detection: { caches: [] }` to a clone looks like it should work and does
 * nothing — the visitor still ends up with 'am' saved.
 *
 * That mattered because these URLs are search landing pages. Someone reading
 * English who follows an /am result once should not find the entire app in
 * Amharic on every later visit. This instance has no detector at all, so it
 * cannot persist anything.
 *
 * Built once at module scope; it is stateless and shared across every /am route.
 */
const amharic = createInstance({
    lng: 'am',
    fallbackLng: 'am',
    supportedLngs: ['am'],
    resources: {
        am: { translation: amTranslations },
        // Kept as a last resort so a key missing from am.json renders English
        // rather than the raw key.
        en: { translation: enTranslations },
    },
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
    keySeparator: '.',
    nsSeparator: false,
});

// Deliberately NOT .use(initReactI18next): that registers an instance as
// react-i18next's global default, so this one would take over the English
// pages too — every route would render Amharic once an /am page had mounted.
// I18nextProvider passes this instance down by context, which is all the
// subtree needs.
void amharic.init();

export default function AmharicRoute({ children }: { children: ReactNode }) {
    return <I18nextProvider i18n={amharic}>{children}</I18nextProvider>;
}
