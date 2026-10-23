import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';
import { toDateObject, type BackendDateResponse } from '../../utils/dateResponse';

type DateLike = string | BackendDateResponse | null | undefined;

interface Sub {
    status: 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
    currentPeriodEnd?: DateLike;
}

const daysUntil = (v: DateLike): number | null => {
    const d = toDateObject(v);
    if (!d) return null;
    const ms = d.getTime() - Date.now();
    if (!Number.isFinite(ms)) return null;
    // Under 24 hours counts as 0 so "less than a day" can show; rounding up
    // alone turned 5 hours left into "Plan ends in 1 day"
    if (ms < 1000 * 60 * 60 * 24) return 0;
    return Math.ceil(ms / (1000 * 60 * 60 * 24));
};

export default function SubscriptionBanner() {
    const { t } = useTranslation();
    const [sub, setSub] = useState<Sub | null>(null);

    useEffect(() => {
        axiosInstance.get('/subscriptions/me')
            .then(res => setSub(res.data?.subscription || null))
            .catch(() => { /* no banner on load failure */ });
    }, []);

    if (!sub) return null;

    const days = daysUntil(sub.currentPeriodEnd);

    if (sub.status === 'EXPIRED' || sub.status === 'CANCELLED') {
        return (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-center justify-between gap-3">
                <div className="text-sm text-red-800">
                    <span className="font-semibold">
                        {sub.status === 'EXPIRED' ? t('subscription.bannerExpired') : t('subscription.bannerCancelled')}
                    </span>{' '}
                    {t('subscription.bannerBlocked')}
                </div>
                <Link to="/provider/subscribe" className="shrink-0 inline-flex items-center justify-center rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-4 py-2 transition-colors">
                    {t('subscription.renewNow')}
                </Link>
            </div>
        );
    }

    if (sub.status === 'PAST_DUE') {
        return (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-center justify-between gap-3">
                <div className="text-sm text-amber-900">
                    <span className="font-semibold">{t('subscription.paymentPastDue')}</span>{' '}
                    {t('subscription.paymentPastDueDesc')}
                </div>
                <Link to="/provider/subscribe" className="shrink-0 inline-flex items-center justify-center rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-4 py-2 transition-colors">
                    {t('subscription.payNow')}
                </Link>
            </div>
        );
    }

    if (sub.status === 'ACTIVE' && days !== null && days <= 7) {
        const planEndsText = days <= 0
            ? t('subscription.planEndsLessThanDay')
            : days === 1
                ? t('subscription.planEndsInOneDay')
                : t('subscription.planEndsInDays', { days });
        return (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-center justify-between gap-3">
                <div className="text-sm text-amber-900">
                    <span className="font-semibold">{planEndsText}</span>{' '}
                    {t('subscription.renewToAvoidInterruption')}
                </div>
                <Link to="/provider/subscribe" className="shrink-0 inline-flex items-center justify-center rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-4 py-2 transition-colors">
                    {t('subscription.renewPlan', 'Renew')}
                </Link>
            </div>
        );
    }

    return null;
}
