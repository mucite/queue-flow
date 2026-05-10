# Deploy Guide

## Build & Pre-render

### Step 1: Build the project
```bash
npm run build
```
Output: `dist/` folder ready for deployment (takes ~5 seconds)

### Step 2: Pre-render pages (optional but recommended for SEO)
```bash
# Terminal 1: Start preview server
npm run preview

# Terminal 2: Run pre-render script
node scripts/prerender.mjs
```

Pre-render script will:
- Wait for server on port 5174
- Launch headless browser
- Render `/` and `/pricing` to static HTML
- Save pre-rendered pages in `dist/`

### Deploy
```bash
# Copy dist/ folder to your server or CDN
rsync -av dist/ user@server:/var/www/teraye/
```

## What's Included

| File | Purpose |
|---|---|
| `dist/index.html` | Landing page (pre-rendered if script ran) |
| `dist/pricing/index.html` | Pricing page (pre-rendered if script ran) |
| `dist/assets/*.js` | React bundles + vendor code |
| `dist/assets/*.css` | Compiled styles |
| `dist/manifest.json` | PWA manifest |
| `dist/icons/*` | Icons & favicons |

## SEO Status

✅ **Without pre-render:**
- Noscript fallback visible for no-JS visitors
- Meta tags indexed by Google
- Structured data present

✅ **With pre-render (recommended):**
- Fully-rendered HTML served instantly
- ~20% faster LCP (First Contentful Paint)
- Googlebot sees real content
- Social media gets proper previews

## Production Checklist

- [ ] Run `npm run build`
- [ ] Test locally: `npm run preview`
- [ ] (Optional) Pre-render: `node scripts/prerender.mjs`
- [ ] Deploy `dist/` folder
- [ ] Monitor Core Web Vitals in Google Search Console
- [ ] Test on slow 3G in DevTools
- [ ] Verify noscript fallback in View Source
