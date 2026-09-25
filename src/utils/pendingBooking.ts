/**
 * Hand-off from a business's public page (reached from its website widget) to
 * the booking flow. Kept for the browser session so it survives the detour
 * through login, sign-up or phone verification; the booking page takes it once.
 */
const KEY = 'pendingBooking';

export interface PendingBooking {
    serviceId: string;
    subcity: string;
}

export const savePendingBooking = (booking: PendingBooking) => {
    try {
        sessionStorage.setItem(KEY, JSON.stringify(booking));
    } catch { /* storage blocked: the visitor just picks the service again */ }
};

/** Returns the pending booking, if any, and clears it so it is used only once. */
export const takePendingBooking = (): PendingBooking | null => {
    try {
        const raw = sessionStorage.getItem(KEY);
        if (!raw) return null;
        sessionStorage.removeItem(KEY);
        const parsed = JSON.parse(raw) as Partial<PendingBooking>;
        return parsed.serviceId ? { serviceId: parsed.serviceId, subcity: parsed.subcity || '' } : null;
    } catch {
        return null;
    }
};
