import { memo } from 'react';
import FilterSelect from '../ui/FilterSelect';
import { useTranslation } from 'react-i18next';
import { Calendar, CircleCheck, Clock, CircleX, UserX } from 'lucide-react';
import IconBadge from '../ui/IconBadge';

interface StatsTotals {
    total: number;
    completed: number;
    pending: number;
    cancelled: number;
    missed: number;
}

interface Service {
    _id: string;
    name: string;
    providerName?: string;
    subCity?: string;
    subcity?: string;
    woreda?: string;
    status?: 'PENDING' | 'ACTIVE' | 'DECLINED';
}

interface ProviderStats {
    serviceId: string;
    serviceName: string;
    providerName: string;
    subCity: string;
    woreda: string;
    total: number;
    completed: number;
    pending: number;
    cancelled: number;
    missed: number;
}

interface AdminOverviewProps {
    stats: StatsTotals;
    services: Service[];
    perProvider: ProviderStats[];
    filterSubcity: string;
    filterWoreda: string;
    filterServiceId: string;
    statsView: 'ALL' | 'TOTAL' | 'COMPLETED' | 'PENDING' | 'CANCELLED' | 'MISSED';
    onFilterSubcityChange: (value: string) => void;
    onFilterWoredaChange: (value: string) => void;
    onFilterServiceIdChange: (value: string) => void;
    onStatsViewChange: (view: 'ALL' | 'TOTAL' | 'COMPLETED' | 'PENDING' | 'CANCELLED' | 'MISSED') => void;
}

