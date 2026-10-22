import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import Layout from '../../components/layout/Layout';
import SubscriptionGate from '../../components/provider/SubscriptionGate';
import Modal from '../../components/ui/Modal';
import ProviderOverview from '../../components/provider/ProviderOverview';
import ProviderReports from '../../components/provider/ProviderReports';
import ProviderServices from '../../components/provider/ProviderServices';
import ProviderAppointments from '../../components/provider/ProviderAppointments';
import ProviderStaff from '../../components/provider/ProviderStaff';
import ProviderSubscription from '../../components/provider/ProviderSubscription';
import SubscriptionBanner from '../../components/provider/SubscriptionBanner';
import ProviderNoShowPolicy from '../../components/provider/ProviderNoShowPolicy';
import ProviderNoShowRecords from '../../components/provider/ProviderNoShowRecords';
import ProviderProfile from '../../components/shared/ProviderProfile';
import { ProviderDashboardProvider } from '../../contexts/ProviderDashboardContext';
import { useProviderDashboard } from '../../contexts/providerDashboardShared';
import { Ban, Building2, Calendar, ChartBar, ChartLine, CreditCard, FileText, ListOrdered, Settings, Users } from 'lucide-react';

type ProviderTab = ReturnType<typeof useProviderDashboard>['activeTab'];

function ProviderDashboardContent() {
    const { t } = useTranslation();
    const [searchParams] = useSearchParams();
    const {
        activeTab,
        setActiveTab,
        error,
        profile,
        confirmState,
        closeConfirm,
        handleConfirm
    } = useProviderDashboard();

    // Handle tab query parameter from URL
    useEffect(() => {
        const tabParam = searchParams.get('tab');
        if (tabParam) {
            // Policy and records share one tab now; old links to either still land on it
            const upperTab = tabParam.toUpperCase() === 'NO_SHOW_RECORDS' ? 'NO_SHOW_POLICY' : tabParam.toUpperCase();
            if (['OVERVIEW', 'SERVICES', 'APPOINTMENTS', 'STAFF', 'SUBSCRIPTION', 'NO_SHOW_POLICY', 'PROFILE', 'REPORTS'].includes(upperTab)) {
                setActiveTab(upperTab as ProviderTab);
            }
        }
    }, [searchParams, setActiveTab]);

    return (
        <Layout>
            <div className="max-w-6xl mx-auto mt-4 sm:mt-6 space-y-4 sm:space-y-6">
                <>
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 min-w-0 truncate">
                            {profile?.businessName || t('providerDashboard.title')}
                        </h2>
                        <div className="flex items-center gap-3 shrink-0">
                            <Link to="/provider/audit/staff" className="hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-gray-900">
                                <FileText className="w-4 h-4" aria-hidden="true" />
                                {t('providerDashboard.auditLogs')}
                            </Link>
                            <Link to="/provider/queue" className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition font-bold text-sm">
                                <ListOrdered className="w-4 h-4" aria-hidden="true" />
                                {t('providerDashboard.openQueue')}
                            </Link>
                        </div>
                    </div>

                    <SubscriptionBanner />

                    {/* Most-used first. On phones the row scrolls; the fade says there is more. */}
                    <div className="relative -mx-4 sm:mx-0">
                        <div className="flex gap-2 border-b border-gray-200 pb-2 overflow-x-auto px-4 sm:px-0 sm:flex-wrap" role="tablist">
                            {([
                                { key: 'OVERVIEW', label: t('providerDashboard.tabOverview'), icon: ChartBar },
                                { key: 'APPOINTMENTS', label: t('providerDashboard.tabAppointments'), icon: Calendar },
                                { key: 'REPORTS', label: t('providerDashboard.tabReports', 'Reports'), icon: ChartLine },
                                { key: 'STAFF', label: t('providerDashboard.tabStaff'), icon: Users },
                                { key: 'SERVICES', label: t('providerDashboard.tabServices'), icon: Building2 },
                                { key: 'NO_SHOW_POLICY', label: t('providerDashboard.tabNoShows', 'No-shows'), icon: Ban },
                                { key: 'SUBSCRIPTION', label: t('providerDashboard.tabSubscription'), icon: CreditCard },
                                { key: 'PROFILE', label: t('providerDashboard.tabProfile'), icon: Settings }
                            ] as const).map(tab => (
                                <button
                                    key={tab.key}
                                    role="tab"
                                    aria-selected={activeTab === tab.key}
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
                            <Link to="/provider/audit/staff" className="sm:hidden shrink-0 whitespace-nowrap px-3 py-2 rounded-lg text-sm font-semibold bg-white text-gray-600 border border-gray-200">
                                <FileText className="w-4 h-4 mr-1.5 inline-block -mt-0.5" aria-hidden="true" />
                                {t('providerDashboard.auditLogs')}
                            </Link>
                        </div>
                        <div className="pointer-events-none absolute right-0 top-0 bottom-2 w-8 bg-linear-to-l from-[#f7f5f0] sm:hidden" aria-hidden="true" />
                    </div>

                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                            {error}
                        </div>
                    )}

                    {activeTab === 'OVERVIEW' && <ProviderOverview />}
                    {activeTab === 'REPORTS' && <ProviderReports />}
                    {activeTab === 'PROFILE' && <ProviderProfile />}
                    {activeTab === 'SERVICES' && <ProviderServices />}
                    {activeTab === 'APPOINTMENTS' && <ProviderAppointments />}
                    {activeTab === 'STAFF' && <ProviderStaff />}
                    {activeTab === 'SUBSCRIPTION' && <ProviderSubscription />}
                    {activeTab === 'NO_SHOW_POLICY' && (
                        <div className="space-y-6">
                            <ProviderNoShowRecords />
                            <ProviderNoShowPolicy />
                        </div>
                    )}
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