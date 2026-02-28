import { memo, useEffect, useState, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';

interface ServiceBalance {
    serviceId: string;
    serviceName: string;
    subCity: string;
    woreda: string;
    platformOweProvider: number;
    providerOwePlatform: number;
    netBalance: number;
}

interface SettlementBalance {
    providerId: string;
    providerName: string;
    businessName?: string;
    platformOweProvider: number;
    providerOwePlatform: number;
    netBalance: number;
    services: ServiceBalance[];
}

interface SettlementBalanceProps {
    startDate: string;
    endDate: string;
}

// Service row component
const ServiceRow = memo(({ service }: { service: ServiceBalance }) => (
    <tr className="hover:bg-gray-50 transition">
        <td className="px-4 py-2 text-gray-700 font-medium">{service.serviceName}</td>
        <td className="px-4 py-2 text-gray-600 text-sm">{service.subCity}, {service.woreda}</td>
        <td className="px-4 py-2 text-right">
            {service.platformOweProvider > 0 ? (
                <span className="text-red-600 font-semibold">{service.platformOweProvider}</span>
            ) : (
                <span className="text-gray-400">-</span>
            )}
        </td>
        <td className="px-4 py-2 text-right">
            {service.providerOwePlatform > 0 ? (
                <span className="text-green-600 font-semibold">{service.providerOwePlatform}</span>
            ) : (
                <span className="text-gray-400">-</span>
            )}
        </td>
        <td className="px-4 py-2 text-right">
            <span className={`font-semibold ${service.netBalance > 0 ? 'text-red-600' : service.netBalance < 0 ? 'text-green-600' : 'text-gray-600'}`}>
                {service.netBalance > 0 ? '+' : ''}{service.netBalance}
            </span>
        </td>
    </tr>
));

ServiceRow.displayName = 'ServiceRow';

// Provider row (header and services)
const ProviderRow = memo(({ balance, isExpanded, onToggle }: { balance: SettlementBalance; isExpanded: boolean; onToggle: () => void }) => {
    const { t } = useTranslation();
    
    return (
        <div className="border border-gray-200 rounded-lg overflow-hidden">
            <button
                onClick={onToggle}
                className="w-full px-4 py-3 bg-gray-50 hover:bg-gray-100 transition flex items-center justify-between text-left"
            >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className={`text-lg transition flex-shrink-0 ${isExpanded ? 'rotate-90' : ''}`}>
                        ▶
                    </div>
                    <div className="min-w-0">
                        <div className="font-semibold text-gray-900 truncate">{balance.businessName || balance.providerName}</div>
                        <div className="text-xs text-gray-500 truncate">{balance.providerName}</div>
                    </div>
                </div>
                <div className="flex items-center gap-6 text-sm flex-shrink-0">
                    {balance.platformOweProvider > 0 && (
                        <span className="text-red-600 font-semibold whitespace-nowrap">{balance.platformOweProvider} Br owed</span>
                    )}
                    {balance.providerOwePlatform > 0 && (
                        <span className="text-green-600 font-semibold whitespace-nowrap">{balance.providerOwePlatform} Br owes</span>
                    )}
                    <span className={`font-bold whitespace-nowrap ${balance.netBalance > 0 ? 'text-red-600' : balance.netBalance < 0 ? 'text-green-600' : 'text-gray-600'}`}>
                        {balance.netBalance > 0 ? '+' : ''}{balance.netBalance}
                    </span>
                </div>
            </button>

            {isExpanded && balance.services.length > 0 && (
                <div className="border-t border-gray-200">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="px-4 py-2 text-left font-semibold text-gray-600 text-xs">{t('adminDashboard.service')}</th>
                                <th className="px-4 py-2 text-left font-semibold text-gray-600 text-xs">{t('adminDashboard.location')}</th>
                                <th className="px-4 py-2 text-right font-semibold text-gray-600 text-xs">{t('adminDashboard.platformOwes')} (Br)</th>
                                <th className="px-4 py-2 text-right font-semibold text-gray-600 text-xs">{t('adminDashboard.providerOwes')} (Br)</th>
                                <th className="px-4 py-2 text-right font-semibold text-gray-600 text-xs">{t('adminDashboard.balance')} (Br)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {balance.services.map((service) => (
                                <ServiceRow key={service.serviceId} service={service} />
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
});

ProviderRow.displayName = 'ProviderRow';

// Main component
const SettlementBalanceComponent = memo(function SettlementBalance({ startDate, endDate }: SettlementBalanceProps) {
    const { t } = useTranslation();
    const [balances, setBalances] = useState<SettlementBalance[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [expandedProviders, setExpandedProviders] = useState<Set<string>>(new Set());

    useEffect(() => {
        if (startDate && endDate) {
            loadBalances();
        }
    }, [startDate, endDate]);

    const loadBalances = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await axiosInstance.get(`/payouts/settlement-balance?startDate=${startDate}&endDate=${endDate}`);
            setBalances(res.data.items || []);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to load settlement balances');
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate]);

    const toggleProvider = useCallback((providerId: string) => {
        setExpandedProviders(prev => {
            const updated = new Set(prev);
            updated.has(providerId) ? updated.delete(providerId) : updated.add(providerId);
            return updated;
        });
    }, []);

    const { totalPlatformOwes, totalProviderOwes } = useMemo(() => {
        return {
            totalPlatformOwes: balances.reduce((sum, b) => sum + b.platformOweProvider, 0),
            totalProviderOwes: balances.reduce((sum, b) => sum + b.providerOwePlatform, 0)
        };
    }, [balances]);

    const netPosition = useMemo(() => totalPlatformOwes - totalProviderOwes, [totalPlatformOwes, totalProviderOwes]);

    return (
        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">{t('adminDashboard.settlementBalance')}</h3>
                <button
                    onClick={loadBalances}
                    disabled={loading}
                    className="text-sm font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
                >
                    {loading ? t('adminDashboard.loading') : t('adminDashboard.refresh')}
                </button>
            </div>

            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-lg text-sm">
                    {error}
                </div>
            )}

            {balances.length === 0 ? (
                <p className="text-sm text-gray-500">{t('adminDashboard.noBalances')}</p>
            ) : (
                <>
                    {/* Summary Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                            <div className="text-xs text-red-600 font-medium uppercase">{t('adminDashboard.platformOwes')}</div>
                            <div className="text-2xl font-bold text-red-900 mt-2">{totalPlatformOwes} Br</div>
                        </div>
                        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                            <div className="text-xs text-green-600 font-medium uppercase">{t('adminDashboard.providerOwes')}</div>
                            <div className="text-2xl font-bold text-green-900 mt-2">{totalProviderOwes} Br</div>
                        </div>
                        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                            <div className="text-xs text-blue-600 font-medium uppercase">{t('adminDashboard.netPosition')}</div>
                            <div className={`text-2xl font-bold mt-2 ${netPosition >= 0 ? 'text-red-900' : 'text-green-900'}`}>
                                {netPosition} Br
                            </div>
                        </div>
                    </div>

                    {/* Providers List */}
                    <div className="space-y-2">
                        {balances.map(balance => (
                            <ProviderRow
                                key={balance.providerId}
                                balance={balance}
                                isExpanded={expandedProviders.has(balance.providerId)}
                                onToggle={() => toggleProvider(balance.providerId)}
                            />
                        ))}
                    </div>

                    <p className="text-xs text-gray-500">
                        💡 {t('adminDashboard.settlementNote')}
                    </p>
                </>
            )}
        </div>
    );
});

SettlementBalanceComponent.displayName = 'SettlementBalance';

export default SettlementBalanceComponent;
