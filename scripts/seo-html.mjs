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
// The home page's own words, so its search title, description and FAQ markup
// are exactly what the page shows (Node strips the types from the .ts file)
import { CLINIC_COPY } from '../src/pages/landing/clinicContent.ts';
import { GUIDE_COPY } from '../src/pages/landing/queueGuideContent.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, '..', 'dist');

const ORIGIN = 'https://teraye.com';

/**
 * Structured data is built from the same locale files the page renders from.
 *
 * Google requires FAQPage markup to match the question and answer text a
 * visitor actually sees; hand-copying it into this script would drift from the
 * rendered copy the first time either side was edited. Reading en.json and
 * am.json means the two cannot disagree.
 */
const localeDir = path.join(__dirname, '..', 'src', 'locales');
const locale = lang =>
    JSON.parse(fs.readFileSync(path.join(localeDir, `${lang}.json`), 'utf-8'));

const faqSchema = lang => {
    const entries = CLINIC_COPY[lang].faq;
    if (!entries.length) return null;
    return {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: entries.map(e => ({
            '@type': 'Question',
            name: e.q,
            acceptedAnswer: { '@type': 'Answer', text: e.a },
        })),
    };
};


// Keep in sync with public/sitemap.xml and the useCanonical/usePageMeta calls
// in the corresponding page components.
const ROUTES = [
    {
        route: '/',
        // The home page is for clinics; patients book from /book
        title: CLINIC_COPY.en.metaTitle,
        description: CLINIC_COPY.en.metaDescription,
        heading: CLINIC_COPY.en.heroTitle,
        intro: CLINIC_COPY.en.heroBody,
        schemas: [faqSchema('en')],
    },
    {
        route: '/register',
        title: 'ይመዝገቡ · Create Your Free Account | ተራዬ Teraye',
        description: 'Create a free Teraye account with your phone number and start booking appointments at clinics, hospitals, dental and eye clinics and labs across Ethiopia.',
        heading: 'Create your free account',
        intro: 'Sign up with your phone number and book clinic appointments across Ethiopia. Booking is always free for patients.',
    },
    {
        route: '/login',
        title: 'ግባ · Sign In | ተራዬ Teraye',
        description: 'Sign in to your Teraye account to book appointments and check your place in the queue.',
        heading: 'Sign in to Teraye',
        intro: 'Sign in to book appointments and check your place in the queue.',
        noindex: true,
    },
    {
        route: '/business/login',
        title: 'የክሊኒክ መግቢያ · Clinic Sign In | ተራዬ Teraye',
        description: 'Sign in to your Teraye clinic account to manage appointments, queues, rooms and staff.',
        heading: 'Clinic sign in',
        intro: 'Sign in to manage your appointments, queues, rooms and staff on Teraye.',
        noindex: true,
    },
    {
        route: '/forgot-password',
        title: 'የይለፍ ቃል እርሳት · Reset Your Password | ተራዬ Teraye',
        description: 'Reset the password on your Teraye account.',
        heading: 'Reset your password',
        intro: 'Enter your phone number and we will help you back into your account.',
        noindex: true,
    },
    {
        route: '/book',
        // Keep in sync with usePageMeta in BookLanding.tsx.
        title: 'ቀጠሮ ማስያዝ · Book a Clinic Appointment in Ethiopia | ተራዬ Teraye',
        description: 'Book appointments at clinics, hospital OPDs, dental and eye clinics and labs across Ethiopia. Free for patients · SMS reminders · የክሊኒክ ቀጠሮ በአንድ ክሊክ።',
        heading: 'Book your clinic appointment and skip the queue',
        intro: 'Reserve your turn at clinics, hospitals, dental and eye clinics and labs across Ethiopia, from home, in about 30 seconds.',
    },
    {
        route: '/pricing',
        // Keep in sync with usePageMeta in Pricing.tsx and src/config/pricing.ts.
        title: 'ዋጋ · Pricing | ተራዬ Teraye | Queue and appointments for clinics',
        description: 'Clinic plans from 2,500 ETB a month: a TV board that calls patients in Amharic, card numbers, follow-ups and SMS. No commission. Free for patients.',
        heading: 'Simple, predictable pricing for clinics',
        intro: 'Clinic 2,500 ETB, Clinic Plus 4,500 ETB and Multi-Branch 6,500 ETB per month, at least 3 months upfront. No commissions and no per-booking fees. Booking is always free for your patients.',
    },
    {
        route: '/clinic-queue-system',
        // The guide ships its whole text, not just a heading: it exists to rank
        // for what clinic owners type, and Bingbot runs little JavaScript.
        title: GUIDE_COPY.en.metaTitle,
        description: GUIDE_COPY.en.metaDescription,
        heading: GUIDE_COPY.en.title,
        intro: GUIDE_COPY.en.intro,
        sections: GUIDE_COPY.en.sections,
    },
    {
        route: '/book/clinics',
        // Search Console and Bing show patients searching "online hospital
        // ticket", "opd appointment", "appointment health card", "nearest clinic
        // near me" and lab or medical-exam bookings, so the snippet uses their
        // words. Keep in sync with usePageMeta in ClinicBooking.tsx.
        title: 'Online Hospital, Clinic & OPD Appointment in Ethiopia | ተራዬ Teraye',
        description: 'Book a clinic visit, hospital OPD card or lab test online in Addis Ababa, and see how many patients are ahead of you. Free for patients.',
        heading: 'Book a hospital or clinic appointment online in Ethiopia',
        intro: 'Get your OPD card or appointment at hospitals, clinics, labs and dental offices across Addis Ababa and Ethiopia, including lab tests and medical examinations. See how many people are ahead of you before you leave home.',
    },
    {
        route: '/provider/register',
        title: 'ክሊኒክዎን ያስመዝግቡ · List Your Clinic on ተራዬ Teraye | Ethiopia',
        description: 'Register your clinic, dental or eye clinic, lab or OPD: one queue from the card room to every room, called on your TV in Amharic. No commission.',
        heading: 'Register your clinic',
        intro: 'List your clinic, dental or eye clinic, lab or hospital outpatient department on Teraye and start taking online appointments across Ethiopia.',
    },
    {
        route: '/privacy',
        title: 'Privacy Policy | ተራዬ Teraye',
        description: 'How Teraye collects, uses, shares and protects your personal information when you book appointments and join queues.',
        heading: 'Privacy Policy',
        intro: 'What personal information Teraye collects, why, who it is shared with, how long it is kept, and your rights.',
    },
    {
        route: '/terms',
        title: 'Terms of Use | ተራዬ Teraye',
        description: 'The terms for using Teraye to book appointments and join queues, and for clinics that use Teraye.',
        heading: 'Terms of Use',
        intro: 'The terms for booking appointments and joining queues with Teraye, and for clinics that use it.',
    },
];

