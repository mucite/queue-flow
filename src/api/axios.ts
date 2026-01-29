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

    // Log 401 errors for debugging
    if (error.response?.status === 401) {
        console.warn('401 Unauthorized:', error.config?.url);
    }

    return Promise.reject(error);
});

export default instance;
