import { memo } from 'react';
import SearchInput from '../ui/SearchInput';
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
            <div className="bg-white border border-line rounded-lg p-5 sm:p-6">
                <div className="mb-4">
                    <h3 className="text-lg font-semibold text-ink mb-4">{t('adminDashboard.services.title')}</h3>

                    {/* Search and Controls */}
                    <div className="flex flex-col sm:flex-row gap-3">
                        <SearchInput
                            className="flex-1"
                            value={serviceSearch}
                            onChange={value => {
                                onSearchChange(value);
                                onPageChange(1); // Reset to first page on search
                            }}
                            placeholder={t('adminDashboard.services.searchPlaceholder')}
                            label={t('adminDashboard.services.searchLabel', 'Search services')}
                        />
                        <button
                            type="button"
                            onClick={() => onLoadServices(serviceSearch, 1)}
                            disabled={serviceLoading}
                            className="inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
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
                            className="inline-flex items-center justify-center gap-2 rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-5 py-2.5 transition-colors"
                        >
                            {t('common.clear')}
                        </button>
                    </div>
                </div>
                {error && (
                    <div className="rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800 mb-4">
                        {error}
                    </div>
                )}
                {success && (
                    <div className="rounded-lg border px-4 py-3 text-sm bg-green-50 border-green-200 text-green-800 mb-4">
                        {success}
                    </div>
                )}
                {services.length === 0 ? (
                    <p className="text-sm text-muted">{t('adminDashboard.services.none')}</p>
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
                                <div key={group.provider?.phone || idx} className="border border-line rounded-lg p-4 bg-subtle">
                                    {/* Provider Header */}
                                    <div className="mb-4 pb-3 border-b border-line">
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <div className="font-semibold text-lg text-ink">{group.providerName}</div>
                                                {group.provider && (
                                                    <div className="text-sm text-body mt-1">
                                                        {group.provider.firstName} {group.provider.fatherName} • {group.provider.phone}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="text-sm text-muted">
                                                {group.services.length} {group.services.length === 1 ? 'service' : 'services'}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Services List */}
                                    <div className="space-y-3">
                                        {group.services.map(service => (
                                            <div key={service._id} className="border border-line bg-white rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                                <div className="text-sm text-body flex-1">
                                                    <div className="font-semibold text-base text-ink">{service.name}</div>
                                                    <div className="text-muted text-xs mt-2">
                                                        <MapPin className="w-3.5 h-3.5 inline-block -mt-0.5 mr-1" aria-hidden="true" />
                                                        {service.subCity}, {service.woreda}
                                                        {service.address && ` • ${service.address}`}
                                                        {service.buildingName && ` • ${service.buildingName}`}
                                                    </div>
                                                    <div className="mt-2">
                                                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                                            service.status === 'ACTIVE'
                                                                ? 'bg-green-50 text-green-700'
                                                                : service.status === 'PENDING'
                                                                ? 'bg-amber-50 text-amber-800'
                                                                : 'bg-red-50 text-red-700'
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
                                                            className="inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition-colors border border-red-200 bg-white text-red-700 hover:bg-red-50"
                                                        >
                                                            {t('adminDashboard.services.freeze')}
                                                        </button>
                                                    )}
                                                    {service.status === 'DECLINED' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => onToggleFreeze(service._id, service.status || 'DECLINED')}
                                                            className="inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition-colors bg-brand hover:bg-brand-dark text-white"
                                                        >
                                                            {t('adminDashboard.services.unfreeze')}
                                                        </button>
                                                    )}
                                                    {/* Outlined rather than solid: deleting is rarer than
                                                        freezing and should not read as the obvious click. */}
                                                    <button
                                                        type="button"
                                                        onClick={() => onDelete(service._id, service.name)}
                                                        className="inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition-colors text-red-700 hover:bg-red-50"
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
                            <div className="flex items-center justify-center gap-2 mt-6 pt-4 border-t border-line">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const newPage = servicePage - 1;
                                        onPageChange(newPage);
                                        onLoadServices(serviceSearch, newPage);
                                    }}
                                    disabled={servicePage === 1 || serviceLoading}
                                    className="inline-flex items-center justify-center rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-4 py-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
                                                className={`min-w-9 h-9 px-3 rounded-full text-sm font-semibold tabular-nums transition-colors ${
                                                    servicePage === pageNum
                                                        ? 'bg-brand text-white'
                                                        : 'text-body hover:bg-subtle'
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
                                    className="inline-flex items-center justify-center rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-4 py-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {t('common.next')}
                                </button>

                                <span className="ml-4 text-sm text-muted">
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