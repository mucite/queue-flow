/**
 * Service Worker Registration
 * Enables offline functionality for queue display
 */

export function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker
                .register('/service-worker.js')
                .then((registration) => {
                    console.log('[App] ServiceWorker registered:', registration.scope);

                    // Check for updates periodically
                    setInterval(() => {
                        registration.update();
                    }, 60000); // Check every minute

                    // Listen for updates
                    registration.addEventListener('updatefound', () => {
                        const newWorker = registration.installing;
                        if (newWorker) {
                            newWorker.addEventListener('statechange', () => {
                                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                    // New service worker available, prompt user to reload
                                    console.log('[App] New version available! Please reload.');
                                    if (confirm('New version available! Reload to update?')) {
                                        newWorker.postMessage({ type: 'SKIP_WAITING' });
                                        window.location.reload();
                                    }
                                }
                            });
                        }
                    });
                })
                .catch((error) => {
                    console.error('[App] ServiceWorker registration failed:', error);
                });

            // Handle controller change (service worker updated)
            navigator.serviceWorker.addEventListener('controllerchange', () => {
                console.log('[App] ServiceWorker controller changed, reloading...');
                window.location.reload();
            });
        });
    } else {
        console.warn('[App] ServiceWorker not supported in this browser');
    }
}

export function unregisterServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready
            .then((registration) => {
                registration.unregister();
            })
            .catch((error) => {
                console.error('[App] ServiceWorker unregistration failed:', error);
            });
    }
}
