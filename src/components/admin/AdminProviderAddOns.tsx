import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';

interface Provider {
    _id: string;
    firstName: string;
    fatherName: string;
    businessName?: string;
    phone?: string;
    onSiteBookingEnabled?: boolean;
}

interface AdminProviderAddOnsProps {
    onRefresh?: () => void;
}

const AdminProviderAddOns = ({ onRefresh }: AdminProviderAddOnsProps) => {
    const { t } = useTranslation();
    const [providers, setProviders] = useState<Provider[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [togglingId, setTogglingId] = useState<string | null>(null);

    useEffect(() => {
        loadProviders();
    }, []);

    const loadProviders = async () => {
        setLoading(true);
        setError('');
        try {
            const response = await axiosInstance.get('/admin/providers/all');
            // Filter for PROVIDER role only
            const providerUsers = response.data.filter((user: any) => user.role === 'PROVIDER');
            setProviders(providerUsers);
        } catch (err: any) {
            setError(err.response?.data?.message || t('adminDashboard.loadError'));
        } finally {
            setLoading(false);
        }
    };

    const toggleOnSiteBooking = async (providerId: string, currentState: boolean) => {
        setTogglingId(providerId);
        try {
            const response = await axiosInstance.patch(
                `/admin/providers/${providerId}/add-ons/on-site-booking`,
                { enabled: !currentState }
            );
            
            // Update local state
            setProviders(providers.map(p => 
                p._id === providerId 
                    ? { ...p, onSiteBookingEnabled: response.data.provider.onSiteBookingEnabled }
                    : p
            ));
            
            onRefresh?.();
        } catch (err: any) {
            setError(err.response?.data?.message || t('adminDashboard.toggleError'));
        } finally {
            setTogglingId(null);
        }
    };

    return (
        <div className="space-y-6">
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h3 className="text-lg font-semibold">{t('adminDashboard.onSiteBookingAddOn')}</h3>
                        <p className="text-sm text-gray-500 mt-1">{t('adminDashboard.onSiteBookingFee')}</p>
                    </div>
                    <button
                        type="button"
                        onClick={loadProviders}
                        disabled={loading}
                        className="text-sm font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
                    >
                        {loading ? t('adminDashboard.loading') : t('adminDashboard.refresh')}
                    </button>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-lg text-sm mb-4">
                        {error}
                    </div>
                )}

                {providers.length === 0 ? (
                    <p className="text-sm text-gray-500">{t('adminDashboard.noProviders')}</p>
                ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                        {providers.map(provider => (
                            <div 
                                key={provider._id} 
                                className="border border-gray-100 rounded-xl p-4 flex items-center justify-between hover:bg-gray-50 transition"
                            >
                                <div className="flex-1">
                                    <div className="font-semibold text-sm">
                                        {provider.businessName || `${provider.firstName} ${provider.fatherName}`}
                                    </div>
                                    <div className="text-xs text-gray-500 mt-1">
                                        📱 {provider.phone}
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    <div className="text-right">
                                        <div className="text-xs font-medium">
                                            {provider.onSiteBookingEnabled ? (
                                                <span className="text-emerald-600">✓ {t('adminDashboard.enabled')}</span>
                                            ) : (
                                                <span className="text-gray-400">○ {t('adminDashboard.disabled')}</span>
                                            )}
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => toggleOnSiteBooking(provider._id, provider.onSiteBookingEnabled || false)}
                                        disabled={togglingId === provider._id}
                                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                                            provider.onSiteBookingEnabled
                                                ? 'bg-emerald-600 hover:bg-emerald-700'
                                                : 'bg-gray-300 hover:bg-gray-400'
                                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                                    >
                                        <span
                                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                                provider.onSiteBookingEnabled ? 'translate-x-6' : 'translate-x-1'
                                            }`}
                                        />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default AdminProviderAddOns;
