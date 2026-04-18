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
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-sm text-red-800">
                    <span className="font-bold">
                        {sub.status === 'EXPIRED' ? t('subscription.bannerExpired') : t('subscription.bannerCancelled')}
                    </span>{' '}
                    {t('subscription.bannerBlocked')}
                </div>
                <Link to="/provider/subscribe" className="shrink-0 inline-flex items-center justify-center px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-bold hover:bg-red-700">
                    {t('subscription.renewNow')}
                </Link>
            </div>
        );
    }

    if (sub.status === 'PAST_DUE') {
        return (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-sm text-amber-900">
                    <span className="font-bold">{t('subscription.paymentPastDue')}</span>{' '}
                    {t('subscription.paymentPastDueDesc')}
                </div>
                <Link to="/provider/subscribe" className="shrink-0 inline-flex items-center justify-center px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-bold hover:bg-amber-700">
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
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-sm text-amber-900">
                    <span className="font-bold">{planEndsText}</span>{' '}
                    {t('subscription.renewToAvoidInterruption')}
                </div>
                <Link to="/provider/subscribe" className="shrink-0 inline-flex items-center justify-center px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-bold hover:bg-amber-700">
                    {t('subscription.renewNow')}
                </Link>
            </div>
        );
    }

    return null;
}
