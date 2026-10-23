import { memo, useState } from 'react';
import SearchInput from '../ui/SearchInput';
import FilterSelect from '../ui/FilterSelect';
import { useTranslation } from 'react-i18next';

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
    onProviderFreeze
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
            <div className="bg-white border border-line rounded-lg p-5 sm:p-6 space-y-4">
                <h3 className="text-lg font-semibold text-ink">{t('adminDashboard.users.title')}</h3>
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
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        {t('adminDashboard.load')}
                    </button>
                </div>
                {error && (
                    <div className="rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800">
                        {error}
                    </div>
                )}
                {success && (
                    <div className="rounded-lg border px-4 py-3 text-sm bg-green-50 border-green-200 text-green-800">
                        {success}
                    </div>
                )}
                {users.length === 0 ? (
                    <p className="text-sm text-muted">{t('adminDashboard.users.none')}</p>
                ) : (
                    <div className="space-y-2 text-sm">
                        {users.map(user => (
                            <div key={user._id} className="border border-line rounded-lg p-4">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                    <div>
                                        {user.businessName && user.role === 'PROVIDER' ? (
                                            <>
                                                <div className="font-semibold text-ink">{user.businessName}</div>
                                                <div className="text-xs text-muted">{t('adminDashboard.users.byOwner', { name: `${user.firstName} ${user.fatherName}` })}</div>
                                            </>
                                        ) : (
                                            <div className="font-semibold text-ink">
                                                {user.firstName} {user.fatherName}
                                            </div>
                                        )}
                                        <div className="text-muted text-xs mt-1">{user.phone} • {user.role}</div>
                                        <div className="text-xs text-muted">
                                            {user.deletedAt
                                                ? <span className="text-red-700 font-medium">{t('adminDashboard.users.statusDeleted')}</span>
                                                : user.isActive === false ? t('adminDashboard.users.statusDeactivated') : t('adminDashboard.users.statusActive')}
                                            {user.isFrozen ? ` • ${t('adminDashboard.services.statusFrozen')}` : ''}
                                        </div>
                                        {user.isFrozen && user.frozenReason && (
                                            <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-md px-2 py-1 mt-1">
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
                                                className="inline-flex items-center justify-center rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed bg-brand hover:bg-brand-dark text-white"
                                            >
                                                {t('adminDashboard.users.activate')}
                                            </button>
                                        ) : user.role !== 'ADMIN' && (
                                            // Deactivating an admin (yourself included) can lock everyone out; the API refuses it
                                            <button
                                                type="button"
                                                onClick={() => onUpdateUserStatus(user._id, 'DEACTIVATE')}
                                                disabled={isActioning}
                                                className="inline-flex items-center justify-center rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed border border-line bg-white hover:bg-subtle text-ink"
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
                                                className="inline-flex items-center justify-center rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed border border-red-200 bg-white text-red-700 hover:bg-red-50"
                                            >
                                                {t('common.delete')}
                                            </button>
                                        )}
                                        {user.role === 'PROVIDER' && (
                                            <>
                                                {user.isFrozen ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => onProviderFreeze(user._id, 'UNFREEZE')}
                                                        disabled={isActioning}
                                                        className="inline-flex items-center justify-center rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed bg-brand hover:bg-brand-dark text-white"
                                                    >
                                                        {t('adminDashboard.users.unfreeze')}
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => onProviderFreeze(user._id, 'FREEZE')}
                                                        disabled={isActioning}
                                                        className="inline-flex items-center justify-center rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed border border-red-200 bg-white text-red-700 hover:bg-red-50"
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
                <div className="bg-white border border-line rounded-lg shadow-xs max-w-sm w-full p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center shrink-0">
                            <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                        </div>
                        <div>
                            <h3 className="text-base font-semibold text-ink">{t('adminDashboard.users.deleteUser')}</h3>
                            <p className="text-sm text-muted mt-0.5">{t('adminDashboard.users.deleteWarning')}</p>
                        </div>
                    </div>
                    <p className="text-sm text-body mb-6">
                        {t('adminDashboard.users.deleteConfirm', { name: deleteModal.name })}
                    </p>
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={() => setDeleteModal({ open: false, userId: '', name: '' })}
                            className="flex-1 inline-flex items-center justify-center rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-5 py-2.5 transition-colors"
                        >
                            {t('common.cancel')}
                        </button>
                        <button
                            type="button"
                            onClick={confirmDelete}
                            className="flex-1 inline-flex items-center justify-center rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-5 py-2.5 transition-colors"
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