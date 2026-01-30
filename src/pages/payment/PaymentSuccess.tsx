import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axiosInstance from '../../api/axios';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';

export default function PaymentSuccess() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [status, setStatus] = useState<'loading' | 'success' | 'failed' | 'pending'>('loading');
    const [appointmentId, setAppointmentId] = useState('');
    const [paymentDetails, setPaymentDetails] = useState<any>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        const paymentId = searchParams.get('paymentId') || localStorage.getItem('pendingPaymentId');

        if (!paymentId) {
            navigate('/book');
            return;
        }

        const checkStatus = async () => {
            try {
                const response = await axiosInstance.get(`/payments/payment-status/${paymentId}`);
                const data = response.data;

                if (data.status === 'COMPLETED') {
                    setStatus('success');
                    setAppointmentId(data.appointmentId);
                    setPaymentDetails(data);
                    localStorage.removeItem('pendingPaymentId');
                    localStorage.removeItem('bookingDraft');
                } else if (data.status === 'PENDING') {
                    // Still processing, check again in 2 seconds
                    setTimeout(checkStatus, 2000);
                } else {
                    setStatus('failed');
                    setError('Payment failed or was cancelled');
                }
            } catch (err: any) {
                console.error('Payment verification error:', err);
                setStatus('failed');
                setError(err.response?.data?.message || 'Failed to verify payment');
            }
        };

        checkStatus();
    }, [searchParams, navigate]);

    const handleGoToAppointments = () => {
        if (appointmentId) {
            navigate(`/queue?highlight=${appointmentId}`);
        } else {
            navigate('/queue');
        }
    };

    const handleBookAnother = () => {
        navigate('/book');
    };

    if (status === 'loading' || status === 'pending') {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-50">
                <div className="flex flex-col items-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mb-4"></div>
                    <h2 className="text-2xl font-bold text-gray-800 mb-2">
                        {t('paymentSuccess.verifying')}
                    </h2>
                    <p className="text-gray-600">{t('paymentSuccess.pleaseWait')}</p>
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
                            {t('paymentSuccess.failed.title')}
                        </h2>
                        <p className="text-gray-600 mb-6">
                            {error || t('paymentSuccess.failed.message')}
                        </p>
                        <div className="space-y-3">
                            <button
                                onClick={handleBookAnother}
                                className="w-full bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 font-bold transition"
                            >
                                {t('paymentSuccess.tryAgain')}
                            </button>
                            <button
                                onClick={() => navigate('/')}
                                className="w-full border-2 border-gray-300 text-gray-700 px-6 py-3 rounded-xl hover:bg-gray-50 font-bold transition"
                            >
                                {t('paymentSuccess.goHome')}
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
                        {t('paymentSuccess.success.title')}
                    </h2>
                    <p className="text-gray-600 mb-6">
                        {t('paymentSuccess.success.message')}
                    </p>

                    {paymentDetails && (
                        <div className="bg-gray-50 rounded-xl p-4 mb-6 text-left space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">{t('paymentSuccess.totalPaid')}</span>
                                <span className="font-bold text-gray-900">{paymentDetails.totalAmount} {t('common.birr')}</span>
                            </div>
                            {paymentDetails.debtCleared > 0 && (
                                <div className="flex justify-between text-sm">
                                    <span className="text-gray-500">{t('paymentSuccess.debtCleared')}</span>
                                    <span className="font-bold text-green-600">{paymentDetails.debtCleared} {t('common.birr')}</span>
                                </div>
                            )}
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">{t('paymentSuccess.bookingFee')}</span>
                                <span className="font-bold text-gray-900">{paymentDetails.bookingFeePaid} {t('common.birr')}</span>
                            </div>
                        </div>
                    )}

                    <div className="space-y-3">
                        <button
                            onClick={handleGoToAppointments}
                            className="w-full bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 font-bold transition"
                        >
                            {t('paymentSuccess.viewAppointment')}
                        </button>
                        <button
                            onClick={handleBookAnother}
                            className="w-full border-2 border-gray-300 text-gray-700 px-6 py-3 rounded-xl hover:bg-gray-50 font-bold transition"
                        >
                            {t('paymentSuccess.bookAnother')}
                        </button>
                    </div>
                </div>
            </div>
        </Layout>
    );
}
