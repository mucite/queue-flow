/**
 * Service Worker Registration
 * Enables offline functionality for queue display
 */

let updatePromptShown = false;

export function registerServiceWorker() {
    // Check if service worker is enabled in env
    if (import.meta.env.VITE_ENABLE_SERVICE_WORKER === 'false') {
        console.log('[App] ServiceWorker disabled via VITE_ENABLE_SERVICE_WORKER env variable');
        return;
    }

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker
                .register('/service-worker.js')
                .then((registration) => {
                    console.log('[App] ServiceWorker registered:', registration.scope);

                    // Check for updates less frequently (every 30 minutes instead of every minute)
                    setInterval(() => {
                        registration.update();
                    }, 30 * 60 * 1000); // Check every 30 minutes

                    // Listen for updates
                    registration.addEventListener('updatefound', () => {
                        const newWorker = registration.installing;
                        if (!newWorker || updatePromptShown) return;

                        newWorker.addEventListener('statechange', () => {
                            // Only show prompt once per session
                            if (
                                newWorker.state === 'installed' &&
                                navigator.serviceWorker.controller &&
                                !updatePromptShown
                            ) {
                                updatePromptShown = true;
                                console.log('[App] New version available! Please reload.');

                                // Show update prompt
                                showUpdateNotification(() => {
                                    newWorker.postMessage({ type: 'SKIP_WAITING' });
                                    window.location.reload();
                                });
                            }
                        });
                    });
                })
                .catch((error) => {
                    console.error('[App] ServiceWorker registration failed:', error);
                });

            // Handle controller change (service worker updated)
            let refreshing = false;
            navigator.serviceWorker.addEventListener('controllerchange', () => {
                if (!refreshing) {
                    console.log('[App] ServiceWorker controller changed, reloading...');
                    refreshing = true;
                    window.location.reload();
                }
            });
        });
    } else {
        console.warn('[App] ServiceWorker not supported in this browser');
    }
}

/**
 * Show a non-intrusive update notification
 */
function showUpdateNotification(onUpdate: () => void) {
    // Create toast notification
    const toast = document.createElement('div');
    toast.className = 'fixed bottom-4 right-4 bg-emerald-600 text-white px-6 py-4 rounded-xl shadow-lg z-50 flex items-center gap-4 animate-in slide-in-from-bottom-5';
    toast.innerHTML = `
        <div class="flex-1">
            <p class="font-bold mb-1">New version available!</p>
            <p class="text-sm opacity-90">Update for the latest features</p>
        </div>
        <button class="bg-white text-emerald-600 px-4 py-2 rounded-lg font-bold hover:bg-emerald-50 transition-colors" onclick="this.parentElement.updateApp()">
            Update
        </button>
        <button class="text-white opacity-75 hover:opacity-100 transition-opacity ml-2" onclick="this.parentElement.remove()">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
            </svg>
        </button>
    `;

    // Add update handler
    (toast as any).updateApp = onUpdate;

    // Auto-dismiss after 30 seconds
    const timeout = setTimeout(() => {
        toast.remove();
    }, 30000);

    // Clear timeout if user interacts
    toast.addEventListener('click', () => clearTimeout(timeout));

    document.body.appendChild(toast);
}

export function unregisterServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready
            .then((registration) => {
                registration.unregister();
                console.log('[App] ServiceWorker unregistered successfully');
            })
            .catch((error) => {
                console.error('[App] ServiceWorker unregistration failed:', error);
            });
    }
}

/**
 * Completely clear service worker and caches (for debugging)
 * Usage: Open console and run: window.clearServiceWorker()
 */
export async function clearServiceWorker() {
    if ('serviceWorker' in navigator) {
        try {
            // Unregister all service workers
            const registrations = await navigator.serviceWorker.getRegistrations();
            for (const registration of registrations) {
                await registration.unregister();
                console.log('[App] Unregistered SW:', registration.scope);
            }

            // Clear all caches
            const cacheNames = await caches.keys();
            for (const cacheName of cacheNames) {
                await caches.delete(cacheName);
                console.log('[App] Deleted cache:', cacheName);
            }

            console.log('[App] ✅ All service workers and caches cleared. Reload the page.');
            alert('Service worker and caches cleared! The page will now reload.');
            window.location.reload();
        } catch (error) {
            console.error('[App] Failed to clear service worker:', error);
        }
    }
}

// Make it available globally for debugging
if (typeof window !== 'undefined') {
    (window as any).clearServiceWorker = clearServiceWorker;
}
