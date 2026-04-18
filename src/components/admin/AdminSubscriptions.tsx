import { memo, useEffect, useState } from 'react';
import axiosInstance from '../../api/axios';
import { TIERS, listTiers, type TierKey } from '../../config/pricing';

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
    providerId: Provider | string;
    tier: TierKey;
    status: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
    currentPeriodStart?: string;
    currentPeriodEnd?: string;
    cancelAtPeriodEnd?: boolean;
    scheduledTierChange?: TierKey;
}

interface Props {
    onError: (msg: string) => void;
    onSuccess: (msg: string) => void;
}

const statusColor: Record<string, string> = {
    TRIALING: 'bg-amber-100 text-amber-700',
    ACTIVE: 'bg-green-100 text-green-700',
    PAST_DUE: 'bg-orange-100 text-orange-700',
    CANCELLED: 'bg-gray-100 text-gray-700',
    EXPIRED: 'bg-red-100 text-red-700',
};

const AdminSubscriptions = memo(function AdminSubscriptions({ onError, onSuccess }: Props) {
    const [subs, setSubs] = useState<Subscription[]>([]);
    const [loading, setLoading] = useState(false);

    const [trialFor, setTrialFor] = useState<Subscription | null>(null);
    const [trialTier, setTrialTier] = useState<TierKey>('GROWTH');
    const [trialDays, setTrialDays] = useState(14);

    const [manualFor, setManualFor] = useState<Subscription | null>(null);
    const [manualTier, setManualTier] = useState<TierKey>('GROWTH');
    const [manualMonths, setManualMonths] = useState(1);
    const [manualAmount, setManualAmount] = useState<number | ''>('');
    const [manualNotes, setManualNotes] = useState('');

    const load = async () => {
        try {
            setLoading(true);
            const res = await axiosInstance.get('/subscriptions/admin/list');
            setSubs(res.data?.items || []);
        } catch (err: any) {
            console.error(err);
            onError(err.response?.data?.message || 'Failed to load subscriptions');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const providerName = (p: Provider | string) =>
        typeof p === 'string' ? p : p.businessName || `${p.firstName} ${p.fatherName}`;
    const providerId = (p: Provider | string) => typeof p === 'string' ? p : p._id;

    const grantTrial = async () => {
        if (!trialFor) return;
        try {
            setLoading(true);
            await axiosInstance.post('/subscriptions/admin/grant-trial', {
                providerId: providerId(trialFor.providerId),
                tier: trialTier,
                trialDays,
            });
            onSuccess(`Trial granted: ${trialTier} for ${trialDays} days`);
            setTrialFor(null);
            await load();
        } catch (err: any) {
            onError(err.response?.data?.message || 'Failed to grant trial');
        } finally {
            setLoading(false);
        }
    };

    const recordManual = async () => {
        if (!manualFor) return;
        try {
            setLoading(true);
            await axiosInstance.post('/subscriptions/admin/manual-payment', {
                providerId: providerId(manualFor.providerId),
                tier: manualTier,
                months: manualMonths,
                amount: manualAmount === '' ? undefined : Number(manualAmount),
                notes: manualNotes,
            });
            onSuccess('Manual payment recorded and subscription activated');
            setManualFor(null);
            setManualAmount('');
            setManualNotes('');
            await load();
        } catch (err: any) {
            onError(err.response?.data?.message || 'Failed to record manual payment');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold">Provider Subscriptions</h3>
                    <button onClick={load} disabled={loading} className="text-sm font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50">
                        Refresh
                    </button>
                </div>

                {loading && subs.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">Loading...</div>
                ) : subs.length === 0 ? (
                    <p className="text-sm text-gray-500">No subscriptions yet.</p>
                ) : (
                    <div className="space-y-3">
                        {subs.map(sub => {
                            const tierDef = TIERS[sub.tier];
                            return (
                                <div key={sub._id} className="border border-gray-100 rounded-xl p-4">
                                    <div className="flex flex-col sm:flex-row sm:justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="font-semibold text-gray-900">{providerName(sub.providerId)}</span>
                                                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700">
                                                    {tierDef?.label || sub.tier}
                                                </span>
                                                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${statusColor[sub.status] || 'bg-gray-100'}`}>
                                                    {sub.status}
                                                </span>
                                            </div>
                                            <div className="text-sm text-gray-600">
                                                {sub.currentPeriodEnd && <>Renews: {new Date(sub.currentPeriodEnd).toLocaleDateString()}</>}
                                                {sub.cancelAtPeriodEnd && <span className="ml-2 text-orange-600 font-semibold">Cancelling at period end</span>}
                                                {sub.scheduledTierChange && <span className="ml-2 text-blue-600 font-semibold">→ {sub.scheduledTierChange} next period</span>}
                                            </div>
                                        </div>
                                        <div className="flex gap-2 flex-wrap">
                                            <button
                                                onClick={() => { setTrialFor(sub); setTrialTier(sub.tier); }}
                                                className="px-3 py-1.5 text-sm font-bold rounded-lg bg-amber-500 text-white hover:bg-amber-600"
                                            >
                                                Grant Trial
                                            </button>
                                            <button
                                                onClick={() => { setManualFor(sub); setManualTier(sub.tier); }}
                                                className="px-3 py-1.5 text-sm font-bold rounded-lg bg-green-600 text-white hover:bg-green-700"
                                            >
                                                Manual Payment
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {trialFor && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
                        <h3 className="text-lg font-bold mb-4">Grant Trial</h3>
                        <p className="text-sm text-gray-600 mb-4">{providerName(trialFor.providerId)}</p>

                        <label className="block text-sm font-semibold text-gray-700 mb-1">Tier</label>
                        <select
                            value={trialTier}
                            onChange={e => setTrialTier(e.target.value as TierKey)}
                            className="w-full border border-gray-300 rounded-lg p-2 text-sm mb-4"
                        >
                            {listTiers().map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
                        </select>

                        <label className="block text-sm font-semibold text-gray-700 mb-1">Trial days</label>
                        <input
                            type="number"
                            min={1}
                            max={90}
                            value={trialDays}
                            onChange={e => setTrialDays(Number(e.target.value))}
                            className="w-full border border-gray-300 rounded-lg p-2 text-sm mb-4"
                        />

                        <div className="flex gap-3">
                            <button onClick={grantTrial} disabled={loading} className="flex-1 bg-amber-500 hover:bg-amber-600 disabled:bg-gray-300 text-white py-2 rounded-lg font-semibold">
                                Grant
                            </button>
                            <button onClick={() => setTrialFor(null)} className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 py-2 rounded-lg font-semibold">
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {manualFor && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
                        <h3 className="text-lg font-bold mb-4">Record Manual Payment</h3>
                        <p className="text-sm text-gray-600 mb-4">{providerName(manualFor.providerId)}</p>

                        <label className="block text-sm font-semibold text-gray-700 mb-1">Tier</label>
                        <select
                            value={manualTier}
                            onChange={e => setManualTier(e.target.value as TierKey)}
                            className="w-full border border-gray-300 rounded-lg p-2 text-sm mb-4"
                        >
                            {listTiers().map(t => <option key={t.key} value={t.key}>{t.label} — {t.priceEtb.toLocaleString()} ETB/mo</option>)}
                        </select>

                        <label className="block text-sm font-semibold text-gray-700 mb-1">Months</label>
                        <input
                            type="number"
                            min={1}
                            max={12}
                            value={manualMonths}
                            onChange={e => setManualMonths(Number(e.target.value))}
                            className="w-full border border-gray-300 rounded-lg p-2 text-sm mb-4"
                        />

                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                            Amount (ETB) <span className="text-xs font-normal text-gray-500">— leave blank to use tier × months</span>
                        </label>
                        <input
                            type="number"
                            min={0}
                            value={manualAmount}
                            onChange={e => setManualAmount(e.target.value === '' ? '' : Number(e.target.value))}
                            placeholder={`${TIERS[manualTier].priceEtb * manualMonths}`}
                            className="w-full border border-gray-300 rounded-lg p-2 text-sm mb-4"
                        />

                        <label className="block text-sm font-semibold text-gray-700 mb-1">Notes</label>
                        <textarea
                            value={manualNotes}
                            onChange={e => setManualNotes(e.target.value)}
                            placeholder="Bank transfer ref, verified by, etc."
                            rows={3}
                            className="w-full border border-gray-300 rounded-lg p-2 text-sm mb-4"
                        />

                        <div className="flex gap-3">
                            <button onClick={recordManual} disabled={loading} className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white py-2 rounded-lg font-semibold">
                                Record Payment
                            </button>
                            <button onClick={() => setManualFor(null)} className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 py-2 rounded-lg font-semibold">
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