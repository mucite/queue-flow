#!/usr/bin/env node

/**
 * Tell Bing (and the other IndexNow participants) to recrawl.
 *
 * Bing regenerates its SEO report on a cadence nobody outside Bing controls, so
 * a fix can sit live for days before the errors it resolves disappear from
 * Webmaster Tools. IndexNow is the supported way to say "these URLs changed"
 * without logging into anything.
 *
 * Verification is the key file in public/: the host has to serve the same key
 * back at the URL named in keyLocation, which is how the API knows the
 * submission comes from someone who controls the domain.
 *
 * Run it AFTER a deploy has gone live, not during the build — the crawler comes
 * to fetch what you just announced, and announcing content that has not shipped
 * yet gets the old page recrawled instead.
 *
 *   npm run indexnow                          # every URL in the sitemap
 *   npm run indexnow -- /book /pricing        # only these
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, '..', 'public');

const HOST = 'teraye.com';
const ORIGIN = `https://${HOST}`;
const ENDPOINT = 'https://api.indexnow.org/indexnow';

/** The key is whatever <key>.txt sits in public/ — no second place to update. */
const findKey = () => {
    const keyFile = fs
        .readdirSync(publicDir)
        .find(name => /^[0-9a-f]{8,128}\.txt$/i.test(name));

    if (!keyFile) {
        throw new Error('No IndexNow key file found in public/ (expected <hex>.txt)');
    }

    const key = path.basename(keyFile, '.txt');
    const contents = fs.readFileSync(path.join(publicDir, keyFile), 'utf-8').trim();

    if (contents !== key) {
        throw new Error(`${keyFile} must contain exactly its own key; found "${contents}"`);
    }

    return key;
};

/**
 * Read the deployed sitemap rather than a local file.
 *
 * It is generated at build time now, so there is no copy in public/ — and the
 * live one is the right source anyway: submitting a URL that has not shipped
 * yet just gets the old page recrawled.
 */
const sitemapUrls = async () => {
    const res = await fetch(`${ORIGIN}/sitemap.xml`);
    if (!res.ok) throw new Error(`Could not read ${ORIGIN}/sitemap.xml (HTTP ${res.status})`);
    const xml = await res.text();
    return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim());
};

const main = async () => {
    const key = findKey();

    const args = process.argv.slice(2);
    const urlList = args.length
        ? args.map(a => (a.startsWith('http') ? a : `${ORIGIN}${a.startsWith('/') ? a : `/${a}`}`))
        : await sitemapUrls();

    if (urlList.length === 0) {
        console.error('❌ Nothing to submit.');
        process.exit(1);
    }

    // The key has to be reachable before submitting, or the API accepts the
    // request and silently discards it.
    const keyUrl = `${ORIGIN}/${key}.txt`;
    const probe = await fetch(keyUrl).catch(() => null);
    const served = probe?.ok ? (await probe.text()).trim() : null;

    if (served !== key) {
        console.error(`❌ ${keyUrl} does not serve the key.`);
        console.error(`   status: ${probe?.status ?? 'unreachable'}, body: ${served ?? '(none)'}`);
        console.error('   Deploy first — the key file must be live before submitting.\n');
        process.exit(1);
    }
    console.log(`✅ Key verified at ${keyUrl}\n`);

    const body = { host: HOST, key, keyLocation: keyUrl, urlList };

    const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(body),
    });

    // 200 and 202 both mean accepted; 202 just means the key is still being
    // checked on their side.
    if (res.ok) {
        console.log(`✅ Submitted ${urlList.length} URL${urlList.length === 1 ? '' : 's'} (HTTP ${res.status})`);
        urlList.forEach(u => console.log(`   · ${u}`));
        console.log('\nRecrawling happens on the search engine\'s schedule, not on submission.\n');
        return;
    }

    console.error(`❌ Rejected: HTTP ${res.status}`);
    console.error(await res.text().catch(() => ''));
    process.exit(1);
};

main().catch(err => {
    console.error('❌', err.message);
    process.exit(1);
});
