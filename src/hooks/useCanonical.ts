import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { canonicalFor } from '../utils/seoUrls';

/**
 * Point the canonical at the URL actually being viewed.
 *
 * The build writes a canonical into the static HTML for every indexable route,
 * but React owns the tag once it mounts — so a hardcoded value here would
 * overwrite the correct static one. That matters now that the same components
 * render under /am as well: a hardcoded English canonical on an Amharic URL
 * would tell Google the Amharic page is a duplicate and should not be indexed.
 *
 * Pass a URL only to override; otherwise the current path is the canonical.
 */
export function useCanonical(url?: string) {
    const { pathname } = useLocation();
    const href = url ?? canonicalFor(pathname);

    useEffect(() => {
        let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
        if (!link) {
            link = document.createElement('link');
            link.rel = 'canonical';
            document.head.appendChild(link);
        }
        link.href = href;
    }, [href]);
}
