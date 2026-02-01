import { useMemo } from 'react';
import { useNetworkStatus } from './useNetworkStatus';

/**
 * Returns a network-aware polling interval that adjusts based on connection quality.
 * On slow/LAN connections, reduces polling frequency to save bandwidth.
 *
 * @param fastInterval - Interval in ms for good connections (default: 5000ms)
 * @param slowInterval - Interval in ms for slow/LAN connections (default: 15000ms)
 * @returns The appropriate interval based on network conditions
 *
 * @example
 * const interval = useNetworkAwareInterval(5000, 20000);
 *
 * const { data } = useQuery({
 *   queryKey: ['appointments'],
 *   queryFn: fetchAppointments,
 *   refetchInterval: interval, // Automatically adjusts based on network
 * });
 */
export function useNetworkAwareInterval(
  fastInterval = 5000,
  slowInterval = 15000
): number {
  const { isOnline, isLAN } = useNetworkStatus();

  return useMemo(() => {
    // Offline: disable polling (return 0)
    if (!isOnline) {
      return 0;
    }

    // LAN mode or slow connection: use slower interval to save bandwidth
    if (isLAN) {
      return slowInterval;
    }

    // Check browser connection API if available (Chrome, Edge, Opera)
    if ('connection' in navigator) {
      const connection = (navigator as any).connection;
      const effectiveType = connection?.effectiveType;

      // Slow connection types (2g, slow-2g): use slower interval
      if (effectiveType === 'slow-2g' || effectiveType === '2g') {
        return slowInterval;
      }

      // 3g: use middle ground
      if (effectiveType === '3g') {
        return Math.round((fastInterval + slowInterval) / 2);
      }

      // 4g or better: use fast interval
      return fastInterval;
    }

    // Default to fast interval if we can't determine connection quality
    return fastInterval;
  }, [isOnline, isLAN, fastInterval, slowInterval]);
}