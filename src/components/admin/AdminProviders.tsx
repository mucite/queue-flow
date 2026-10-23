import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin } from 'lucide-react';

interface Service {
    _id: string;
    name: string;
    providerName?: string;
    subCity?: string;
    subcity?: string;
    woreda?: string;
    address?: string;
    buildingName?: string;
    providerUserId?: {
        firstName: string;
        fatherName: string;
        phone: string;
        businessName?: string;
        licenseNumber?: string;
    };
}

interface AdminProvidersProps {
    pendingServices: Service[];
    error: string;
    onRefresh: () => void;
    onApprove: (serviceId: string) => void;
    onDecline: (serviceId: string) => void;
}

const AdminProviders = memo(function AdminProviders({
    pendingServices,
    error,
    onRefresh,
    onApprove,
    onDecline
}: AdminProvidersProps) {
    const { t } = useTranslation();

    return (
        <div className="space-y-6">
            <div className="bg-white border border-line rounded-lg p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-ink">{t('adminDashboard.providerApprovals')}</h3>
                    <button
                        type="button"
                        onClick={onRefresh}
                        className="text-sm font-medium text-brand hover:text-brand-dark hover:underline"
                    >
                        {t('adminDashboard.refresh')}
                    </button>
                </div>
                {error && (
                    <div className="rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800 mb-4">
                        {error}
                    </div>
                )}
                {pendingServices.length === 0 ? (
                    <p className="text-sm text-muted">{t('adminDashboard.noProviderRequests')}</p>
                ) : (
                    <div className="space-y-3">
                        {pendingServices.map(service => (
                            <div key={service._id} className="border border-line rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div className="text-sm text-body">
                                    <div className="font-semibold text-base text-ink">{service.name}</div>
                                    {service.providerUserId && (
                                        <div className="mt-1">
                                            <div className="font-medium text-ink">{service.providerUserId.businessName}</div>
                                            <div className="text-xs text-muted">
                                                by {service.providerUserId.firstName} {service.providerUserId.fatherName}
                                            </div>
                                        </div>
                                    )}
                                    <div className="text-muted text-xs mt-2">
                                        <MapPin className="w-3.5 h-3.5 inline-block -mt-0.5 mr-1" aria-hidden="true" />
                                        {service.subCity}, {service.woreda} • {service.address} {service.buildingName ? `• ${service.buildingName}` : ''}
                                    </div>
                                    {service.providerUserId && (
                                        <div className="text-muted text-xs mt-1">
                                            {t('adminDashboard.license')}: {service.providerUserId.licenseNumber} • {t('adminDashboard.contact')}: {service.providerUserId.phone}
                                        </div>
                                    )}
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => onApprove(service._id)}
                                        className="inline-flex items-center justify-center rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-4 py-2 transition-colors"
                                    >
                                        {t('adminDashboard.approve')}
                                    </button>
                                    <button
                                        onClick={() => onDecline(service._id)}
                                        className="inline-flex items-center justify-center rounded-full border border-red-200 bg-white text-red-700 hover:bg-red-50 text-sm font-semibold px-4 py-2 transition-colors"
                                    >
                                        {t('adminDashboard.decline', 'Decline')}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
});

export default AdminProviders;
