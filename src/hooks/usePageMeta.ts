import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { canonicalFor } from '../utils/seoUrls';

interface PageMeta {
    title: string;
    description?: string;
    /** Defaults to the URL being viewed, which is what every indexable page wants. */
    canonical?: string;
    structuredData?: object[];
    /**
     * Set to 'noindex' for a page that resolved to nothing.
     *
     * A single-page app answers every URL with 200, so a listing that has been
     * removed still returns a real page saying it is unavailable. To a crawler
     * that is a soft 404: the URL stays indexed as a thin page instead of
     * dropping out. Saying noindex is how the page admits it has no content.
     */
    robots?: string;
}

export function usePageMeta({ title, description, canonical, structuredData, robots }: PageMeta) {
    const { pathname } = useLocation();
    const href = canonical ?? canonicalFor(pathname);

    useEffect(() => {
        const prevTitle = document.title;
        document.title = title;

        let canonicalEl = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
        if (!canonicalEl) {
            canonicalEl = document.createElement('link');
            canonicalEl.rel = 'canonical';
            document.head.appendChild(canonicalEl);
        }
        canonicalEl.href = href;

        const descEl = document.querySelector<HTMLMetaElement>('meta[name="description"]');
        const prevDesc = descEl?.content;
        if (description && descEl) descEl.content = description;

        // Absence is the default for every indexable page, so the previous
        // state has to be restored rather than overwritten with "index".
        let robotsEl = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
        const hadRobots = Boolean(robotsEl);
        const prevRobots = robotsEl?.content;
        if (robots) {
            if (!robotsEl) {
                robotsEl = document.createElement('meta');
                robotsEl.name = 'robots';
                document.head.appendChild(robotsEl);
            }
            robotsEl.content = robots;
        }

        const scripts = (structuredData ?? []).map(schema => {
            const el = document.createElement('script');
            el.type = 'application/ld+json';
            el.textContent = JSON.stringify(schema);
            document.head.appendChild(el);
            return el;
        });

        return () => {
            document.title = prevTitle;
            if (descEl && prevDesc != null) descEl.content = prevDesc;
            if (robots && robotsEl) {
                if (hadRobots && prevRobots != null) robotsEl.content = prevRobots;
                else robotsEl.remove();
            }
            scripts.forEach(el => el.remove());
        };
    // structuredData is stable (defined at module level), safe to omit from deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [title, description, href, robots]);
}
