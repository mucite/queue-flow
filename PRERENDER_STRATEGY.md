# Static Pre-rendering Strategy

## Current Status
- ✅ Noscript fallback deployed (handles no-JS visitors)
- ✅ Amharic set as default language
- ⏳ Next: Static page generation for full SEO + performance

## Why Pre-rendering Matters
- Google crawlers get real HTML (not noscript fallback)
- First-time visitors see content before React hydrates
- Improves Core Web Vitals (LCP, FID, CLS)
- Fallback for broken JavaScript environments

## Implementation Plan (4-6 hours)

### Option 1: vite-plugin-ssr (Recommended)
```bash
npm install vite-plugin-ssr
```
Pre-renders `/` (Landing) and `/pricing` at build time.

### Option 2: Custom pre-render script
Create `scripts/prerender.mjs`:
- Use `react-dom/server` to render Landing → static HTML
- Use `react-dom/server` to render Pricing → static HTML
- Integrate into build pipeline

### Option 3: Separate Vite config
- Create a second Vite entry point for static pages
- Output `.html` files to `/dist/` 
- Keep React SPA for dynamic routes

## Next Steps
1. Pick Option 1 or 2
2. Add pre-render script to `package.json` build
3. Test: `npm run build` → check `/dist/*.html` has actual content
4. Deploy: static files served by CDN/server before React kicks in

## Timeline
- This weekend: Choose option, implement
- Verify: Run `npm run build` locally, check HTML has content without browser
- Deploy: Roll out by Monday, monitor Google Search Console
