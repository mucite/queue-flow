/**
 * Queue Cache Utility
 * Manages offline caching of queue data for LAN operation
 *
 * ⚠️ IMPORTANT: This cache is ONLY for public queue displays (read-only)
 * DO NOT use this for:
 * - Staff operations (serve, complete, miss)
 * - Admin operations
 * - Customer bookings
 * - Any data modification operations
 *
 * This cache is for DISPLAY PURPOSES ONLY when network is unavailable.
 */

interface QueuePerson {
    _id: string;
    queueNumber: number;
    appointmentDate: string;
    status: 'WAITING' | 'SERVING';
    userId?: { firstName?: string; fatherName?: string };
    assignedDeskNumber?: number;
}

interface QueuePayload {
    serving: QueuePerson[];
    waiting: QueuePerson[];
}

interface CachedData {
    data: QueuePayload;
    timestamp: number;
    slug: string;
}

const CACHE_KEY_PREFIX = 'queue_cache_';
const CACHE_EXPIRY = 24 * 60 * 60 * 1000; // 24 hours

export class QueueCache {
    /**
     * Save queue data to localStorage
     */
    static save(slug: string, data: QueuePayload): void {
        try {
            const cacheKey = `${CACHE_KEY_PREFIX}${slug}`;
            const cached: CachedData = {
                data,
                timestamp: Date.now(),
                slug
            };
            localStorage.setItem(cacheKey, JSON.stringify(cached));
            console.log('[QueueCache] Saved queue data for', slug);
        } catch (error) {
            console.error('[QueueCache] Failed to save:', error);
        }
    }

    /**
     * Load queue data from localStorage
     */
    static load(slug: string): QueuePayload | null {
        try {
            const cacheKey = `${CACHE_KEY_PREFIX}${slug}`;
            const cached = localStorage.getItem(cacheKey);

            if (!cached) {
                console.log('[QueueCache] No cached data for', slug);
                return null;
            }

            const parsed: CachedData = JSON.parse(cached);

            // Check if cache is expired
            const age = Date.now() - parsed.timestamp;
            if (age > CACHE_EXPIRY) {
                console.log('[QueueCache] Cache expired for', slug);
                this.clear(slug);
                return null;
            }

            console.log('[QueueCache] Loaded cached data for', slug, `(${Math.round(age / 1000 / 60)} minutes old)`);
            return parsed.data;
        } catch (error) {
            console.error('[QueueCache] Failed to load:', error);
            return null;
        }
    }

    /**
     * Clear cache for a specific slug
     */
    static clear(slug: string): void {
        try {
            const cacheKey = `${CACHE_KEY_PREFIX}${slug}`;
            localStorage.removeItem(cacheKey);
            console.log('[QueueCache] Cleared cache for', slug);
        } catch (error) {
            console.error('[QueueCache] Failed to clear:', error);
        }
    }

    /**
     * Clear all queue caches
     */
    static clearAll(): void {
        try {
            const keys = Object.keys(localStorage);
            keys.forEach(key => {
                if (key.startsWith(CACHE_KEY_PREFIX)) {
                    localStorage.removeItem(key);
                }
            });
            console.log('[QueueCache] Cleared all caches');
        } catch (error) {
            console.error('[QueueCache] Failed to clear all:', error);
        }
    }

    /**
     * Get cache age in milliseconds
     */
    static getAge(slug: string): number | null {
        try {
            const cacheKey = `${CACHE_KEY_PREFIX}${slug}`;
            const cached = localStorage.getItem(cacheKey);

            if (!cached) return null;

            const parsed: CachedData = JSON.parse(cached);
            return Date.now() - parsed.timestamp;
        } catch (error) {
            return null;
        }
    }
}
