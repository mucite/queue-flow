import { AlertCircle, CreditCard } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';

interface PaymentRequiredBannerProps {
    tier: 'STANDARD' | 'PRO';
    amount: number;
    onPaymentInitiated?: () => void;
}

export default function PaymentRequiredBanner({ tier, amount, onPaymentInitiated }: PaymentRequiredBannerProps) {
    const { t } = useTranslation();
    const [loading, setLoading] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [error, setError] = useState('');

    const handlePayNow = async () => {
        setLoading(true);
        setError('');

        try {
            const response = await axiosInstance.post('/subscriptions/pay');

            if (response.data.chapaCheckoutUrl) {
                // Redirect to payment page
                window.location.href = response.data.chapaCheckoutUrl;
                onPaymentInitiated?.();
            } else {
                setError(t('payment.noCheckoutUrl', 'Failed to generate payment link'));
            }
        } catch (err: any) {
            setError(err.response?.data?.message || t('payment.error', 'Payment initiation failed'));
        } finally {
            setLoading(false);
        }
    };

    const handleCancelUpgrade = async () => {
        setCancelling(true);
        setError('');

        try {
            await axiosInstance.post('/subscriptions/cancel-pending-upgrade');
            // Reload the page to refresh subscription status
            window.location.reload();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to cancel upgrade');
            setCancelling(false);
        }
    };

    const tierFeatures = {
        STANDARD: [
            t('landing.standard1', '3 service locations'),
            t('landing.standard2', '200 appointments/month'),
            t('landing.standard3', '3 service desks'),
        ],
        PRO: [
            t('landing.pro1', 'Unlimited services'),
            t('landing.pro2', 'Unlimited appointments'),
            t('landing.pro3', 'Unlimited desks'),
        ]
    };

    return (
        <div className="max-w-2xl mx-auto">
            <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
                {/* Header Section */}
                <div className="bg-gradient-to-r from-emerald-600 to-emerald-500 px-8 py-6">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
                            <AlertCircle className="w-6 h-6 text-white" />
                        </div>
                        <h2 className="text-2xl font-bold text-white">
                            {t('payment.completePayment', 'Complete Payment to Activate')}
                        </h2>
                    </div>
                    <p className="text-emerald-50 text-sm ml-13">
                        {t('payment.approvalMessage', 'Your application has been approved! Complete payment to activate your')} <span className="font-bold text-white">{tier}</span> {t('payment.plan', 'plan')}.
                    </p>
                </div>

                {/* Content Section */}
                <div className="p-8">
                    {/* Plan Details */}
                    <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl p-6 mb-6 border border-gray-200">
                        <div className="flex items-center justify-between mb-5">
                            <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
                                    {t('payment.selectedPlan', 'Selected Plan')}
                                </p>
                                <p className="text-3xl font-black text-gray-900">{tier}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
                                    {t('payment.monthlyPrice', 'Monthly Price')}
                                </p>
                                <div className="flex items-baseline gap-1">
                                    <span className="text-4xl font-black text-emerald-600">
                                        {amount.toLocaleString()}
                                    </span>
                                    <span className="text-sm font-bold text-gray-600">
                                        {t('landing.birr', 'birr')}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Features */}
                        <div className="border-t border-gray-300 pt-4">
                            <p className="text-xs font-bold text-gray-600 uppercase tracking-wider mb-3">
                                {t('payment.includes', 'Includes')}:
                            </p>
                            <div className="grid grid-cols-1 gap-2">
                                {tierFeatures[tier].map((feature, i) => (
                                    <div key={i} className="flex items-center gap-2.5">
                                        <div className="w-5 h-5 bg-emerald-500 rounded-full flex items-center justify-center flex-shrink-0">
                                            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                            </svg>
                                        </div>
                                        <span className="text-sm font-medium text-gray-700">{feature}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Error Message */}
                    {error && (
                        <div className="bg-red-50 border-l-4 border-red-500 text-red-700 px-4 py-3 rounded-lg mb-6 flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                            <span className="text-sm font-medium">{error}</span>
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div className="space-y-3">
                        <button
                            onClick={handlePayNow}
                            disabled={loading || cancelling}
                            className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 text-white px-8 py-4 rounded-xl font-bold text-lg hover:from-emerald-700 hover:to-emerald-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl active:scale-[0.98] flex items-center justify-center gap-3"
                        >
                            <CreditCard className="w-6 h-6" />
                            {loading ? t('payment.processing', 'Processing...') : t('payment.payNow', 'Pay Now')}
                        </button>

                        <button
                            onClick={handleCancelUpgrade}
                            disabled={loading || cancelling}
                            className="w-full bg-white border-2 border-gray-300 text-gray-700 px-8 py-3 rounded-xl font-semibold hover:bg-gray-50 hover:border-gray-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {cancelling ? t('common.cancelling', 'Cancelling...') : t('payment.cancelUpgrade', 'Cancel Upgrade')}
                        </button>
                    </div>

                    {/* Footer Info */}
                    <div className="mt-6 space-y-3">
                        <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                            </svg>
                            <span className="font-medium">{t('payment.secure', 'Secure payment via Chapa')}</span>
                        </div>
                        <p className="text-xs text-center text-gray-500 flex items-center justify-center gap-1.5">
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                            </svg>
                            {t('payment.subscriptionStart', 'Your 30-day subscription will start immediately after payment')}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
