import { useState, useEffect } from 'react';
import axiosInstance from '../api/axios';
import { useTranslation } from 'react-i18next';

interface MoneyOverview {
    period: string;
    timestamp: string;
    walletTotals: {
        availableBalance: number;
        heldAmount: number;
        totalInSystem: number;
        customerCount: number;
        providerCount: number;
    };
    transactions: {
        topUps: { count: number; totalAmount: number };
        holds: { count: number; totalAmount: number };
        releases: { count: number; totalAmount: number };
        charges: { count: number; totalAmount: number };
        bookingFees: { count: number; totalAmount: number };
        refunds: { count: number; totalAmount: number };
    };
    revenue: {
        bookingFees: { total: number; count: number };
        platformShare: {
            pending: number;
            pendingCount: number;
            withdrawn: number;
            withdrawnCount: number;
            total: number;
        };
    };
    providerPayouts: {
        pending: number;
        pendingCount: number;
        paid: number;
        paidCount: number;
    };
    refunds: Array<{
        reason: string;
        count: number;
        totalAmount: number;
    }>;
    recentHighValueTransactions: Array<{
        _id: string;
        user: string;
        phone: string;
        role: string;
        type: string;
        amount: number;
        reason?: string;
        createdAt: string;
    }>;
}

export default function AdminMoneyMonitoring() {
    const { t } = useTranslation();
    const [overview, setOverview] = useState<MoneyOverview | null>(null);
    const [loading, setLoading] = useState(true);
    const [days, setDays] = useState(30);
    const [error, setError] = useState('');

    useEffect(() => {
        fetchMoneyOverview();
    }, [days]);

    const fetchMoneyOverview = async () => {
        try {
            setLoading(true);
            setError('');
            const res = await axiosInstance.get(
                `/admin/money/overview?days=${days}`
            );
            setOverview(res.data);
        } catch (err: any) {
            console.error('Error fetching money overview:', err);
            setError(err.response?.data?.message || t('moneyMonitoring.loadError'));
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'ETB',
            minimumFractionDigits: 2
        }).format(amount);
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
                {error}
            </div>
        );
    }

    if (!overview) return null;

    return (
        <div className="space-y-4 md:space-y-6">
            {/* Header with period selector */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <h2 className="text-xl md:text-2xl font-bold text-gray-800">💰 {t('moneyMonitoring.title')}</h2>
                <select
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                    className="w-full sm:w-auto border border-gray-300 rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                    <option value={7}>{t('moneyMonitoring.periods.7days')}</option>
                    <option value={30}>{t('moneyMonitoring.periods.30days')}</option>
                    <option value={90}>{t('moneyMonitoring.periods.90days')}</option>
                </select>
            </div>

            {/* Total Money in System */}
            <div className="bg-gradient-to-r from-green-500 to-green-600 text-white rounded-xl shadow-lg p-4 md:p-6">
                <h3 className="text-base md:text-lg font-semibold mb-4">{t('moneyMonitoring.totalInSystem')}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    <div>
                        <div className="text-3xl font-bold">
                            {formatCurrency(overview.walletTotals.totalInSystem)}
                        </div>
                        <div className="text-green-100 text-sm mt-1">{t('moneyMonitoring.total')}</div>
                    </div>
                    <div>
                        <div className="text-2xl font-semibold">
                            {formatCurrency(overview.walletTotals.availableBalance)}
                        </div>
                        <div className="text-green-100 text-sm mt-1">{t('moneyMonitoring.availableBalance')}</div>
                    </div>
                    <div>
                        <div className="text-2xl font-semibold">
                            {formatCurrency(overview.walletTotals.heldAmount)}
                        </div>
                        <div className="text-green-100 text-sm mt-1">{t('moneyMonitoring.heldAmount')}</div>
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-green-400">
                    <div className="text-sm">
                        <span className="font-semibold">{overview.walletTotals.customerCount}</span> {t('moneyMonitoring.customers')}
                    </div>
                    <div className="text-sm">
                        <span className="font-semibold">{overview.walletTotals.providerCount}</span> {t('moneyMonitoring.providers')}
                    </div>
                </div>
            </div>

            {/* Revenue Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Booking Fees */}
                <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-blue-500">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-gray-800">{t('moneyMonitoring.bookingFees')}</h3>
                        <span className="text-2xl">📋</span>
                    </div>
                    <div className="text-3xl font-bold text-blue-600 mb-2">
                        {formatCurrency(overview.revenue.bookingFees.total)}
                    </div>
                    <div className="text-gray-600 text-sm">
                        {overview.revenue.bookingFees.count} {t('moneyMonitoring.transactions')}
                    </div>
                </div>

                {/* Platform Share */}
                <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-purple-500">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-gray-800">{t('moneyMonitoring.platformShare')}</h3>
                        <span className="text-2xl">💎</span>
                    </div>
                    <div className="text-3xl font-bold text-purple-600 mb-2">
                        {formatCurrency(overview.revenue.platformShare.total)}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm text-gray-600 mt-3">
                        <div>
                            <div className="font-medium text-gray-700">{t('moneyMonitoring.pending')}</div>
                            <div>{formatCurrency(overview.revenue.platformShare.pending)}</div>
                            <div className="text-xs">({overview.revenue.platformShare.pendingCount} {t('moneyMonitoring.items')})</div>
                        </div>
                        <div>
                            <div className="font-medium text-gray-700">{t('moneyMonitoring.withdrawn')}</div>
                            <div>{formatCurrency(overview.revenue.platformShare.withdrawn)}</div>
                            <div className="text-xs">({overview.revenue.platformShare.withdrawnCount} {t('moneyMonitoring.items')})</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Provider Payouts */}
            <div className="bg-white rounded-xl shadow-md p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-800">{t('moneyMonitoring.providerPayouts')}</h3>
                    <span className="text-2xl">🏢</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
                        <div className="text-sm text-yellow-700 font-medium mb-1">{t('moneyMonitoring.pendingPayouts')}</div>
                        <div className="text-2xl font-bold text-yellow-800">
                            {formatCurrency(overview.providerPayouts.pending)}
                        </div>
                        <div className="text-sm text-yellow-600 mt-1">
                            {overview.providerPayouts.pendingCount} {t('moneyMonitoring.appointments')}
                        </div>
                    </div>
                    <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                        <div className="text-sm text-green-700 font-medium mb-1">{t('moneyMonitoring.paid', { period: overview.period })}</div>
                        <div className="text-2xl font-bold text-green-800">
                            {formatCurrency(overview.providerPayouts.paid)}
                        </div>
                        <div className="text-sm text-green-600 mt-1">
                            {overview.providerPayouts.paidCount} {t('moneyMonitoring.payouts')}
                        </div>
                    </div>
                </div>
            </div>

            {/* Transaction Breakdown */}
            <div className="bg-white rounded-xl shadow-md p-4 md:p-6">
                <h3 className="text-base md:text-lg font-semibold text-gray-800 mb-4">
                    {t('moneyMonitoring.transactionBreakdown', { period: overview.period })}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 md:gap-4">
                    <div className="text-center p-3 bg-blue-50 rounded-lg">
                        <div className="text-2xl mb-1">💵</div>
                        <div className="text-xs text-gray-600 mb-1">{t('moneyMonitoring.topUps')}</div>
                        <div className="font-semibold text-blue-700">
                            {formatCurrency(overview.transactions.topUps.totalAmount)}
                        </div>
                        <div className="text-xs text-gray-500">{overview.transactions.topUps.count}</div>
                    </div>
                    <div className="text-center p-3 bg-orange-50 rounded-lg">
                        <div className="text-2xl mb-1">🔒</div>
                        <div className="text-xs text-gray-600 mb-1">{t('moneyMonitoring.holds')}</div>
                        <div className="font-semibold text-orange-700">
                            {formatCurrency(Math.abs(overview.transactions.holds.totalAmount))}
                        </div>
                        <div className="text-xs text-gray-500">{overview.transactions.holds.count}</div>
                    </div>
                    <div className="text-center p-3 bg-green-50 rounded-lg">
                        <div className="text-2xl mb-1">🔓</div>
                        <div className="text-xs text-gray-600 mb-1">{t('moneyMonitoring.releases')}</div>
                        <div className="font-semibold text-green-700">
                            {formatCurrency(overview.transactions.releases.totalAmount)}
                        </div>
                        <div className="text-xs text-gray-500">{overview.transactions.releases.count}</div>
                    </div>
                    <div className="text-center p-3 bg-purple-50 rounded-lg">
                        <div className="text-2xl mb-1">💳</div>
                        <div className="text-xs text-gray-600 mb-1">{t('moneyMonitoring.charges')}</div>
                        <div className="font-semibold text-purple-700">
                            {formatCurrency(Math.abs(overview.transactions.charges.totalAmount))}
                        </div>
                        <div className="text-xs text-gray-500">{overview.transactions.charges.count}</div>
                    </div>
                    <div className="text-center p-3 bg-indigo-50 rounded-lg">
                        <div className="text-2xl mb-1">📋</div>
                        <div className="text-xs text-gray-600 mb-1">{t('moneyMonitoring.fees')}</div>
                        <div className="font-semibold text-indigo-700">
                            {formatCurrency(Math.abs(overview.transactions.bookingFees.totalAmount))}
                        </div>
                        <div className="text-xs text-gray-500">{overview.transactions.bookingFees.count}</div>
                    </div>
                    <div className="text-center p-3 bg-red-50 rounded-lg">
                        <div className="text-2xl mb-1">↩️</div>
                        <div className="text-xs text-gray-600 mb-1">{t('moneyMonitoring.refunds')}</div>
                        <div className="font-semibold text-red-700">
                            {formatCurrency(overview.transactions.refunds.totalAmount)}
                        </div>
                        <div className="text-xs text-gray-500">{overview.transactions.refunds.count}</div>
                    </div>
                </div>
            </div>

            {/* Refund Breakdown */}
            {overview.refunds.length > 0 && (
                <div className="bg-white rounded-xl shadow-md p-6">
                    <h3 className="text-lg font-semibold text-gray-800 mb-4">{t('moneyMonitoring.refundBreakdown')}</h3>
                    <div className="space-y-2">
                        {overview.refunds.map((refund, idx) => (
                            <div key={idx} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                                <div>
                                    <div className="font-medium text-gray-800">{refund.reason}</div>
                                    <div className="text-sm text-gray-600">{t('moneyMonitoring.refundsCount', { count: refund.count })}</div>
                                </div>
                                <div className="text-right">
                                    <div className="font-semibold text-red-600">
                                        {formatCurrency(refund.totalAmount)}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Recent High-Value Transactions */}
            {overview.recentHighValueTransactions.length > 0 && (
                <div className="bg-white rounded-xl shadow-md p-4 md:p-6">
                    <h3 className="text-base md:text-lg font-semibold text-gray-800 mb-4">
                        {t('moneyMonitoring.highValueTransactions')}
                    </h3>
                    <div className="overflow-x-auto -mx-4 md:mx-0">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-3 md:px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase whitespace-nowrap">{t('moneyMonitoring.user')}</th>
                                    <th className="px-3 md:px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase whitespace-nowrap">{t('moneyMonitoring.type')}</th>
                                    <th className="px-3 md:px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase whitespace-nowrap">{t('moneyMonitoring.amount')}</th>
                                    <th className="px-3 md:px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase whitespace-nowrap">{t('moneyMonitoring.date')}</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {overview.recentHighValueTransactions.map((txn) => (
                                    <tr key={txn._id} className="hover:bg-gray-50">
                                        <td className="px-3 md:px-4 py-3">
                                            <div className="font-medium text-gray-900 text-sm">{txn.user}</div>
                                            <div className="text-xs text-gray-500">{txn.phone}</div>
                                            <div className="text-xs text-gray-400">{txn.role}</div>
                                        </td>
                                        <td className="px-3 md:px-4 py-3">
                                            <span className={`px-2 py-1 text-xs font-medium rounded-full whitespace-nowrap ${
                                                txn.type === 'TOP_UP' ? 'bg-blue-100 text-blue-700' :
                                                txn.type === 'REFUND' ? 'bg-red-100 text-red-700' :
                                                'bg-gray-100 text-gray-700'
                                            }`}>
                                                {txn.type}
                                            </span>
                                            {txn.reason && (
                                                <div className="text-xs text-gray-500 mt-1 max-w-[150px] truncate">{txn.reason}</div>
                                            )}
                                        </td>
                                        <td className="px-3 md:px-4 py-3">
                                            <span className={`font-semibold text-sm whitespace-nowrap ${
                                                txn.amount > 0 ? 'text-green-600' : 'text-red-600'
                                            }`}>
                                                {formatCurrency(Math.abs(txn.amount))}
                                            </span>
                                        </td>
                                        <td className="px-3 md:px-4 py-3 text-xs md:text-sm text-gray-600 whitespace-nowrap">
                                            {new Date(txn.createdAt).toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Last Updated */}
            <div className="text-center text-sm text-gray-500">
                {t('moneyMonitoring.lastUpdated', { timestamp: new Date(overview.timestamp).toLocaleString() })}
            </div>
        </div>
    );
}
