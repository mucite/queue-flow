#!/usr/bin/env node

/**
 * Build-time SEO head injection.
 *
 * The app sets its canonical, title and description at runtime (useCanonical /
 * usePageMeta), which only lands once React has executed. Crawlers that read the
 * served HTML — and Google before it gets round to rendering — see the bare
 * shell instead, so every indexable route looks like the same untitled page.
 *
 * This writes the same values into the static HTML that Vercel serves, so the
 * head is correct before a single byte of JavaScript runs. The runtime hooks
 * stay as they are; they simply reassert what is already in the document.
 *
 * Vercel serves files from the filesystem before applying the SPA rewrite, so
 * dist/pricing/index.html is what /pricing actually returns.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, '..', 'dist');

const ORIGIN = 'https://teraye.com';

// Keep in sync with public/sitemap.xml and the useCanonical/usePageMeta calls
// in the corresponding page components.
const ROUTES = [
    {
        route: '/',
        // Title and description already come from index.html for the landing
        // page, so only the canonical needs adding here.
    },
    {
        route: '/book',
        title: 'ቀጠሮ ማስያዝ · Book an Appointment in Ethiopia — ተራዬ Teraye',
        description: 'Book appointments at clinics, banks, salons, driving schools and government offices across Ethiopia. Free for customers · SMS reminders · ቀጠሮ ማስያዝ በአንድ ክሊክ።',
    },
    {
        route: '/pricing',
        title: 'ዋጋ · Pricing — ተራዬ Teraye | Appointment Booking for Ethiopian Businesses | ቀጠሮ ስርዓት',
        description: 'Teraye plans start at 1,500 ETB/month for clinics and driving schools in Ethiopia. Prepay 3–12 months and save up to 20%. No commissions. SMS & Telegram reminders. Free for customers.',
    },
    {
        route: '/provider/register',
        title: 'ንግድዎን ያስመዝግቡ · List Your Business — ተራዬ Teraye | Appointment Booking in Ethiopia',
        description: 'Register your clinic, salon, driving school or office on Teraye and start taking online appointments in Ethiopia. Flat monthly pricing, no commissions, SMS and Telegram reminders included.',
    },
];

const escapeAttr = value =>
    value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const escapeText = value =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Replacements are passed as functions so that `$&`, `$1` and friends inside the
 * translated copy are treated as literal text rather than as substitution
 * patterns.
 */
const setTitle = (html, title) =>
    html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeText(title)}</title>`);

const setDescription = (html, description) =>
    html.replace(
        /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/?>/i,
        () => `<meta name="description" content="${escapeAttr(description)}" />`
    );

const setOgUrl = (html, url) =>
    html.replace(
        /<meta\s+property="og:url"\s+content="[\s\S]*?"\s*\/?>/i,
        () => `<meta property="og:url" content="${escapeAttr(url)}" />`
    );

const setCanonical = (html, url) => {
    const tag = `<link rel="canonical" href="${escapeAttr(url)}" />`;

    if (/<link\s+rel="canonical"[\s\S]*?\/?>/i.test(html)) {
        return html.replace(/<link\s+rel="canonical"[\s\S]*?\/?>/i, () => tag);
    }

    // Sit the canonical directly after the title, where the rest of the primary
    // SEO block lives.
    if (/<\/title>/i.test(html)) {
        return html.replace(/<\/title>/i, () => `</title>\n    ${tag}`);
    }

    return html.replace(/<\/head>/i, () => `  ${tag}\n</head>`);
};

const canonicalFor = route => (route === '/' ? `${ORIGIN}/` : `${ORIGIN}${route}`);

const main = () => {
    const shellPath = path.join(distDir, 'index.html');

    if (!fs.existsSync(shellPath)) {
        console.error('❌ dist/index.html not found. Run `vite build` first.');
        process.exit(1);
    }

    const shell = fs.readFileSync(shellPath, 'utf-8');

    for (const { route, title, description } of ROUTES) {
        const canonical = canonicalFor(route);

        let html = shell;
        if (title) html = setTitle(html, title);
        if (description) html = setDescription(html, description);
        html = setOgUrl(html, canonical);
        html = setCanonical(html, canonical);

        const outputPath =
            route === '/'
                ? shellPath
                : path.join(distDir, route.replace(/^\//, ''), 'index.html');

        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        fs.writeFileSync(outputPath, html, 'utf-8');

        console.log(`   ✓ ${path.relative(distDir, outputPath)}  →  ${canonical}`);
    }

    console.log(`\n✨ SEO head written for ${ROUTES.length} routes\n`);
};

main();
