import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { inject } from '@vercel/analytics'
import { SpeedInsights } from '@vercel/speed-insights/react'
import './index.css'
import './i18n'
import App from './App.tsx'
import { registerServiceWorker } from './utils/serviceWorkerRegistration'

// Recover from a failed chunk load instead of rendering nothing.
//
// A lazy route whose chunk 404s leaves its Suspense boundary unresolved, so the
// page just stays blank with no indication anything is wrong. That happens
// whenever the loaded app shell is older than the current deploy. Reload once to
// pick up fresh HTML pointing at chunks that exist; the sessionStorage guard
// stops this becoming a reload loop if the chunk is genuinely unavailable.
const CHUNK_RELOAD_KEY = 'chunkReloadAttempted';

const recoverFromStaleChunk = () => {
    try {
        if (sessionStorage.getItem(CHUNK_RELOAD_KEY)) return;
        sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
    } catch {
        return; // no storage means no loop guard, so do not reload at all
    }
    window.location.reload();
};

window.addEventListener('vite:preloadError', event => {
    event.preventDefault();
    recoverFromStaleChunk();
});

// Clear the guard only once the app has actually survived a while. Clearing it
// on load would re-arm the reload immediately, so a chunk that is genuinely gone
// would reload, clear, fail, and reload again without end.
window.addEventListener('load', () => {
    window.setTimeout(() => {
        try {
            sessionStorage.removeItem(CHUNK_RELOAD_KEY);
        } catch { /* nothing to clear */ }
    }, 10_000);
});

// Register a service worker for offline support
if (import.meta.env.PROD) {
  registerServiceWorker();
}

// Inject Vercel Web Analytics
inject();

// Create TanStack Query client with optimized defaults
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20000, // 20s default - balance between freshness and performance
      gcTime: 300000, // 5min - cache for 5 minutes
      retry: 1,
      refetchOnWindowFocus: true, // Refetch when user returns to tab (prevents stale data)
      refetchOnReconnect: true, // Refetch when connection restored
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      <SpeedInsights />
    </QueryClientProvider>
  </StrictMode>,
)
