import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';
import SubscriptionNotificationBanner from './SubscriptionNotificationBanner';
import Modal from '../ui/Modal';
import { extractEthiopianDate, type BackendDateResponse } from '../../utils/dateResponse';

interface TierConfig {
    name: 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
    price: number;
    currency: string;
    limits: {
        services: number;
        desks: number;
        monthlyAppointments: number;
        staff: number;
    };
    features: {
        prioritySupport: boolean;
        advancedAnalytics: boolean;
        analytics: boolean;
        emailSupport: boolean;
    };
    color: string;
}

interface TierConfigResponse {
    tiers: Array<{
        name: 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
        price: number;
        currency: string;
        limits: {
            services: number;
            desks: number;
            monthlyAppointments: number;
            staff: number;
        };
        features: {
            prioritySupport: boolean;
            advancedAnalytics: boolean;
            analytics: boolean;
            emailSupport: boolean;
        };
        isActive: boolean;
    }>;
    transitionRules: {
        allowDowngrade: boolean;
        downgradeTiming: string;
        upgradeTiming: string;
        prorateUpgrades: boolean;
        refundDowngrades: boolean;
        gracePeriodDays: number;
    };
}

// Color mapping for tiers
const TIER_COLORS: Record<string, string> = {
    FREE: 'gray',
    STANDARD: 'blue',
    PRO: 'purple'
};

interface SubscriptionData {
    subscription: {
        _id: string;
        tier: 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
        status: 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'CANCELLED';
        period: string;
        amount: number;
        expiresAt?: string | BackendDateResponse;
        paidAt?: string | BackendDateResponse;
        scheduledDowngradeTo?: 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
    };
    usage: {
        tier: string;
        status: string;
        period: string;
        services: { current: number; limit: number; percentage: number };
        appointments: { current: number; limit: number; percentage: number };
        desks: { limit: number };
    };
}


