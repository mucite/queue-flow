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

        // Check if we're on LAN without internet
        const checkLANConnection = async () => {
            try {
                // First, check if we have real internet by pinging a public endpoint
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 3000);

                // Try to reach a public endpoint (Google's DNS or Cloudflare)
                const response = await fetch('https://1.1.1.1/', {
                    method: 'HEAD',
                    mode: 'no-cors', // Avoid CORS issues
                    signal: controller.signal
                });

                clearTimeout(timeoutId);

                // If we reach here, we have internet access
                setIsLAN(false);
                console.log('[Network] Full internet access');
            } catch (error) {
                // Cannot reach public internet
                // Check if we can reach our backend (LAN mode)
                try {
                    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
                    const controller2 = new AbortController();
                    const timeoutId2 = setTimeout(() => controller2.abort(), 2000);

                    const backendResponse = await fetch(`${apiUrl}/health`, {
                        method: 'HEAD',
                        signal: controller2.signal
                    });

                    clearTimeout(timeoutId2);

                    if (backendResponse.ok) {
                        // Backend reachable but no internet = LAN mode
                        setIsLAN(true);
                        console.log('[Network] LAN mode - backend reachable but no internet');
                    } else {
                        setIsLAN(false);
                    }
                } catch (backendError) {
                    // Neither internet nor backend reachable
                    // But navigator.onLine is true, so we're connected to a network
                    // Most likely the backend is down or misconfigured
                    setIsLAN(false);
                    console.log('[Network] Online but backend unreachable');
                }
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
