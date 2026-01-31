import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axiosInstance from '../../api/axios';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';

export default function SubscriptionPaymentSuccess() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [status, setStatus] = useState<'loading' | 'success' | 'failed' | 'pending'>('loading');
    const [paymentDetails, setPaymentDetails] = useState<any>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        const paymentId = searchParams.get('paymentId') || localStorage.getItem('pendingSubscriptionPaymentId');

        if (!paymentId) {
            navigate('/provider');
            return;
        }

        const checkStatus = async () => {
            try {
                const response = await axiosInstance.get(`/subscriptions/payment-status/${paymentId}`);
                const data = response.data;

                if (data.status === 'COMPLETED') {
                    setStatus('success');
                    setPaymentDetails(data);
                    localStorage.removeItem('pendingSubscriptionPaymentId');
                } else if (data.status === 'PENDING') {
                    // Still processing, check again in 2 seconds
                    setTimeout(checkStatus, 2000);
                } else {
                    setStatus('failed');
                    setError('Payment failed or was cancelled');
                }
            } catch (err: any) {
                console.error('Subscription payment verification error:', err);
                setStatus('failed');
                setError(err.response?.data?.message || 'Failed to verify payment');
            }
        };

        checkStatus();
    }, [searchParams, navigate]);

    const handleGoToDashboard = () => {
        // Navigate to provider dashboard with subscription tab open
        navigate('/provider/dashboard?tab=subscriptions');
    };

    if (status === 'loading' || status === 'pending') {
        return (
            <Layout disableLoadingOverlay={true}>
                <div className="flex flex-col items-center justify-center min-h-[60vh]">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mb-4"></div>
                    <h2 className="text-2xl font-bold text-gray-800 mb-2">
                        {t('subscriptionPayment.verifying')}
                    </h2>
                    <p className="text-gray-600">{t('subscriptionPayment.pleaseWait')}</p>
                </div>
            </Layout>
        );
    }

    if (status === 'failed') {
        return (
            <Layout disableLoadingOverlay={true}>
                <div className="max-w-md mx-auto mt-10 px-4">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
                        <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </div>
                        <h2 className="text-2xl font-bold text-gray-800 mb-2">
                            {t('subscriptionPayment.failed.title')}
                        </h2>
                        <p className="text-gray-600 mb-6">
                            {error || t('subscriptionPayment.failed.message')}
                        </p>
                        <div className="space-y-3">
                            <button
                                onClick={handleGoToDashboard}
                                className="w-full bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 font-bold transition"
                            >
                                {t('subscriptionPayment.backToDashboard')}
                            </button>
                            <button
                                onClick={() => navigate('/provider/dashboard?tab=subscriptions')}
                                className="w-full border-2 border-gray-300 text-gray-700 px-6 py-3 rounded-xl hover:bg-gray-50 font-bold transition"
                            >
                                {t('subscriptionPayment.tryAgain')}
                            </button>
                        </div>
                    </div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout disableLoadingOverlay={true}>
            <div className="max-w-md mx-auto mt-10 px-4">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
                    <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-800 mb-2">
                        {t('subscriptionPayment.success.title')}
                    </h2>
                    <p className="text-gray-600 mb-6">
                        {t('subscriptionPayment.success.message')}
                    </p>

                    {paymentDetails && (
                        <div className="bg-gray-50 rounded-xl p-4 mb-6 text-left space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">{t('subscriptionPayment.period')}</span>
                                <span className="font-bold text-gray-900">{paymentDetails.period}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">{t('subscriptionPayment.amount')}</span>
                                <span className="font-bold text-gray-900">{paymentDetails.amount} {t('common.birr')}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">{t('subscriptionPayment.status')}</span>
                                <span className="font-bold text-green-600">{t('subscriptionPayment.paid')}</span>
                            </div>
                        </div>
                    )}

                    <button
                        onClick={handleGoToDashboard}
                        className="w-full bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 font-bold transition"
                    >
                        {t('subscriptionPayment.backToDashboard')}
                    </button>
                </div>
            </div>
        </Layout>
    );
}
