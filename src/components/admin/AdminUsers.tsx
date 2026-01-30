import { memo } from 'react';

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
    onQueryChange: (query: string) => void;
    onRoleFilterChange: (role: string) => void;
    onStatusFilterChange: (status: string) => void;
    onLoadUsers: () => void;
    onUpdateUserStatus: (id: string, action: 'DEACTIVATE' | 'ACTIVATE' | 'DELETE', userRole?: string) => void;
    onRemindInvoices: (id: string) => void;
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
    onQueryChange,
    onRoleFilterChange,
    onStatusFilterChange,
    onLoadUsers,
    onUpdateUserStatus,
    onRemindInvoices,
    onProviderFreeze,
    onReset2FA
}: AdminUsersProps) {

    return (
        <div className="space-y-6">
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                <h3 className="text-lg font-semibold">User Management</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                    <input
                        type="text"
                        value={userQuery}
                        onChange={e => onQueryChange(e.target.value)}
                        placeholder="Search name or phone"
                        className="border border-gray-200 rounded-lg p-2"
                    />
                    <select
                        value={userRoleFilter}
                        onChange={e => onRoleFilterChange(e.target.value)}
                        className="border border-gray-200 rounded-lg p-2"
                    >
                        <option value="">All roles</option>
                        <option value="ADMIN">Admin</option>
                        <option value="PROVIDER">Provider</option>
                        <option value="STAFF">Staff</option>
                        <option value="CUSTOMER">Customer</option>
                    </select>
                    <select
                        value={userStatusFilter}
                        onChange={e => onStatusFilterChange(e.target.value)}
                        className="border border-gray-200 rounded-lg p-2"
                    >
                        <option value="">All statuses</option>
                        <option value="ACTIVE">Active</option>
                        <option value="DEACTIVATED">Deactivated</option>
                        <option value="FROZEN">Frozen/Declined</option>
                    </select>
                </div>
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={onLoadUsers}
                        className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold"
                    >
                        Load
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
                    <p className="text-sm text-gray-500">No users found.</p>
                ) : (
                    <div className="space-y-2 text-sm">
                        {users.map(user => (
                            <div key={user._id} className="border border-gray-100 rounded-xl p-3">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                    <div>
                                        {user.businessName && user.role === 'PROVIDER' ? (
                                            <>
                                                <div className="font-bold text-gray-900">{user.businessName}</div>
                                                <div className="text-xs text-gray-500">by {user.firstName} {user.fatherName}</div>
                                            </>
                                        ) : (
                                            <div className="font-semibold text-gray-900">
                                                {user.firstName} {user.fatherName}
                                            </div>
                                        )}
                                        <div className="text-gray-500 text-xs mt-1">{user.phone} • {user.role}</div>
                                        <div className="text-xs text-gray-400">
                                            {user.isActive === false ? 'Deactivated' : 'Active'}
                                            {user.isFrozen ? ` • Frozen` : ''}
                                            {['STAFF', 'ADMIN', 'PROVIDER'].includes(user.role) && (
                                                <span className={user.twoFactorEnabled ? 'text-emerald-600 font-semibold' : 'text-amber-600'}>
                                                    {' • '}
                                                    {user.twoFactorEnabled ? '🔐 2FA Enabled' : '⚠️ 2FA Not Set'}
                                                </span>
                                            )}
                                        </div>
                                        {user.isFrozen && user.frozenReason && (
                                            <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2 py-1 mt-1">
                                                <strong>Reason:</strong> {user.frozenReason}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {user.isActive === false ? (
                                            <button
                                                type="button"
                                                onClick={() => onUpdateUserStatus(user._id, 'ACTIVATE')}
                                                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                            >
                                                Activate
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => onUpdateUserStatus(user._id, 'DEACTIVATE')}
                                                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-600 text-white hover:bg-amber-700"
                                            >
                                                Deactivate
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => onUpdateUserStatus(user._id, 'DELETE', user.role)}
                                            className="px-3 py-1.5 text-xs font-bold rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                                        >
                                            Delete
                                        </button>
                                        {['STAFF', 'ADMIN', 'PROVIDER'].includes(user.role) && user.twoFactorEnabled && (
                                            <button
                                                type="button"
                                                onClick={() => onReset2FA(user._id, `${user.firstName} ${user.fatherName}`)}
                                                className="px-3 py-1.5 text-xs font-bold rounded-lg border border-purple-200 text-purple-600 hover:bg-purple-50"
                                                title="Reset Two-Factor Authentication"
                                            >
                                                🔐 Reset 2FA
                                            </button>
                                        )}
                                        {user.role === 'PROVIDER' && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => onRemindInvoices(user._id)}
                                                    className="px-3 py-1.5 text-xs font-bold rounded-lg border border-blue-200 text-blue-600 hover:bg-blue-50"
                                                >
                                                    Remind invoices
                                                </button>
                                                {user.isFrozen ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => onProviderFreeze(user._id, 'UNFREEZE')}
                                                        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                                    >
                                                        Unfreeze
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => onProviderFreeze(user._id, 'FREEZE')}
                                                        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-red-600 text-white hover:bg-red-700"
                                                    >
                                                        Freeze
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
    );
});

export default AdminUsers;