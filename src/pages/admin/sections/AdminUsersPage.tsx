import { useState, useCallback, useEffect } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../../api/axios';
import AdminUsers from '../../../components/admin/AdminUsers';

interface AdminUser {
    _id: string;
    firstName?: string;
    fatherName?: string;
    phone?: string;
    role: string;
    businessName?: string;
    licenseNumber?: string;
    isActive?: boolean;
    isFrozen?: boolean;
    frozenReason?: string;
    createdAt?: string;
    deletedAt?: string;
    twoFactorEnabled?: boolean;
}

export default function AdminUsersPage() {
    const { t } = useTranslation();
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [userQuery, setUserQuery] = useState('');
    const [userRoleFilter, setUserRoleFilter] = useState('');
    const [userStatusFilter, setUserStatusFilter] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [isActioning, setIsActioning] = useState(false);

    const loadUsers = useCallback(async () => {
        setError('');
        setSuccess('');
        try {
            const res = await axiosInstance.get('/users', {
                params: {
                    q: userQuery || undefined,
                    role: userRoleFilter || undefined,
                    status: userStatusFilter || undefined
                }
            });
            const data = Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.items) ? res.data.items : []);
            setUsers(data);
        } catch (err) {
            const message = axios.isAxiosError(err) && err.response?.data?.message
                ? err.response.data.message
                : 'Failed to load users';
            setError(message);
        }
    }, [userQuery, userRoleFilter, userStatusFilter]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- refetch when the filters change; the loader's synchronous error/success reset is shared with the reload after each user action
        loadUsers();
    }, [loadUsers]);

    const updateUserStatus = async (id: string, action: 'DEACTIVATE' | 'ACTIVATE' | 'DELETE') => {
        setIsActioning(true);
        setError('');
        setSuccess('');
        try {
            if (action === 'DELETE') {
                await axiosInstance.delete(`/users/${id}`);
                setSuccess(t('adminDashboard.users.deleteSuccess'));
            } else {
                // Separate endpoints rather than one /status route, which was
                // never implemented and returned 404 on every click.
                const isActive = action === 'ACTIVATE';
                await axiosInstance.patch(`/users/${id}/${isActive ? 'activate' : 'deactivate'}`);
                setSuccess(isActive ? 'User activated' : 'User deactivated');
            }
            await loadUsers();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : t('adminDashboard.errors.updateUserStatus');
            setError(message);
        } finally {
            setIsActioning(false);
        }
    };


    const setProviderFreeze = async (id: string, action: 'FREEZE' | 'UNFREEZE') => {
        setIsActioning(true);
        setError('');
        setSuccess('');
        try {
            const freeze = action === 'FREEZE';
            if (freeze) {
                // The endpoint requires a reason of 10-500 characters. Ask for it
                // and check the length here rather than letting the request fail
                // validation server-side.
                const reason = window.prompt('Why is this provider being frozen? (10-500 characters)')?.trim();
                if (!reason) return;
                if (reason.length < 10 || reason.length > 500) {
                    setError('Freeze reason must be between 10 and 500 characters.');
                    return;
                }
                await axiosInstance.patch(`/users/providers/${id}/freeze`, { reason });
                setSuccess('Provider frozen');
            } else {
                await axiosInstance.patch(`/users/providers/${id}/unfreeze`);
                setSuccess('Provider unfrozen');
            }
            await loadUsers();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : t('adminDashboard.errors.updateFreezeStatus');
            setError(message);
        } finally {
            setIsActioning(false);
        }
    };

    const reset2FA = async (userId: string) => {
        setIsActioning(true);
        setError('');
        setSuccess('');
        try {
            await axiosInstance.post('/auth/admin/reset-2fa', { userId });
            setSuccess('2FA reset successfully');
            await loadUsers();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : t('adminDashboard.errors.reset2FA');
            setError(message);
        } finally {
            setIsActioning(false);
        }
    };

    return (
        <AdminUsers
            users={users}
            userQuery={userQuery}
            userRoleFilter={userRoleFilter}
            userStatusFilter={userStatusFilter}
            error={error}
            success={success}
            isActioning={isActioning}
            onQueryChange={setUserQuery}
            onRoleFilterChange={setUserRoleFilter}
            onStatusFilterChange={setUserStatusFilter}
            onLoadUsers={loadUsers}
            onUpdateUserStatus={updateUserStatus}
            onProviderFreeze={setProviderFreeze}
            onReset2FA={reset2FA}
        />
    );
}
