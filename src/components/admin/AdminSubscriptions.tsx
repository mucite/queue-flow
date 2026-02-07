import { memo, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';
import { extractEthiopianDate, extractISOString, type BackendDateResponse } from '../../utils/dateResponse';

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
    tier: 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
    status: 'ACTIVE' | 'PENDING' | 'EXPIRED';
    period: string;
    amount: number;
    paidAmount?: number;
    paidAt?: string | BackendDateResponse;
    expiresAt?: string | BackendDateResponse;
    autoRenew?: boolean;
    scheduledDowngradeTo?: 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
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

    const [selectedProvider, setSelectedProvider] = useState<Subscription | null>(null);
    const [newTier, setNewTier] = useState<'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE'>('PROFESSIONAL');
    const [tierMonths, setTierMonths] = useState(1);
    const [customAmount, setCustomAmount] = useState<number>(0);
    const [manualPayment, setManualPayment] = useState(false);
    const [paymentNotes, setPaymentNotes] = useState('');

    const [trialProvider, setTrialProvider] = useState<Subscription | null>(null);
    const [trialTier, setTrialTier] = useState<'PROFESSIONAL' | 'ENTERPRISE'>('ENTERPRISE');
    const [trialMonths, setTrialMonths] = useState(1);

    const [extendTrialProvider, setExtendTrialProvider] = useState<Subscription | null>(null);
    const [extendDays, setExtendDays] = useState(7);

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
        if (newTier === 'ENTERPRISE' && (!customAmount || customAmount <= 0)) {
            onError('Total contract amount is required for ENTERPRISE tier and must be greater than 0');
            return;
        }

        const effectiveMonthlyRate = newTier === 'ENTERPRISE' && customAmount > 0
            ? Math.round(customAmount / tierMonths)
            : 0;

        try {
            setLoading(true);
            const payload: any = {
                providerId: selectedProvider.providerId._id,
                tier: newTier,
                months: tierMonths
            };

            // Include total contract amount for ENTERPRISE
            if (newTier === 'ENTERPRISE') {
                payload.customAmount = customAmount; // Backend still uses 'customAmount' param
            }

            // Include manual payment flag if checked
            if (manualPayment) {
                payload.manualPayment = true;
            }

            const res = await axiosInstance.post('/subscriptions/admin/change-tier', payload);

            // Check if this is a scheduled downgrade response
            if (res.data.scheduledDowngrade) {
                const { targetTier, effectiveDate, daysRemaining } = res.data.scheduledDowngrade;
                onSuccess(t('subscription.scheduledDowngradeInfo', {
                    tier: targetTier,
                    date: effectiveDate,
                    currentTier: selectedProvider.tier,
                    daysRemaining
                }) || res.data.message);
            } else {
                const successMsg = newTier === 'ENTERPRISE'
                    ? `ENTERPRISE tier set: ${customAmount.toLocaleString()} ETB total (${effectiveMonthlyRate.toLocaleString()} ETB/month) for ${tierMonths} month(s)`
                    : res.data.message || 'Tier changed successfully';
                onSuccess(successMsg);
            }

            setSelectedProvider(null);
            setCustomAmount(0);
            setManualPayment(false);
            setPaymentNotes('');
            await loadSubscriptions();
        } catch (err: any) {
            console.error('Failed to change tier:', err);
            const errorResponse = err.response?.data;

            // Check if this is a price change blocked error
            if (errorResponse?.currentAmount && errorResponse?.daysRemaining) {
                // Use translation (remove fallback to backend message)
                const errorMsg = t('subscription.cannotChangePriceActive', {
                    amount: errorResponse.currentAmount.toLocaleString(),
                    expiryDate: errorResponse.expiresAt || 'N/A',
                    daysRemaining: errorResponse.daysRemaining
                });

                // Close modal so error is visible
                setSelectedProvider(null);
                setCustomAmount(0);
                setManualPayment(false);
                setPaymentNotes('');

                // Use translated message, fallback to English only if translation completely fails
                onError(errorMsg || 'Cannot change price for active subscription');
            } else {
                onError(errorResponse?.message || 'Failed to change tier');
            }
        } finally {
            setLoading(false);
        }
    };

    const extendTrial = async () => {
        if (!extendTrialProvider) return;

        try {
            setLoading(true);
            const payload = {
                providerId: extendTrialProvider.providerId._id,
                tier: 'STARTER',
                months: 1,
                extendTrialDays: extendDays
            };

            const res = await axiosInstance.post('/subscriptions/admin/change-tier', payload);
            onSuccess(res.data.message || `Extended STARTER trial by ${extendDays} days`);
            setExtendTrialProvider(null);
            setExtendDays(7);
            await loadSubscriptions();
        } catch (err: any) {
            console.error('Failed to extend trial:', err);
            onError(err.response?.data?.message || 'Failed to extend trial');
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
            case 'STARTER': return 'bg-gray-100 text-gray-700';
            case 'PROFESSIONAL': return 'bg-blue-100 text-blue-700';
            case 'ENTERPRISE': return 'bg-purple-100 text-purple-700';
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

    const formatDate = (dateInput?: string | BackendDateResponse) => {
        const ethiopianDate = extractEthiopianDate(dateInput, 'en');
        return ethiopianDate || '-';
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
                        {/* Removed: Generate Monthly Invoices - subscriptions are paid upfront, not auto-billed */}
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
                        <option value="STARTER">STARTER</option>
                        <option value="PROFESSIONAL">PROFESSIONAL</option>
                        <option value="ENTERPRISE">ENTERPRISE</option>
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
                                            <div>📅 Period: {sub.period}</div>
                                            {sub.tier === 'ENTERPRISE' && sub.expiresAt ? (
                                                <div className="text-purple-700 font-semibold">
                                                    💰 {sub.amount.toLocaleString()} ETB total
                                                    {(() => {
                                                        const startISO = extractISOString(sub.paidAt || sub.createdAt);
                                                        const endISO = extractISOString(sub.expiresAt);
                                                        if (!startISO || !endISO) return '';
                                                        const start = new Date(startISO);
                                                        const end = new Date(endISO);
                                                        const months = Math.round((end.getTime() - start.getTime()) / (30 * 24 * 60 * 60 * 1000));
                                                        const monthly = months > 0 ? Math.round(sub.amount / months) : sub.amount;
                                                        return ` (${monthly.toLocaleString()} ETB/mo)`;
                                                    })()}
                                                </div>
                                            ) : (
                                                <div>💰 Amount: {sub.amount.toLocaleString()} ETB</div>
                                            )}
                                            {sub.paidAt && <div>✅ Paid: {formatDate(sub.paidAt)}</div>}
                                            {sub.paidAmount && sub.paidAmount !== sub.amount && (
                                                <div className="text-orange-600">💰 Paid Amount: {sub.paidAmount.toLocaleString()} ETB (locked)</div>
                                            )}
                                            {sub.expiresAt && <div>⏰ Expires: {formatDate(sub.expiresAt)}</div>}
                                            {sub.scheduledDowngradeTo && (
                                                <div className="text-orange-600 font-semibold">
                                                    ⬇️ Scheduled downgrade to {sub.scheduledDowngradeTo} on {formatDate(sub.expiresAt)}
                                                </div>
                                            )}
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
                                        {sub.tier === 'STARTER' && sub.amount === 0 && sub.status === 'ACTIVE' && (
                                            <button
                                                onClick={() => setExtendTrialProvider(sub)}
                                                className="px-3 py-1.5 text-sm font-bold rounded-lg bg-green-600 text-white hover:bg-green-700"
                                            >
                                                Extend Trial
                                            </button>
                                        )}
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
                                    <option value="STARTER">STARTER (1,500 ETB/month)</option>
                                    <option value="PROFESSIONAL">PROFESSIONAL (2,500 ETB/month)</option>
                                    <option value="ENTERPRISE">ENTERPRISE (Custom pricing)</option>
                                </select>
                            </div>

                            {newTier === 'ENTERPRISE' && (
                                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Total Contract Amount (ETB) *
                                    </label>
                                    <input
                                        type="number"
                                        min="1000"
                                        value={customAmount}
                                        onChange={e => setCustomAmount(Number(e.target.value))}
                                        placeholder="e.g., 100000"
                                        className="w-full border border-gray-300 rounded-lg p-2 text-sm font-semibold"
                                    />
                                    <p className="text-xs text-gray-600 mt-2">
                                        Enter the TOTAL amount for the entire contract period
                                    </p>
                                    {customAmount > 0 && tierMonths > 0 && (
                                        <div className="mt-2 p-2 bg-blue-50 rounded border border-blue-200">
                                            <p className="text-xs font-semibold text-blue-900">
                                                💡 Effective rate: {Math.round(customAmount / tierMonths).toLocaleString()} ETB/month
                                            </p>
                                            <p className="text-xs text-blue-700 mt-1">
                                                ({customAmount.toLocaleString()} ETB ÷ {tierMonths} months)
                                            </p>
                                        </div>
                                    )}
                                    <div className="mt-2 p-2 bg-green-50 rounded border border-green-200">
                                        <p className="text-xs font-semibold text-green-900 mb-1">💰 Pricing Examples:</p>
                                        <p className="text-xs text-green-700">• 12 months: 100,000 ETB = 8,333/mo (vs 10,000/mo regular)</p>
                                        <p className="text-xs text-green-700">• 6 months: 54,000 ETB = 9,000/mo (10% discount)</p>
                                        <p className="text-xs text-green-700">• 3 months: 33,000 ETB = 11,000/mo (small discount)</p>
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Duration (months) - How long subscription lasts
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    max="24"
                                    value={tierMonths}
                                    onChange={e => setTierMonths(Number(e.target.value))}
                                    className="w-full border border-gray-300 rounded-lg p-2 text-sm"
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                    Example: 12 months = subscription valid for 1 year, then expires and requires manual renewal
                                </p>
                                <p className="text-xs text-blue-600 mt-1">
                                    💬 SMS reminders sent 3 and 1 day before expiration
                                </p>
                            </div>

                            {/* Manual Payment Option */}
                            {(newTier === 'PROFESSIONAL' || newTier === 'ENTERPRISE') && (
                                <div className="border-t border-gray-200 pt-3">
                                    <div className="flex items-start gap-3 p-3 bg-green-50 rounded-lg border border-green-200">
                                        <input
                                            type="checkbox"
                                            id="manualPayment"
                                            checked={manualPayment}
                                            onChange={e => setManualPayment(e.target.checked)}
                                            className="mt-1"
                                        />
                                        <div className="flex-1">
                                            <label htmlFor="manualPayment" className="text-sm font-semibold text-green-900 cursor-pointer">
                                                💵 Manual Payment (Activate Immediately)
                                            </label>
                                            <p className="text-xs text-green-700 mt-1">
                                                Check this if provider paid via bank transfer, cash, or mobile money.
                                                Subscription will be activated immediately without requiring Chapa payment.
                                            </p>
                                        </div>
                                    </div>

                                    {manualPayment && (
                                        <div className="mt-3 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                                            <label className="block text-sm font-semibold text-yellow-900 mb-2">
                                                📝 Payment Notes (Optional)
                                            </label>
                                            <textarea
                                                value={paymentNotes}
                                                onChange={e => setPaymentNotes(e.target.value)}
                                                placeholder="e.g., Bank transfer ref: TRX-12345, Verified by: Admin Name, Date: 2026-02-07"
                                                className="w-full border border-yellow-300 rounded-lg p-2 text-sm"
                                                rows={3}
                                            />
                                            <p className="text-xs text-yellow-700 mt-1">
                                                ⚠️ Important: Record payment method, reference number, and verification details for audit purposes.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}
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
                                    <option value="PROFESSIONAL">PROFESSIONAL</option>
                                    <option value="ENTERPRISE">ENTERPRISE</option>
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

            {/* Extend Trial Modal */}
            {extendTrialProvider && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
                        <h3 className="text-lg font-bold text-gray-900 mb-4">Extend STARTER Trial</h3>
                        <p className="text-sm text-gray-600 mb-4">
                            Provider: {extendTrialProvider.providerId.businessName || `${extendTrialProvider.providerId.firstName} ${extendTrialProvider.providerId.fatherName}`}
                        </p>

                        <div className="space-y-3 mb-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Extend By (days)</label>
                                <input
                                    type="number"
                                    min="1"
                                    max="90"
                                    value={extendDays}
                                    onChange={e => setExtendDays(Number(e.target.value))}
                                    className="w-full border border-gray-300 rounded-lg p-2 text-sm"
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                    Current trial will be extended by {extendDays} days from its current expiration date
                                </p>
                            </div>
                        </div>

                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                            <p className="text-xs text-blue-800">
                                ℹ️ This extends the existing trial period. Provider will continue using STARTER for free until new expiration date.
                            </p>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={extendTrial}
                                disabled={loading}
                                className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white py-2 rounded-lg text-sm font-semibold"
                            >
                                Extend Trial
                            </button>
                            <button
                                onClick={() => setExtendTrialProvider(null)}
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