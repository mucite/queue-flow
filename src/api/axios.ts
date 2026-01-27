import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

const instance = axios.create({
    baseURL: API_URL,
    headers: { 'Content-Type': 'application/json' },
    withCredentials: true
});

let pendingRequests = 0;
const notifyLoading = () => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('loading-change', { detail: pendingRequests > 0 }));
    }
};

instance.interceptors.request.use(config => {
    pendingRequests += 1;
    notifyLoading();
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

    // Handle 401 unauthorized - session expired
    if (error.response?.status === 401 && typeof window !== 'undefined') {
        const currentPath = window.location.pathname;
        // Only clear auth if not already on login/register pages
        if (currentPath !== '/login' && currentPath !== '/register' && !currentPath.startsWith('/provider/register')) {
            localStorage.removeItem('role');
            window.dispatchEvent(new Event('auth-change'));
            window.location.href = '/login';
        }
    }

    return Promise.reject(error);
});

export default instance;
