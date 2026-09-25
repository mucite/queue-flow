const ORIGIN = 'https://teraye.com';

/** Trailing slashes make two URLs out of one page, so only "/" keeps one. */
const normalize = (pathname: string) => {
    if (!pathname || pathname === '/') return '/';
    return pathname.replace(/\/+$/, '') || '/';
};

export const canonicalFor = (pathname: string) => `${ORIGIN}${normalize(pathname)}`;
