import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const instance = axios.create({ baseURL: API_URL, headers: { 'Content-Type': 'application/json'} });

let pendingRequests = 0;
const notifyLoading = () => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('loading-change', { detail: pendingRequests > 0 }));
    }
};

instance.interceptors.request.use(config => {
    pendingRequests += 1;
    notifyLoading();
    const token = localStorage.getItem('token');
    if(token) config.headers.Authorization = `Bearer ${token}`;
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
    return Promise.reject(error);
});

export default instance;
