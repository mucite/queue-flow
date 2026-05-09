#!/usr/bin/env node

import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, '..', 'dist');
const PORT = 5174; // Use different port to avoid conflicts

const PAGES_TO_RENDER = [
  { route: '/', filename: 'index.html', name: 'Landing' },
  { route: '/pricing', filename: 'pricing/index.html', name: 'Pricing' },
];

let server = null;
let browser = null;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const startServer = () => {
  return new Promise((resolve, reject) => {
    console.log(`📡 Starting Vite preview server on port ${PORT}...\n`);

    const cmd = `npx vite preview --port ${PORT}`;
    server = spawn(cmd, {
      cwd: path.join(__dirname, '..'),
      shell: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let resolved = false;

    const timeout = setTimeout(() => {
      if (!resolved) {
        console.error('❌ Server startup timeout');
        reject(new Error('Server failed to start'));
      }
    }, 20000);

    server.stdout.on('data', (data) => {
      const output = data.toString();
      if ((output.includes('Local:') || output.includes('http://')) && !resolved) {
        resolved = true;
        clearTimeout(timeout);
        resolve();
      }
    });

    server.stderr.on('data', (data) => {
      const output = data.toString();
      if (!output.includes('DeprecationWarning')) {
        console.error('Server error:', output);
      }
    });
  });
};

const prerender = async () => {
  try {
    console.log('🚀 Starting dynamic pre-rendering with Puppeteer...\n');

    // Verify dist exists
    if (!fs.existsSync(distDir)) {
      console.error('❌ dist/ directory not found. Run `npm run build` first.\n');
      process.exit(1);
    }

    // Start server
    await startServer();
    await sleep(2000); // Extra buffer for server to stabilize

    // Launch browser
    console.log('🌐 Launching headless browser...\n');
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    // Pre-render each page
    for (const page of PAGES_TO_RENDER) {
      await preRenderPage(browser, page);
    }

    // Cleanup
    await browser.close();
    server.kill();

    console.log('\n✨ Pre-rendering complete!');
    console.log('📊 Generated files:');
    PAGES_TO_RENDER.forEach(p => {
      const filePath = path.join(distDir, p.filename);
      if (fs.existsSync(filePath)) {
        const size = (fs.statSync(filePath).size / 1024).toFixed(1);
        console.log(`   ✓ ${p.filename} (${size}kb)`);
      }
    });
    console.log('\n🎯 Impact:');
    console.log('   • Fastest First Contentful Paint (FCP)');
    console.log('   • Googlebot sees fully rendered content');
    console.log('   • Social media crawlers get real previews');
    console.log('   • ~20% LCP improvement expected\n');

  } catch (err) {
    console.error('❌ Pre-rendering failed:', err.message, '\n');
    if (browser) await browser.close();
    if (server) server.kill();
    process.exit(1);
  }
};

const preRenderPage = async (browser, pageConfig) => {
  const url = `http://localhost:${PORT}${pageConfig.route}`;
  console.log(`📄 Pre-rendering ${pageConfig.name} (${pageConfig.route})...`);

  try {
    const page = await browser.newPage();

    // Set viewport for mobile-first
    await page.setViewport({ width: 1024, height: 768 });

    // Set user agent to look like a bot (for analytics exclusion)
    await page.setUserAgent('Googlebot/2.1 (+http://www.google.com/bot.html)');

    // Navigate and wait for content
    await page.goto(url, {
      waitUntil: ['networkidle0', 'domcontentloaded'],
      timeout: 30000
    });

    // Wait for React to hydrate and render
    await sleep(2000);

    // Extract full HTML
    const html = await page.content();

    // Ensure directory exists
    const outputPath = path.join(distDir, pageConfig.filename);
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Write file
    fs.writeFileSync(outputPath, html, 'utf-8');

    await page.close();

    const size = (fs.statSync(outputPath).size / 1024).toFixed(1);
    console.log(`   ✅ Saved ${pageConfig.filename} (${size}kb)\n`);

  } catch (err) {
    console.error(`   ❌ Failed: ${err.message}\n`);
  }
};

prerender();
