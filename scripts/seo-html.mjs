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
        heading: 'Your time is too valuable',
        intro: 'Reserve your turn from home. Free online appointment booking for clinics, hospitals, banks, salons and government offices across Ethiopia.',
    },
    {
        route: '/register',
        title: 'ይመዝገቡ · Create Your Free Account — ተራዬ Teraye',
        description: 'Create a free Teraye account with your phone number and start booking appointments at clinics, banks, salons and government offices across Ethiopia.',
        heading: 'Create your free account',
        intro: 'Sign up with your phone number and book appointments across Ethiopia. Booking is always free for customers.',
    },
    {
        route: '/login',
        title: 'ግባ · Sign In — ተራዬ Teraye',
        description: 'Sign in to your Teraye account to book appointments and check your place in the queue.',
        heading: 'Sign in to Teraye',
        intro: 'Sign in to book appointments and check your place in the queue.',
        noindex: true,
    },
    {
        route: '/business/login',
        title: 'የንግድ መግቢያ · Business Sign In — ተራዬ Teraye',
        description: 'Sign in to your Teraye business account to manage appointments, queues and staff.',
        heading: 'Business sign in',
        intro: 'Sign in to manage your appointments, queues and staff on Teraye.',
        noindex: true,
    },
    {
        route: '/forgot-password',
        title: 'የይለፍ ቃል እርሳት · Reset Your Password — ተራዬ Teraye',
        description: 'Reset the password on your Teraye account.',
        heading: 'Reset your password',
        intro: 'Enter your phone number and we will help you back into your account.',
        noindex: true,
    },
    {
        route: '/book',
        title: 'ቀጠሮ ማስያዝ · Book an Appointment in Ethiopia — ተራዬ Teraye',
        description: 'Book appointments at clinics, banks, salons, driving schools and government offices across Ethiopia. Free for customers · SMS reminders · ቀጠሮ ማስያዝ በአንድ ክሊክ።',
        heading: 'Book your appointment and skip the queue',
        intro: 'Reserve your turn at clinics, hospitals, banks, salons and government offices across Ethiopia — from home, in about 30 seconds.',
    },
    {
        route: '/pricing',
        title: 'ዋጋ · Pricing — ተራዬ Teraye | Booking for Ethiopian Businesses',
        description: 'Teraye plans start at 1,500 ETB/month for clinics and driving schools in Ethiopia. Prepay 3–12 months and save up to 20%. No commissions. SMS & Telegram reminders. Free for customers.',
        heading: 'Simple, predictable pricing for Ethiopian businesses',
        intro: 'Plans start at 1,500 ETB per month. No commissions and no per-booking fees. Booking is always free for your customers.',
    },
    {
        route: '/provider/register',
        title: 'ንግድዎን ያስመዝግቡ · List Your Business on ተራዬ Teraye | Ethiopia',
        description: 'Register your clinic, salon, driving school or office on Teraye and start taking online appointments in Ethiopia. Flat monthly pricing, no commissions, SMS and Telegram reminders included.',
        heading: 'Provider Registration',
        intro: 'List your clinic, salon, driving school or office on Teraye and start taking online appointments across Ethiopia.',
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

/**
 * Sign-in and password pages have nothing to rank for, and every one of them
 * was inheriting the landing page's description from the shell — which is what
 * Bing reported as duplicate meta descriptions. They keep their own copy for
 * anyone who lands on them, but ask to stay out of the index.
 *
 * Deliberately not robots.txt: a disallowed URL cannot be crawled, so the
 * noindex would never be read.
 */
const setRobots = (html, noindex) => {
    if (!noindex) return html;

    return html.replace(
        /<meta\s+name="robots"\s+content="[\s\S]*?"\s*\/?>/i,
        () => '<meta name="robots" content="noindex, follow" />'
    );
};

const canonicalFor = route => (route === '/' ? `${ORIGIN}/` : `${ORIGIN}${route}`);

/**
 * Give the shell a real <h1> and a sentence of body copy.
 *
 * Bing reports a missing <h1> because the only one in the document sits inside
 * <noscript>, which it discounts — the mount point itself ships empty, and
 * Bingbot renders far less JavaScript than Googlebot does.
 *
 * React clears the container when it mounts, so this is gone the moment the app
 * boots. Until then it is what a crawler, a slow connection or a failed bundle
 * has to work with. The heading mirrors what the route actually renders; if you
 * change one, change the other.
 */
const setRootStub = (html, heading, intro) => {
    if (!heading) return html;

    const stub =
        `<div style="max-width:680px;margin:0 auto;padding:48px 24px;font-family:Manrope,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">` +
        `<h1 style="font-size:32px;font-weight:800;color:#111;margin:0 0 16px">${escapeText(heading)}</h1>` +
        `<p style="font-size:17px;line-height:1.6;color:#555;margin:0">${escapeText(intro)}</p>` +
        `</div>`;

    return html.replace(/<div id="root">\s*<\/div>/i, () => `<div id="root">${stub}</div>`);
};

const main = () => {
    const shellPath = path.join(distDir, 'index.html');

    if (!fs.existsSync(shellPath)) {
        console.error('❌ dist/index.html not found. Run `vite build` first.');
        process.exit(1);
    }

    const shell = fs.readFileSync(shellPath, 'utf-8');

    for (const { route, title, description, heading, intro, noindex } of ROUTES) {
        const canonical = canonicalFor(route);

        let html = shell;
        if (title) html = setTitle(html, title);
        if (description) html = setDescription(html, description);
        html = setOgUrl(html, canonical);
        html = setCanonical(html, canonical);
        html = setRootStub(html, heading, intro);
        html = setRobots(html, noindex);

        const outputPath =
            route === '/'
                ? shellPath
                : path.join(distDir, route.replace(/^\//, ''), 'index.html');

        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        fs.writeFileSync(outputPath, html, 'utf-8');

        console.log(`   ✓ ${path.relative(distDir, outputPath)}  →  ${canonical}${noindex ? '  [noindex]' : ''}`);
    }

    console.log(`\n✨ SEO head written for ${ROUTES.length} routes\n`);
};

main();