// Amharic gets its own URLs rather than a query parameter. Two independent
// sources say the demand is real: ቀጠሮ ranks 8th and an Amharic booking query
// 4th on Bing, and /?lang=am had the best CTR of any page on Google.
// Each mirrors an English page, carries lang="am" and self-canonicalises, so
// the two are alternates rather than duplicates.
const AM_ROUTES = [
    {
        route: '/am',
        title: CLINIC_COPY.am.metaTitle,
        description: CLINIC_COPY.am.metaDescription,
        heading: CLINIC_COPY.am.heroTitle,
        intro: CLINIC_COPY.am.heroBody,
        // Only the FAQ differs: the shell's copy is in English.
        schemas: [faqSchema('am')],
    },
    {
        route: '/am/book',
        title: 'ቀጠሮ ማስያዝ · ተራዬ | በኢትዮጵያ የክሊኒክ ቀጠሮ ይያዙ',
        description: 'በክሊኒክ፣ በሆስፒታል ተመላላሽ ሕክምና ክፍል፣ በጥርስና በዓይን ክሊኒክ እና በላብራቶሪ ቀጠሮ ያስይዙ። ለታካሚዎች ነጻ · በኤስኤምኤስ ማስታወሻ።',
        heading: 'የክሊኒክ ቀጠሮዎን ያስይዙ፣ ሰልፍ አይጠብቁ',
        intro: 'በኢትዮጵያ በሚገኙ ክሊኒኮች፣ ሆስፒታሎች፣ የጥርስና የዓይን ክሊኒኮች እና ላብራቶሪዎች ተራዎን ከቤትዎ ሆነው በ30 ሰከንድ ያስይዙ።',
    },
    {
        route: '/am/book/clinics',
        title: 'ቀጠሮ ክሊኒክ · የሆስፒታል ካርድ እና የኦፒዲ ቀጠሮ በኦንላይን | ተራዬ',
        description: 'የሆስፒታል ካርድ፣ የኦፒዲ ቀጠሮ፣ የላብራቶሪ ምርመራ እና የሕክምና ምርመራ በኦንላይን ያስይዙ። በአዲስ አበባ እና በመላው ኢትዮጵያ በክሊኒኮች እና በሆስፒታሎች ሰልፍ አይጠብቁ። ለታካሚዎች ነጻ · በኤስኤምኤስ ማስታወሻ።',
        heading: 'በኢትዮጵያ የሆስፒታል እና የክሊኒክ ቀጠሮ በኦንላይን ያስይዙ',
        intro: 'በአዲስ አበባ እና በመላው ኢትዮጵያ በሚገኙ ሆስፒታሎች፣ ክሊኒኮች፣ ላብራቶሪዎች እና የጥርስ ሕክምና ቤቶች ካርድ ያውጡ ወይም ቀጠሮ ያስይዙ። ስንት ሰው እንደቀደመዎት ከቤትዎ ሆነው ያዩ።',
    },
    {
        route: '/am/pricing',
        title: 'ዋጋ · ተራዬ | ለክሊኒኮች የወረፋና የቀጠሮ ስርዓት',
        description: 'የተራዬ ዋጋ ለክሊኒኮች በወር ከ2,500 ብር ይጀምራል። ለ6 ወይም ለ12 ወር አስቀድመው ሲከፍሉ እስከ 15% ይቆጥባሉ። ኮሚሽን የለም። ለታካሚዎች ነጻ።',
        heading: 'ለክሊኒኮች ቀላል እና ግልጽ ዋጋ',
        intro: 'ክሊኒክ 2,500 ብር፣ ክሊኒክ ፕላስ 4,500 ብር፣ ባለብዙ ቅርንጫፍ 6,500 ብር በወር፤ ቢያንስ ለ3 ወር አስቀድሞ ይከፈላል። ኮሚሽን የለም፣ በእያንዳንዱ ቀጠሮ ክፍያ የለም። ለታካሚዎችዎ ሁሌም ነጻ ነው።',
    },
    {
        route: '/am/clinic-queue-system',
        title: GUIDE_COPY.am.metaTitle,
        description: GUIDE_COPY.am.metaDescription,
        heading: GUIDE_COPY.am.title,
        intro: GUIDE_COPY.am.intro,
        sections: GUIDE_COPY.am.sections,
    },
    {
        route: '/am/provider/register',
        title: 'ክሊኒክዎን ያስመዝግቡ · ተራዬ | ለክሊኒኮች የወረፋና የቀጠሮ ስርዓት',
        description: 'ክሊኒክዎን፣ የጥርስ ወይም የዓይን ክሊኒክዎን፣ ላብራቶሪዎን ወይም የሆስፒታል OPDዎን በተራዬ ያስመዝግቡ፤ በኦንላይን ቀጠሮ ይቀበሉ፣ ቁጥሮችንም በቲቪዎ ላይ ጮክ ብለው ያስጠሩ።',
        heading: 'ክሊኒክዎን ያስመዝግቡ',
        intro: 'ክሊኒክዎን፣ የጥርስ ወይም የዓይን ክሊኒክዎን፣ ላብራቶሪዎን ወይም የሆስፒታል ተመላላሽ ሕክምና ክፍልዎን በተራዬ ያስመዝግቡ እና በመላው ኢትዮጵያ በኦንላይን ቀጠሮ መቀበል ይጀምሩ።',
    },
    {
        route: '/am/privacy',
        title: 'የግላዊነት ፖሊሲ | ተራዬ',
        description: 'ቀጠሮ ሲያስይዙና ወረፋ ሲይዙ ተራዬ የግል መረጃዎን እንዴት እንደሚሰበስብ፣ እንደሚጠቀም፣ እንደሚያጋራና እንደሚጠብቅ።',
        heading: 'የግላዊነት ፖሊሲ',
        intro: 'ተራዬ ምን የግል መረጃ እንደሚሰበስብ፣ ለምን፣ ከማን ጋር እንደሚያጋራው፣ ለምን ያህል ጊዜ እንደሚያስቀምጠውና መብቶችዎ።',
    },
    {
        route: '/am/terms',
        title: 'የአጠቃቀም ደንቦች | ተራዬ',
        description: 'ቀጠሮ ለማስያዝና ወረፋ ለመያዝ ተራዬን ለመጠቀም፣ እንዲሁም ተራዬን ለሚጠቀሙ ክሊኒኮች የሚያገለግሉ ደንቦች።',
        heading: 'የአጠቃቀም ደንቦች',
        intro: 'በተራዬ ቀጠሮ ለማስያዝና ወረፋ ለመያዝ፣ እንዲሁም ተራዬን ለሚጠቀሙ ክሊኒኮች የሚያገለግሉ ደንቦች።',
    },
].map(r => ({ ...r, lang: 'am' }));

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

