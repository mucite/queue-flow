import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Clock, Lock, MapPin } from 'lucide-react';

interface Service {
    _id: string;
    name: string;
    providerName?: string;
    subCity?: string;
    subcity?: string;
    woreda?: string;
    address?: string;
    buildingName?: string;
    status?: 'PENDING' | 'ACTIVE' | 'DECLINED';
    providerUserId?: {
        firstName: string;
        fatherName: string;
        phone: string;
        businessName?: string;
        licenseNumber?: string;
    };
}

interface AdminServicesProps {
    services: Service[];
    serviceSearch: string;
    servicePage: number;
    serviceTotalPages: number;
    serviceLoading: boolean;
    error: string;
    success: string;
    onSearchChange: (search: string) => void;
    onPageChange: (page: number) => void;
    onLoadServices: (search: string, page: number) => void;
    onToggleFreeze: (serviceId: string, currentStatus: string) => void;
    onDelete: (serviceId: string, serviceName: string) => void;
}

const AdminServices = memo(function AdminServices({
    services,
    serviceSearch,
    servicePage,
    serviceTotalPages,
    serviceLoading,
    error,
    success,
    onSearchChange,
    onPageChange,
    onLoadServices,
    onToggleFreeze,
    onDelete
}: AdminServicesProps) {
    const { t } = useTranslation();

    return (
        <div className="space-y-6">
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                <div className="mb-4">
                    <h3 className="text-lg font-semibold mb-4">{t('adminDashboard.services.title')}</h3>

                    {/* Search and Controls */}
                    <div className="flex flex-col sm:flex-row gap-3">
                        <input
                            type="text"
                            value={serviceSearch}
                            onChange={(e) => {
                                onSearchChange(e.target.value);
                                onPageChange(1); // Reset to first page on search
                            }}
                            placeholder={t('adminDashboard.services.searchPlaceholder')}
                            className="flex-1 border border-gray-300 rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                        />
                        <button
                            type="button"
                            onClick={() => onLoadServices(serviceSearch, 1)}
                            disabled={serviceLoading}
                            className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
                        >
                            {serviceLoading ? t('common.loading') : t('common.search')}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onSearchChange('');
                                onPageChange(1);
                                onLoadServices('', 1);
                            }}
                            className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300"
                        >
                            {t('common.clear')}
                        </button>
                    </div>
                </div>
                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium mb-4">
                        {error}
                    </div>
                )}
                {success && (
                    <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium mb-4">
                        {success}
                    </div>
                )}
                {services.length === 0 ? (
                    <p className="text-sm text-gray-500">{t('adminDashboard.services.none')}</p>
                ) : (
                    <div className="space-y-6">
                        {(() => {
                            // Group services by provider
                            const grouped = services.reduce((acc, service) => {
                                const providerId = service.providerUserId ? `${service.providerUserId.phone}` : 'no-provider';
                                if (!acc[providerId]) {
                                    acc[providerId] = {
                                        provider: service.providerUserId,
                                        providerName: service.providerName || t('adminDashboard.services.unknownProvider'),
                                        services: []
                                    };
                                }
                                acc[providerId].services.push(service);
                                return acc;
                            }, {} as Record<string, { provider: Service['providerUserId']; providerName: string; services: Service[] }>);

                            return Object.values(grouped).map((group, idx) => (
                                <div key={group.provider?.phone || idx} className="border-2 border-gray-200 rounded-2xl p-4 bg-gray-50">
                                    {/* Provider Header */}
                                    <div className="mb-4 pb-3 border-b border-gray-300">
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <div className="font-bold text-lg text-gray-900">{group.providerName}</div>
                                                {group.provider && (
                                                    <div className="text-sm text-gray-600 mt-1">
                                                        {group.provider.firstName} {group.provider.fatherName} • {group.provider.phone}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="text-sm font-semibold text-gray-500">
                                                {group.services.length} {group.services.length === 1 ? 'service' : 'services'}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Services List */}
                                    <div className="space-y-3">
                                        {group.services.map(service => (
                                            <div key={service._id} className="border border-gray-200 bg-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                                <div className="text-sm flex-1">
                                                    <div className="font-semibold text-base">{service.name}</div>
                                                    <div className="text-gray-500 text-xs mt-2">
                                                        <MapPin className="w-3.5 h-3.5 inline-block -mt-0.5 mr-1" aria-hidden="true" />
                                                        {service.subCity}, {service.woreda}
                                                        {service.address && ` • ${service.address}`}
                                                        {service.buildingName && ` • ${service.buildingName}`}
                                                    </div>
                                                    <div className="mt-2">
                                                        <span className={`inline-block px-2 py-1 rounded text-xs font-bold ${
                                                            service.status === 'ACTIVE'
                                                                ? 'bg-emerald-100 text-emerald-700'
                                                                : service.status === 'PENDING'
                                                                ? 'bg-amber-100 text-amber-700'
                                                                : 'bg-red-100 text-red-700'
                                                        }`}>
                                                            <span className="inline-flex items-center gap-1">
                                                                {service.status === 'ACTIVE' ? (
                                                                    <><Check className="w-3.5 h-3.5" aria-hidden="true" />{t('adminDashboard.services.statusActive')}</>
                                                                ) : service.status === 'PENDING' ? (
                                                                    <><Clock className="w-3.5 h-3.5" aria-hidden="true" />{t('adminDashboard.services.statusPending')}</>
                                                                ) : (
                                                                    <><Lock className="w-3.5 h-3.5" aria-hidden="true" />{t('adminDashboard.services.statusFrozen')}</>
                                                                )}
                                                            </span>
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="flex gap-2">
                                                    {service.status === 'ACTIVE' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => onToggleFreeze(service._id, service.status || 'ACTIVE')}
                                                            className="px-3 py-1.5 text-sm font-bold rounded-lg bg-red-600 text-white hover:bg-red-700"
                                                        >
                                                            {t('adminDashboard.services.freeze')}
                                                        </button>
                                                    )}
                                                    {service.status === 'DECLINED' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => onToggleFreeze(service._id, service.status || 'DECLINED')}
                                                            className="px-3 py-1.5 text-sm font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                                        >
                                                            {t('adminDashboard.services.unfreeze')}
                                                        </button>
                                                    )}
                                                    {/* Outlined rather than solid: deleting is rarer than
                                                        freezing and should not read as the obvious click. */}
                                                    <button
                                                        type="button"
                                                        onClick={() => onDelete(service._id, service.name)}
                                                        className="px-3 py-1.5 text-sm font-bold rounded-lg border-2 border-red-200 text-red-700 hover:bg-red-50 hover:border-red-300"
                                                    >
                                                        {t('common.delete')}
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ));
                        })()}

                        {/* Pagination Controls */}
                        {serviceTotalPages > 1 && (
                            <div className="flex items-center justify-center gap-2 mt-6 pt-4 border-t border-gray-200">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const newPage = servicePage - 1;
                                        onPageChange(newPage);
                                        onLoadServices(serviceSearch, newPage);
                                    }}
                                    disabled={servicePage === 1 || serviceLoading}
                                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                                >
                                    {t('common.previous')}
                                </button>

                                <div className="flex items-center gap-2">
                                    {Array.from({ length: Math.min(5, serviceTotalPages) }, (_, i) => {
                                        // Show pages around current page
                                        let pageNum;
                                        if (serviceTotalPages <= 5) {
                                            pageNum = i + 1;
                                        } else if (servicePage <= 3) {
                                            pageNum = i + 1;
                                        } else if (servicePage >= serviceTotalPages - 2) {
                                            pageNum = serviceTotalPages - 4 + i;
                                        } else {
                                            pageNum = servicePage - 2 + i;
                                        }

                                        return (
                                            <button
                                                key={pageNum}
                                                type="button"
                                                onClick={() => {
                                                    onPageChange(pageNum);
                                                    onLoadServices(serviceSearch, pageNum);
                                                }}
                                                disabled={serviceLoading}
                                                className={`px-3 py-2 rounded-lg font-semibold ${
                                                    servicePage === pageNum
                                                        ? 'bg-emerald-600 text-white'
                                                        : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                                                } disabled:opacity-50 disabled:cursor-not-allowed`}
                                            >
                                                {pageNum}
                                            </button>
                                        );
                                    })}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        const newPage = servicePage + 1;
                                        onPageChange(newPage);
                                        onLoadServices(serviceSearch, newPage);
                                    }}
                                    disabled={servicePage === serviceTotalPages || serviceLoading}
                                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                                >
                                    {t('common.next')}
                                </button>

                                <span className="ml-4 text-sm text-gray-600">
                                    Page {servicePage} of {serviceTotalPages}
                                </span>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
});

export default AdminServices;