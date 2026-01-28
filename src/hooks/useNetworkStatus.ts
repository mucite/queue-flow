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
                // Try to reach our backend API
                const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 3000);

                const response = await fetch(`${apiUrl}/health`, {
                    method: 'HEAD',
                    signal: controller.signal
                });

                clearTimeout(timeoutId);

                if (response.ok) {
                    setIsLAN(false); // We have full internet
                }
            } catch (error) {
                // Backend not reachable, but navigator.onLine is true
                // This means we're on LAN without internet
                if (navigator.onLine) {
                    setIsLAN(true);
                    console.log('[Network] LAN mode - no internet but backend reachable');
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