const setMeta = (html, attr, key, value) =>
    html.replace(
        new RegExp(`<meta\\s+${attr}="${key}"\\s+content="[\\s\\S]*?"\\s*\\/?>`, 'i'),
        () => `<meta ${attr}="${key}" content="${escapeAttr(value)}" />`
    );

const setOgUrl = (html, url) => setMeta(html, 'property', 'og:url', url);

/**
 * Links are shared on Telegram and Facebook far more than they are searched, and
 * both preview from og:/twitter: tags, not <title>. Left alone, every page —
 * a provider's own booking page included — previewed as the landing page.
 */
const setSocial = (html, title, description, lang) => {
    let out = html;
    if (title) {
        out = setMeta(out, 'property', 'og:title', title);
        out = setMeta(out, 'name', 'twitter:title', title);
    }
    if (description) {
        out = setMeta(out, 'property', 'og:description', description);
        out = setMeta(out, 'name', 'twitter:description', description);
    }
    if (lang === 'am') {
        out = setMeta(out, 'property', 'og:locale', 'am_ET');
        out = setMeta(out, 'property', 'og:locale:alternate', 'en_US');
    }
    return out;
};

/**
 * JSON-LD is merged into what the shell already carries, not swapped for it.
 *
 * index.html ships Organization, SoftwareApplication (with the plan Offers) and
 * an English FAQPage by hand. An earlier version of this function replaced every
 * block it found, which quietly downgraded the home page: the SoftwareApplication
 * markup and its offers disappeared in favour of a thinner pair. So a block is
 * only dropped when a replacement of the same @type is being supplied, and
 * anything else in the shell is left where it is.
 *
 * The case that actually needs this is /am, which inherits the shell's English
 * FAQPage while rendering Amharic questions. Google wants FAQPage markup to
 * match the text on the page, so the Amharic page swaps that one block and keeps
 * the rest.
 */
