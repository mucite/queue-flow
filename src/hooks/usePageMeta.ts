import { useEffect } from 'react';

interface PageMeta {
    title: string;
    description?: string;
    canonical: string;
    structuredData?: object[];
}

export function usePageMeta({ title, description, canonical, structuredData }: PageMeta) {
    useEffect(() => {
        const prevTitle = document.title;
        document.title = title;

        let canonicalEl = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
        if (!canonicalEl) {
            canonicalEl = document.createElement('link');
            canonicalEl.rel = 'canonical';
            document.head.appendChild(canonicalEl);
        }
        canonicalEl.href = canonical;

        const descEl = document.querySelector<HTMLMetaElement>('meta[name="description"]');
        const prevDesc = descEl?.content;
        if (description && descEl) descEl.content = description;

        const scripts = (structuredData ?? []).map(schema => {
            const el = document.createElement('script');
            el.type = 'application/ld+json';
            el.textContent = JSON.stringify(schema);
            document.head.appendChild(el);
            return el;
        });

        return () => {
            document.title = prevTitle;
            canonicalEl?.remove();
            if (descEl && prevDesc != null) descEl.content = prevDesc;
            scripts.forEach(el => el.remove());
        };
    // structuredData is stable (defined at module level), safe to omit from deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [title, description, canonical]);
}