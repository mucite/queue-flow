import { memo, useState } from 'react';
import SearchInput from '../ui/SearchInput';
import FilterSelect from '../ui/FilterSelect';
import { useTranslation } from 'react-i18next';
import { KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';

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

interface AdminUsersProps {
    users: AdminUser[];
    userQuery: string;
    userRoleFilter: string;
    userStatusFilter: string;
    error: string;
    success: string;
    isActioning?: boolean;
    onQueryChange: (query: string) => void;
    onRoleFilterChange: (role: string) => void;
    onStatusFilterChange: (status: string) => void;
    onLoadUsers: () => void;
    onUpdateUserStatus: (id: string, action: 'DEACTIVATE' | 'ACTIVATE' | 'DELETE', userRole?: string) => void;
    onProviderFreeze: (id: string, action: 'FREEZE' | 'UNFREEZE') => void;
    onReset2FA: (userId: string, userName: string) => void;
}

const AdminUsers = memo(function AdminUsers({
    users,
    userQuery,
    userRoleFilter,
    userStatusFilter,
    error,
    success,
    isActioning = false,
    onQueryChange,
    onRoleFilterChange,
    onStatusFilterChange,
    onLoadUsers,
    onUpdateUserStatus,
    onProviderFreeze,
    onReset2FA
}: AdminUsersProps) {
    const [deleteModal, setDeleteModal] = useState<{ open: boolean; userId: string; name: string }>({ open: false, userId: '', name: '' });

    const handleDeleteClick = (user: AdminUser) => {
        const name = user.businessName || `${user.firstName || ''} ${user.fatherName || ''}`.trim() || 'this user';
        setDeleteModal({ open: true, userId: user._id, name });
    };

    const { t } = useTranslation();

    const confirmDelete = () => {
        onUpdateUserStatus(deleteModal.userId, 'DELETE');
        setDeleteModal({ open: false, userId: '', name: '' });
    };

    return (
        <>
        <div className="space-y-6">
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                <h3 className="text-lg font-semibold">{t('adminDashboard.users.title')}</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                    <SearchInput
                        value={userQuery}
                        onChange={onQueryChange}
                        placeholder={t('adminDashboard.users.searchPlaceholder')}
                        label={t('adminDashboard.users.searchLabel', 'Search users')}
                    />
                    <FilterSelect
                        value={userRoleFilter}
                        onChange={onRoleFilterChange}
                        label={t('adminDashboard.users.filterByRole', 'Filter by role')}
                        allLabel={t('adminDashboard.users.allRoles')}
                        options={[
                            { value: 'ADMIN', label: t('adminDashboard.roles.admin') },
                            { value: 'PROVIDER', label: t('adminDashboard.roles.provider') },
                            { value: 'STAFF', label: t('adminDashboard.roles.staff') },
                            { value: 'CUSTOMER', label: t('adminDashboard.roles.customer') },
                        ]}
                    />
                    <FilterSelect
                        value={userStatusFilter}
                        onChange={onStatusFilterChange}
                        label={t('adminDashboard.users.filterByStatus', 'Filter by status')}
                        allLabel={t('adminDashboard.users.allStatuses')}
                        options={[
                            { value: 'ACTIVE', label: t('adminDashboard.users.statusActive') },
                            { value: 'DEACTIVATED', label: t('adminDashboard.users.statusDeactivated') },
                            { value: 'FROZEN', label: t('adminDashboard.users.statusFrozenDeclined') },
                        ]}
                    />
                </div>
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={onLoadUsers}
                        className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold"
                    >
                        {t('adminDashboard.load')}
                    </button>
                </div>
                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                        {error}
                    </div>
                )}
                {success && (
                    <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium">
                        {success}
                    </div>
                )}
                {users.length === 0 ? (
                    <p className="text-sm text-gray-500">{t('adminDashboard.users.none')}</p>
                ) : (
                    <div className="space-y-2 text-sm">
                        {users.map(user => (
                            <div key={user._id} className="border border-gray-100 rounded-xl p-3">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                    <div>
                                        {user.businessName && user.role === 'PROVIDER' ? (
                                            <>
                                                <div className="font-bold text-gray-900">{user.businessName}</div>
                                                <div className="text-xs text-gray-500">{t('adminDashboard.users.byOwner', { name: `${user.firstName} ${user.fatherName}` })}</div>
                                            </>
                                        ) : (
                                            <div className="font-semibold text-gray-900">
                                                {user.firstName} {user.fatherName}
                                            </div>
                                        )}
                                        <div className="text-gray-500 text-xs mt-1">{user.phone} • {user.role}</div>
                                        <div className="text-xs text-gray-400">
                                            {user.deletedAt
                                                ? <span className="text-red-600 font-semibold">{t('adminDashboard.users.statusDeleted')}</span>
                                                : user.isActive === false ? t('adminDashboard.users.statusDeactivated') : t('adminDashboard.users.statusActive')}
                                            {user.isFrozen ? ` • ${t('adminDashboard.services.statusFrozen')}` : ''}
                                            {['STAFF', 'ADMIN', 'PROVIDER'].includes(user.role) && (
                                                <span className={user.twoFactorEnabled ? 'text-emerald-600 font-semibold' : 'text-amber-600'}>
                                                    {' • '}
                                                    {user.twoFactorEnabled ? (
                                                        <span className="inline-flex items-center gap-1">
                                                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />{t('adminDashboard.users.twoFactorOn')}
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1">
                                                            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />{t('adminDashboard.users.twoFactorOff')}
                                                        </span>
                                                    )}
                                                </span>
                                            )}
                                        </div>
                                        {user.isFrozen && user.frozenReason && (
                                            <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2 py-1 mt-1">
                                                <strong>{t('adminDashboard.users.reason')}</strong> {user.frozenReason}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {user.isActive === false ? (
                                            <button
                                                type="button"
                                                onClick={() => onUpdateUserStatus(user._id, 'ACTIVATE')}
                                                disabled={isActioning}
                                                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                {t('adminDashboard.users.activate')}
                                            </button>
                                        ) : user.role !== 'ADMIN' && (
                                            // Deactivating an admin (yourself included) can lock everyone out; the API refuses it
                                            <button
                                                type="button"
                                                onClick={() => onUpdateUserStatus(user._id, 'DEACTIVATE')}
                                                disabled={isActioning}
                                                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                {t('adminDashboard.users.deactivate')}
                                            </button>
                                        )}
                                        {/* Admins can't be deleted (the API refuses), and a deleted user has nothing left to delete */}
                                        {user.role !== 'ADMIN' && !user.deletedAt && (
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteClick(user)}
                                                disabled={isActioning}
                                                className="px-3 py-1.5 text-xs font-bold rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                {t('common.delete')}
                                            </button>
                                        )}
                                        {['STAFF', 'ADMIN', 'PROVIDER'].includes(user.role) && user.twoFactorEnabled && (
                                            <button
                                                type="button"
                                                onClick={() => onReset2FA(user._id, `${user.firstName} ${user.fatherName}`)}
                                                disabled={isActioning}
                                                className="px-3 py-1.5 text-xs font-bold rounded-lg border border-purple-200 text-purple-600 hover:bg-purple-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                                title={t('adminDashboard.users.reset2FATitle')}
                                            >
                                                <span className="inline-flex items-center gap-1.5">
                                                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />{t('adminDashboard.users.reset2FA')}
                                                </span>
                                            </button>
                                        )}
                                        {user.role === 'PROVIDER' && (
                                            <>
                                                {user.isFrozen ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => onProviderFreeze(user._id, 'UNFREEZE')}
                                                        disabled={isActioning}
                                                        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                                    >
                                                        {t('adminDashboard.users.unfreeze')}
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => onProviderFreeze(user._id, 'FREEZE')}
                                                        disabled={isActioning}
                                                        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                                    >
                                                        {t('adminDashboard.users.freeze')}
                                                    </button>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>

        {/* Delete confirmation modal */}
        {deleteModal.open && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                            <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-900">{t('adminDashboard.users.deleteUser')}</h3>
                            <p className="text-sm text-gray-500 mt-0.5">{t('adminDashboard.users.deleteWarning')}</p>
                        </div>
                    </div>
                    <p className="text-sm text-gray-700 mb-6">
                        {t('adminDashboard.users.deleteConfirm', { name: deleteModal.name })}
                    </p>
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={() => setDeleteModal({ open: false, userId: '', name: '' })}
                            className="flex-1 px-4 py-2 rounded-lg border border-gray-200 text-gray-700 font-semibold text-sm hover:bg-gray-50 transition"
                        >
                            {t('common.cancel')}
                        </button>
                        <button
                            type="button"
                            onClick={confirmDelete}
                            className="flex-1 px-4 py-2 rounded-lg bg-red-600 text-white font-semibold text-sm hover:bg-red-700 transition"
                        >
                            {t('common.delete')}
                        </button>
                    </div>
                </div>
            </div>
        )}
        </>
    );
});

export default AdminUsers;