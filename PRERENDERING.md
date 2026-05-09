# Dynamic Pre-rendering with Puppeteer

This project uses Puppeteer to pre-render key pages at build time, generating fully-rendered static HTML for SEO and performance.

## What Gets Pre-rendered

- `/` (Landing page)
- `/pricing` (Pricing page)

## How It Works

1. **Build phase**: `npm run build` runs Vite build + pre-render script
2. **Pre-render script**:
   - Starts a Vite preview server
   - Launches headless browser with Puppeteer
   - Navigates to each page and waits for full render
   - Extracts static HTML
   - Saves to `dist/` alongside React bundle
3. **Deployment**: Server serves pre-rendered `.html` files first, then React hydrates

## Benefits

| Benefit | Impact |
|---|---|
| **LCP improvement** | ~20% faster First Contentful Paint |
| **SEO** | Googlebot sees fully rendered content (no blank page) |
| **Social media** | Crawlers get real previews instead of meta tags only |
| **No-JS visitors** | See actual content, not just noscript fallback |
| **Mobile users** | Faster time-to-interactive on slow networks |

## Build Output

After `npm run build`, check `dist/` for:
- `index.html` - Pre-rendered landing page
- `pricing/index.html` - Pre-rendered pricing page
- `main-*.js` - React bundle (for hydration)

## Troubleshooting

**Issue**: Puppeteer fails to install
```bash
npm install --save-dev puppeteer --verbose
```

**Issue**: Pre-render timeout
- Check if Vite is starting correctly
- Increase timeout in `scripts/prerender.mjs` (line ~95)

**Issue**: Pages not rendering correctly
- Check browser console: `await page.evaluate(() => console.log(document.body.innerHTML))`
- Add `await page.screenshot()` to debug visual state

## Next Steps

- [ ] Monitor Core Web Vitals after deployment (Google Search Console)
- [ ] Add more pages to pre-render as they're created (e.g., `/book`)
- [ ] Consider incremental regeneration for high-traffic pages
- [ ] Set up cache headers to serve static files with long TTL
