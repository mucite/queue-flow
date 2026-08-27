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
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold">{t('adminDashboard.providerApprovals')}</h3>
                    <button
                        type="button"
                        onClick={onRefresh}
                        className="text-sm font-semibold text-blue-600 hover:text-blue-700"
                    >
                        {t('adminDashboard.refresh')}
                    </button>
                </div>
                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-lg text-sm mb-4">
                        {error}
                    </div>
                )}
                {pendingServices.length === 0 ? (
                    <p className="text-sm text-gray-500">{t('adminDashboard.noProviderRequests')}</p>
                ) : (
                    <div className="space-y-3">
                        {pendingServices.map(service => (
                            <div key={service._id} className="border border-gray-100 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div className="text-sm">
                                    <div className="font-semibold text-base">{service.name}</div>
                                    {service.providerUserId && (
                                        <div className="mt-1">
                                            <div className="font-bold text-gray-900">{service.providerUserId.businessName}</div>
                                            <div className="text-xs text-gray-500">
                                                by {service.providerUserId.firstName} {service.providerUserId.fatherName}
                                            </div>
                                        </div>
                                    )}
                                    <div className="text-gray-500 text-xs mt-2">
                                        <MapPin className="w-3.5 h-3.5 inline-block -mt-0.5 mr-1" aria-hidden="true" />
                                        {service.subCity}, {service.woreda} • {service.address} {service.buildingName ? `• ${service.buildingName}` : ''}
                                    </div>
                                    {service.providerUserId && (
                                        <div className="text-gray-400 text-xs mt-1">
                                            {t('adminDashboard.license')}: {service.providerUserId.licenseNumber} • {t('adminDashboard.contact')}: {service.providerUserId.phone}
                                        </div>
                                    )}
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => onApprove(service._id)}
                                        className="px-3 py-1.5 text-sm font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                    >
                                        {t('adminDashboard.approve')}
                                    </button>
                                    <button
                                        onClick={() => onDecline(service._id)}
                                        className="px-3 py-1.5 text-sm font-bold rounded-lg bg-red-600 text-white hover:bg-red-700"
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