const AdminOverview = memo(function AdminOverview({
    stats,
    services,
    perProvider,
    filterSubcity,
    filterWoreda,
    filterServiceId,
    statsView,
    onFilterSubcityChange,
    onFilterWoredaChange,
    onFilterServiceIdChange,
    onStatsViewChange
}: AdminOverviewProps) {
    const { t } = useTranslation();

    const safeServices = Array.isArray(services) ? services : [];
    const safePerProvider = Array.isArray(perProvider) ? perProvider : [];

    return (
        <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-white border border-line rounded-lg p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-muted">{t('adminDashboard.totalAppointments')}</p>
                            <p className="mt-1 text-2xl sm:text-3xl font-semibold text-ink tabular-nums">{stats.total}</p>
                        </div>
                        <IconBadge icon={Calendar} tone="emerald" />
                    </div>
                </div>
                <div className="bg-white border border-line rounded-lg p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-muted">{t('adminDashboard.completed')}</p>
                            <p className="mt-1 text-2xl sm:text-3xl font-semibold text-ink tabular-nums">{stats.completed}</p>
                        </div>
                        <IconBadge icon={CircleCheck} tone="emerald" />
                    </div>
                </div>
                <div className="bg-white border border-line rounded-lg p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-muted">{t('adminDashboard.pending')}</p>
                            <p className="mt-1 text-2xl sm:text-3xl font-semibold text-ink tabular-nums">{stats.pending}</p>
                        </div>
                        <IconBadge icon={Clock} tone="emerald" />
                    </div>
                </div>
                <div className="bg-white border border-line rounded-lg p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-muted">{t('adminDashboard.cancelled')}</p>
                            <p className="mt-1 text-2xl sm:text-3xl font-semibold text-ink tabular-nums">{stats.cancelled}</p>
                        </div>
                        <IconBadge icon={CircleX} tone="emerald" />
                    </div>
                </div>
                <div className="bg-white border border-line rounded-lg p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-muted">{t('adminDashboard.noShow')}</p>
                            <p className="mt-1 text-2xl sm:text-3xl font-semibold text-ink tabular-nums">{stats.missed}</p>
                        </div>
                        <IconBadge icon={UserX} tone="emerald" />
                    </div>
                </div>
            </div>

            {/* Provider Stats */}
            <div className="bg-white border border-line rounded-lg p-5 sm:p-6 space-y-4">
                <h3 className="text-lg font-semibold text-ink">{t('adminDashboard.providerStats')}</h3>

                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-3">
                    <FilterSelect
                        className="flex-1"
                        value={filterSubcity}
                        onChange={value => {
                            onFilterSubcityChange(value);
                            onFilterWoredaChange('');
                            onFilterServiceIdChange('');
                        }}
                        label={t('adminDashboard.filterBySubcity', 'Filter by sub-city')}
                        allLabel={t('adminDashboard.allSubcities')}
                        options={Array.from(new Set(safeServices.map(s => s.subCity || s.subcity).filter(Boolean) as string[]))
                            .sort()
                            .map(sub => ({ value: sub, label: sub }))}
                    />
                    <FilterSelect
                        className="flex-1"
                        value={filterWoreda}
                        onChange={value => {
                            onFilterWoredaChange(value);
                            onFilterServiceIdChange('');
                        }}
                        label={t('adminDashboard.filterByWoreda', 'Filter by woreda')}
                        allLabel={t('adminDashboard.allWoredas')}
                        options={Array.from(new Set(
                            safeServices
                                .filter(s => !filterSubcity || (s.subCity || s.subcity) === filterSubcity)
                                .map(s => s.woreda)
                                .filter(Boolean) as string[]
                        ))
                            .sort()
                            .map(w => ({ value: w, label: w }))}
                    />
                    <FilterSelect
                        className="flex-1"
                        value={filterServiceId}
                        onChange={onFilterServiceIdChange}
                        label={t('adminDashboard.filterByService', 'Filter by service')}
                        allLabel={t('adminDashboard.allServices')}
                        options={safeServices
                            .filter(s => !filterSubcity || (s.subCity || s.subcity) === filterSubcity)
                            .filter(s => !filterWoreda || s.woreda === filterWoreda)
                            .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
                            .map(service => ({
                                value: service._id,
                                label: `${service.name} • ${service.providerName || t('common.dash')}`,
                            }))}
                    />
                </div>

                {/* View Tabs */}
                <div className="inline-flex max-w-full overflow-x-auto rounded-full border border-line p-0.5 bg-white">
                    {([
                        { key: 'ALL', label: t('adminDashboard.all') },
                        { key: 'TOTAL', label: t('adminDashboard.total') },
                        { key: 'COMPLETED', label: t('adminDashboard.completed') },
                        { key: 'PENDING', label: t('adminDashboard.pending') },
                        { key: 'CANCELLED', label: t('adminDashboard.cancelled') },
                        { key: 'MISSED', label: t('adminDashboard.noShow') }
                    ] as const).map(tab => (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => onStatsViewChange(tab.key)}
                            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition-colors ${
                                statsView === tab.key
                                    ? 'bg-brand text-white'
                                    : 'text-body hover:bg-subtle'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Provider Stats Grid */}
                {safePerProvider.length === 0 ? (
                    <p className="text-sm text-muted">{t('adminDashboard.noProviderStats')}</p>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {safePerProvider.map(row => {
                            const value = statsView === 'ALL' ? null
                                : statsView === 'TOTAL' ? row.total
                                : statsView === 'COMPLETED' ? row.completed
                                : statsView === 'PENDING' ? row.pending
                                : statsView === 'CANCELLED' ? row.cancelled
                                : row.missed;
                            return (
                                <div key={row.serviceId} className="border border-line rounded-lg p-4 bg-white">
                                    <div className="text-sm font-semibold text-ink">
                                        {row.providerName}
                                    </div>
                                    <div className="text-sm text-body mt-1">{row.serviceName}</div>
                                    <div className="text-xs text-muted mt-1">{row.subCity} • {row.woreda}</div>
                                    {value !== null ? (
                                        <div className="mt-3 text-3xl font-semibold text-ink tabular-nums">{value}</div>
                                    ) : (
                                        <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                                            <div className="rounded-md bg-subtle p-2">
                                                <div className="text-muted">{t('adminDashboard.total')}</div>
                                                <div className="text-lg font-semibold text-ink tabular-nums">{row.total}</div>
                                            </div>
                                            <div className="rounded-md bg-subtle p-2">
                                                <div className="text-muted">{t('adminDashboard.completed')}</div>
                                                <div className="text-lg font-semibold text-ink tabular-nums">{row.completed}</div>
                                            </div>
                                            <div className="rounded-md bg-subtle p-2">
                                                <div className="text-muted">{t('adminDashboard.pending')}</div>
                                                <div className="text-lg font-semibold text-ink tabular-nums">{row.pending}</div>
                                            </div>
                                            <div className="rounded-md bg-subtle p-2">
                                                <div className="text-muted">{t('adminDashboard.cancelled')}</div>
                                                <div className="text-lg font-semibold text-ink tabular-nums">{row.cancelled}</div>
                                            </div>
                                            <div className="rounded-md bg-subtle p-2">
                                                <div className="text-muted">{t('adminDashboard.noShow')}</div>
                                                <div className="text-lg font-semibold text-ink tabular-nums">{row.missed}</div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
});

export default AdminOverview;