const setSchema = (html, schemas, drop = []) => {
    const incoming = schemas.filter(Boolean);
    if (!incoming.length && !drop.length) return html;

    const replacedTypes = new Set([...incoming.map(s => s['@type']).filter(Boolean), ...drop]);

    const stripped = html.replace(
        /\s*<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi,
        (match, body) => {
            let type;
            try {
                type = JSON.parse(body)['@type'];
            } catch {
                // Unparseable, so leave it alone rather than guess.
                return match;
            }
            return replacedTypes.has(type) ? '' : match;
        }
    );

    if (!incoming.length) return stripped;

    const blocks = incoming
        .map(schema => `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`)
        .join('\n    ');

    return stripped.replace(/<\/head>/i, () => `    ${blocks}\n  </head>`);
};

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

/** <html lang> has to match the page, or the Amharic pages claim to be English. */
const setHtmlLang = (html, lang) =>
    html.replace(/<html\s+lang="[^"]*"/i, () => `<html lang="${lang}"`);

/**
 * hreflang has to be reciprocal: every URL in a cluster lists every other one,
 * itself included, or search engines ignore the lot.
 */
const setAlternates = (html, enUrl, amUrl) => {
    const tags = [
        `<link rel="alternate" hreflang="en" href="${escapeAttr(enUrl)}" />`,
        `<link rel="alternate" hreflang="am" href="${escapeAttr(amUrl)}" />`,
        `<link rel="alternate" hreflang="x-default" href="${escapeAttr(enUrl)}" />`,
    ].join('\n    ');

    const cleaned = html.replace(/\s*<link rel="alternate"[^>]*>/gi, '');
    return cleaned.replace(/<\/title>/i, () => `</title>\n    ${tags}`);
};

