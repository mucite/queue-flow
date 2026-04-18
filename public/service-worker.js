/**
 * Service Worker for Offline Queue Display
 *
 * ⚠️ CRITICAL CACHE POLICY:
 * - ONLY caches: Public queue display (/api/public/queue) + static assets
 * - NEVER caches: Staff/admin/customer operations or any POST/PUT/DELETE
 * - Operations always hit live server (no stale data blocking work)
 *
 * Purpose: Enable queue display to work on LAN when internet is down
 * Features:
 * - Cache static assets (HTML, CSS, JS, fonts)
 * - Cache public queue display (READ-ONLY)
 * - Network-first strategy for real-time data
 * - Cache-first strategy for static assets
 */

const CACHE_NAME = 'queueflow-v2';
const API_CACHE_NAME = 'queueflow-api-v2';

console.log('[ServiceWorker] Loading with cache policy: ONLY public queue display + static assets');

// Assets to cache immediately on install
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/manifest.json',
    '/favicon.svg',
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
    console.log('[ServiceWorker] Installing...');

    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            console.log('[ServiceWorker] Caching static assets');
            return cache.addAll(STATIC_ASSETS.map(url => new Request(url, { cache: 'reload' })));
        }).then(() => {
            console.log('[ServiceWorker] Installation complete');
            return self.skipWaiting(); // Activate immediately
        }).catch((error) => {
            console.error('[ServiceWorker] Installation failed:', error);
        })
    );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
    console.log('[ServiceWorker] Activating...');

    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME && cacheName !== API_CACHE_NAME) {
                        console.log('[ServiceWorker] Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => {
            console.log('[ServiceWorker] Activation complete');
            return self.clients.claim(); // Take control immediately
        })
    );
});

// Fetch event - implement caching strategies
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // ⚠️ CRITICAL: Only cache read-only public data
    // Never cache operations that modify data or require authentication

    // Skip non-GET requests (POST, PUT, DELETE should never be cached)
    if (request.method !== 'GET') {
        return;
    }

    // Skip chrome-extension and other non-http requests
    if (!url.protocol.startsWith('http')) {
        return;
    }

    // Skip SSE (EventSource) requests - they need real-time connection
    if (request.headers.get('accept') === 'text/event-stream') {
        return;
    }

    // Skip authenticated requests (has Authorization header)
    if (request.headers.has('Authorization') || request.headers.has('authorization')) {
        console.log('[ServiceWorker] Skipping authenticated request:', url.pathname);
        return;
    }

    // ⚠️ ONLY cache public queue display endpoints
    // This is READ-ONLY informational data for TV displays
    if (url.pathname.startsWith('/api/public/queue')) {
        console.log('[ServiceWorker] Caching public queue data:', url.pathname);
        event.respondWith(networkFirstStrategy(request, API_CACHE_NAME));
        return;
    }

    // ⚠️ DO NOT cache operational endpoints
    // These must always hit the real server:
    const operationalPaths = [
        '/api/appointments',      // Staff operations (serve, complete, miss)
        '/api/auth',              // Login/logout
        '/api/wallet',            // Wallet operations
        '/api/payments',          // Payment operations
        '/api/services',          // Service management
        '/api/users',             // User management
        '/api/admin',             // Admin operations
        '/api/providers',         // Provider operations
        '/api/stats',             // Statistics
        '/api/payouts',           // Payout operations
        '/api/subscriptions',     // Subscription operations
        '/api/disputes',          // Dispute operations
        '/api/audit',             // Audit logs
        '/api/platform'           // Platform operations
    ];

    // If it's any operational endpoint, NEVER cache
    if (operationalPaths.some(path => url.pathname.startsWith(path))) {
        console.log('[ServiceWorker] Skipping operational endpoint (never cached):', url.pathname);
        return; // Let browser handle it normally (no caching)
    }

    // Strategy 2: Cache-first for static assets (JS, CSS, fonts, images)
    if (
        url.pathname.match(/\.(js|css|woff|woff2|ttf|eot|svg|png|jpg|jpeg|gif|ico)$/) ||
        url.hostname === 'fonts.googleapis.com' ||
        url.hostname === 'fonts.gstatic.com'
    ) {
        event.respondWith(cacheFirstStrategy(request, CACHE_NAME));
        return;
    }

    // Strategy 3: Network-only for HTML pages (to get fresh navigation)
    // HTML pages should never be cached to avoid stale routing
    console.log('[ServiceWorker] Network-only for:', url.pathname);
});

/**
 * Network-first strategy: Try network, fallback to cache
 * Best for: API calls, dynamic content
 */
async function networkFirstStrategy(request, cacheName) {
    try {
        // Try network first
        const networkResponse = await fetch(request);

        // If successful, cache the response
        if (networkResponse && networkResponse.status === 200) {
            const cache = await caches.open(cacheName);
            cache.put(request, networkResponse.clone());
        }

        return networkResponse;
    } catch (error) {
        // Network failed, try cache
        console.log('[ServiceWorker] Network failed, trying cache:', request.url);
        const cachedResponse = await caches.match(request);

        if (cachedResponse) {
            console.log('[ServiceWorker] Serving from cache:', request.url);
            return cachedResponse;
        }

        // No cache available
        console.error('[ServiceWorker] No cache available for:', request.url);
        throw error;
    }
}

/**
 * Cache-first strategy: Try cache, fallback to network
 * Best for: Static assets that don't change often
 */
async function cacheFirstStrategy(request, cacheName) {
    // Try cache first
    const cachedResponse = await caches.match(request);

    if (cachedResponse) {
        console.log('[ServiceWorker] Serving from cache:', request.url);
        return cachedResponse;
    }

    // Cache miss, fetch from network
    try {
        console.log('[ServiceWorker] Cache miss, fetching:', request.url);
        const networkResponse = await fetch(request);

        // Cache the response for next time
        if (networkResponse && networkResponse.status === 200) {
            const cache = await caches.open(cacheName);
            cache.put(request, networkResponse.clone());
        }

        return networkResponse;
    } catch (error) {
        console.error('[ServiceWorker] Fetch failed:', request.url, error);
        throw error;
    }
}

// Listen for messages from clients
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }

    if (event.data && event.data.type === 'CLEAR_CACHE') {
        event.waitUntil(
            caches.keys().then((cacheNames) => {
                return Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)));
            }).then(() => {
                console.log('[ServiceWorker] All caches cleared');
                event.ports[0].postMessage({ success: true });
            })
        );
    }
});
