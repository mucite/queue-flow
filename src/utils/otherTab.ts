import { getDefaultRoute } from './auth';

export const NOTICE_KEY = 'otherTabNotice';

/**
 * One browser keeps one sign-in, shared by all its tabs. Signing out, or in
 * as someone else, in one tab used to leave the others on a login page with
 * no word of why, which read as a random "session expired". Follow the other
 * tab and say what happened.
 */
export function followOtherTab(event: StorageEvent) {
    if (event.key !== 'role' || event.oldValue === event.newValue || !event.oldValue) return;
    const business = ['ADMIN', 'PROVIDER', 'STAFF'].includes(event.oldValue);
    const loginPath = business ? '/business/login' : '/login';
    // The session itself ran out, in whichever tab noticed first
    const reason = localStorage.getItem('signOutReason') ?? '';
    if (!event.newValue && reason.startsWith('expired:') && Date.now() - Number(reason.slice(8)) < 10_000) {
        window.location.href = `${loginPath}?sessionExpired=true`;
        return;
    }
    try {
        sessionStorage.setItem(NOTICE_KEY, JSON.stringify({ from: event.oldValue, to: event.newValue }));
    } catch { /* the move below still happens, only without the note */ }
    window.location.href = event.newValue ? getDefaultRoute(event.newValue) : loginPath;
}
