import { memo, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';

interface Provider {
    _id: string;
    firstName: string;
    fatherName: string;
    phone: string;
    email?: string;
    businessName?: string;
}

interface Subscription {
    _id: string;
    providerId: Provider;
    tier: 'FREE' | 'STANDARD' | 'PRO';
    status: 'ACTIVE' | 'PENDING' | 'EXPIRED';
    period: string;
    amount: number;
    paidAt?: string;
    expiresAt?: string;
    autoRenew?: boolean;
    createdAt: string;
}


interface AdminSubscriptionsProps {
    onError: (msg: string) => void;
    onSuccess: (msg: string) => void;
}

const AdminSubscriptions = memo(function AdminSubscriptions({ onError, onSuccess }: AdminSubscriptionsProps) {
    const { t } = useTranslation();
    const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
    const [loading, setLoading] = useState(false);
    const [tierFilter, setTierFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [periodFilter, setPeriodFilter] = useState('');

    // Tier change modal state
    const [selectedProvider, setSelectedProvider] = useState<Subscription | null>(null);
    const [newTier, setNewTier] = useState<'FREE' | 'STANDARD' | 'PRO'>('STANDARD');
    const [tierMonths, setTierMonths] = useState(1);

    // Trial grant modal state
    const [trialProvider, setTrialProvider] = useState<Subscription | null>(null);
    const [trialTier, setTrialTier] = useState<'STANDARD' | 'PRO'>('PRO');
    const [trialMonths, setTrialMonths] = useState(1);

    const loadSubscriptions = async () => {
        try {
            setLoading(true);
            const params: any = {};
            if (tierFilter) params.tier = tierFilter;
            if (statusFilter) params.status = statusFilter;
            if (periodFilter) params.period = periodFilter;

            const res = await axiosInstance.get('/subscriptions/all', { params });
            setSubscriptions(res.data || []);
        } catch (err: any) {
            console.error('Failed to load subscriptions:', err);
            onError(err.response?.data?.message || 'Failed to load subscriptions');
        } finally {
            setLoading(false);
        }
    };

    const generateInvoices = async () => {
        try {
            setLoading(true);
            const res = await axiosInstance.post('/subscriptions/generate-invoices');
            onSuccess(res.data.message || 'Monthly invoices generated successfully');
            await loadSubscriptions();
        } catch (err: any) {
            console.error('Failed to generate invoices:', err);
            onError(err.response?.data?.message || 'Failed to generate invoices');
        } finally {
            setLoading(false);
        }
    };

    const grantTrial = async () => {
        if (!trialProvider) return;

        try {
            setLoading(true);
            const res = await axiosInstance.post('/subscriptions/grant-trial', {
                providerId: trialProvider.providerId._id,
                tier: trialTier,
                months: trialMonths
            });
            onSuccess(res.data.message || 'Trial granted successfully');
            setTrialProvider(null);
            await loadSubscriptions();
        } catch (err: any) {
            console.error('Failed to grant trial:', err);
            onError(err.response?.data?.message || 'Failed to grant trial');
        } finally {
            setLoading(false);
        }
    };

    const changeTier = async () => {
        if (!selectedProvider) return;

        try {
            setLoading(true);
            const res = await axiosInstance.post('/subscriptions/admin/change-tier', {
                providerId: selectedProvider.providerId._id,
                tier: newTier,
                months: tierMonths
            });
            onSuccess(res.data.message || 'Tier changed successfully');
            setSelectedProvider(null);
            await loadSubscriptions();
        } catch (err: any) {
            console.error('Failed to change tier:', err);
            onError(err.response?.data?.message || 'Failed to change tier');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadSubscriptions();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tierFilter, statusFilter, periodFilter]);

    const getTierBadgeColor = (tier: string) => {
        switch (tier) {
            case 'FREE': return 'bg-gray-100 text-gray-700';
            case 'STANDARD': return 'bg-blue-100 text-blue-700';
            case 'PRO': return 'bg-purple-100 text-purple-700';
            default: return 'bg-gray-100 text-gray-700';
        }
    };

    const getStatusBadgeColor = (status: string) => {
        switch (status) {
            case 'ACTIVE': return 'bg-green-100 text-green-700';
            case 'PENDING': return 'bg-yellow-100 text-yellow-700';
            case 'EXPIRED': return 'bg-red-100 text-red-700';
            default: return 'bg-gray-100 text-gray-700';
        }
    };

    const formatDate = (dateStr?: string) => {
        if (!dateStr) return '-';
        return new Date(dateStr).toLocaleDateString();
    };

    return (
        <div className="space-y-6">
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold">Provider Subscription Management</h3>
                    <div className="flex gap-2">
                        <button
                            onClick={loadSubscriptions}
                            disabled={loading}
                            className="px-3 py-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
                        >
                            {t('adminDashboard.refresh')}
                        </button>
                        <button
                            onClick={generateInvoices}
                            disabled={loading}
                            className="px-4 py-2 rounded-lg font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 text-sm"
                        >
                            Generate Monthly Invoices
                        </button>
                    </div>
                </div>

                {/* Filters */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                        value={tierFilter}
                        onChange={e => setTierFilter(e.target.value)}
                        className="border border-gray-200 rounded-lg p-2 text-sm"
                    >
                        <option value="">All Tiers</option>
                        <option value="FREE">FREE</option>
                        <option value="STANDARD">STANDARD</option>
                        <option value="PRO">PRO</option>
                    </select>
                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className="border border-gray-200 rounded-lg p-2 text-sm"
                    >
                        <option value="">All Statuses</option>
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="PENDING">PENDING</option>
                        <option value="EXPIRED">EXPIRED</option>
                    </select>
                    <input
                        type="month"
                        value={periodFilter}
                        onChange={e => setPeriodFilter(e.target.value)}
                        className="border border-gray-200 rounded-lg p-2 text-sm"
                        placeholder="Filter by period"
                    />
                </div>

                {/* Subscriptions List */}
                {loading ? (
                    <div className="text-center py-8 text-gray-500">Loading...</div>
                ) : subscriptions.length === 0 ? (
                    <p className="text-sm text-gray-500">No subscriptions found</p>
                ) : (
                    <div className="space-y-3">
                        {subscriptions.map(sub => (
                            <div key={sub._id} className="border border-gray-100 rounded-xl p-4">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-2">
                                            <span className="font-semibold text-gray-900">
                                                {sub.providerId.businessName || `${sub.providerId.firstName} ${sub.providerId.fatherName}`}
                                            </span>
                                            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${getTierBadgeColor(sub.tier)}`}>
                                                {sub.tier}
                                            </span>
                                            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeColor(sub.status)}`}>
                                                {sub.status}
                                            </span>
                                        </div>
                                        <div className="text-sm text-gray-600 space-y-1">
                                            <div>📧 {sub.providerId.email || sub.providerId.phone}</div>
                                            <div>📅 Period: {sub.period} • Amount: {sub.amount} ETB</div>
                                            {sub.paidAt && <div>✅ Paid: {formatDate(sub.paidAt)}</div>}
                                            {sub.expiresAt && <div>⏰ Expires: {formatDate(sub.expiresAt)}</div>}
                                            {sub.autoRenew && <div className="text-blue-600">🔄 Auto-renew enabled</div>}
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => setSelectedProvider(sub)}
                                            className="px-3 py-1.5 text-sm font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                                        >
                                            Change Tier
                                        </button>
                                        <button
                                            onClick={() => setTrialProvider(sub)}
                                            className="px-3 py-1.5 text-sm font-bold rounded-lg bg-purple-600 text-white hover:bg-purple-700"
                                        >
                                            Grant Trial
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Tier Change Modal */}
            {selectedProvider && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
                        <h3 className="text-lg font-bold text-gray-900 mb-4">Change Subscription Tier</h3>
                        <p className="text-sm text-gray-600 mb-4">
                            Provider: {selectedProvider.providerId.businessName || `${selectedProvider.providerId.firstName} ${selectedProvider.providerId.fatherName}`}
                        </p>
                        <p className="text-sm text-gray-600 mb-4">
                            Current Tier: <span className="font-semibold">{selectedProvider.tier}</span>
                        </p>

                        <div className="space-y-3 mb-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">New Tier</label>
                                <select
                                    value={newTier}
                                    onChange={e => setNewTier(e.target.value as any)}
                                    className="w-full border border-gray-300 rounded-lg p-2 text-sm"
                                >
                                    <option value="FREE">FREE</option>
                                    <option value="STANDARD">STANDARD</option>
                                    <option value="PRO">PRO</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Duration (months)</label>
                                <input
                                    type="number"
                                    min="1"
                                    max="12"
                                    value={tierMonths}
                                    onChange={e => setTierMonths(Number(e.target.value))}
                                    className="w-full border border-gray-300 rounded-lg p-2 text-sm"
                                />
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={changeTier}
                                disabled={loading}
                                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white py-2 rounded-lg text-sm font-semibold"
                            >
                                Change Tier
                            </button>
                            <button
                                onClick={() => setSelectedProvider(null)}
                                className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 py-2 rounded-lg text-sm font-semibold"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Trial Grant Modal */}
            {trialProvider && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
                        <h3 className="text-lg font-bold text-gray-900 mb-4">Grant Tier Trial</h3>
                        <p className="text-sm text-gray-600 mb-4">
                            Provider: {trialProvider.providerId.businessName || `${trialProvider.providerId.firstName} ${trialProvider.providerId.fatherName}`}
                        </p>

                        <div className="space-y-3 mb-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Trial Tier</label>
                                <select
                                    value={trialTier}
                                    onChange={e => setTrialTier(e.target.value as any)}
                                    className="w-full border border-gray-300 rounded-lg p-2 text-sm"
                                >
                                    <option value="STANDARD">STANDARD</option>
                                    <option value="PRO">PRO</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Trial Duration (months)</label>
                                <input
                                    type="number"
                                    min="1"
                                    max="3"
                                    value={trialMonths}
                                    onChange={e => setTrialMonths(Number(e.target.value))}
                                    className="w-full border border-gray-300 rounded-lg p-2 text-sm"
                                />
                            </div>
                        </div>

                        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
                            <p className="text-xs text-yellow-800">
                                Trial will be FREE and will not auto-renew. Provider will need to manually upgrade after trial expires.
                            </p>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={grantTrial}
                                disabled={loading}
                                className="flex-1 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 text-white py-2 rounded-lg text-sm font-semibold"
                            >
                                Grant Trial
                            </button>
                            <button
                                onClick={() => setTrialProvider(null)}
                                className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 py-2 rounded-lg text-sm font-semibold"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
});

export default AdminSubscriptions;