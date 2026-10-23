import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import Layout from '../../components/layout/Layout';
import SubscriptionGate from '../../components/provider/SubscriptionGate';
import Modal from '../../components/ui/Modal';
import ProviderOverview from '../../components/provider/ProviderOverview';
import ProviderReports from '../../components/provider/ProviderReports';
import ProviderServices from '../../components/provider/ProviderServices';
import ProviderStaff from '../../components/provider/ProviderStaff';
import SubscriptionBanner from '../../components/provider/SubscriptionBanner';
import ProviderAccount from '../../components/provider/ProviderAccount';
import { ProviderDashboardProvider } from '../../contexts/ProviderDashboardContext';
import { useProviderDashboard } from '../../contexts/providerDashboardShared';
import { Building2, ChartBar, ChartLine, ListOrdered, Settings, Users } from 'lucide-react';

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
            // Plan, profile and the missed-visit rule are one Account tab now;
            // old links to any of them still land on it
            const upper = tabParam.toUpperCase();
            const merged: Record<string, ProviderTab> = {
                SUBSCRIPTION: 'ACCOUNT', PROFILE: 'ACCOUNT', NO_SHOW_POLICY: 'ACCOUNT', NO_SHOW_RECORDS: 'ACCOUNT', APPOINTMENTS: 'OVERVIEW',
            };
            const tab = merged[upper] ?? upper;
            if (['OVERVIEW', 'SERVICES', 'STAFF', 'REPORTS', 'ACCOUNT'].includes(tab)) setActiveTab(tab as ProviderTab);
        }
    }, [searchParams, setActiveTab]);

    return (
        <Layout>
            <div className="max-w-6xl mx-auto mt-4 sm:mt-6 space-y-4 sm:space-y-6">
                <>
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-2xl sm:text-3xl font-semibold text-ink min-w-0 truncate">
                            {profile?.businessName || t('providerDashboard.title')}
                        </h2>
                        <div className="flex items-center gap-3 shrink-0">
                            <Link to="/provider/queue" className="inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5 transition-colors">
                                <ListOrdered className="w-4 h-4" aria-hidden="true" />
                                {t('providerDashboard.openQueue')}
                            </Link>
                        </div>
                    </div>

                    <SubscriptionBanner />

                    {/* Five tabs, most-used first. On phones the row scrolls; the fade says there is more. */}
                    <div className="relative -mx-4 sm:mx-0">
                        <div className="flex gap-6 border-b border-line overflow-x-auto px-4 sm:px-0" role="tablist">
                            {([
                                { key: 'OVERVIEW', label: t('providerDashboard.tabToday', 'Today'), icon: ChartBar },
                                { key: 'SERVICES', label: t('providerDashboard.tabRooms', 'Rooms'), icon: Building2 },
                                { key: 'STAFF', label: t('providerDashboard.tabStaff'), icon: Users },
                                { key: 'REPORTS', label: t('providerDashboard.tabReports', 'Reports'), icon: ChartLine },
                                { key: 'ACCOUNT', label: t('providerDashboard.tabAccount', 'Account'), icon: Settings }
                            ] as const).map(tab => (
                                <button
                                    key={tab.key}
                                    role="tab"
                                    aria-selected={activeTab === tab.key}
                                    onClick={() => setActiveTab(tab.key)}
                                    className={`shrink-0 whitespace-nowrap py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${
                                        activeTab === tab.key
                                            ? 'border-brand text-ink'
                                            : 'border-transparent text-muted hover:text-ink'
                                    }`}
                                >
                                    <tab.icon className="w-4 h-4 mr-1.5 inline-block -mt-0.5" aria-hidden="true" />
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                        <div className="pointer-events-none absolute right-0 top-0 bottom-px w-8 bg-linear-to-l from-white sm:hidden" aria-hidden="true" />
                    </div>

                    {error && (
                        <div className="rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800">
                            {error}
                        </div>
                    )}

                    {activeTab === 'OVERVIEW' && <ProviderOverview />}
                    {activeTab === 'REPORTS' && <ProviderReports />}
                    {activeTab === 'SERVICES' && <ProviderServices />}
                    {activeTab === 'STAFF' && <ProviderStaff />}
                    {activeTab === 'ACCOUNT' && <ProviderAccount />}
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