/** /am/book -> /book, so a page can point at its own translation. */
const enPathOf = route => {
    if (route === '/am') return '/';
    if (route.startsWith('/am/')) return route.slice(3);
    return route;
};

const amPathOf = route => {
    const en = enPathOf(route);
    return en === '/' ? '/am' : `/am${en}`;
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
 *
 * The id is what index.html hides on (html[data-js] #seo-stub) so a visitor with
 * JavaScript never sees it flash before React takes over; keep the two in sync.
 */
const setRootStub = (html, heading, intro, links = [], sections = []) => {
    if (!heading) return html;

    const para = text => `<p style="font-size:17px;line-height:1.6;color:#333;margin:12px 0 0">${escapeText(text)}</p>`;
    const body = sections
        .map(sec =>
            `<h2 style="font-size:22px;font-weight:700;color:#111;margin:32px 0 0">${escapeText(sec.heading)}</h2>` +
            (sec.paragraphs ?? []).map(para).join('') +
            (sec.steps?.length
                ? `<ol style="font-size:17px;line-height:1.6;margin:12px 0 0;padding-left:20px">` +
                  sec.steps.map(st => `<li><strong>${escapeText(st.title)}.</strong> ${escapeText(st.body)}</li>`).join('') +
                  `</ol>`
                : '') +
            (sec.bullets?.length
                ? `<ul style="font-size:17px;line-height:1.6;margin:12px 0 0;padding-left:20px">` +
                  sec.bullets.map(b => `<li>${escapeText(b)}</li>`).join('') +
                  `</ul>`
                : '')
        )
        .join('');

    // Provider pages are otherwise reachable only through the sitemap and the
    // SPA; a plain link from the directory pages passes them crawlable weight.
    const list = links.length
        ? `<ul style="font-size:17px;line-height:1.8;margin:24px 0 0;padding-left:20px">` +
          links
              .map(l => `<li><a href="${escapeAttr(l.href)}">${escapeText(l.label)}</a></li>`)
              .join('') +
          `</ul>`
        : '';

    const stub =
        `<div id="seo-stub" style="max-width:680px;margin:0 auto;padding:48px 24px;font-family:Manrope,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">` +
        `<h1 style="font-size:32px;font-weight:800;color:#111;margin:0 0 16px">${escapeText(heading)}</h1>` +
        `<p style="font-size:17px;line-height:1.6;color:#555;margin:0">${escapeText(intro)}</p>` +
        body +
        list +
        `</div>`;

    return html.replace(/<div id="root">\s*<\/div>/i, () => `<div id="root">${stub}</div>`);
};

const API = process.env.PUBLIC_API_ORIGIN || 'https://teraye-api-vviqs.ondigitalocean.app';

/**
 * One static page per approved service.
 *
 * Fetched at build time so each venue ships a real title, description and <h1>
 * rather than an empty shell — that is the whole point, since the demand shows
 * up as searches for a venue by name. Providers approved between deploys still
 * work through the SPA fallback; they just wait for the next build to get their
 * static head.
 *
 * A build must never fail because the API is down or empty. No providers means
 * no provider pages, and the marketing pages ship regardless.
 */
/*
 * Provider pages come from the live directory, so a blip while building drops
 * every one of them from the sitemap without failing the build. That used to
 * pass as a one-line note among the successes. It is not a detail: URLs
 * vanishing from a sitemap is a signal to Google, and a deploy that quietly
 * publishes a smaller sitemap than the last one is worth being loud about.
 *
 * Still not fatal — shipping the app matters more than shipping every URL in
 * one go, and the next deploy repairs it — but it is retried, reported as a
 * warning, and surfaced again in the summary at the end.
 */
const fetchProviders = async () => {
    const attempts = 3;
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
        try {
            // A unique query skips the CDN in front of the API, which may serve
            // a copy up to an hour old (stale-while-revalidate): a build must
            // never bake removed businesses back into the sitemap
            const res = await fetch(`${API}/api/public/providers?build=${Date.now()}`, { signal: AbortSignal.timeout(15000) });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            // The sales demo clinic is not a real clinic: keep it out of search
            const items = (Array.isArray(data?.items) ? data.items : [])
                .filter(item => !String(item?.publicSlug ?? item?.slug ?? '').startsWith('teraye-demo'));
            return { items, failed: false };
        } catch (err) {
            const last = attempt === attempts;
            console.log(
                last
                    ? `   ! provider directory unreachable after ${attempts} tries (${err.message})`
                    : `   · provider directory attempt ${attempt} failed (${err.message}), retrying`
            );
            if (last) return { items: [], failed: true };
            await new Promise(resolve => setTimeout(resolve, attempt * 1000));
        }
    }
    return { items: [], failed: true };
};

// schema.org type for each directory category; Teraye is health only, so
// anything unlisted is a plain LocalBusiness.
const SCHEMA_TYPE = {
    HEALTH: 'MedicalClinic',
};

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const displayNameOf = provider => {
    // A solo clinic is often registered with the same name for provider and
    // service, which rendered as "X CLINIC — X CLINIC".
    const names = [provider.providerName, provider.name].filter(Boolean);
    const unique = names.filter(
        (n, i) => names.findIndex(m => m.trim().toLowerCase() === n.trim().toLowerCase()) === i
    );
    return unique.join(' · ');
};

const providerSchema = (provider, displayName, url) => {
    const schema = {
        '@context': 'https://schema.org',
        '@type': SCHEMA_TYPE[provider.category] ?? 'LocalBusiness',
        name: displayName,
        url,
        address: {
            '@type': 'PostalAddress',
            ...(provider.address && { streetAddress: provider.address }),
            ...(provider.subCity && { addressLocality: provider.subCity }),
            addressCountry: 'ET',
        },
    };
    if (provider.availableDays?.length && provider.startTime && provider.endTime) {
        schema.openingHoursSpecification = {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: provider.availableDays.map(d => DAY_NAMES[d]).filter(Boolean),
            opens: provider.startTime,
            closes: provider.endTime,
        };
    }
    return schema;
};

const providerRoute = provider => {
    const displayName = displayNameOf(provider);
    const where = [provider.buildingName, provider.address, provider.area, provider.subCity]
        .filter(Boolean)
        .join(' · ');
    const route = `/p/${provider.publicSlug}`;

    return {
        route,
        // The shell's SoftwareApplication and FAQ describe Teraye, not this venue.
        schemas: [providerSchema(provider, displayName, canonicalFor(route))],
        drop: ['SoftwareApplication'],
        title: `${displayName} | Book Online · ተራዬ Teraye`.slice(0, 70),
        description: `Book an appointment at ${displayName}${where ? `, ${where}` : ''}. Free for patients, with SMS reminders and live queue position on Teraye.`,
        heading: displayName,
        intro: where
            ? `Book your turn at ${displayName} in ${where}. Free, with an SMS reminder before your turn.`
            : `Book your turn at ${displayName}. Free, with an SMS reminder before your turn.`,
    };
};

/** The sitemap is generated, so it cannot drift from what actually got built. */
const writeSitemap = routes => {
    const today = new Date().toISOString().slice(0, 10);
    const priority = route => {
        if (route === '/') return '1.0';
        if (route === '/book' || route.startsWith('/book/')) return '0.9';
        if (route.startsWith('/p/')) return '0.8';
        return '0.7';
    };

    const urls = routes
        .map(route => `  <url>
    <loc>${ORIGIN}${route === '/' ? '/' : route}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${route.startsWith('/p/') ? 'weekly' : 'monthly'}</changefreq>
    <priority>${priority(route)}</priority>
  </url>`)
        .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
    fs.writeFileSync(path.join(distDir, 'sitemap.xml'), xml, 'utf-8');
    console.log(`\n   ✓ sitemap.xml (${routes.length} URLs)`);
};

const TRANSLATED = new Set(['/', '/book', '/book/clinics', '/pricing', '/clinic-queue-system', '/provider/register', '/privacy', '/terms']);

const main = async () => {
    const shellPath = path.join(distDir, 'index.html');

    if (!fs.existsSync(shellPath)) {
        console.error('❌ dist/index.html not found. Run `vite build` first.');
        process.exit(1);
    }

    const shell = fs.readFileSync(shellPath, 'utf-8');

    const { items: providers, failed: providersFailed } = await fetchProviders();
    if (providers.length) console.log(`   · ${providers.length} provider page(s) from the directory\n`);

    const indexable = [];

    const providerLink = p => ({ href: `/p/${p.publicSlug}`, label: displayNameOf(p) });
    const linksFor = route => {
        const en = enPathOf(route);
        if (en === '/book') return providers.map(providerLink);
        if (en === '/book/clinics') return providers.filter(p => p.category === 'HEALTH').map(providerLink);
        return [];
    };

    for (const { route, title, description, heading, intro, sections = [], noindex, lang, schemas = [], drop = [] } of [
        ...ROUTES,
        ...AM_ROUTES,
        ...providers.map(providerRoute),
    ]) {
        const canonical = canonicalFor(route);

        // FAQPage markup must match questions shown on the page, and only the
        // landing pages render the FAQ; everywhere else the shell's copy goes.
        const dropTypes = schemas.some(s => s?.['@type'] === 'FAQPage') ? drop : [...drop, 'FAQPage'];

        let html = shell;
        if (title) html = setTitle(html, title);
        if (description) html = setDescription(html, description);
        html = setSocial(html, title, description, lang);
        html = setOgUrl(html, canonical);
        html = setCanonical(html, canonical);
        html = setRootStub(html, heading, intro, linksFor(route), sections);
        html = setRobots(html, noindex);
        html = setSchema(html, schemas, dropTypes);
        if (lang) html = setHtmlLang(html, lang);

        // Only the marketing pages have a translation; sign-in screens do not,
        // and claiming an alternate that does not exist is worse than none.
        if (!noindex && TRANSLATED.has(enPathOf(route))) {
            html = setAlternates(html, canonicalFor(enPathOf(route)), canonicalFor(amPathOf(route)));
        }

        const outputPath =
            route === '/'
                ? shellPath
                : path.join(distDir, route.replace(/^\//, ''), 'index.html');

        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        fs.writeFileSync(outputPath, html, 'utf-8');

        if (!noindex) indexable.push(route);
        console.log(`   ✓ ${path.relative(distDir, outputPath)}  →  ${canonical}${noindex ? '  [noindex]' : ''}`);
    }

    writeSitemap(indexable);
    console.log(`\n✨ SEO head written for ${indexable.length} indexable routes`);
    if (providersFailed) {
        console.log(
            '\n⚠️  The provider directory could not be read, so this sitemap contains no\n' +
            '   /p/<slug> pages. The build is fine and the next deploy will restore them,\n' +
            '   but if this keeps happening the directory pages are not being indexed.\n'
        );
    } else {
        console.log('');
    }
};

await main();
