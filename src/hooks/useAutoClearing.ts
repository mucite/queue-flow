import { useEffect } from 'react';

/**
 * Custom hook to automatically clear a message/state after a delay
 * @param value - The value to watch (message, error, etc.)
 * @param clearFn - Function to call to clear the value
 * @param delay - Delay in milliseconds (default: 5000)
 */
export function useAutoClearing<T>(
    value: T,
    clearFn: () => void,
    delay: number = 5000
) {
    useEffect(() => {
        if (value) {
            const timer = setTimeout(clearFn, delay);
            return () => clearTimeout(timer);
        }
    }, [value, clearFn, delay]);
}
