/**
 * Escapes a value for safe interpolation into an HTML string.
 *
 * Needed wherever we build markup by hand — print/receipt windows opened with
 * `window.open('')` inherit this page's origin, so an unescaped backend field
 * there executes as first-party script.
 */
export const escapeHtml = (value: unknown): string =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

/**
 * Returns the URL only when it uses a navigable, non-scripting scheme.
 *
 * Provider-supplied links (map URLs) reach `href` directly; React does not
 * strip `javascript:` URLs, so they must be filtered before rendering.
 */
export const safeExternalUrl = (url?: string | null): string | undefined => {
    if (!url) return undefined;
    const trimmed = url.trim();
    try {
        const parsed = new URL(trimmed, window.location.origin);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? trimmed : undefined;
    } catch {
        return undefined;
    }
};
