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

/** A call still unanswered after this long shows red on the TV and the staff card. */
export const NO_SHOW_MS = 90_000;

/**
 * How far the server's clock is ahead of this device's, from the
 * X-Server-Time header the API puts on every response. Null when it's missing.
 */
export function serverClockOffset(header: string | null | undefined): number | null {
    const serverNow = Number(header);
    return header && Number.isFinite(serverNow) ? serverNow - Date.now() : null;
}

/**
 * When a number was called, on this device's clock: the server's call time
 * moved by the clock offset, so a screen or counter opened (or reloaded) after
 * the call still counts from the call, and a device with the wrong time still
 * agrees with the others. `seenAt` is the fallback when either is unknown, and
 * the answer is never later than it.
 */
export function localCallTime(calledAt: string | null | undefined, offset: number | null, seenAt: number): number {
    const server = calledAt ? Date.parse(calledAt) : NaN;
    if (offset === null || !Number.isFinite(server)) return seenAt;
    return Math.min(seenAt, server - offset);
}

export interface QueuePerson {
    _id: string;
    queueNumber: number;
    appointmentDate: string;
    status: 'WAITING' | 'SERVING';
    assignedDeskNumber?: number;
    serviceId?: string;
    calledAt?: string | null;
    arrivedAt?: string | null;   // staff confirmed the customer came up
}

interface QueueService {
    _id: string;
    name: string;
    category?: string;
    /** Own names for the rooms or chairs, by desk number */
    deskLabels?: string[];
    waitingCount: number;
}

export interface QueuePayload {
    serving: QueuePerson[];
    waiting: QueuePerson[];
    services?: QueueService[];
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

            if (!cached) return null;

            const parsed: CachedData = JSON.parse(cached);

            // Check if cache is expired
            const age = Date.now() - parsed.timestamp;
            if (age > CACHE_EXPIRY) {
                this.clear(slug);
                return null;
            }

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
        } catch {
            return null;
        }
    }
}
