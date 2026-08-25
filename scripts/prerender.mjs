#!/usr/bin/env node

import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, '..', 'dist');
const PORT = 5174;

const PAGES_TO_RENDER = [
  { route: '/', filename: 'index.html', name: 'Landing' },
  { route: '/pricing', filename: 'pricing/index.html', name: 'Pricing' },
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Check if server is running on PORT
const isServerReady = () => {
  return new Promise(resolve => {
    const req = http.get(`http://localhost:${PORT}/`, () => {
      req.destroy();
      resolve(true);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(2000, () => {
      req.destroy();
      resolve(false);
    });
  });
};

const prerender = async () => {
  try {
    console.log('🚀 Pre-rendering pages with Puppeteer...\n');

    // Verify dist exists
    if (!fs.existsSync(distDir)) {
      console.error('❌ dist/ not found. Run `npm run build` first.\n');
      process.exit(1);
    }

    // Check if server is running
    console.log(`📡 Checking for server on http://localhost:${PORT}...\n`);
    let serverReady = false;
    for (let i = 0; i < 5; i++) {
      if (await isServerReady()) {
        serverReady = true;
        break;
      }
      console.log(`   Attempt ${i + 1}/5...`);
      await sleep(1000);
    }

    if (!serverReady) {
      console.error(`❌ Server not found on port ${PORT}`);
      console.error('\n💡 Start server first:\n   npm run preview\n');
      process.exit(1);
    }

    console.log('✅ Server ready\n');

    // Launch browser
    console.log('🌐 Launching headless browser...\n');
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    // Pre-render each page
    for (const page of PAGES_TO_RENDER) {
      await preRenderPage(browser, page);
    }

    await browser.close();

    console.log('✨ Pre-rendering complete!');
    console.log('📊 Generated files:');
    PAGES_TO_RENDER.forEach(p => {
      const filePath = path.join(distDir, p.filename);
      if (fs.existsSync(filePath)) {
        const size = (fs.statSync(filePath).size / 1024).toFixed(1);
        console.log(`   ✓ ${p.filename} (${size}kb)`);
      }
    });
    console.log('\n');

  } catch (err) {
    console.error('❌ Pre-rendering failed:', err.message, '\n');
    process.exit(1);
  }
};

const preRenderPage = async (browser, pageConfig) => {
  const url = `http://localhost:${PORT}${pageConfig.route}`;
  console.log(`📄 Pre-rendering ${pageConfig.name} (${pageConfig.route})...`);

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1024, height: 768 });
    await page.setUserAgent('Googlebot/2.1');

    await page.goto(url, {
      waitUntil: ['networkidle0', 'domcontentloaded'],
      timeout: 30000
    });

    await sleep(1500);

    const html = await page.content();

    // Ensure directory exists
    const outputPath = path.join(distDir, pageConfig.filename);
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    fs.writeFileSync(outputPath, html, 'utf-8');
    await page.close();

    const size = (fs.statSync(outputPath).size / 1024).toFixed(1);
    console.log(`   ✅ Saved (${size}kb)\n`);

  } catch (err) {
    console.error(`   ❌ Failed: ${err.message}\n`);
  }
};

prerender();

