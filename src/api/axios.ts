import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

const instance = axios.create({
    baseURL: API_URL,
    headers: { 'Content-Type': 'application/json' },
    withCredentials: true,
    timeout: 30000 // 30 second timeout
});

let pendingRequests = 0;
const notifyLoading = () => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('loading-change', { detail: pendingRequests > 0 }));
    }
};

// Telegram Mini App detection — platform is always a non-empty string in real Mini Apps
// (unlike initData which can be empty when launched without parameters)
const isTelegram = () =>
    typeof window !== 'undefined' &&
    (!!(window as any).Telegram?.WebApp?.platform || /Telegram/i.test(navigator.userAgent));

instance.interceptors.request.use(config => {
    pendingRequests += 1;
    notifyLoading();
    if (isTelegram()) {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
    }
    return config;
}, error => {
    pendingRequests = Math.max(0, pendingRequests - 1);
    notifyLoading();
    return Promise.reject(error);
});

instance.interceptors.response.use(response => {
    pendingRequests = Math.max(0, pendingRequests - 1);
    notifyLoading();
    return response;
}, error => {
    pendingRequests = Math.max(0, pendingRequests - 1);
    notifyLoading();

    // Log errors for debugging
    if (error.code === 'ECONNABORTED') {
        console.error('Request timeout:', error.config?.url);
    } else if (error.response?.status === 401) {
        console.warn('401 Unauthorized - Session expired:', error.config?.url);

        // Handle session expiration
        if (typeof window !== 'undefined') {
            const currentPath = window.location.pathname;
            const currentSearch = window.location.search;

            // Don't redirect if already on login/register pages OR already being redirected
            const isOnAuthPage = currentPath.startsWith('/login') ||
                                currentPath.startsWith('/register') ||
                                currentPath.startsWith('/admin/login');
            const alreadyRedirecting = currentSearch.includes('sessionExpired=true');

            if (!isOnAuthPage && !alreadyRedirecting) {
                // Clear ALL auth-related local storage
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                localStorage.removeItem('role');  // ← FIX: Also clear role to prevent infinite loop

                // Dispatch auth change event to update app state
                window.dispatchEvent(new Event('auth-change'));

                // Redirect to login with session expired message
                window.location.href = '/login?sessionExpired=true';
                return Promise.reject(error);
            }
        }
    } else if (!error.response) {
        console.error('Network error:', error.message);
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
