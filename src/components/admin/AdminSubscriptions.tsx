import { memo, useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import Select from '../ui/Select';
import { Field, FieldShell, TextAreaField } from '../ui/Field';
import axiosInstance from '../../api/axios';
import { TIERS, listAllTiers, computeBillingAmount, type TierKey } from '../../config/pricing';
import { extractEthiopianDate, type BackendDateResponse } from '../../utils/dateResponse';
import { useTranslation } from 'react-i18next';

interface Provider {
    _id: string;
    firstName: string;
    fatherName: string;
    phone: string;
    email?: string;
    businessName?: string;
}

type DateLike = string | BackendDateResponse | null | undefined;

interface Subscription {
    _id: string;
    providerId: Provider | string;
    tier: TierKey;
    status: 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
    currentPeriodStart?: DateLike;
    currentPeriodEnd?: DateLike;
    nextTier?: TierKey;
    nextMonths?: number;
}

interface Props {
    onError: (msg: string) => void;
    onSuccess: (msg: string) => void;
}

const statusColor: Record<string, string> = {
    ACTIVE: 'bg-green-100 text-green-700',
    PAST_DUE: 'bg-orange-100 text-orange-700',
    CANCELLED: 'bg-gray-100 text-gray-700',
    EXPIRED: 'bg-red-100 text-red-700',
};

const AdminSubscriptions = memo(function AdminSubscriptions({ onError, onSuccess }: Props) {
    const { t, i18n } = useTranslation();
    const lang = (i18n.language === 'am' ? 'am' : 'en') as 'am' | 'en';
    const [subs, setSubs] = useState<Subscription[]>([]);
    const [loading, setLoading] = useState(false);

    const [manualFor, setManualFor] = useState<Subscription | null>(null);
    const [manualTier, setManualTier] = useState<TierKey>('GROWTH');
    // The same terms as online checkout: 3, 6 or 12 months
    const [manualMonths, setManualMonths] = useState(3);
    const [manualAmount, setManualAmount] = useState<number | ''>('');
    const [manualNotes, setManualNotes] = useState('');

    const load = useCallback(async () => {
        try {
            setLoading(true);
            const res = await axiosInstance.get('/subscriptions/admin/all');
            setSubs(res.data?.items || []);
        } catch (err) {
            console.error(err);
            onError((axios.isAxiosError(err) && err.response?.data?.message) || t('adminDashboard.subscriptions.loadError'));
        } finally {
            setLoading(false);
        }
    }, [onError, t]);

    useEffect(() => { load(); }, [load]);

    const providerName = (p: Provider | string) =>
        typeof p === 'string' ? p : p.businessName || `${p.firstName} ${p.fatherName}`;
    const providerId = (p: Provider | string) => typeof p === 'string' ? p : p._id;

    const recompute = async (sub: Subscription) => {
        if (!confirm(`Replay completed payments to fix the Active-until date for ${providerName(sub.providerId)}?`)) return;
        try {
            setLoading(true);
            await axiosInstance.post(`/subscriptions/admin/recompute/${providerId(sub.providerId)}`);
            onSuccess(t('adminDashboard.subscriptions.recomputed'));
            await load();
        } catch (err) {
            onError((axios.isAxiosError(err) && err.response?.data?.message) || t('adminDashboard.subscriptions.recomputeError'));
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
            onSuccess(t('adminDashboard.subscriptions.manualRecorded'));
            setManualFor(null);
            setManualAmount('');
            setManualNotes('');
            await load();
        } catch (err) {
            onError((axios.isAxiosError(err) && err.response?.data?.message) || t('adminDashboard.subscriptions.manualError'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold">{t('adminDashboard.subscriptions.title')}</h3>
                    <button onClick={load} disabled={loading} className="text-sm font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50">
                        {t('adminDashboard.refresh')}
                    </button>
                </div>

                {loading && subs.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">{t('common.loading')}</div>
                ) : subs.length === 0 ? (
                    <p className="text-sm text-gray-500">{t('adminDashboard.subscriptions.none')}</p>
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
                                                {(() => {
                                                    const formatted = extractEthiopianDate(sub.currentPeriodEnd, lang);
                                                    return formatted ? <>{t('adminDashboard.subscriptions.activeUntil', { date: formatted })}</> : null;
                                                })()}
                                                {sub.nextTier && <span className="ml-2 text-blue-600 font-semibold">→ {TIERS[sub.nextTier]?.label || sub.nextTier} ({sub.nextMonths}) {t('adminDashboard.subscriptions.nextPeriod')}</span>}
                                            </div>
                                        </div>
                                        <div className="flex gap-2 flex-wrap">
                                            <button
                                                onClick={() => { setManualFor(sub); setManualTier(sub.tier); }}
                                                className="px-3 py-1.5 text-sm font-bold rounded-lg bg-green-600 text-white hover:bg-green-700"
                                            >
                                                {t('adminDashboard.subscriptions.manualPayment')}
                                            </button>
                                            <button
                                                onClick={() => recompute(sub)}
                                                className="px-3 py-1.5 text-sm font-bold rounded-lg border-2 border-blue-300 text-blue-700 bg-blue-50 hover:bg-blue-100"
                                                title={t('adminDashboard.subscriptions.recomputeTitle')}
                                            >
                                                {t('adminDashboard.subscriptions.recompute')}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {manualFor && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
                        <h3 className="text-lg font-bold mb-4">{t('adminDashboard.subscriptions.recordManualPayment')}</h3>
                        <p className="text-sm text-gray-600 mb-4">{providerName(manualFor.providerId)}</p>

                        <div className="space-y-4 mb-4">
                            <FieldShell label={t('adminDashboard.subscriptions.tier')}>
                                <Select
                                    value={manualTier}
                                    onChange={val => setManualTier(val as TierKey)}
                                    options={listAllTiers().map(tier => ({
                                        value: tier.key,
                                        label: `${tier.label}, ${tier.priceEtb > 0
                                            ? t('adminDashboard.subscriptions.perMonth', { price: tier.priceEtb.toLocaleString() })
                                            : t('adminDashboard.subscriptions.custom')}`,
                                    }))}
                                />
                            </FieldShell>

                            <FieldShell label={t('adminDashboard.subscriptions.months')}>
                                <Select
                                    value={String(manualMonths)}
                                    onChange={val => setManualMonths(Number(val))}
                                    options={[3, 6, 12].map(m => ({ value: String(m), label: String(m) }))}
                                />
                            </FieldShell>

                            <Field
                                label={t('adminDashboard.subscriptions.amountLabel')}
                                hint={TIERS[manualTier].priceEtb > 0
                                    ? t('adminDashboard.subscriptions.amountHintTier')
                                    : t('adminDashboard.subscriptions.amountHintEnterprise')}
                                type="number"
                                inputMode="numeric"
                                min={0}
                                value={manualAmount}
                                onChange={e => setManualAmount(e.target.value === '' ? '' : Number(e.target.value))}
                                placeholder={TIERS[manualTier].priceEtb > 0
                                    ? `${computeBillingAmount(TIERS[manualTier].priceEtb, manualMonths)}`
                                    : t('adminDashboard.subscriptions.amountPlaceholderCustom')}
                            />

                            <TextAreaField
                                label={t('adminDashboard.subscriptions.notes')}
                                optional
                                value={manualNotes}
                                onChange={e => setManualNotes(e.target.value)}
                                placeholder={t('adminDashboard.subscriptions.notesPlaceholder')}
                                rows={3}
                            />
                        </div>

                        <div className="flex gap-3">
                            <button onClick={recordManual} disabled={loading} className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white py-2 rounded-lg font-semibold">
                                {t('adminDashboard.subscriptions.recordPayment')}
                            </button>
                            <button onClick={() => setManualFor(null)} className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 py-2 rounded-lg font-semibold">
                                {t('common.cancel')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
});

export default AdminSubscriptions;