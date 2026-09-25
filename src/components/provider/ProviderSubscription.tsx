import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';
import { TIERS, formatLimit, type TierKey } from '../../config/pricing';
import { extractEthiopianDate, type BackendDateResponse } from '../../utils/dateResponse';
import { escapeHtml } from '../../utils/sanitize';
import { Printer } from 'lucide-react';

type DateLike = string | BackendDateResponse | null | undefined;

interface Usage {
    appointmentsThisMonth: number;
    staffCount: number;
    serviceCount: number;
}

interface Subscription {
    tier: TierKey;
    status: 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
    currentPeriodEnd?: DateLike;
    nextTier?: TierKey;
    nextMonths?: number;
    firstPaidAt?: DateLike;
    refundedAt?: DateLike;
}

interface Payment {
    _id: string;
    tier: TierKey;
    months: number;
    amount: number;
    paidAt?: string;
    status: 'COMPLETED' | 'REFUNDED';
    manualPayment?: boolean;
    chapaReference: string;
}

const statusStyles: Record<Subscription['status'], string> = {
    ACTIVE: 'bg-emerald-100 text-emerald-800',
    PAST_DUE: 'bg-amber-100 text-amber-800',
    CANCELLED: 'bg-gray-200 text-gray-700',
    EXPIRED: 'bg-red-100 text-red-800',
};

interface ReceiptLabels {
    docTitle: string;
    heading: string;
    plan: string;
    duration: string;
    months: string;
    date: string;
    reference: string;
    status: string;
    paid: string;
    refunded: string;
    totalPaid: string;
    currency: string;
    footer: string;
}

