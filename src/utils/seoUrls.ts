export const ORIGIN = 'https://teraye.com';

export const SUPPORTED_LOCALES = ['en', 'am'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

/**
 * Amharic lives under /am. English keeps the bare paths it has always had, so
 * nothing that already ranks moves.
 */
export const AM_PREFIX = '/am';

/** Trailing slashes make two URLs out of one page, so only "/" keeps one. */
const normalize = (pathname: string) => {
    if (!pathname || pathname === '/') return '/';
    return pathname.replace(/\/+$/, '') || '/';
};

export const canonicalFor = (pathname: string) => `${ORIGIN}${normalize(pathname)}`;

export const localeOf = (pathname: string): Locale =>
    normalize(pathname) === AM_PREFIX || normalize(pathname).startsWith(`${AM_PREFIX}/`) ? 'am' : 'en';

/** The English path underlying any route, Amharic or not. */
export const basePathOf = (pathname: string) => {
    const p = normalize(pathname);
    if (p === AM_PREFIX) return '/';
    if (p.startsWith(`${AM_PREFIX}/`)) return p.slice(AM_PREFIX.length) || '/';
    return p;
};

export const pathForLocale = (pathname: string, locale: Locale) => {
    const base = basePathOf(pathname);
    if (locale === 'en') return base;
    return base === '/' ? AM_PREFIX : `${AM_PREFIX}${base}`;
};

/**
 * Both locales of a page plus x-default, which is what hreflang needs: every
 * URL in the cluster has to list every other one, itself included.
 */
export const alternatesFor = (pathname: string) => {
    const en = canonicalFor(pathForLocale(pathname, 'en'));
    const am = canonicalFor(pathForLocale(pathname, 'am'));
    return { en, am, xDefault: en };
};
