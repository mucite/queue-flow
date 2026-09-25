

export const getDefaultRoute = (role: string | null) => {
    if (role === 'ADMIN') return '/admin';
    if (role === 'STAFF') return '/staff';
    if (role === 'PROVIDER') return '/provider';
    return '/book';
};
