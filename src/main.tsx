import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { inject } from '@vercel/analytics'
import { SpeedInsights } from '@vercel/speed-insights/react'
import './index.css'
import './i18n'
import App from './App.tsx'
import { registerServiceWorker } from './utils/serviceWorkerRegistration'
import { armStaleChunkGuardReset, recoverFromStaleChunk } from './utils/staleChunk'
import AppErrorBoundary from './components/AppErrorBoundary'

// A deploy since this page loaded: its older code files are gone, so reload once
window.addEventListener('vite:preloadError', event => {
    event.preventDefault();
    recoverFromStaleChunk();
});
armStaleChunkGuardReset();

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
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
      <SpeedInsights />
    </QueryClientProvider>
  </StrictMode>,
)
