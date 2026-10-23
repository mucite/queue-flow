import { memo } from 'react';
import FilterSelect from '../ui/FilterSelect';
import { useTranslation } from 'react-i18next';
import { Building2, Crown, User, UserCog, Users } from 'lucide-react';
import { formatEthiopianDateTime } from '../../utils/ethiopian';

interface SecurityEvent {
    _id: string;
    type: string;
    userId?: {
        firstName?: string;
        fatherName?: string;
        phone?: string;
        role?: string;
    };
    ip?: string;
    message?: string;
    createdAt?: string;
}

interface AdminSecurityProps {
    securityEvents: SecurityEvent[];
    securityEventTypeFilter: string;
    securityEventRoleFilter: string;
    language: 'en' | 'am';
    onTypeFilterChange: (type: string) => void;
    onRoleFilterChange: (role: string) => void;
    onRefresh: () => void;
}

const AdminSecurity = memo(function AdminSecurity({
    securityEvents,
    securityEventTypeFilter,
    securityEventRoleFilter,
    language,
    onTypeFilterChange,
    onRoleFilterChange,
    onRefresh
}: AdminSecurityProps) {
    const { t } = useTranslation();

    return (
        <div className="space-y-6">
            <div className="space-y-4">
                {/* Role Stats Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                        { role: 'CUSTOMER', label: t('adminDashboard.roles.customers'), icon: Users, color: 'bg-emerald-50 border-emerald-300 text-emerald-700' },
                        { role: 'PROVIDER', label: t('adminDashboard.roles.providers'), icon: Building2, color: 'bg-emerald-50 border-emerald-300 text-emerald-700' },
                        { role: 'STAFF', label: t('adminDashboard.roles.staffPlural'), icon: UserCog, color: 'bg-emerald-50 border-emerald-300 text-emerald-700' },
                        { role: 'ADMIN', label: t('adminDashboard.roles.admins'), icon: Crown, color: 'bg-emerald-50 border-emerald-300 text-emerald-700' }
                    ].map(({ role, label, icon: Icon, color }) => {
                        const count = securityEvents.filter(e => e.userId?.role === role).length;
                        const failures = securityEvents.filter(e =>
                            e.userId?.role === role &&
                            (e.type.includes('FAILED') || e.type.includes('RATE_LIMIT') || e.type.includes('UNAUTHORIZED'))
                        ).length;
                        return (
                            <button
                                key={role}
                                type="button"
                                onClick={() => onRoleFilterChange(securityEventRoleFilter === role ? '' : role)}
                                className={`border rounded-lg p-4 transition-colors ${
                                    securityEventRoleFilter === role
                                        ? `${color}`
                                        : 'bg-white border-line text-ink hover:border-emerald-300 hover:bg-subtle'
                                }`}
                            >
                                <div className="flex justify-center mb-1">
                                    <Icon className="w-5 h-5 text-brand" aria-hidden="true" />
                                </div>
                                <div className="text-sm text-muted">{label}</div>
                                <div className="mt-1 text-2xl font-semibold text-ink tabular-nums">{count}</div>
                                {failures > 0 && (
                                    <div className="text-xs text-red-700 font-medium mt-1">{t('adminDashboard.security.issues', { count: failures })}</div>
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Security Events List */}
                <div className="bg-white border border-line rounded-lg p-5 sm:p-6 space-y-4">
                    <div className="flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-semibold text-ink">{t('adminDashboard.security.title')}</h3>
                            <button
                                type="button"
                                onClick={onRefresh}
                                className="inline-flex items-center justify-center rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-4 py-2 transition-colors"
                            >
                                {t('adminDashboard.refresh')}
                            </button>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                            <FilterSelect
                                value={securityEventTypeFilter}
                                onChange={onTypeFilterChange}
                                label={t('adminDashboard.security.filterByType', 'Filter by event type')}
                                allLabel={t('adminDashboard.security.allEventTypes')}
                                options={[
                                    { value: 'LOGIN_FAILED', label: t('adminDashboard.security.loginFailed') },
                                    { value: 'LOGIN_RATE_LIMIT', label: t('adminDashboard.security.loginRateLimit') },
                                    { value: 'API_RATE_LIMIT', label: t('adminDashboard.security.apiRateLimit') },
                                ]}
                            />
                            <FilterSelect
                                value={securityEventRoleFilter}
                                onChange={onRoleFilterChange}
                                label={t('adminDashboard.security.filterByUserType', 'Filter by user type')}
                                allLabel={t('adminDashboard.security.allUserTypes')}
                                options={[
                                    { value: 'CUSTOMER', label: t('adminDashboard.roles.customer') },
                                    { value: 'PROVIDER', label: t('adminDashboard.roles.provider') },
                                    { value: 'STAFF', label: t('adminDashboard.roles.staff') },
                                    { value: 'ADMIN', label: t('adminDashboard.roles.admin') },
                                ]}
                            />
                        </div>
                    </div>
                    {securityEvents
                        .filter(e => !securityEventTypeFilter || e.type === securityEventTypeFilter)
                        .filter(e => !securityEventRoleFilter || e.userId?.role === securityEventRoleFilter)
                        .length === 0 ? (
                        <div className="text-center py-12">
                            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                            <p className="mt-4 text-sm text-muted">{t('adminDashboard.security.none')}</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {securityEvents
                                .filter(e => !securityEventTypeFilter || e.type === securityEventTypeFilter)
                                .filter(e => !securityEventRoleFilter || e.userId?.role === securityEventRoleFilter)
                                .map(event => {
                                    const isRateLimit = event.type.includes('RATE_LIMIT');
                                    const isFailed = event.type.includes('FAILED') || event.type.includes('UNAUTHORIZED');
                                    const isSuccess = event.type.includes('SUCCESS');

                                    let bgColor = 'bg-white';
                                    let borderColor = 'border-line';
                                    let iconColor = 'text-gray-400';
                                    let badgeColor = 'bg-subtle text-body';

                                    if (isRateLimit) {
                                        bgColor = 'bg-white';
                                        borderColor = 'border-red-200';
                                        iconColor = 'text-red-600';
                                        badgeColor = 'bg-red-50 text-red-700';
                                    } else if (isFailed) {
                                        bgColor = 'bg-white';
                                        borderColor = 'border-amber-200';
                                        iconColor = 'text-amber-600';
                                        badgeColor = 'bg-amber-50 text-amber-800';
                                    } else if (isSuccess) {
                                        bgColor = 'bg-white';
                                        borderColor = 'border-line';
                                        iconColor = 'text-green-600';
                                        badgeColor = 'bg-green-50 text-green-700';
                                    }

                                    // Role-specific colors
                                    const userRole = event.userId?.role;
                                    let roleBadgeColor = 'bg-subtle text-body';
                                    let RoleIcon = User;

                                    if (userRole === 'CUSTOMER') {
                                        roleBadgeColor = 'bg-subtle text-body';
                                        RoleIcon = Users;
                                    } else if (userRole === 'PROVIDER') {
                                        roleBadgeColor = 'bg-subtle text-body';
                                        RoleIcon = Building2;
                                    } else if (userRole === 'STAFF') {
                                        roleBadgeColor = 'bg-subtle text-body';
                                        RoleIcon = UserCog;
                                    } else if (userRole === 'ADMIN') {
                                        roleBadgeColor = 'bg-emerald-50 text-emerald-700';
                                        RoleIcon = Crown;
                                    }

                                    return (
                                        <div key={event._id} className={`border ${borderColor} ${bgColor} rounded-lg p-4`}>
                                            <div className="flex items-start gap-3">
                                                <div className={`shrink-0 mt-0.5 ${iconColor}`}>
                                                    {isRateLimit ? (
                                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                        </svg>
                                                    ) : isFailed ? (
                                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                    ) : isSuccess ? (
                                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                    ) : (
                                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2 mb-2">
                                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${badgeColor}`}>
                                                            {event.type.replace(/_/g, ' ')}
                                                        </span>
                                                        {event.userId && (
                                                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${roleBadgeColor}`}>
                                                                <RoleIcon className="w-3.5 h-3.5" aria-hidden="true" />
                                                                <span>{event.userId.role}</span>
                                                            </span>
                                                        )}
                                                        {event.ip && (
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono bg-subtle text-body">
                                                                {event.ip}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-sm text-body mb-2">
                                                        {event.message || 'Security event logged'}
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                                                        {event.userId && (
                                                            <div className="flex items-center gap-1.5">
                                                                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                                </svg>
                                                                <span className="font-medium text-ink">
                                                                    {event.userId.firstName} {event.userId.fatherName}
                                                                </span>
                                                                <span className="text-gray-400">•</span>
                                                                <span className="font-medium">{event.userId.phone}</span>
                                                            </div>
                                                        )}
                                                        {event.createdAt && (
                                                            <div className="flex items-center gap-1">
                                                                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                                </svg>
                                                                <span>{formatEthiopianDateTime(event.createdAt, language)}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
});

export default AdminSecurity;