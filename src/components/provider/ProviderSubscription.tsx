import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';
import { TIERS, formatLimit, type TierKey } from '../../config/pricing';

interface Usage {
    appointmentsThisMonth: number;
    staffCount: number;
    serviceCount: number;
}

interface Subscription {
    tier: TierKey;
    status: 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
    currentPeriodEnd?: string;
    cancelAtPeriodEnd?: boolean;
    scheduledTierChange?: TierKey;
    firstPaidAt?: string;
    refundedAt?: string;
}

interface RefundInfo {
    windowDays: number;
    eligible: boolean;
    eligibleUntil?: string;
}

const statusStyles: Record<Subscription['status'], string> = {
    ACTIVE: 'bg-emerald-100 text-emerald-800',
    PAST_DUE: 'bg-amber-100 text-amber-800',
    CANCELLED: 'bg-gray-200 text-gray-700',
    EXPIRED: 'bg-red-100 text-red-800',
};

export default function ProviderSubscription() {
    const { t } = useTranslation();

    const statusLabels: Record<Subscription['status'], string> = {
        ACTIVE: t('subscription.statusActive'),
        PAST_DUE: t('subscription.statusPastDue'),
        CANCELLED: t('subscription.statusCancelledBadge'),
        EXPIRED: t('subscription.statusExpiredBadge'),
    };

    const [sub, setSub] = useState<Subscription | null>(null);
    const [active, setActive] = useState(false);
    const [usage, setUsage] = useState<Usage | null>(null);
    const [refund, setRefund] = useState<RefundInfo | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [cancelling, setCancelling] = useState(false);
    const [refunding, setRefunding] = useState(false);
    const [message, setMessage] = useState('');

    const load = async () => {
        try {
            setLoading(true);
            const res = await axiosInstance.get('/subscriptions/me');
            setSub(res.data?.subscription || null);
            setActive(!!res.data?.active);
            setUsage(res.data?.usage || null);
            setRefund(res.data?.refund || null);
        } catch (err: any) {
            setError(err?.response?.data?.message || t('subscription.loadError'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const handleCancelAtPeriodEnd = async () => {
        if (!confirm(t('subscription.cancelAtPeriodEndConfirm'))) return;
        setCancelling(true);
        setMessage('');
        try {
            await axiosInstance.post('/subscriptions/cancel-at-period-end');
            setMessage(t('subscription.cancelAtPeriodEndSuccess'));
            await load();
        } catch (err: any) {
            setError(err?.response?.data?.message || t('subscription.cancelError'));
        } finally {
            setCancelling(false);
        }
    };

    const handleRequestRefund = async () => {
        if (!confirm(t('subscription.refundConfirm'))) return;
        setRefunding(true);
        setMessage('');
        setError('');
        try {
            await axiosInstance.post('/subscriptions/request-refund');
            setMessage(t('subscription.refundSuccess'));
            await load();
        } catch (err: any) {
            setError(err?.response?.data?.message || t('subscription.refundWindowClosed'));
        } finally {
            setRefunding(false);
        }
    };

    if (loading) {
        return <div className="flex justify-center p-12"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" /></div>;
    }

    const tier = sub ? TIERS[sub.tier] : null;
    const fmtDate = (v: string | Date | undefined): string | null => {
        if (!v) return null;
        const d = new Date(v);
        return isNaN(d.getTime()) ? null : d.toLocaleDateString();
    };
    const periodEnd = fmtDate(sub?.currentPeriodEnd);

    const usageRow = (label: string, value: number, limit: number) => {
        const pct = limit === -1 ? 0 : Math.min(100, Math.round((value / Math.max(1, limit)) * 100));
        return (
            <div>
                <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-700 font-medium">{label}</span>
                    <span className="text-gray-900 font-semibold">{value.toLocaleString()} / {formatLimit(limit, t('common.unlimited'))}</span>
                </div>
                {limit !== -1 && (
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                            className={`h-full rounded-full ${pct >= 90 ? 'bg-red-500' : pct >= 75 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                            style={{ width: `${pct}%` }}
                        />
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-6">
            {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}
            {message && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm">{message}</div>}

            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">{t('subscription.currentPlan', 'Current plan')}</div>
                        <div className="flex items-center gap-3">
                            <h3 className="text-3xl font-black text-gray-900">
                                {tier ? t(`pricing.tier_${tier.key}_label`, tier.label) : '—'}
                            </h3>
                            {sub && (
                                <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${statusStyles[sub.status]}`}>
                                    {statusLabels[sub.status]}
                                </span>
                            )}
                        </div>
                        {tier && (
                            <div className="text-sm text-gray-600 mt-1">
                                {tier.priceEtb.toLocaleString()} ETB / {t('pricing.month', 'month')} · {t(`pricing.tier_${tier.key}_target`, tier.target)}
                            </div>
                        )}
                        {sub && periodEnd && (sub.status === 'ACTIVE' || sub.status === 'CANCELLED' || sub.status === 'PAST_DUE') && (
                            <div className="text-sm text-gray-600 mt-2">
                                {sub.status !== 'ACTIVE' || sub.cancelAtPeriodEnd
                                    ? t('subscription.endsOn', { date: periodEnd })
                                    : t('subscription.renewsOn', { date: periodEnd })}
                            </div>
                        )}
                        {sub?.scheduledTierChange && (
                            <div className="text-sm text-amber-700 mt-2">
                                {t('subscription.scheduledChange', {
                                    tier: t(`pricing.tier_${sub.scheduledTierChange}_label`, TIERS[sub.scheduledTierChange]?.label),
                                })}
                            </div>
                        )}
                        {(() => {
                            if (!refund?.eligible) return null;
                            const formatted = fmtDate(refund.eligibleUntil);
                            if (!formatted) return null;
                            return (
                                <div className="text-sm text-emerald-700 mt-2 font-semibold">
                                    🛡️ {t('subscription.refundEligibleUntil', { date: formatted })}
                                </div>
                            );
                        })()}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                        <Link
                            to="/provider/subscribe"
                            className="inline-flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 transition"
                        >
                            {active ? t('subscription.upgradeOrRenew') : t('subscription.subscribeNow')}
                        </Link>
                        {sub?.status === 'ACTIVE' && !sub.cancelAtPeriodEnd && (
                            <button
                                onClick={handleCancelAtPeriodEnd}
                                disabled={cancelling}
                                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-semibold hover:bg-gray-50 disabled:opacity-50"
                            >
                                {t('subscription.cancelAtPeriodEnd')}
                            </button>
                        )}
                        {refund?.eligible && (
                            <button
                                onClick={handleRequestRefund}
                                disabled={refunding}
                                className="px-4 py-2 border-2 border-emerald-300 text-emerald-700 bg-emerald-50 rounded-lg text-sm font-bold hover:bg-emerald-100 disabled:opacity-50"
                            >
                                🛡️ {refunding ? t('subscription.refunding') : t('subscription.requestRefund')}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {tier && usage && (
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                    <h4 className="font-bold text-gray-900 mb-4">{t('subscription.usageThisMonth')}</h4>
                    <div className="space-y-4">
                        {usageRow(t('subscription.apptsThisMonth'), usage.appointmentsThisMonth, tier.monthlyAppointments)}
                        {usageRow(t('subscription.staffLabel'), usage.staffCount, tier.maxStaff)}
                        {usageRow(t('subscription.servicesLabel'), usage.serviceCount, tier.maxServices)}
                    </div>
                </div>
            )}

            {!active && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900">
                    {t('subscription.notActive')}
                </div>
            )}
        </div>
    );
}