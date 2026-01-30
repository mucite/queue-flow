import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

interface SubscriptionNotificationBannerProps {
    subscription?: {
        tier: 'FREE' | 'STANDARD' | 'PRO';
        status: 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'CANCELLED';
        expiresAt?: string;
        period: string;
        amount?: number;
    };
    usage?: {
        services: { current: number; limit: number; percentage: number };
        appointments: { current: number; limit: number; percentage: number };
    };
}

export default function SubscriptionNotificationBanner({ subscription, usage }: SubscriptionNotificationBannerProps) {
    const navigate = useNavigate();
    const [daysUntilExpiry, setDaysUntilExpiry] = useState<number | null>(null);
    const [isInGracePeriod, setIsInGracePeriod] = useState(false);

    const goToSubscriptions = () => {
        navigate('/provider?tab=subscriptions', { replace: true });
        // Force reload if already on provider page
        setTimeout(() => window.location.reload(), 100);
    };

    useEffect(() => {
        if (!subscription?.expiresAt) return;

        const calculateDaysUntilExpiry = () => {
            try {
                const now = new Date();
                // Handle case where expiresAt might be an object
                let expiresAtStr: string = subscription.expiresAt as string;
                if (typeof expiresAtStr === 'object' && expiresAtStr !== null) {
                    expiresAtStr = (expiresAtStr as any).iso || String(expiresAtStr);
                }

                const expiryDate = new Date(expiresAtStr as string);
                if (isNaN(expiryDate.getTime())) {
                    console.error('Invalid expiry date:', subscription.expiresAt);
                    return;
                }

                const diffTime = expiryDate.getTime() - now.getTime();
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                setDaysUntilExpiry(diffDays);

                // Grace period is 3 days after expiry
                setIsInGracePeriod(diffDays < 0 && diffDays >= -3);
            } catch (error) {
                console.error('Error calculating days until expiry:', error);
            }
        };

        calculateDaysUntilExpiry();
        const interval = setInterval(calculateDaysUntilExpiry, 1000 * 60 * 60); // Update every hour

        return () => clearInterval(interval);
    }, [subscription?.expiresAt]);

    // Don't show a banner if no subscription data
    if (!subscription) {
        return null;
    }

    // Pending payment banner (the highest priority) - only for paid tiers
    if (subscription.tier !== 'FREE' && subscription.status === 'PENDING') {
        return (
            <div className="bg-amber-50 border-l-4 border-amber-400 p-4 mb-6">
                <div className="flex">
                    <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-amber-400" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                    </div>
                    <div className="ml-3 flex-1">
                        <h3 className="text-sm font-medium text-amber-800">
                            Payment Pending - {subscription.tier} Subscription
                        </h3>
                        <div className="mt-2 text-sm text-amber-700">
                            <p>
                                Your {subscription.tier} subscription for {subscription.period} is awaiting payment.
                                Amount due: <span className="font-semibold">{subscription.amount} Birr</span>
                            </p>
                        </div>
                        <div className="mt-4">
                            <button
                                onClick={goToSubscriptions}
                                className="text-sm font-medium text-amber-800 hover:text-amber-600 underline cursor-pointer bg-transparent border-none"
                            >
                                Complete Payment Now →
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Grace period warning (critical) - only for paid tiers
    if (subscription.tier !== 'FREE' && isInGracePeriod && daysUntilExpiry !== null) {
        const daysRemaining = 3 + daysUntilExpiry; // Days left in grace period
        return (
            <div className="bg-red-50 border-l-4 border-red-400 p-4 mb-6">
                <div className="flex">
                    <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                        </svg>
                    </div>
                    <div className="ml-3 flex-1">
                        <h3 className="text-sm font-medium text-red-800">
                            Grace Period: {daysRemaining} {daysRemaining === 1 ? 'Day' : 'Days'} Remaining
                        </h3>
                        <div className="mt-2 text-sm text-red-700">
                            <p>
                                Your {subscription.tier} subscription expired. You have {daysRemaining} days left before being automatically downgraded to FREE tier.
                            </p>
                            <p className="mt-1 font-semibold">
                                After downgrade: Limited to 1 service, 1 desk, and 30 appointments/month.
                            </p>
                        </div>
                        <div className="mt-4">
                            <button
                                onClick={goToSubscriptions}
                                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-red-600 hover:bg-red-700"
                            >
                                Renew Subscription Now
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Expiring soon warning (7 days or less) - only for paid tiers
    if (subscription.tier !== 'FREE' && daysUntilExpiry !== null && daysUntilExpiry > 0 && daysUntilExpiry <= 7) {
        return (
            <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6">
                <div className="flex">
                    <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                        </svg>
                    </div>
                    <div className="ml-3 flex-1">
                        <h3 className="text-sm font-medium text-yellow-800">
                            Subscription Expiring in {daysUntilExpiry} {daysUntilExpiry === 1 ? 'Day' : 'Days'}
                        </h3>
                        <div className="mt-2 text-sm text-yellow-700">
                            <p>
                                Your {subscription.tier} subscription expires on {(() => {
                                    try {
                                        let expiresAtStr: string = subscription.expiresAt as string;
                                        if (typeof expiresAtStr === 'object' && expiresAtStr !== null) {
                                            expiresAtStr = (expiresAtStr as any).iso || String(expiresAtStr);
                                        }
                                        const date = new Date(expiresAtStr);
                                        return isNaN(date.getTime()) ? 'Unknown date' : date.toLocaleDateString();
                                    } catch {
                                        return 'Unknown date';
                                    }
                                })()}.
                                Renew now to avoid service interruption.
                            </p>
                        </div>
                        <div className="mt-4">
                            <button
                                onClick={goToSubscriptions}
                                className="text-sm font-medium text-yellow-800 hover:text-yellow-600 underline cursor-pointer bg-transparent border-none"
                            >
                                Renew Subscription →
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Usage warning (approaching limits) - only show if actually close to limit and not at 0
    const isApproachingServiceLimit = usage?.services &&
        usage.services.limit !== Infinity &&
        usage.services.current > 0 &&
        usage.services.percentage >= 80;

    const isApproachingAppointmentLimit = usage?.appointments &&
        usage.appointments.limit !== Infinity &&
        usage.appointments.current > 0 &&
        usage.appointments.percentage >= 80;

    if (isApproachingServiceLimit || isApproachingAppointmentLimit) {
        const currentTier = subscription.tier;
        let suggestedTier = '';
        if (currentTier === 'FREE') {
            suggestedTier = 'STANDARD';
        } else if (currentTier === 'STANDARD') {
            suggestedTier = 'PRO';
        }

        // Don't show if already on PRO (no upgrade available)
        if (!suggestedTier) return null;

        return (
            <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mb-6">
                <div className="flex">
                    <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                        </svg>
                    </div>
                    <div className="ml-3 flex-1">
                        <h3 className="text-sm font-medium text-blue-800">
                            Approaching Usage Limits
                        </h3>
                        <div className="mt-2 text-sm text-blue-700">
                            {isApproachingServiceLimit && (
                                <p>
                                    Services: {usage!.services.current} of {usage!.services.limit} used ({Math.round(usage!.services.percentage)}%)
                                </p>
                            )}
                            {isApproachingAppointmentLimit && (
                                <p>
                                    Monthly Appointments: {usage!.appointments.current} of {usage!.appointments.limit} used ({Math.round(usage!.appointments.percentage)}%)
                                </p>
                            )}
                            <p className="mt-1 font-medium">
                                Consider upgrading to {suggestedTier} for higher limits.
                            </p>
                        </div>
                        <div className="mt-4">
                            <button
                                onClick={goToSubscriptions}
                                className="text-sm font-medium text-blue-800 hover:text-blue-600 underline cursor-pointer bg-transparent border-none"
                            >
                                View Subscription Details →
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return null;
}