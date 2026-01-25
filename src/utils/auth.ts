export const getRoleFromToken = (token: string | null) => {
    if (!token) return null;
    try {
        const payload = token.split('.')[1];
        if (!payload) return null;
        const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(base64.length + (4 - (base64.length % 4 || 4)) % 4, '=');
        const decoded = JSON.parse(atob(padded));
        return decoded?.role ? String(decoded.role).toUpperCase() : null;
    } catch {
        return null;
    }
};

export const getDefaultRoute = (role: string | null) => {
    if (role === 'ADMIN') return '/admin';
    if (role === 'STAFF') return '/staff';
    if (role === 'PROVIDER') return '/provider';
    return '/book';
};
