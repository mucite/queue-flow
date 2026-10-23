import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';
import { listTiers, formatLimit, TIERS, BILLING_OPTIONS, computeBillingAmount, monthlyPriceFor, branchesFor, type TierKey } from '../../config/pricing';
import { toDateObject, extractEthiopianDate, type BackendDateResponse } from '../../utils/dateResponse';

// How close to the end of the period a plan can be renewed. Before this, the
// current plan is simply the plan in force.
const RENEWAL_WINDOW_DAYS = 30;

interface ActiveSubscription {
    tier: string;
    status: string;
    refundedAt?: string | null;
    currentPeriodEnd?: BackendDateResponse | string | null;
    nextTier?: string | null;
    nextMonths?: number;
    branches?: number;
}

interface SubscriptionUsage {
    appointmentsThisMonth?: number;
    staffCount?: number;
    serviceCount?: number;
    branchCount?: number;
}

export default function Subscribe() {
    const { t, i18n } = useTranslation();
    const lang = (i18n.language === 'am' ? 'am' : 'en') as 'am' | 'en';
    const [searchParams] = useSearchParams();
    const preselected = (searchParams.get('tier') as TierKey) || null;
    const billingParam = searchParams.get('billing');
    const initialMonths = BILLING_OPTIONS.find(o => o.key === billingParam)?.months ?? 3;

    // Most clinics start on Clinic and move up when the doorway is still full
    const [selectedTier, setSelectedTier] = useState<TierKey>(preselected && TIERS[preselected] ? preselected : 'STARTER');
    // Multi-Branch only: how many branches to pay for (three are included)
    const [branches, setBranches] = useState(TIERS.PRO.maxBranches);
    const [months, setMonths] = useState(initialMonths);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const [activeSub, setActiveSub] = useState<ActiveSubscription | null>(null);
    const [usage, setUsage] = useState<SubscriptionUsage | null>(null);
    // Captured once on mount so render stays pure; the checks below only need
    // day-level precision.
    const [now] = useState(() => Date.now());

    useEffect(() => {
        axiosInstance.get('/subscriptions/me')
            .then(res => {
                setActiveSub(res.data?.subscription || null);
                setUsage(res.data?.usage || null);
                // Start from the branches already paid for, or in use, whichever is more
                const known = Math.max(Number(res.data?.subscription?.branches) || 0, Number(res.data?.usage?.branchCount) || 0);
                if (known > TIERS.PRO.maxBranches) setBranches(known);
                if (!preselected) {
                    const pref = res.data?.preferredTier as TierKey | undefined;
                    if (pref && TIERS[pref]) setSelectedTier(pref);
                }
            })
            .catch(err => console.error('Failed to load subscription:', err));
    }, [preselected]);

    const tier = TIERS[selectedTier];
    const billingOption = BILLING_OPTIONS.find(o => o.months === months) ?? BILLING_OPTIONS[0];
    const sellsBranches = tier.extraBranchPriceEtb > 0;
    const monthlyPrice = monthlyPriceFor(selectedTier, sellsBranches ? branches : undefined);
    const total = computeBillingAmount(monthlyPrice, months);
    const savingsPct = Math.round(billingOption.discount * 100);

    const periodEndDateObj = toDateObject(activeSub?.currentPeriodEnd);
    const subActive = !!activeSub
        && (activeSub.status === 'ACTIVE' || activeSub.status === 'PAST_DUE')
        && !activeSub.refundedAt
        && !!periodEndDateObj
        && periodEndDateObj.getTime() > now;
    const currentTierPrice = subActive && TIERS[activeSub.tier as TierKey] ? monthlyPriceFor(activeSub.tier as TierKey, activeSub.branches) : 0;
    const isDowngrade = subActive
        && monthlyPrice > 0
        && currentTierPrice > 0
        && monthlyPrice < currentTierPrice;
    const periodEndDate = extractEthiopianDate(activeSub?.currentPeriodEnd, lang) ?? '';
    // What paying now would actually do. The API carries unused time forward —
    // same tier keeps it as-is, an upgrade converts its value at the new price —
    // so these are renewals and upgrades, not repeat purchases, and the button
    // should say which rather than always offering "Pay with Chapa".
    const isCurrentTier = subActive && activeSub?.tier === selectedTier
        && branchesFor(selectedTier, branches) === branchesFor(selectedTier, activeSub?.branches);
    const isUpgrade = subActive && monthlyPrice > currentTierPrice;

    // Renewing the plan you are already on only makes sense near the end of the
    // period. Offering it with months still to run gave a provider no reason to
    // click it and every chance of paying twice by accident, so mid-period the
    // current plan is shown as held rather than as something to buy.
    const daysLeft = periodEndDateObj
        ? Math.ceil((periodEndDateObj.getTime() - now) / (1000 * 60 * 60 * 24))
        : null;
    const isRenewalDue = daysLeft !== null && daysLeft <= RENEWAL_WINDOW_DAYS;
    const nothingToDo = isCurrentTier && !isRenewalDue;

    // A cheaper plan while the current one runs is paid now and starts when the
    // current period ends. Already booked next term (if any):
    const nextTier = subActive ? (activeSub?.nextTier as TierKey | undefined) : undefined;
    const nextTermConflict = isDowngrade && !!nextTier && nextTier !== selectedTier;

    const handleSubscribe = async () => {
        setError('');
        setLoading(true);
        try {
            const res = await axiosInstance.post('/subscriptions/initialize', {
                tier: selectedTier,
                months,
                ...(sellsBranches ? { branches } : {}),
            });
            localStorage.setItem('pendingSubscriptionPaymentId', res.data.paymentId);
            window.location.href = res.data.chapaCheckoutUrl;
        } catch (err: unknown) {
            console.error('Subscription init failed:', err);
            const data = axios.isAxiosError(err) ? err.response?.data : undefined;
            if (data?.code === 'OVER_PLAN_LIMITS' && Array.isArray(data.over)) {
                // Name exactly what has to go before this plan fits
                const parts = data.over.map((o: { what: string; removeCount: number }) =>
                    t(`subscribe.remove_${o.what}`, { count: o.removeCount, defaultValue: `${o.removeCount} ${o.what}` }));
                setError(t('subscribe.overLimits', { items: parts.join(', '), defaultValue: 'This plan is smaller than your business. Remove {{items}} first, then try again.' }));
            } else {
                setError(data?.message || t('subscribe.initError', 'Failed to start checkout'));
            }
            setLoading(false);
            // The message sits above the plans; the button that raised it is at the bottom
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    return (
        <Layout>
            <div className="max-w-5xl mx-auto px-4 py-10">
                <h1 className="text-2xl sm:text-3xl text-ink mb-2">
                    {t('subscribe.title', 'Choose your plan')}
                </h1>
                <p className="text-body mb-8">
                    {t('subscribe.subtitle', 'Pick a tier and duration. Payment is handled securely by Chapa.')}
                </p>

                {activeSub && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 mb-8 text-sm">
                        <div className="font-semibold text-ink">
                            {t('subscribe.currentPlan', 'Current plan')}: {String(t(`pricing.tier_${activeSub.tier}_label`, TIERS[activeSub.tier as TierKey]?.label || activeSub.tier))}
                        </div>
                        <div className="text-emerald-800 mt-1">
                            {periodEndDate && `${t('subscribe.renewsOn', 'Active until')} ${periodEndDate}`}
                        </div>
                        {usage && (
                            <div className="text-xs text-emerald-800 mt-2">
                                {t('subscribe.usage', 'This month')}: {usage.appointmentsThisMonth ?? 0} {t('subscribe.appointments', 'appointments')} · {usage.staffCount ?? 0} {t('subscribe.staff', 'staff')} · {usage.serviceCount ?? 0} {t('subscribe.services', 'services')}
                            </div>
                        )}
                    </div>
                )}

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg mb-6 text-sm">
                        {error}
                    </div>
                )}

                {nextTier && (
                    <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg mb-6 text-sm">
                        {t('subscribe.nextTermBooked', {
                            tier: String(t(`pricing.tier_${nextTier}_label`, TIERS[nextTier]?.label || nextTier)),
                            months: activeSub?.nextMonths,
                            date: periodEndDate,
                            defaultValue: '{{tier}} is booked for {{months}} months from {{date}}.',
                        })}
                    </div>
                )}

                {isDowngrade && (
                    <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-lg mb-6 text-sm">
                        {nextTermConflict
                            ? t('subscribe.nextTermConflict', 'You already have a different plan booked for next term. Pick that plan to add months to it.')
                            : t('subscribe.nextTermNote', { date: periodEndDate, defaultValue: 'This is smaller than your current plan. Pay now and it starts on {{date}}, when your current plan ends. You keep your current plan until then.' })}
                    </div>
                )}

                <div className="grid md:grid-cols-3 gap-4 mb-8">
                    {listTiers().map(tr => {
                        const unlimitedLabel = t('common.unlimited');
                        const trLabel = t(`pricing.tier_${tr.key}_label`, tr.label);
                        const trTarget = t(`pricing.tier_${tr.key}_target`, tr.target);
                        return (
                        <button
                            key={tr.key}
                            onClick={() => setSelectedTier(tr.key)}
                            className={`text-left p-5 rounded-lg border transition-colors ${
                                selectedTier === tr.key
                                    ? 'border-brand bg-emerald-50 ring-1 ring-brand'
                                    : 'border-line bg-white hover:border-emerald-300'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-lg font-semibold text-ink">{trLabel}</span>
                                <span className="flex items-center gap-1 shrink-0">
                                    {subActive && activeSub?.tier === tr.key && (
                                        <span className="text-xs font-medium text-green-700 bg-green-50 px-2.5 py-0.5 rounded-full">
                                            {t('subscribe.currentBadge', 'Current')}
                                        </span>
                                    )}
                                    {selectedTier === tr.key && (
                                        <span className="text-xs font-medium text-white bg-brand px-2.5 py-0.5 rounded-full">{t('subscribe.selected', 'Selected')}</span>
                                    )}
                                </span>
                            </div>
                            <div className="text-sm text-muted mt-1">{trTarget}</div>
                            <div className="mt-4">
                                <span className="text-2xl font-semibold text-ink tabular-nums">{tr.priceEtb.toLocaleString()}</span>
                                <span className="text-muted text-sm"> ETB/{t('subscribe.monthShort', 'mo')}</span>
                            </div>
                            <ul className="mt-3 text-sm text-body space-y-1">
                                <li>{tr.extraBranchPriceEtb > 0
                                    ? t('subscribe.branchesIncluded', { n: tr.maxBranches, price: tr.extraBranchPriceEtb.toLocaleString(), defaultValue: 'Includes {{n}} branches. Extra branch: {{price}} ETB a month' })
                                    : t('subscribe.oneBranch', 'One branch')}</li>
                                <li>{formatLimit(tr.maxStaff, unlimitedLabel)} {t('subscribe.staff', 'staff')}</li>
                                <li>{formatLimit(tr.maxServices, unlimitedLabel)} {t('subscribe.services', 'services')}</li>
                                <li>{formatLimit(tr.monthlyAppointments, unlimitedLabel)} {t('subscribe.apptsPerMonth', 'appts / month')}</li>
                                <li>{formatLimit(tr.smsPerMonth, unlimitedLabel)} {t('subscribe.smsPerMonth', 'SMS a month')}</li>
                                {tr.priorityReminders && <li>{t('subscribe.turnNear', '"Your turn is near" SMS')}</li>}
                            </ul>
                        </button>
                        );
                    })}
                </div>

                <div className="bg-white border border-line rounded-lg p-5 sm:p-6">
                    {sellsBranches && (
                        <div className="mb-6 pb-6 border-b border-line flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <div className="text-sm font-medium text-muted">{t('subscribe.branchesLabel', 'Branches')}</div>
                                <div className="text-sm text-body mt-1">{t('subscribe.branchesHelp', { n: tier.maxBranches, price: tier.extraBranchPriceEtb.toLocaleString(), defaultValue: 'Includes {{n}}. Extra branch: {{price}} ETB a month.' })}</div>
                            </div>
                            <div className="flex items-center gap-3">
                                <button type="button" aria-label="−" onClick={() => setBranches(b => Math.max(tier.maxBranches, b - 1))} disabled={branches <= tier.maxBranches} className="h-10 w-10 rounded-full border border-line text-lg font-semibold text-ink disabled:opacity-40">−</button>
                                <span className="w-8 text-center text-xl font-semibold tabular-nums text-ink">{branches}</span>
                                <button type="button" aria-label="+" onClick={() => setBranches(b => Math.min(100, b + 1))} className="h-10 w-10 rounded-full border border-line text-lg font-semibold text-ink">+</button>
                            </div>
                        </div>
                    )}
                    <div className="flex flex-col md:flex-row gap-6 md:items-center md:justify-between">
                        <div>
                            <label className="text-sm font-medium text-muted">
                                {t('subscribe.durationLabel', 'Duration')}
                            </label>
                            <div className="flex gap-2 mt-2 flex-wrap">
                                {BILLING_OPTIONS.map(opt => (
                                    <button
                                        key={opt.key}
                                        onClick={() => setMonths(opt.months)}
                                        className={`relative px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
                                            months === opt.months
                                                ? 'border-brand bg-brand text-white'
                                                : 'border-line bg-white text-body hover:bg-subtle'
                                        }`}
                                    >
                                        {opt.months} {t('subscribe.months', 'months')}
                                        {opt.discount > 0 && (
                                            <span className={`ml-1.5 text-xs font-semibold ${months === opt.months ? 'text-emerald-100' : 'text-green-700'}`}>
                                                -{Math.round(opt.discount * 100)}%
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="text-right">
                            <div className="text-sm text-muted">{t('subscribe.total', 'Total')}</div>
                            <div className="flex items-baseline justify-end gap-2">
                                <span className="text-3xl font-semibold text-ink tabular-nums">{total.toLocaleString()} ETB</span>
                                {savingsPct > 0 && (
                                    <span className="text-xs font-medium bg-green-50 text-green-700 px-2.5 py-0.5 rounded-full">
                                        {t('subscribe.savePct', { pct: savingsPct, defaultValue: 'Save {{pct}}%' })}
                                    </span>
                                )}
                            </div>
                            <div className="text-xs text-muted mt-1 tabular-nums">
                                {monthlyPrice.toLocaleString()} ETB × {months} {t('subscribe.months', 'months')}
                                {savingsPct > 0 && ` − ${savingsPct}%`}
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={handleSubscribe}
                        disabled={loading || nothingToDo || nextTermConflict}
                        className="mt-6 w-full text-white py-3.5 rounded-full font-semibold bg-brand hover:bg-brand-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        {loading
                            ? t('common.loading', 'Loading...')
                            : nothingToDo
                                ? t('subscribe.alreadyOnPlan', 'This is your current plan')
                                : isDowngrade
                                    ? t('subscribe.payNextTerm', 'Pay for next term')
                                    : isCurrentTier
                                        ? t('subscribe.renewPlan', 'Renew plan')
                                        : isUpgrade
                                            ? t('subscribe.upgradePlan', 'Upgrade plan')
                                            : t('subscribe.payWithChapa', 'Pay with Chapa')}
                    </button>
                    {(nothingToDo || isCurrentTier || isUpgrade) && (
                        <p className="text-sm text-body text-center mt-3">
                            {nothingToDo
                                ? t('subscribe.activeUntilNote', { date: periodEndDate,
                                    defaultValue: 'Active until {{date}}. Pick a different plan to change, or come back near renewal.' })
                                : isCurrentTier
                                    ? t('subscribe.extendNote', { date: periodEndDate,
                                        defaultValue: 'Your remaining time is kept, the new months are added on top of {{date}}.' })
                                    : t('subscribe.upgradeNote', 'Your remaining time carries over, converted to the new plan\'s rate.')}
                        </p>
                    )}
                    <p className="text-xs text-muted text-center mt-2">
                        {t('subscribe.secureNote', 'Secure payment via Chapa, pay with Telebirr, CBE Birr, M-Pesa, or your bank app.')}
                    </p>
                </div>
            </div>
        </Layout>
    );
}