const ThreeTierSubscription: React.FC = () => {
    const { t } = useTranslation();
    const [data, setData] = useState<SubscriptionData | null>(null);
    const [tiers, setTiers] = useState<TierConfig[]>([]);
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState('');
    const [confirmModal, setConfirmModal] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
        onConfirm: () => void;
    }>({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: () => {}
    });

    const fetchTierConfigurations = async () => {
        try {
            const response = await axiosInstance.get<TierConfigResponse>('/subscriptions/tiers');
            const tiersWithColors = response.data.tiers.map(tier => ({
                ...tier,
                color: TIER_COLORS[tier.name] || 'gray'
            }));
            setTiers(tiersWithColors);
        } catch (err: unknown) {
            console.error('Failed to load tier configurations:', err);
            setError('Failed to load pricing information. Please refresh the page.');
        }
    };

    const fetchSubscriptionData = async () => {
        try {
            const response = await axiosInstance.get('/subscriptions/me');
            setData(response.data);
            setError('');
        } catch (err: unknown) {
            const error = err as { response?: { data?: { message?: string } } };
            setError(error.response?.data?.message || 'Failed to load subscription data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTierConfigurations();
        fetchSubscriptionData();
    }, []);

    // Real-time subscription updates via browser event (dispatched by ProviderDashboardContext)
    useEffect(() => {
        const handleSubscriptionUpdate = (event: CustomEvent) => {
            console.log('Subscription updated by admin:', event.detail);
            const data = typeof event.detail === 'string' ? JSON.parse(event.detail) : event.detail;

            // Show notification dialog before refreshing
            setConfirmModal({
                isOpen: true,
                title: t('subscription.adminUpdatedTitle') || 'Subscription Updated',
                message: data.message || t('subscription.adminUpdatedMessage') ||
                    `Your subscription has been updated to ${data.tier} plan (${data.amount.toLocaleString()} ETB). ${data.status === 'PENDING' ? 'Payment is required to continue.' : ''}`,
                onConfirm: () => {
                    setConfirmModal({ ...confirmModal, isOpen: false });
                    // Refresh after user acknowledges
                    fetchSubscriptionData();
                }
            });
        };

        window.addEventListener('subscription-updated', handleSubscriptionUpdate as EventListener);

        return () => {
            window.removeEventListener('subscription-updated', handleSubscriptionUpdate as EventListener);
        };
    }, []);

    const formatEthiopianDate = (dateInput?: string | BackendDateResponse) => {
        const ethiopianDate = extractEthiopianDate(dateInput, 'en');
        return ethiopianDate || 'N/A';
    };

    const handlePayment = async () => {
        try {
            setProcessing(true);
            setError('');

            // Initialize payment (backend handles existing PENDING payments)
            const paymentResponse = await axiosInstance.post('/subscriptions/pay');

            if (!paymentResponse.data.paymentId || !paymentResponse.data.chapaCheckoutUrl) {
                throw new Error('Payment initialization failed - missing payment details');
            }

            // Store pending payment ID for verification page
            localStorage.setItem('pendingSubscriptionPaymentId', paymentResponse.data.paymentId);

            // Redirect to Chapa checkout - it will return to subscription payment success page
            // This keeps the page in "processing" state until redirect completes
            window.location.href = paymentResponse.data.chapaCheckoutUrl;
        } catch (err: unknown) {
            const error = err as { response?: { data?: { message?: string }; status?: number } };
            const errorMessage = error.response?.data?.message || (err as Error).message || t('subscription.paymentFailed') || 'Payment failed';
            setError(errorMessage);
            setProcessing(false);
        }
    };

    const handleUpgrade = async (targetTier: 'PROFESSIONAL' | 'ENTERPRISE') => {
        try {
            setProcessing(true);
            setError('');

            // Call generic upgrade endpoint to set subscription to PENDING
            await axiosInstance.post('/subscriptions/upgrade-tier', { tier: targetTier });

            // Initialize payment for the pending subscription
            await handlePayment();
        } catch (err: unknown) {
            const error = err as { response?: { data?: { message?: string } } };
            setError(error.response?.data?.message || t('subscription.upgradeFailed') || `Failed to upgrade to ${targetTier}`);
        } finally {
            setProcessing(false);
        }
    };

    const handleDowngrade = async (targetTier: 'STARTER' | 'PROFESSIONAL') => {
        try {
            setProcessing(true);
            setError('');

            console.log('Downgrading to:', targetTier);
            const response = await axiosInstance.post('/subscriptions/downgrade-tier', { tier: targetTier });
            console.log('Downgrade response:', response.data);

            setConfirmModal({ isOpen: false, title: '', message: '', onConfirm: () => {} });
            await fetchSubscriptionData();
        } catch (err: unknown) {
            console.error('Downgrade error:', err);
            const error = err as { response?: { data?: { message?: string } } };
            setError(error.response?.data?.message || t('subscription.downgradeFailed') || `Failed to downgrade to ${targetTier}`);
        } finally {
            setProcessing(false);
        }
    };

    const confirmDowngrade = (targetTier: 'STARTER' | 'PROFESSIONAL') => {
        const tierName = targetTier;
        const expiryDate = data?.subscription.expiresAt
            ? formatEthiopianDate(data.subscription.expiresAt)
            : 'end of billing period';

        setConfirmModal({
            isOpen: true,
            title: t('subscription.confirmDowngrade') || 'Schedule Downgrade',
            message: t('subscription.downgradeWarning', { tier: tierName, date: expiryDate })
                || `Your downgrade to ${tierName} will be scheduled for ${expiryDate}. You will continue to use your current ${data?.subscription.tier} features until then. Do you want to proceed?`,
            onConfirm: () => handleDowngrade(targetTier)
        });
    };

    const getStatusBadge = (status: string) => {
        const colors = {
            ACTIVE: 'bg-green-100 text-green-800',
            PENDING: 'bg-yellow-100 text-yellow-800',
            EXPIRED: 'bg-red-100 text-red-800',
            CANCELLED: 'bg-gray-100 text-gray-800'
        };
        return colors[status as keyof typeof colors] || colors.CANCELLED;
    };

    const getProgressColor = (percentage: number) => {
        if (percentage >= 90) return 'bg-red-500';
        if (percentage >= 70) return 'bg-yellow-500';
        return 'bg-blue-500';
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (!data) {
        return (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
                {error || 'Failed to load subscription data'}
            </div>
        );
    }

    const currentTier = data.subscription.tier;
    const currentStatus = data.subscription.status;

    const getTierBadge = (tierName: string) => {
        if (tierName === currentTier) return { text: t('subscription.currentPlan') || 'Current Plan', color: 'bg-green-100 text-green-800' };
        if (tierName === 'PROFESSIONAL') return { text: t('subscription.popular') || 'Popular', color: 'bg-blue-100 text-blue-800' };
        if (tierName === 'ENTERPRISE') return { text: t('subscription.bestValue') || 'Best Value', color: 'bg-purple-100 text-purple-800' };
        return null;
    };

    const getTierAction = (tierName: 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE') => {
        // Current tier with ACTIVE status - show renew button for paid tiers
        if (tierName === currentTier && currentStatus === 'ACTIVE') {
            // ENTERPRISE with 0 amount - show contact sales instead
            if (tierName === 'ENTERPRISE' && data?.subscription.amount === 0) {
                return (
                    <button
                        onClick={() => {
                            setConfirmModal({
                                isOpen: true,
                                title: t('subscription.contactSales') || 'Contact Sales',
                                message: t('subscription.enterpriseContactMessage') || 'ENTERPRISE tier requires custom pricing. Please contact our sales team at sales@teraye.com or call +251-XXX-XXXX for a customized quote.',
                                onConfirm: () => setConfirmModal({ ...confirmModal, isOpen: false })
                            });
                        }}
                        className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-4 py-3 rounded-lg font-semibold hover:from-purple-700 hover:to-indigo-700 transition-colors"
                    >
                        {t('subscription.contactSales') || 'Contact Sales'}
                    </button>
                );
            }
            if (tierName !== 'STARTER') {
                return (
                    <button
                        onClick={handlePayment}
                        disabled={processing}
                        className="w-full bg-green-600 text-white px-4 py-3 rounded-lg font-semibold hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        {processing ? t('common.processing') || 'Processing...' : t('subscription.renewNow') || 'Renew Now'}
                    </button>
                );
            }
            return null;
        }

        // Complete pending payment for current tier
        if (tierName === currentTier && currentStatus === 'PENDING') {
            return (
                <button
                    onClick={handlePayment}
                    disabled={processing}
                    className="w-full bg-yellow-600 text-white px-4 py-3 rounded-lg font-semibold hover:bg-yellow-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    {processing ? t('common.processing') || 'Processing...' : t('subscription.completePayment') || 'Complete Payment'}
                </button>
            );
        }

        // Upgrade options - only if not already on this tier
        if (tierName === 'PROFESSIONAL' && currentTier === 'STARTER') {
            const tier = tiers.find(t => t.name === 'PROFESSIONAL');
            return (
                <button
                    onClick={() => handleUpgrade('PROFESSIONAL')}
                    disabled={processing}
                    className="w-full bg-blue-600 text-white px-4 py-3 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    {processing ? t('common.processing') || 'Processing...' : `${t('subscription.upgrade') || 'Upgrade'} - ${tier?.price.toLocaleString()} Br/mo`}
                </button>
            );
        }

        if (tierName === 'ENTERPRISE' && (currentTier === 'STARTER' || currentTier === 'PROFESSIONAL') && currentStatus === 'ACTIVE') {
            return (
                <button
                    onClick={() => {
                        setConfirmModal({
                            isOpen: true,
                            title: t('subscription.contactSales') || 'Contact Sales',
                            message: t('subscription.enterpriseContactMessage') || 'ENTERPRISE tier requires custom pricing. Please contact our sales team at sales@teraye.com or call +251-XXX-XXXX for a customized quote.',
                            onConfirm: () => setConfirmModal({ ...confirmModal, isOpen: false })
                        });
                    }}
                    className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-4 py-3 rounded-lg font-semibold hover:from-purple-700 hover:to-indigo-700 transition-colors"
                >
                    {t('subscription.contactSales') || 'Contact Sales'}
                </button>
            );
        }

        // Downgrade options
        if (tierName === 'STARTER' && currentTier !== 'STARTER' && currentStatus === 'ACTIVE') {
            return (
                <button
                    onClick={() => confirmDowngrade('STARTER')}
                    disabled={processing}
                    className="w-full bg-gray-200 text-gray-700 px-4 py-3 rounded-lg font-medium hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    {processing ? t('common.processing') || 'Processing...' : t('subscription.downgrade') || 'Downgrade'}
                </button>
            );
        }

        if (tierName === 'PROFESSIONAL' && currentTier === 'ENTERPRISE' && currentStatus === 'ACTIVE') {
            return (
                <button
                    onClick={() => confirmDowngrade('PROFESSIONAL')}
                    disabled={processing}
                    className="w-full bg-gray-200 text-gray-700 px-4 py-3 rounded-lg font-medium hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    {processing ? t('common.processing') || 'Processing...' : t('subscription.downgrade') || 'Downgrade'}
                </button>
            );
        }

        return null;
    };

    return (
        <div className="space-y-8">
            {/* Urgent Payment Required Banner */}
            {currentStatus === 'PENDING' && (
                <div className="bg-gradient-to-r from-red-600 to-orange-600 text-white rounded-xl p-6 shadow-lg border-2 border-red-700">
                    <div className="flex items-start gap-4">
                        <div className="text-4xl">🚨</div>
                        <div className="flex-1">
                            <h3 className="text-xl font-bold mb-2">{t('subscription.paymentRequiredBanner')}</h3>
                            <p className="text-white/90 mb-4">
                                {t('subscription.paymentRequiredMessage')}{' '}
                                <span className="font-bold text-2xl">{data.subscription.amount.toLocaleString()} ETB</span>
                                {' '}{t('subscription.toActivate')} {currentTier} {t('subscription.subscriptionAndContinue')}
                            </p>
                            <button
                                onClick={handlePayment}
                                disabled={processing}
                                className="bg-white text-red-600 px-8 py-3 rounded-lg font-bold text-lg hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-lg"
                            >
                                {processing ? t('common.processing') || 'Processing...' : t('subscription.payNow', { amount: data.subscription.amount.toLocaleString() })}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Error Display */}
            {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
                    {error}
                </div>
            )}

            {/* Subscription Notification Banner */}
            <SubscriptionNotificationBanner
                subscription={data.subscription}
                usage={data.usage}
            />

            {/* Current Plan Overview */}
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-6 shadow-sm border border-blue-100">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <h2 className="text-2xl font-bold text-gray-900">
                                {currentTier}
                            </h2>
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadge(currentStatus)}`}>
                                {currentStatus}
                            </span>
                        </div>
                        {data.subscription.paidAt && (
                            <p className="text-gray-600">
                                {t('subscription.activeSince')}: {formatEthiopianDate(data.subscription.paidAt)}
                            </p>
                        )}
                        {data.subscription.expiresAt && currentTier !== 'STARTER' && (
                            <p className="text-sm text-gray-600 mt-1">
                                {currentStatus === 'ACTIVE' ? t('subscription.expiresOn') || 'Expires on' : t('subscription.expiredOn') || 'Expired on'}: {formatEthiopianDate(data.subscription.expiresAt)}
                            </p>
                        )}
                    </div>
                </div>

                {/* Scheduled Downgrade Notice */}
                {data.subscription.scheduledDowngradeTo && data.subscription.expiresAt && (
                    <div className="bg-orange-50 border border-orange-300 rounded-lg px-4 py-3 mb-6 flex items-center justify-between">
                        <div>
                            <p className="text-orange-800 font-medium text-sm">
                                📅 Scheduled downgrade to {data.subscription.scheduledDowngradeTo} on {formatEthiopianDate(data.subscription.expiresAt)}
                            </p>
                            <p className="text-orange-700 text-xs mt-1">
                                You will continue to use your current {currentTier} features until then.
                            </p>
                        </div>
                        <button
                            onClick={async () => {
                                try {
                                    setProcessing(true);
                                    await axiosInstance.post('/subscriptions/cancel-downgrade');
                                    await fetchSubscriptionData();
                                    setError('');
                                } catch (err: any) {
                                    setError(err.response?.data?.message || 'Failed to cancel downgrade');
                                } finally {
                                    setProcessing(false);
                                }
                            }}
                            disabled={processing}
                            className="px-4 py-2 bg-white text-orange-800 border-2 border-orange-300 rounded-lg font-semibold hover:bg-orange-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                        >
                            {processing ? t('common.processing') || 'Processing...' : t('subscription.cancelDowngrade')}
                        </button>
                    </div>
                )}

                {/* Usage Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Services */}
                    <div className="bg-white rounded-lg p-4 shadow-sm">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-medium text-gray-600">
                                {t('subscription.services') || 'Services'}
                            </span>
                            <span className="text-lg font-bold text-gray-900">
                                {data.usage.services.current} / {(data.usage.services.limit === Infinity || data.usage.services.limit === null || data.usage.services.limit === undefined || data.usage.services.limit > 999999) ? '∞' : data.usage.services.limit}
                            </span>
                        </div>
                        {data.usage.services.limit !== Infinity && data.usage.services.limit !== null && data.usage.services.limit !== undefined && data.usage.services.limit <= 999999 && (
                            <div className="w-full bg-gray-200 rounded-full h-2">
                                <div
                                    className={`h-2 rounded-full transition-all ${getProgressColor(data.usage.services.percentage)}`}
                                    style={{ width: `${Math.min(data.usage.services.percentage, 100)}%` }}
                                ></div>
                            </div>
                        )}
                    </div>

                    {/* Appointments */}
                    <div className="bg-white rounded-lg p-4 shadow-sm">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-medium text-gray-600">
                                {t('subscription.monthlyAppointments') || 'Appointments/mo'}
                            </span>
                            <span className="text-lg font-bold text-gray-900">
                                {data.usage.appointments.current} / {(data.usage.appointments.limit === Infinity || data.usage.appointments.limit === null || data.usage.appointments.limit === undefined || data.usage.appointments.limit > 999999) ? '∞' : data.usage.appointments.limit}
                            </span>
                        </div>
                        {data.usage.appointments.limit !== Infinity && data.usage.appointments.limit !== null && data.usage.appointments.limit !== undefined && data.usage.appointments.limit <= 999999 && (
                            <div className="w-full bg-gray-200 rounded-full h-2">
                                <div
                                    className={`h-2 rounded-full transition-all ${getProgressColor(data.usage.appointments.percentage)}`}
                                    style={{ width: `${Math.min(data.usage.appointments.percentage, 100)}%` }}
                                ></div>
                            </div>
                        )}
                    </div>

                    {/* Desks */}
                    <div className="bg-white rounded-lg p-4 shadow-sm">
                        <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-gray-600">
                                {t('subscription.desksPerService') || 'Desks/service'}
                            </span>
                            <span className="text-lg font-bold text-gray-900">
                                {(data.usage.desks.limit === Infinity || data.usage.desks.limit === null || data.usage.desks.limit === undefined || data.usage.desks.limit > 999999) ? '∞' : data.usage.desks.limit}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Tier Comparison - Hero Section */}
            <div>
                <div className="text-center mb-8">
                    <h3 className="text-2xl font-bold text-gray-900 mb-2">
                        {t('subscription.choosePlan') || 'Choose Your Plan'}
                    </h3>
                    <p className="text-gray-600">
                        {t('subscription.choosePlanDescription') || 'Select the perfect plan for your business needs'}
                    </p>
                </div>

                <div className="grid md:grid-cols-3 gap-6">
                    {tiers.map((tier) => {
                        const badge = getTierBadge(tier.name);
                        const isCurrentTier = tier.name === currentTier;
                        const action = getTierAction(tier.name);

                        const isUnlimited = (val: number | null | undefined) =>
                            val === null ||
                            val === undefined ||
                            val === Infinity ||
                            val === Number.POSITIVE_INFINITY ||
                            val > 999999;

                        const getServiceText = () => {
                            if (isUnlimited(tier.limits.services)) return t('subscription.unlimitedServices') || 'Unlimited services';
                            const count = tier.limits.services ?? 1;
                            return `${count} ${count === 1 ? (t('subscription.service') || 'service') : (t('subscription.services') || 'services')}`;
                        };

                        const getAppointmentText = () => {
                            if (isUnlimited(tier.limits.monthlyAppointments)) return t('subscription.unlimitedAppointments') || 'Unlimited appointments';
                            const count = tier.limits.monthlyAppointments ?? 30;
                            return `${count} ${t('subscription.appointmentsPerMonth') || 'appointments/month'}`;
                        };

                        const getDeskText = () => {
                            if (isUnlimited(tier.limits.desks)) return t('subscription.unlimitedDesks') || 'Unlimited desks';
                            const count = tier.limits.desks ?? 1;
                            return `${count} ${count === 1 ? (t('subscription.desk') || 'desk') : (t('subscription.desks') || 'desks')} ${t('subscription.perService') || 'per service'}`;
                        };

                        const getStaffText = () => {
                            if (isUnlimited(tier.limits.staff)) return t('subscription.unlimitedStaff') || 'Unlimited staff';
                            const count = tier.limits.staff ?? 1;
                            return `${count} ${t('subscription.staffMembers') || 'staff members'}`;
                        };

                        const featureList = [
                            {
                                icon: '🏢',
                                text: getServiceText()
                            },
                            {
                                icon: '📅',
                                text: getAppointmentText()
                            },
                            {
                                icon: '💺',
                                text: getDeskText()
                            },
                            {
                                icon: '👥',
                                text: getStaffText()
                            },
                            ...(tier.features.analytics ? [{ icon: '📊', text: t('subscription.analytics') || 'Analytics dashboard' }] : []),
                            ...(tier.features.advancedAnalytics ? [{ icon: '📈', text: t('subscription.advancedAnalytics') || 'Advanced analytics' }] : []),
                            ...(tier.features.emailSupport ? [{ icon: '📧', text: t('subscription.emailSupport') || 'Email support' }] : []),
                            ...(tier.features.prioritySupport ? [{ icon: '⚡', text: t('subscription.prioritySupport') || 'Priority support' }] : [])
                        ];

                        return (
                            <div
                                key={tier.name}
                                className={`bg-white rounded-2xl p-6 shadow-lg transition-all hover:shadow-xl ${
                                    isCurrentTier ? 'ring-2 ring-blue-500 scale-105' : 'border border-gray-200'
                                }`}
                            >
                                {/* Badge */}
                                {badge && (
                                    <div className="flex justify-center mb-4">
                                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${badge.color}`}>
                                            {badge.text}
                                        </span>
                                    </div>
                                )}

                                {/* Tier Name & Price */}
                                <div className="text-center mb-6">
                                    <h4 className="text-2xl font-bold text-gray-900 mb-2">{tier.name}</h4>
                                    <div className="flex items-end justify-center gap-1">
                                        <span className="text-4xl font-bold text-gray-900">
                                            {isCurrentTier && tier.name === 'ENTERPRISE' && data.subscription.amount > 0
                                                ? data.subscription.amount.toLocaleString()
                                                : tier.name === 'ENTERPRISE' && tier.price === 0
                                                ? 'Custom'
                                                : tier.price.toLocaleString()}
                                        </span>
                                        {/* Show Br/mo except for ENTERPRISE with price 0 or amount 0 */}
                                        {!(tier.name === 'ENTERPRISE' && (tier.price === 0 || (isCurrentTier && data.subscription.amount === 0))) && (
                                            <span className="text-gray-600 text-lg mb-1">Br/{t('subscription.month') || 'mo'}</span>
                                        )}
                                    </div>
                                </div>

                                {/* Features */}
                                <ul className="space-y-3 mb-6">
                                    {featureList.map((feature, idx) => (
                                        <li key={idx} className="flex items-start gap-3">
                                            <span className="text-xl flex-shrink-0">{feature.icon}</span>
                                            <span className="text-gray-700 text-sm">{feature.text}</span>
                                        </li>
                                    ))}
                                </ul>

                                {/* Action Button */}
                                <div className="mt-auto">
                                    {action || (
                                        isCurrentTier ? (
                                            <div className="w-full bg-gray-100 text-gray-500 px-4 py-3 rounded-lg font-medium text-center">
                                                {t('subscription.currentPlan') || 'Current Plan'}
                                            </div>
                                        ) : null
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>


            {/* Confirmation Modal */}
            <Modal
                open={confirmModal.isOpen}
                title={confirmModal.title}
                description={confirmModal.message}
                primaryLabel={processing ? t('common.processing') || 'Processing...' : t('subscription.confirmButton') || 'Confirm'}
                secondaryLabel={t('common.cancel') || 'Cancel'}
                onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
                onPrimary={confirmModal.onConfirm}
            />
        </div>
    );
};

export default ThreeTierSubscription;
