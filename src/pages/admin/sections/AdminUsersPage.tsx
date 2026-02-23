import { useState, useCallback, useEffect } from 'react';
import axios from 'axios';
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
        loadUsers();
    }, [loadUsers]);

    const updateUserStatus = async (id: string, action: 'DEACTIVATE' | 'ACTIVATE' | 'DELETE') => {
        setIsActioning(true);
        setError('');
        setSuccess('');
        try {
            if (action === 'DELETE') {
                await axiosInstance.delete(`/users/${id}`);
                setSuccess('User deleted');
            } else {
                const isActive = action === 'ACTIVATE';
                await axiosInstance.patch(`/users/${id}/status`, { isActive });
                setSuccess('User status updated');
            }
            await loadUsers();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : 'Failed to update user status';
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
            const user = users.find(u => u._id === id);
            if (user?.phone) {
                const freeze = action === 'FREEZE';
                await axiosInstance.patch(`/providers/freeze`, { phone: user.phone, freeze });
                setSuccess(freeze ? 'Provider frozen' : 'Provider unfrozen');
                await loadUsers();
            }
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : 'Failed to update freeze status';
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
            const user = users.find(u => u._id === userId);
            if (user?.phone) {
                await axiosInstance.post(`/auth/admin-reset-2fa`, { phone: user.phone });
                setSuccess('2FA reset successfully');
                await loadUsers();
            }
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : 'Failed to reset 2FA';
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
