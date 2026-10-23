import { memo, useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import Select from '../ui/Select';
import { Field, FieldShell, TextAreaField } from '../ui/Field';
import axiosInstance from '../../api/axios';
import { TIERS, listAllTiers, computeBillingAmount, monthlyPriceFor, type TierKey } from '../../config/pricing';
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
    ACTIVE: 'bg-green-50 text-green-700',
    PAST_DUE: 'bg-amber-50 text-amber-800',
    CANCELLED: 'bg-subtle text-body',
    EXPIRED: 'bg-red-50 text-red-700',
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
    const [manualBranches, setManualBranches] = useState(TIERS.PRO.maxBranches);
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
                ...(TIERS[manualTier].extraBranchPriceEtb > 0 ? { branches: manualBranches } : {}),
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
            <div className="bg-white border border-line rounded-lg p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-ink">{t('adminDashboard.subscriptions.title')}</h3>
                    <button onClick={load} disabled={loading} className="text-sm font-medium text-brand hover:text-brand-dark hover:underline disabled:opacity-50">
                        {t('adminDashboard.refresh')}
                    </button>
                </div>

                {loading && subs.length === 0 ? (
                    <div className="text-center py-8 text-muted">{t('common.loading')}</div>
                ) : subs.length === 0 ? (
                    <p className="text-sm text-muted">{t('adminDashboard.subscriptions.none')}</p>
                ) : (
                    <div className="space-y-3">
                        {subs.map(sub => {
                            const tierDef = TIERS[sub.tier];
                            return (
                                <div key={sub._id} className="border border-line rounded-lg p-4">
                                    <div className="flex flex-col sm:flex-row sm:justify-between gap-3">
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2 mb-1">
                                                <span className="font-semibold text-ink">{providerName(sub.providerId)}</span>
                                                <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-emerald-50 text-emerald-700">
                                                    {tierDef?.label || sub.tier}
                                                </span>
                                                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor[sub.status] || 'bg-subtle text-body'}`}>
                                                    {sub.status}
                                                </span>
                                            </div>
                                            <div className="text-sm text-body">
                                                {(() => {
                                                    const formatted = extractEthiopianDate(sub.currentPeriodEnd, lang);
                                                    return formatted ? <>{t('adminDashboard.subscriptions.activeUntil', { date: formatted })}</> : null;
                                                })()}
                                                {sub.nextTier && <span className="ml-2 text-brand font-medium">→ {TIERS[sub.nextTier]?.label || sub.nextTier} ({sub.nextMonths}) {t('adminDashboard.subscriptions.nextPeriod')}</span>}
                                            </div>
                                        </div>
                                        <div className="flex gap-2 flex-wrap">
                                            <button
                                                onClick={() => { setManualFor(sub); setManualTier(sub.tier); }}
                                                className="inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition-colors bg-brand hover:bg-brand-dark text-white"
                                            >
                                                {t('adminDashboard.subscriptions.manualPayment')}
                                            </button>
                                            <button
                                                onClick={() => recompute(sub)}
                                                className="inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition-colors border border-line bg-white hover:bg-subtle text-ink"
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
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white border border-line rounded-lg max-w-md w-full p-6 shadow-xs">
                        <h3 className="text-lg font-semibold text-ink mb-4">{t('adminDashboard.subscriptions.recordManualPayment')}</h3>
                        <p className="text-sm text-body mb-4">{providerName(manualFor.providerId)}</p>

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

                            {TIERS[manualTier].extraBranchPriceEtb > 0 && (
                                <Field
                                    label={t('adminDashboard.subscriptions.branches', 'Branches paid for')}
                                    hint={t('adminDashboard.subscriptions.branchesHint', { n: TIERS[manualTier].maxBranches, price: TIERS[manualTier].extraBranchPriceEtb.toLocaleString(), defaultValue: '{{n}} included, {{price}} ETB a month for each more' })}
                                    type="number"
                                    inputMode="numeric"
                                    min={TIERS[manualTier].maxBranches}
                                    value={manualBranches}
                                    onChange={e => setManualBranches(Math.max(TIERS[manualTier].maxBranches, Number(e.target.value) || TIERS[manualTier].maxBranches))}
                                />
                            )}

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
                                    ? `${computeBillingAmount(monthlyPriceFor(manualTier, manualBranches), manualMonths)}`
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
                            <button onClick={recordManual} disabled={loading} className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                                {t('adminDashboard.subscriptions.recordPayment')}
                            </button>
                            <button onClick={() => setManualFor(null)} className="flex-1 inline-flex items-center justify-center gap-2 rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-5 py-2.5 transition-colors">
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