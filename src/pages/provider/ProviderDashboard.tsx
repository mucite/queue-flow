import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import Layout from '../../components/layout/Layout';
import SubscriptionGate from '../../components/provider/SubscriptionGate';
import Modal from '../../components/ui/Modal';
import ProviderOverview from '../../components/provider/ProviderOverview';
import ProviderServices from '../../components/provider/ProviderServices';
import ProviderAppointments from '../../components/provider/ProviderAppointments';
import ProviderStaff from '../../components/provider/ProviderStaff';
import ProviderSubscription from '../../components/provider/ProviderSubscription';
import SubscriptionBanner from '../../components/provider/SubscriptionBanner';
import ProviderNoShowPolicy from '../../components/provider/ProviderNoShowPolicy';
import ProviderNoShowRecords from '../../components/provider/ProviderNoShowRecords';
import ProviderProfile from '../../components/shared/ProviderProfile';
import { ProviderDashboardProvider, useProviderDashboard } from '../../contexts/ProviderDashboardContext';
import { Ban, Building2, Calendar, ChartBar, CreditCard, ListOrdered, Ruler, Settings, Users } from 'lucide-react';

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

    // Handle tab query parameter from URL
    useEffect(() => {
        const tabParam = searchParams.get('tab');
        if (tabParam) {
            const upperTab = tabParam.toUpperCase();
            if (['OVERVIEW', 'SERVICES', 'APPOINTMENTS', 'STAFF', 'SUBSCRIPTION', 'NO_SHOW_POLICY', 'NO_SHOW_RECORDS', 'PROFILE'].includes(upperTab)) {
                setActiveTab(upperTab as any);
            }
        }
    }, [searchParams, setActiveTab]);

    return (
        <Layout>
            <div className="max-w-6xl mx-auto mt-4 sm:mt-6 space-y-4 sm:space-y-6">
                <>
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        <h2 className="text-xl sm:text-2xl font-bold">{t('providerDashboard.title')}</h2>
                        <div className="flex gap-2 self-start md:self-auto">
                        <Link to="/provider/queue" className="inline-flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-semibold text-sm">
                            <ListOrdered className="w-4 h-4 mr-2" aria-hidden="true" />
                            {t('providerDashboard.openQueue')}
                        </Link>
                        <Link to="/provider/audit/staff" className="inline-flex items-center justify-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition font-semibold text-sm">
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            {t('providerDashboard.auditLogs')}
                        </Link>
                        </div>
                    </div>

                    <SubscriptionBanner />

                    <div className="flex gap-2 border-b border-gray-200 pb-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
                        {([
                            { key: 'OVERVIEW', label: t('providerDashboard.tabOverview'), icon: ChartBar },
                            { key: 'SERVICES', label: t('providerDashboard.tabServices'), icon: Building2 },
                            { key: 'APPOINTMENTS', label: t('providerDashboard.tabAppointments'), icon: Calendar },
                            { key: 'STAFF', label: t('providerDashboard.tabStaff'), icon: Users },
                            { key: 'SUBSCRIPTION', label: t('providerDashboard.tabSubscription'), icon: CreditCard },
                            { key: 'NO_SHOW_POLICY', label: t('providerDashboard.tabNoShowPolicy'), icon: Ruler },
                            { key: 'NO_SHOW_RECORDS', label: t('providerDashboard.tabNoShowRecords'), icon: Ban },
                            { key: 'PROFILE', label: t('providerDashboard.tabProfile'), icon: Settings }
                        ] as const).map(tab => (
                            <button
                                key={tab.key}
                                onClick={() => setActiveTab(tab.key)}
                                className={`shrink-0 whitespace-nowrap px-3 sm:px-4 py-2 rounded-lg text-sm font-semibold transition ${
                                    activeTab === tab.key
                                        ? 'bg-blue-600 text-white shadow-md'
                                        : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
                                }`}
                            >
                                <tab.icon className="w-4 h-4 mr-1.5 inline-block -mt-0.5" aria-hidden="true" />
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                            {error}
                        </div>
                    )}

                    {activeTab === 'OVERVIEW' && <ProviderOverview />}
                    {activeTab === 'PROFILE' && <ProviderProfile />}
                    {activeTab === 'SERVICES' && <ProviderServices />}
                    {activeTab === 'APPOINTMENTS' && <ProviderAppointments />}
                    {activeTab === 'STAFF' && <ProviderStaff />}
                    {activeTab === 'SUBSCRIPTION' && <ProviderSubscription />}
                    {activeTab === 'NO_SHOW_POLICY' && <ProviderNoShowPolicy />}
                    {activeTab === 'NO_SHOW_RECORDS' && <ProviderNoShowRecords />}
                </>
            </div>

            <Modal
                open={confirmState.open}
                title={confirmState.title}
                description={confirmState.message}
                primaryLabel={t('providerDashboard.confirm')}
                secondaryLabel={t('common.cancel')}
                onClose={closeConfirm}
                onPrimary={handleConfirm}
            />
        </Layout>
    );
}

export default function ProviderDashboard() {
    return (
        <SubscriptionGate>
            <ProviderDashboardProvider>
                <ProviderDashboardContent />
            </ProviderDashboardProvider>
        </SubscriptionGate>
    );
}