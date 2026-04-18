import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../../api/axios';

interface Sub {
    status: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
    currentPeriodEnd?: string;
    trialEndsAt?: string;
    cancelAtPeriodEnd?: boolean;
}

const daysUntil = (iso?: string): number | null => {
    if (!iso) return null;
    const ms = new Date(iso).getTime() - Date.now();
    if (!Number.isFinite(ms)) return null;
    return Math.ceil(ms / (1000 * 60 * 60 * 24));
};

export default function SubscriptionBanner() {
    const [sub, setSub] = useState<Sub | null>(null);

    useEffect(() => {
        axiosInstance.get('/subscriptions/me')
            .then(res => setSub(res.data?.subscription || null))
            .catch(() => { /* no banner on load failure */ });
    }, []);

    if (!sub) return null;

    const endIso = sub.status === 'TRIALING' ? sub.trialEndsAt || sub.currentPeriodEnd : sub.currentPeriodEnd;
    const days = daysUntil(endIso);

    if (sub.status === 'EXPIRED' || sub.status === 'CANCELLED') {
        return (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-sm text-red-800">
                    <span className="font-bold">Subscription {sub.status === 'EXPIRED' ? 'expired' : 'cancelled'}.</span>{' '}
                    New bookings, staff, and services are blocked. Renew to restore access.
                </div>
                <Link to="/provider/subscribe" className="shrink-0 inline-flex items-center justify-center px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-bold hover:bg-red-700">
                    Renew now
                </Link>
            </div>
        );
    }

    if (sub.status === 'PAST_DUE') {
        return (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-sm text-amber-900">
                    <span className="font-bold">Payment past due.</span>{' '}
                    Please complete payment to keep your subscription active.
                </div>
                <Link to="/provider/subscribe" className="shrink-0 inline-flex items-center justify-center px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-bold hover:bg-amber-700">
                    Pay now
                </Link>
            </div>
        );
    }

    if (sub.status === 'TRIALING' && days !== null && days <= 5) {
        return (
            <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-sm text-indigo-900">
                    <span className="font-bold">Trial ends in {days <= 0 ? 'less than a day' : `${days} day${days === 1 ? '' : 's'}`}.</span>{' '}
                    Pick a plan to keep your business running without interruption.
                </div>
                <Link to="/provider/subscribe" className="shrink-0 inline-flex items-center justify-center px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700">
                    Choose a plan
                </Link>
            </div>
        );
    }

    if (sub.status === 'ACTIVE' && sub.cancelAtPeriodEnd && days !== null && days <= 7) {
        return (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-sm text-amber-900">
                    <span className="font-bold">Plan ends in {days <= 0 ? 'less than a day' : `${days} day${days === 1 ? '' : 's'}`}.</span>{' '}
                    Renew to avoid interruption.
                </div>
                <Link to="/provider/subscribe" className="shrink-0 inline-flex items-center justify-center px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-bold hover:bg-amber-700">
                    Renew now
                </Link>
            </div>
        );
    }

    return null;
}
