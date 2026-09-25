#!/usr/bin/env node
/**
 * Translation hand-off: every Amharic string should be checked by a translator.
 *
 *   npm run i18n:export            -> translations.csv (open in Excel / Sheets)
 *   npm run i18n:import -- <file>  -> writes am.json and records approvals
 *   npm run i18n:check             -> counts per status, exits 1 if work is left
 *
 * Status of each string:
 *   OK       a translator approved this Amharic for the current English
 *   CHANGED  approved once, but the English has changed since
 *   NEW      never approved (written by a developer or not reviewed yet)
 *   MISSING  no Amharic yet
 *
 * Approvals live in src/locales/am.approved.json as key -> hash of the English
 * text the translator saw, so an edited English string drops back to CHANGED.
 * The translator fills the "am" column and writes "yes" in "approved" for rows
 * they checked; rows left blank keep their current status.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const EN = path.join(root, 'src/locales/en.json');
const AM = path.join(root, 'src/locales/am.json');
const APPROVED = path.join(root, 'src/locales/am.approved.json');

const readJson = (p, fallback) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : fallback);
const writeJson = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

// { a: { b: "x" } } <-> { "a.b": "x" }
const flatten = (obj, prefix = '', out = {}) => {
    for (const [k, v] of Object.entries(obj)) {
        const key = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
        else out[key] = String(v);
    }
    return out;
};
const setPath = (obj, key, value) => {
    const parts = key.split('.');
    let node = obj;
    for (const p of parts.slice(0, -1)) {
        if (!node[p] || typeof node[p] !== 'object') node[p] = {};
        node = node[p];
    }
    node[parts.at(-1)] = value;
};

const statusOf = (key, en, am, approved) => {
    if (!am || !am.trim()) return 'MISSING';
    if (!approved[key]) return 'NEW';
    return approved[key] === hash(en) ? 'OK' : 'CHANGED';
};

// RFC 4180 CSV
const csvCell = (v) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const parseCsv = (text) => {
    const rows = []; let row = []; let cell = ''; let quoted = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
            if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
            else if (c === '"') quoted = false;
            else cell += c;
        } else if (c === '"') quoted = true;
        else if (c === ',') { row.push(cell); cell = ''; }
        else if (c === '\n' || c === '\r') {
            if (c === '\r' && text[i + 1] === '\n') i++;
            row.push(cell); rows.push(row); row = []; cell = '';
        } else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(c => c !== ''));
};

const [cmd, file] = process.argv.slice(2);
const en = flatten(readJson(EN, {}));
const amTree = readJson(AM, {});
const am = flatten(amTree);
const approved = readJson(APPROVED, {});

if (cmd === 'export') {
    const out = file || path.join(root, 'translations.csv');
    const order = { CHANGED: 0, MISSING: 1, NEW: 2, OK: 3 };
    const rows = Object.keys(en)
        .map(key => ({ key, en: en[key], am: am[key] ?? '', status: statusOf(key, en[key], am[key], approved) }))
        .sort((a, b) => order[a.status] - order[b.status] || a.key.localeCompare(b.key));
    const lines = [['key', 'en', 'am', 'status', 'approved'], ...rows.map(r => [r.key, r.en, r.am, r.status, ''])];
    // BOM so Excel opens the Amharic as UTF-8
    fs.writeFileSync(out, '﻿' + lines.map(l => l.map(csvCell).join(',')).join('\r\n') + '\r\n');
    const counts = rows.reduce((c, r) => ({ ...c, [r.status]: (c[r.status] || 0) + 1 }), {});
    console.log(`Wrote ${rows.length} strings to ${path.relative(process.cwd(), out)}`, counts);
} else if (cmd === 'import') {
    if (!file) { console.error('Usage: npm run i18n:import -- <file.csv>'); process.exit(1); }
    const [header, ...rows] = parseCsv(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
    const col = (name) => header.findIndex(h => h.trim().toLowerCase() === name);
    const [kI, amI, apI] = [col('key'), col('am'), col('approved')];
    if (kI < 0 || amI < 0) { console.error('CSV needs "key" and "am" columns'); process.exit(1); }
    let updated = 0, approvedNow = 0, unknown = 0;
    for (const r of rows) {
        const key = r[kI]?.trim();
        if (!key) continue;
        if (!(key in en)) { unknown++; continue; }
        const value = r[amI] ?? '';
        if (value.trim() && value !== am[key]) { setPath(amTree, key, value); am[key] = value; updated++; }
        if (apI >= 0 && /^(yes|y|ok|x|✓|አዎ)$/i.test((r[apI] || '').trim()) && value.trim()) {
            approved[key] = hash(en[key]); approvedNow++;
        }
    }
    writeJson(AM, amTree);
    writeJson(APPROVED, Object.fromEntries(Object.entries(approved).filter(([k]) => k in en).sort()));
    console.log(`Updated ${updated} Amharic strings, approved ${approvedNow}` + (unknown ? `, skipped ${unknown} unknown keys` : ''));
} else if (cmd === 'check') {
    const counts = { OK: 0, CHANGED: 0, NEW: 0, MISSING: 0 };
    for (const key of Object.keys(en)) counts[statusOf(key, en[key], am[key], approved)]++;
    console.log(counts);
    process.exit(counts.CHANGED + counts.NEW + counts.MISSING > 0 ? 1 : 0);
} else {
    console.error('Usage: node scripts/i18n.mjs export [file] | import <file> | check');
    process.exit(1);
}
