import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import Layout from '../../components/layout/Layout';
import Modal from '../../components/ui/Modal';
import ProviderOverview from '../../components/provider/ProviderOverview';
import ProviderServices from '../../components/provider/ProviderServices';
import ProviderAppointments from '../../components/provider/ProviderAppointments';
import ProviderStaff from '../../components/provider/ProviderStaff';
import ProviderSubscriptions from '../../components/provider/ProviderSubscriptions';
import ProviderProfile from '../../components/shared/ProviderProfile';
import PaymentRequiredBanner from '../../components/provider/PaymentRequiredBanner';
import { ProviderDashboardProvider, useProviderDashboard } from '../../contexts/ProviderDashboardContext';
import axiosInstance from '../../api/axios';

interface Subscription {
    tier: 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
    status: 'PENDING' | 'ACTIVE' | 'CANCELLED' | 'EXPIRED';
    amount: number;
}

function ProviderDashboardContent() {
    const { t } = useTranslation();
    const [searchParams] = useSearchParams();
    const {
        activeTab,
        setActiveTab,
        error,
        confirmState,
        closeConfirm,
        handleConfirm
    } = useProviderDashboard();
    const [subscription, setSubscription] = useState<Subscription | null>(null);
    const [loadingSubscription, setLoadingSubscription] = useState(true);

    // Handle tab query parameter from URL
    useEffect(() => {
        const tabParam = searchParams.get('tab');
        if (tabParam) {
            const upperTab = tabParam.toUpperCase();
            if (['OVERVIEW', 'SERVICES', 'APPOINTMENTS', 'STAFF', 'SUBSCRIPTIONS', 'PROFILE'].includes(upperTab)) {
                setActiveTab(upperTab as any);
            }
        }
    }, [searchParams, setActiveTab]);

    // Fetch subscription status
    useEffect(() => {
        const fetchSubscription = async () => {
            try {
                const response = await axiosInstance.get('/subscriptions/me');
                setSubscription(response.data.subscription);
            } catch (err) {
                console.error('Failed to fetch subscription:', err);
            } finally {
                setLoadingSubscription(false);
            }
        };

        fetchSubscription();
    }, []);

    // Check if payment is required (trial expired or pending payment)
    // After 1-month free trial, ALL tiers require payment (STARTER 1,500 ETB, PROFESSIONAL 2,500 ETB, ENTERPRISE custom)
    const isPaymentPending = !loadingSubscription &&
                            subscription &&
                            (subscription.status === 'PENDING' || subscription.status === 'EXPIRED') &&
                            subscription.tier !== undefined;

    return (
        <Layout>
            <div className="max-w-6xl mx-auto mt-6 space-y-6">
                {isPaymentPending ? (
                    // Payment Required State - Show only banner
                    <div className="flex flex-col items-center justify-center min-h-[60vh]">
                        <PaymentRequiredBanner
                            tier={subscription.tier as 'PROFESSIONAL' | 'ENTERPRISE'}
                            amount={subscription.amount}
                            onPaymentInitiated={() => {
                                // Redirect to payment gateway
                            }}
                        />
                    </div>
                ) : (
                    // Normal Dashboard State
                    <>
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                            <h2 className="text-2xl font-bold">{t('providerDashboard.title')}</h2>
                            <Link to="/provider/audit/staff" className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition font-semibold text-sm">
                                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                </svg>
                                Audit Logs
                            </Link>
                        </div>

                        <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
                            {([
                                { key: 'OVERVIEW', label: 'Overview', icon: '📊' },
                                { key: 'SERVICES', label: 'Services', icon: '🏢' },
                                { key: 'APPOINTMENTS', label: 'Appointments', icon: '📅' },
                                { key: 'STAFF', label: 'Staff', icon: '👥' },
                                { key: 'SUBSCRIPTIONS', label: 'Subscriptions', icon: '💳' },
                                { key: 'PROFILE', label: 'Profile', icon: '⚙️' }
                            ] as const).map(tab => (
                                <button
                                    key={tab.key}
                                    onClick={() => setActiveTab(tab.key)}
                                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                                        activeTab === tab.key
                                            ? 'bg-blue-600 text-white shadow-md'
                                            : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
                                    }`}
                                >
                                    <span className="mr-1.5">{tab.icon}</span>
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {error && (
                            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                                {error}
                            </div>
                        )}

                        {/* OVERVIEW TAB */}
                        {activeTab === 'OVERVIEW' && <ProviderOverview />}

                        {/* PROFILE TAB */}
                        {activeTab === 'PROFILE' && <ProviderProfile />}

                        {/* SERVICES TAB */}
                        {activeTab === 'SERVICES' && <ProviderServices />}

                        {/* APPOINTMENTS TAB */}
                        {activeTab === 'APPOINTMENTS' && <ProviderAppointments />}

                        {/* SUBSCRIPTIONS TAB */}
                        {activeTab === 'SUBSCRIPTIONS' && <ProviderSubscriptions />}

                        {/* STAFF TAB */}
                        {activeTab === 'STAFF' && <ProviderStaff />}
                    </>
                )}
            </div>

            <Modal
                open={confirmState.open}
                title={confirmState.title}
                description={confirmState.message}
                primaryLabel="Confirm"
                secondaryLabel={t('common.cancel')}
                onClose={closeConfirm}
                onPrimary={handleConfirm}
            />
        </Layout>
    );
}

export default function ProviderDashboard() {
    return (
        <ProviderDashboardProvider>
            <ProviderDashboardContent />
        </ProviderDashboardProvider>
    );
}