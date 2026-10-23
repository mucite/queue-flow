import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

declare module 'axios' {
    interface AxiosRequestConfig {
        /** Background refresh: don't cover the page with the loading overlay */
        silent?: boolean;
        /** The request that asks whether the session is still alive */
        sessionCheck?: boolean;
    }
}

const instance = axios.create({
    baseURL: API_URL,
    headers: { 'Content-Type': 'application/json' },
    withCredentials: true,
    timeout: 30000
});

// One endpoint refusing a request (a 401) used to sign the person out on the
// spot, even with a perfectly good session. Ask the server once whether the
// session is really over; requests failing together share the answer.
let sessionCheck: Promise<boolean> | null = null;
const sessionIsOver = (failedUrl?: string): Promise<boolean> => {
    if (failedUrl?.endsWith('/users/me')) return Promise.resolve(true);
    sessionCheck ??= instance.get('/users/me', { silent: true, sessionCheck: true })
        // No answer (offline, a deploy restarting the API) is not a sign-out
        .then(() => false, err => err?.response?.status === 401)
        .finally(() => { window.setTimeout(() => { sessionCheck = null; }, 5000); });
    return sessionCheck;
};

const endSession = () => {
    // Tells the other tabs this was an expiry, not a sign-out by hand
    localStorage.setItem('signOutReason', `expired:${Date.now()}`);
    // Clear ALL auth-related local storage
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('role');
    localStorage.removeItem('must_change_password');

    // Dispatch auth change event to update app state
    window.dispatchEvent(new Event('auth-change'));

    // Redirect to login with session expired message
    window.location.href = '/login?sessionExpired=true';
};

let pendingRequests = 0;
const notifyLoading = () => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('loading-change', { detail: pendingRequests > 0 }));
    }
};

instance.interceptors.request.use(config => {
    if (!config.silent) {
        pendingRequests += 1;
        notifyLoading();
    }
    // Inject Bearer token only when on a Telegram Mini App path.
    // Guards against stale tg_token interfering with normal cookie-based auth.
    const isOnTelegramPath = window.location.pathname.startsWith('/tg');
    const tgToken = sessionStorage.getItem('tg_token');
    if (isOnTelegramPath && tgToken && !config.headers['Authorization']) {
        config.headers['Authorization'] = `Bearer ${tgToken}`;
    }
    return config;
}, error => {
    if (!error?.config?.silent) {
        pendingRequests = Math.max(0, pendingRequests - 1);
        notifyLoading();
    }
    return Promise.reject(error);
});

instance.interceptors.response.use(response => {
    if (!response.config.silent) {
        pendingRequests = Math.max(0, pendingRequests - 1);
        notifyLoading();
    }
    return response;
}, error => {
    if (!error.config?.silent) {
        pendingRequests = Math.max(0, pendingRequests - 1);
        notifyLoading();
    }

    // Log errors for debugging
    if (error.code === 'ECONNABORTED') {
        console.error('Request timeout:', error.config?.url);
    } else if (error.response?.status === 401 && error.response?.data?.error !== 'WRONG_PASSWORD' && !error.config?.sessionCheck) {
        // (A mistyped current password on the change-password form is a 401
        // too, but the session is fine: let the form show it.)
        console.warn('401 Unauthorized - Session expired:', error.config?.url);
        if (typeof window !== 'undefined') {
            const currentPath = window.location.pathname;
            const currentSearch = window.location.search;

            // Don't redirect if already on login/register pages OR already being redirected
            const isOnAuthPage = currentPath.startsWith('/login') ||
                                currentPath.startsWith('/register') ||
                                currentPath.startsWith('/business/login') ||
                                currentPath.startsWith('/admin/login');
            const alreadyRedirecting = currentSearch.includes('sessionExpired=true');
            // Don't redirect Telegram Mini App paths — they handle auth themselves
            const isOnTelegramPath = currentPath.startsWith('/tg');

            if (!isOnTelegramPath) {
                // Clear any stale tg_token that may have caused the 401
                sessionStorage.removeItem('tg_token');
                sessionStorage.removeItem('tg_role');
            }

            if (!isOnAuthPage && !alreadyRedirecting && !isOnTelegramPath) {
                return sessionIsOver(error.config?.url).then(over => {
                    if (over) endSession();
                    return Promise.reject(error);
                });
            }
        }
    } else if (!error.response) {
        console.error('Network error:', error.message);
    }

    // Signed in with an issued password (also a session from before this
    // was enforced): the app shows only the change-password page until done
    if (error.response?.status === 403 && error.response?.data?.code === 'PASSWORD_CHANGE_REQUIRED'
        && typeof window !== 'undefined' && !localStorage.getItem('must_change_password')) {
        localStorage.setItem('must_change_password', '1');
        window.dispatchEvent(new Event('auth-change'));
    }

    // Handle maintenance mode
    if (error.response?.status === 503 && error.response?.data?.status === 'maintenance') {
        const maintenanceData = error.response.data;
        const maintenanceEnabled = import.meta.env.VITE_MAINTENANCE_MODE !== 'false';

        // Dispatch custom event for maintenance mode only if enabled
        if (maintenanceEnabled && typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('maintenance-mode', {
                detail: {
                    message: maintenanceData.message,
                    estimatedTime: maintenanceData.estimatedTime
                }
            }));
        }
    }

    return Promise.reject(error);
});

export default instance;
