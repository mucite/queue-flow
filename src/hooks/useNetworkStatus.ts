import { useState, useEffect } from 'react';

/**
 * Hook to detect online/offline network status
 * Returns { isOnline, isLAN }
 *
 * - isOnline: true if connected to any network (internet or LAN)
 * - isLAN: true if connected to LAN but not internet
 */
export function useNetworkStatus() {
    const [isOnline, setIsOnline] = useState(navigator.onLine);
    const [isLAN, setIsLAN] = useState(false);

    useEffect(() => {
        const handleOnline = () => {
            console.log('[Network] Online');
            setIsOnline(true);
            checkLANConnection();
        };

        const handleOffline = () => {
            console.log('[Network] Offline');
            setIsOnline(false);
            setIsLAN(false);
        };

        // Check backend connectivity (skip public internet check to avoid CSP issues)
        const checkLANConnection = async () => {
            try {
                const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 2000);

                const backendResponse = await fetch(`${apiUrl}/health`, {
                    method: 'HEAD',
                    signal: controller.signal
                });

                clearTimeout(timeoutId);

                if (backendResponse.ok) {
                    // Backend reachable = assume full connectivity
                    setIsLAN(false);
                    console.log('[Network] Backend reachable - full connectivity');
                } else {
                    setIsLAN(true);
                    console.log('[Network] Backend not responding');
                }
            } catch (backendError) {
                // Backend unreachable but navigator.onLine is true
                // Most likely backend is down or misconfigured
                setIsLAN(false);
                console.log('[Network] Online but backend unreachable');
            }
        };

        // Initial check
        if (navigator.onLine) {
            checkLANConnection();
        }

        // Listen for network changes
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        // Periodic connectivity check (every 30 seconds)
        const intervalId = setInterval(() => {
            if (navigator.onLine) {
                checkLANConnection();
            }
        }, 30000);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            clearInterval(intervalId);
        };
    }, []);

    return { isOnline, isLAN };
}
