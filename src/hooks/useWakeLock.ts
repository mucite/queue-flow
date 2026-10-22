import { useEffect } from 'react';

/**
 * Keep the screen on while `active`: a queue screen that dims and locks after
 * a minute stops showing calls, and the browser suspends its live updates
 * until someone wakes it. The lock is dropped whenever the tab is hidden, so
 * it is asked for again each time the page becomes visible.
 *
 * Browsers without the Wake Lock API (or that refuse it, e.g. on low battery)
 * simply carry on without it.
 */
export function useWakeLock(active: boolean) {
    useEffect(() => {
        if (!active || !('wakeLock' in navigator)) return;
        let lock: WakeLockSentinel | null = null;
        let cancelled = false;
        const request = () => {
            navigator.wakeLock.request('screen')
                .then(l => {
                    if (cancelled) l.release().catch(() => {});
                    else lock = l;
                })
                .catch(() => {});
        };
        const onVisible = () => { if (document.visibilityState === 'visible') request(); };
        request();
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            cancelled = true;
            document.removeEventListener('visibilitychange', onVisible);
            lock?.release().catch(() => {});
        };
    }, [active]);
}
