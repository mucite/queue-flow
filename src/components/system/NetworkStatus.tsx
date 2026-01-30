import { useNetworkStatus } from '../../hooks/useNetworkStatus';

/**
 * NetworkStatus Component
 * Shows a banner when offline or on LAN-only mode
 */
export default function NetworkStatus() {
    const { isOnline, isLAN } = useNetworkStatus();

    // Fully offline
    if (!isOnline) {
        return (
            <div className="fixed top-0 left-0 right-0 z-50 bg-red-600 text-white px-4 py-2 text-center text-sm font-semibold shadow-lg">
                <span className="inline-flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636a9 9 0 010 12.728m0 0l-2.829-2.829m2.829 2.829L21 21M15.536 8.464a5 5 0 010 7.072m0 0l-2.829-2.829m-4.243 2.829a4.978 4.978 0 01-1.414-2.83m-1.414 5.658a9 9 0 01-2.167-9.238m7.824 2.167a1 1 0 111.414 1.414m-1.414-1.414L3 3m8.293 8.293l1.414 1.414" />
                    </svg>
                    No Network Connection - Using cached data
                </span>
            </div>
        );
    }

    // LAN mode (no internet but backend reachable)
    if (isLAN) {
        return (
            <div className="fixed top-0 left-0 right-0 z-50 bg-yellow-500 text-gray-900 px-4 py-2 text-center text-sm font-semibold shadow-lg">
                <span className="inline-flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    LAN Mode - Operating on local network only
                </span>
            </div>
        );
    }

    // Fully online - no banner needed
    return null;
}
