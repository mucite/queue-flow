import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';
import { TIERS, type TierKey } from '../../config/pricing';

interface SubscriptionPaymentStatus {
    status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
    tier?: string;
    months?: number;
    amount?: number;
    paidAt?: string;
}

export default function PaymentSuccess() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [status, setStatus] = useState<'loading' | 'success' | 'failed'>('loading');
    const [details, setDetails] = useState<SubscriptionPaymentStatus | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        const paymentId = searchParams.get('paymentId') || localStorage.getItem('pendingSubscriptionPaymentId');

        if (!paymentId) {
            navigate('/provider');
            return;
        }

        let cancelled = false;
        let attempts = 0;

        const checkStatus = async () => {
            try {
                const response = await axiosInstance.get(`/subscriptions/payment/${paymentId}`);
                if (cancelled) return;
                const data = response.data as SubscriptionPaymentStatus;

                if (data.status === 'COMPLETED') {
                    setStatus('success');
                    setDetails(data);
                    localStorage.removeItem('pendingSubscriptionPaymentId');
                } else if (data.status === 'PENDING' || data.status === 'PROCESSING') {
                    attempts += 1;
                    if (attempts > 30) {
                        setStatus('failed');
                        setError(t('paymentSuccess.timeout', 'Verification timed out. Please check your subscription later.'));
                        return;
                    }
                    setTimeout(checkStatus, 2000);
                } else {
                    setStatus('failed');
                    setError(t('paymentSuccess.failed.message', 'Payment failed or was cancelled'));
                }
            } catch (err: unknown) {
                if (cancelled) return;
                console.error('Subscription payment verification error:', err);
                setStatus('failed');
                setError((axios.isAxiosError(err) ? err.response?.data?.message : undefined) || 'Failed to verify payment');
            }
        };

        checkStatus();
        return () => { cancelled = true; };
    }, [searchParams, navigate, t]);

    if (status === 'loading') {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-50">
                <div className="flex flex-col items-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mb-4"></div>
                    <h2 className="text-2xl font-bold text-gray-800 mb-2">
                        {t('paymentSuccess.verifying', 'Verifying payment...')}
                    </h2>
                    <p className="text-gray-600">{t('paymentSuccess.pleaseWait', 'Please wait')}</p>
                </div>
            </div>
        );
    }

    if (status === 'failed') {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-orange-50">
                <div className="max-w-md w-full mx-auto px-4">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
                        <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </div>
                        <h2 className="text-2xl font-bold text-gray-800 mb-2">
                            {t('paymentSuccess.failed.title', 'Payment Failed')}
                        </h2>
                        <p className="text-gray-600 mb-6">{error}</p>
                        <div className="space-y-3">
                            <button
                                onClick={() => navigate('/provider/subscribe')}
                                className="w-full bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 font-bold transition"
                            >
                                {t('paymentSuccess.tryAgain', 'Try Again')}
                            </button>
                            <button
                                onClick={() => navigate('/provider')}
                                className="w-full border-2 border-gray-300 text-gray-700 px-6 py-3 rounded-xl hover:bg-gray-50 font-bold transition"
                            >
                                {t('paymentSuccess.goDashboard', 'Go to Dashboard')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <Layout>
            <div className="max-w-md mx-auto mt-10 px-4">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
                    <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-800 mb-2">
                        {t('paymentSuccess.subscription.title', 'Subscription activated!')}
                    </h2>
                    <p className="text-gray-600 mb-6">
                        {t('paymentSuccess.subscription.message', 'Your plan is live and your dashboard is ready to go.')}
                    </p>

                    {details && (
                        <div className="bg-gray-50 rounded-xl p-4 mb-6 text-left space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">{t('paymentSuccess.plan', 'Plan')}</span>
                                <span className="font-bold text-gray-900">
                                    {details.tier ? t(`pricing.tier_${details.tier}_label`, TIERS[details.tier as TierKey]?.label || details.tier) : '—'}
                                </span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">{t('paymentSuccess.duration', 'Duration')}</span>
                                <span className="font-bold text-gray-900">{details.months} {t('common.months', 'months')}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">{t('paymentSuccess.totalPaid', 'Total paid')}</span>
                                <span className="font-bold text-gray-900">{details.amount} {t('common.birr', 'ETB')}</span>
                            </div>
                        </div>
                    )}

                    <button
                        onClick={() => navigate('/provider')}
                        className="w-full bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 font-bold transition"
                    >
                        {t('paymentSuccess.goDashboard', 'Go to Dashboard')}
                    </button>
                </div>
            </div>
        </Layout>
    );
}