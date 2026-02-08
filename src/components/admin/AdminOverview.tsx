import { memo } from 'react';
import { useTranslation } from 'react-i18next';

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
                <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-gray-500 uppercase">{t('adminDashboard.totalAppointments')}</p>
                            <p className="text-3xl font-bold text-gray-900 mt-1">{stats.total}</p>
                        </div>
                        <div className="bg-gray-100 rounded-full p-3">
                            <span className="text-2xl">📅</span>
                        </div>
                    </div>
                </div>
                <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-gray-500 uppercase">{t('adminDashboard.completed')}</p>
                            <p className="text-3xl font-bold text-green-600 mt-1">{stats.completed}</p>
                        </div>
                        <div className="bg-green-100 rounded-full p-3">
                            <span className="text-2xl">✅</span>
                        </div>
                    </div>
                </div>
                <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-gray-500 uppercase">{t('adminDashboard.pending')}</p>
                            <p className="text-3xl font-bold text-yellow-600 mt-1">{stats.pending}</p>
                        </div>
                        <div className="bg-yellow-100 rounded-full p-3">
                            <span className="text-2xl">⏳</span>
                        </div>
                    </div>
                </div>
                <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-gray-500 uppercase">{t('adminDashboard.cancelled')}</p>
                            <p className="text-3xl font-bold text-red-600 mt-1">{stats.cancelled}</p>
                        </div>
                        <div className="bg-red-100 rounded-full p-3">
                            <span className="text-2xl">❌</span>
                        </div>
                    </div>
                </div>
                <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-gray-500 uppercase">{t('adminDashboard.noShow')}</p>
                            <p className="text-3xl font-bold text-orange-600 mt-1">{stats.missed}</p>
                        </div>
                        <div className="bg-orange-100 rounded-full p-3">
                            <span className="text-2xl">👻</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Provider Stats */}
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                <h3 className="text-lg font-semibold">{t('adminDashboard.providerStats')}</h3>

                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-3">
                    <select
                        value={filterSubcity}
                        onChange={e => {
                            onFilterSubcityChange(e.target.value);
                            onFilterWoredaChange('');
                            onFilterServiceIdChange('');
                        }}
                        className="border border-gray-200 rounded-lg p-2 text-sm"
                    >
                        <option value="">{t('adminDashboard.allSubcities')}</option>
                        {Array.from(new Set(safeServices.map(s => s.subCity || s.subcity).filter(Boolean) as string[]))
                            .sort()
                            .map(sub => (
                                <option key={sub} value={sub}>{sub}</option>
                            ))}
                    </select>
                    <select
                        value={filterWoreda}
                        onChange={e => {
                            onFilterWoredaChange(e.target.value);
                            onFilterServiceIdChange('');
                        }}
                        className="border border-gray-200 rounded-lg p-2 text-sm"
                    >
                        <option value="">{t('adminDashboard.allWoredas')}</option>
                        {Array.from(new Set(
                            safeServices
                                .filter(s => !filterSubcity || (s.subCity || s.subcity) === filterSubcity)
                                .map(s => s.woreda)
                                .filter(Boolean) as string[]
                        ))
                            .sort()
                            .map(w => (
                                <option key={w} value={w}>{w}</option>
                            ))}
                    </select>
                    <select
                        value={filterServiceId}
                        onChange={e => onFilterServiceIdChange(e.target.value)}
                        className="border border-gray-200 rounded-lg p-2 text-sm"
                    >
                        <option value="">{t('adminDashboard.allServices')}</option>
                        {safeServices
                            .filter(s => !filterSubcity || (s.subCity || s.subcity) === filterSubcity)
                            .filter(s => !filterWoreda || s.woreda === filterWoreda)
                            .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
                            .map(service => (
                                <option key={service._id} value={service._id}>
                                    {service.name} • {service.providerName || t('common.dash')}
                                </option>
                            ))}
                    </select>
                </div>

                {/* View Tabs */}
                <div className="flex flex-wrap gap-2">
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
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                                statsView === tab.key
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Provider Stats Grid */}
                {safePerProvider.length === 0 ? (
                    <p className="text-sm text-gray-500">{t('adminDashboard.noProviderStats')}</p>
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
                                <div key={row.serviceId} className="border border-gray-100 rounded-xl p-4 bg-white shadow-sm">
                                    <div className="text-xs uppercase tracking-wider text-gray-400 font-bold">
                                        {row.providerName}
                                    </div>
                                    <div className="text-sm text-gray-600 mt-1">{row.serviceName}</div>
                                    <div className="text-xs text-gray-400 mt-1">{row.subCity} • {row.woreda}</div>
                                    {value !== null ? (
                                        <div className="mt-3 text-3xl font-extrabold text-gray-900">{value}</div>
                                    ) : (
                                        <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                                            <div className="rounded-lg bg-gray-50 p-2">
                                                <div className="text-gray-400">{t('adminDashboard.total')}</div>
                                                <div className="text-lg font-bold text-gray-900">{row.total}</div>
                                            </div>
                                            <div className="rounded-lg bg-gray-50 p-2">
                                                <div className="text-gray-400">{t('adminDashboard.completed')}</div>
                                                <div className="text-lg font-bold text-gray-900">{row.completed}</div>
                                            </div>
                                            <div className="rounded-lg bg-gray-50 p-2">
                                                <div className="text-gray-400">{t('adminDashboard.pending')}</div>
                                                <div className="text-lg font-bold text-gray-900">{row.pending}</div>
                                            </div>
                                            <div className="rounded-lg bg-gray-50 p-2">
                                                <div className="text-gray-400">{t('adminDashboard.cancelled')}</div>
                                                <div className="text-lg font-bold text-gray-900">{row.cancelled}</div>
                                            </div>
                                            <div className="rounded-lg bg-gray-50 p-2">
                                                <div className="text-gray-400">{t('adminDashboard.noShow')}</div>
                                                <div className="text-lg font-bold text-gray-900">{row.missed}</div>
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