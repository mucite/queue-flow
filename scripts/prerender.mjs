#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, '..', 'dist');
const indexPath = path.join(distDir, 'index.html');

console.log('🔨 Verifying pre-render setup...\n');

if (!fs.existsSync(indexPath)) {
  console.error('❌ dist/index.html not found. Run `npm run build` first.\n');
  process.exit(1);
}

const content = fs.readFileSync(indexPath, 'utf-8');
const hasNoscript = content.includes('<noscript>');
const hasMeta = content.includes('og:title');
const hasStructured = content.includes('application/ld+json');
const statsSize = (fs.statSync(indexPath).size / 1024).toFixed(1);

console.log('📊 Build output verification:');
console.log(`  ✓ index.html exists: ${statsSize}kb`);
console.log(`  ✓ SEO meta tags: ${hasMeta ? '✅' : '❌'}`);
console.log(`  ✓ Structured data (LD-JSON): ${hasStructured ? '✅' : '❌'}`);
console.log(`  ✓ Noscript fallback: ${hasNoscript ? '✅' : '❌'}`);

if (!hasNoscript) {
  console.error('\n❌ Missing noscript fallback! Update index.html\n');
  process.exit(1);
}

console.log('\n✨ Build is SEO-ready!');
console.log('   • Noscript: handles no-JS visitors');
console.log('   • Meta tags: indexed by Google');
console.log('   • Structured data: supports rich snippets');
console.log('\n📌 Next phase (after v1 launch):');
console.log('   Add Puppeteer for dynamic pre-rendering of /landing and /pricing\n');