function printReceipt(p: Payment, tierLabel: string, dateStr: string | null, labels: ReceiptLabels) {
    const win = window.open('', '_blank', 'width=520,height=640');
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head>
<title>${escapeHtml(labels.docTitle)}</title>
<style>
  body { font-family: Arial, sans-serif; padding: 40px; color: #111; max-width: 480px; margin: 0 auto; }
  h1 { font-size: 22px; font-weight: 900; margin-bottom: 4px; }
  .subtitle { color: #555; font-size: 13px; margin-bottom: 24px; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 8px 0; font-size: 14px; border-bottom: 1px solid #eee; }
  td:first-child { color: #555; }
  td:last-child { text-align: right; font-weight: 700; }
  .total td { font-size: 16px; font-weight: 900; border-bottom: none; padding-top: 14px; }
  .footer { margin-top: 28px; font-size: 12px; color: #888; text-align: center; }
  .badge { display: inline-block; background: #d1fae5; color: #065f46; border-radius: 9999px; padding: 2px 10px; font-size: 12px; font-weight: 700; }
</style></head><body>
<h1>Teraye by Easymaz</h1>
<div class="subtitle">${escapeHtml(labels.heading)}</div>
<table>
  <tr><td>${escapeHtml(labels.plan)}</td><td>${escapeHtml(tierLabel)}</td></tr>
  <tr><td>${escapeHtml(labels.duration)}</td><td>${escapeHtml(labels.months)}</td></tr>
  <tr><td>${escapeHtml(labels.date)}</td><td>${escapeHtml(dateStr || '—')}</td></tr>
  <tr><td>${escapeHtml(labels.reference)}</td><td style="font-size:11px">${escapeHtml(p.chapaReference)}</td></tr>
  <tr><td>${escapeHtml(labels.status)}</td><td><span class="badge">${escapeHtml(p.status === 'REFUNDED' ? labels.refunded : labels.paid)}</span></td></tr>
  <tr class="total"><td>${escapeHtml(labels.totalPaid)}</td><td>${p.amount.toLocaleString()} ${escapeHtml(labels.currency)}</td></tr>
</table>
<div class="footer">${escapeHtml(labels.footer)}<br>support@easymaz.com</div>
<script>window.onload=()=>{ window.print(); }</script>
</body></html>`);
    win.document.close();
}

export default function ProviderSubscription() {
    const { t, i18n } = useTranslation();
    const lang = (i18n.language === 'am' ? 'am' : 'en') as 'am' | 'en';

    const statusLabels: Record<Subscription['status'], string> = {
        ACTIVE: t('subscription.statusActive'),
        PAST_DUE: t('subscription.statusPastDue'),
        CANCELLED: t('subscription.statusCancelledBadge'),
        EXPIRED: t('subscription.statusExpiredBadge'),
    };

    const [sub, setSub] = useState<Subscription | null>(null);
    const [active, setActive] = useState(false);
    const [usage, setUsage] = useState<Usage | null>(null);
    const [preferredTier, setPreferredTier] = useState<TierKey | null>(null);
    const [payments, setPayments] = useState<Payment[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        try {
            setLoading(true);
            const [subRes, payRes] = await Promise.all([
                axiosInstance.get('/subscriptions/me'),
                axiosInstance.get('/subscriptions/me/payments'),
            ]);
            setSub(subRes.data?.subscription || null);
            setActive(!!subRes.data?.active);
            setUsage(subRes.data?.usage || null);
            setPreferredTier(subRes.data?.preferredTier || null);
            setPayments(payRes.data?.payments || []);
        } catch (err) {
            setError((axios.isAxiosError(err) && err.response?.data?.message) || t('subscription.loadError'));
        } finally {
            setLoading(false);
        }
    }, [t]);

    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount and on language change (t); the spinner reset must happen when the refetch starts
    useEffect(() => { load(); }, [load]);

    if (loading) {
        return <div className="flex justify-center p-12"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" /></div>;
    }

    const tier = sub ? TIERS[sub.tier] : null;
    const fmtDate = (v: DateLike): string | null => extractEthiopianDate(v, lang);
    const periodEnd = fmtDate(sub?.currentPeriodEnd);
    const neverSubscribed = !sub;
    const subscribeHref = preferredTier && neverSubscribed
        ? `/provider/subscribe?tier=${preferredTier}`
        : '/provider/subscribe';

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
                            style={{ width: `${limit === -1 || value <= 0 ? 0 : Math.max(2, Math.min(100, (value / Math.max(1, limit)) * 100))}%` }}
                        />
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-6">
            {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}

            {/* Current plan */}
            <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                        <div className="text-sm font-semibold text-gray-500 mb-1">
                            {neverSubscribed ? t('subscription.noPlanYet', 'No active plan') : t('subscription.currentPlan', 'Current plan')}
                        </div>
                        <div className="flex items-center gap-3">
                            <h3 className="text-2xl sm:text-3xl font-black text-gray-900">
                                {tier ? t(`pricing.tier_${tier.key}_label`, tier.label) : t('subscription.notSubscribed', 'Not subscribed')}
                            </h3>
                            {sub && (
                                <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${statusStyles[sub.status]}`}>
                                    {statusLabels[sub.status]}
                                </span>
                            )}
                        </div>
                        {tier && (
                            <div className="text-sm text-gray-600 mt-1">
                                {tier.priceEtb.toLocaleString()} ETB / {t('pricing.month', 'month')}
                            </div>
                        )}
                        {sub && periodEnd && (sub.status === 'ACTIVE' || sub.status === 'CANCELLED' || sub.status === 'PAST_DUE') && (
                            <div className="text-sm text-gray-600 mt-2">
                                {t('subscription.renewsOn', { date: periodEnd })}
                            </div>
                        )}
                        {sub?.nextTier && (
                            <div className="text-sm text-emerald-700 mt-2">
                                {t('subscribe.nextTermBooked', {
                                    tier: t(`pricing.tier_${sub.nextTier}_label`, TIERS[sub.nextTier]?.label),
                                    months: sub.nextMonths,
                                    date: periodEnd,
                                    defaultValue: '{{tier}} is booked for {{months}} months from {{date}}.',
                                })}
                            </div>
                        )}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                        <Link
                            to={subscribeHref}
                            className="inline-flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 transition"
                        >
                            {active ? t('subscription.upgradeOrRenew') : t('subscription.subscribeNow')}
                        </Link>
                    </div>
                </div>
            </div>

            {/* Usage */}
            {tier && usage && (
                <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100">
                    <h4 className="font-bold text-gray-900 mb-4">{t('subscription.usageThisMonth')}</h4>
                    <div className="space-y-4">
                        {usageRow(t('subscription.apptsThisMonth'), usage.appointmentsThisMonth, tier.monthlyAppointments)}
                        {usageRow(t('subscription.staffLabel'), usage.staffCount, tier.maxStaff)}
                        {usageRow(t('subscription.servicesLabel'), usage.serviceCount, tier.maxServices)}
                    </div>
                </div>
            )}

            {/* Not active warning */}
            {!active && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900">
                    {neverSubscribed
                        ? t('subscription.neverSubscribed')
                        : t('subscription.notActiveRenew')}
                </div>
            )}

            {/* Payment history */}
            {payments.length > 0 && (
                <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100">
                    <h4 className="font-bold text-gray-900 mb-4">{t('subscription.paymentHistory', 'Payment History')}</h4>
                    <div className="space-y-3">
                        {payments.map(p => {
                            const tierDef = TIERS[p.tier];
                            const tierLabel = t(`pricing.tier_${p.tier}_label`, tierDef?.label || p.tier);
                            const dateStr = p.paidAt ? extractEthiopianDate(p.paidAt, lang) : null;
                            const isRefunded = p.status === 'REFUNDED';
                            return (
                                <div key={p._id} className="flex items-center justify-between gap-3 py-3 border-b border-gray-100 last:border-0">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-semibold text-gray-900 text-sm">{tierLabel}</span>
                                            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                                                {p.months} {t('subscribe.months', 'months')}
                                            </span>
                                            {isRefunded && (
                                                <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                                                    {t('subscription.refunded', 'Refunded')}
                                                </span>
                                            )}
                                            {p.manualPayment && (
                                                <span className="text-xs font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full">
                                                    {t('subscription.manual', 'Manual')}
                                                </span>
                                            )}
                                        </div>
                                        <div className="text-xs text-gray-500 mt-0.5">{dateStr || '—'}</div>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        <span className={`text-sm font-black ${isRefunded ? 'text-gray-400 line-through' : 'text-gray-900'}`}>
                                            {p.amount.toLocaleString()} ETB
                                        </span>
                                        {!p.manualPayment && (
                                            <button
                                                onClick={() => printReceipt(p, String(tierLabel), dateStr, {
                                                    docTitle: t('subscription.receiptDocTitle'),
                                                    heading: t('subscription.receiptTitle'),
                                                    plan: t('subscription.receiptPlan'),
                                                    duration: t('subscription.receiptDuration'),
                                                    months: p.months === 1
                                                        ? t('subscription.receiptMonth')
                                                        : t('subscription.receiptMonths', { count: p.months }),
                                                    date: t('subscription.receiptDate'),
                                                    reference: t('subscription.receiptReference'),
                                                    status: t('subscription.receiptStatus'),
                                                    paid: t('subscription.receiptPaid'),
                                                    refunded: t('subscription.receiptRefunded'),
                                                    totalPaid: t('subscription.receiptTotalPaid'),
                                                    currency: t('common.birr'),
                                                    footer: t('subscription.receiptFooter'),
                                                })}
                                                className="text-xs font-bold text-blue-600 hover:text-blue-800 border border-blue-200 hover:border-blue-400 px-2.5 py-1 rounded-lg transition"
                                                title={t('subscription.printReceipt', 'Print receipt')}
                                            >
                                                <span className="inline-flex items-center gap-1.5">
                                                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                                                    {t('subscription.receipt', 'Receipt')}
                                                </span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
