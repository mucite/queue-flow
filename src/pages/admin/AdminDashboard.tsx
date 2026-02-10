import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../../api/axios';
import axios from 'axios';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';
import AdminMoneyMonitoring from './AdminMoneyMonitoring';
import AdminOverview from '../../components/admin/AdminOverview';
import AdminPlatform from '../../components/admin/AdminPlatform';
import AdminProviders from '../../components/admin/AdminProviders';
import AdminProviderAddOns from '../../components/admin/AdminProviderAddOns';
import AdminPayouts from '../../components/admin/AdminPayouts';
import AdminSubscriptions from '../../components/admin/AdminSubscriptions';
import AdminServices from '../../components/admin/AdminServices';
import AdminUsers from '../../components/admin/AdminUsers';
import AdminSecurity from '../../components/admin/AdminSecurity';
import AdminDisputes from '../../components/admin/AdminDisputes';
import AdminTaxReport from '../../components/admin/AdminTaxReport';
import { type BackendDateResponse } from '../../utils/dateResponse';

interface StatsTotals { total: number; completed: number; pending: number; cancelled: number; missed: number; }

interface Service {
    _id: string;
    name: string;
    providerName?: string;
    subCity?: string;
    subcity?: string;
    woreda?: string;
    status?: 'PENDING' | 'ACTIVE' | 'DECLINED';
    address?: string;
    buildingName?: string;
    providerUserId?: { firstName: string; fatherName: string; phone: string; businessName?: string; licenseNumber?: string; address?: string; buildingName?: string };
}
interface PayoutPreviewItem {
    serviceId: string;
    providerName: string;
    serviceName: string;
    subCity: string;
    woreda: string;
    payoutMethod?: 'BANK' | 'MOBILE';
    payoutAccountName?: string;
    payoutAccountNumber?: string;
    payoutMobileName?: string;
    payoutMobilePhone?: string;
    amount: number;
    appointmentCount: number;
}
interface PayoutLineItem {
    _id: string;
    appointmentDate: string;
    queueNumber?: number;
    providerShare: number;
    platformShare: number;
    penaltyType?: 'NO_SHOW' | 'LATE_CANCEL';
    status: string;
    serviceId?: { name?: string; providerName?: string; subCity?: string; woreda?: string };
}
interface ProviderStats {
    serviceId: string;
    serviceName: string;
    providerName: string;
    subCity: string;
    woreda: string;
    total: number;
    completed: number;
    pending: number;
    cancelled: number;
    missed: number;
}
interface PlatformEarnings {
    bookingFees: number;
    noShowPlatform: number;
    total: number;
    count?: number;
}
interface AdminUser {
    _id: string;
    firstName?: string;
    fatherName?: string;
    phone?: string;
    role: string;
    businessName?: string;
    licenseNumber?: string;
    isActive?: boolean;
    isFrozen?: boolean;
    frozenReason?: string;
    createdAt?: string;
    deletedAt?: string;
    twoFactorEnabled?: boolean;
}
interface Dispute {
    _id: string;
    appointmentId: {
        _id: string;
        queueNumber: number;
        appointmentDate: string | BackendDateResponse;
        serviceId?: {
            name: string;
            providerName?: string;
        };
    };
    userId: {
        firstName: string;
        fatherName: string;
        grandfatherName: string;
        phone: string;
        email?: string;
    };
    type: 'NOT_SERVED' | 'TECHNICAL_ISSUE' | 'OTHER';
    reason: string;
    status: 'PENDING' | 'APPROVED_REFUND' | 'REJECTED';
    resolution?: string;
    resolvedBy?: string;
    resolvedAt?: string | BackendDateResponse;
    createdAt: string | BackendDateResponse;
}
interface SecurityEvent {
    _id: string;
    type: string;
    userId?: { firstName?: string; fatherName?: string; phone?: string; role?: string };
    ip?: string;
    message?: string;
    createdAt?: string;
}

export default function AdminDashboard() {
    const { t, i18n } = useTranslation();
    const [stats, setStats] = useState<StatsTotals>({ total: 0, completed: 0, pending: 0, cancelled: 0, missed: 0 });
    const [error, setError] = useState('');
    const [services, setServices] = useState<Service[]>([]);
    const [pendingServices, setPendingServices] = useState<Service[]>([]);
    const [pendingServicesError, setPendingServicesError] = useState('');
    const [payouts, setPayouts] = useState<PayoutPreviewItem[]>([]);
    const [payoutItems, setPayoutItems] = useState<PayoutLineItem[]>([]);
    const [payoutItemsServiceId, setPayoutItemsServiceId] = useState('');
    const [period, setPeriod] = useState('');
    const [platformPeriod, setPlatformPeriod] = useState('');
    const [platformEarnings, setPlatformEarnings] = useState<PlatformEarnings | null>(null);
    const [filterSubcity, setFilterSubcity] = useState('');
    const [filterWoreda, setFilterWoreda] = useState('');
    const [filterServiceId, setFilterServiceId] = useState('');
    const [perProvider, setPerProvider] = useState<ProviderStats[]>([]);
    const [statsView, setStatsView] = useState<'ALL' | 'TOTAL' | 'COMPLETED' | 'PENDING' | 'CANCELLED' | 'MISSED'>('ALL');
    const [activeSection, setActiveSection] = useState<'OVERVIEW' | 'PROVIDERS' | 'SERVICES' | 'PAYOUTS' | 'SUBSCRIPTIONS' | 'PLATFORM' | 'MONEY' | 'USERS' | 'SECURITY' | 'AUDIT' | 'DISPUTES' | 'TAX_REPORTS' | 'ADD_ONS'>('OVERVIEW');
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [userQuery, setUserQuery] = useState('');
    const [userRoleFilter, setUserRoleFilter] = useState('');
    const [userStatusFilter, setUserStatusFilter] = useState('');
    const [userActionError, setUserActionError] = useState('');
    const [userActionSuccess, setUserActionSuccess] = useState('');
    const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
    const [securityEventTypeFilter, setSecurityEventTypeFilter] = useState('');
    const [securityEventRoleFilter, setSecurityEventRoleFilter] = useState('');
    const [disputes, setDisputes] = useState<Dispute[]>([]);
    const [disputeStatusFilter, setDisputeStatusFilter] = useState('');
    const [disputePage, setDisputePage] = useState(1);
    const [disputeTotalPages, setDisputeTotalPages] = useState(1);
    const [disputeTotal, setDisputeTotal] = useState(0);
    const [selectedDispute, setSelectedDispute] = useState<Dispute | null>(null);
    const [resolutionNote, setResolutionNote] = useState('');
    const [disputeError, setDisputeError] = useState('');
    const [disputeSuccess, setDisputeSuccess] = useState('');
    const [declineServiceId, setDeclineServiceId] = useState<string | null>(null);
    const [declineReason, setDeclineReason] = useState('');
    const [serviceSearch, setServiceSearch] = useState('');
    const [servicePage, setServicePage] = useState(1);
    const [serviceTotalPages, setServiceTotalPages] = useState(1);
    const [serviceLoading, setServiceLoading] = useState(false);

    // Memoized callback to prevent AdminDisputes re-renders
    const handleSelectDispute = useCallback((dispute: typeof selectedDispute) => {
        setSelectedDispute(dispute);
        if (!dispute) {
            setDisputeError('');
            setDisputeSuccess('');
        }
    }, []);

    const loadDisputes = useCallback(async () => {
        try {
            const res = await axiosInstance.get('/disputes', {
                params: {
                    status: disputeStatusFilter || undefined,
                    page: disputePage,
                    limit: 10
                }
            });
            const data = res.data;
            if (data && typeof data === 'object' && 'items' in data) {
                // Paginated response
                setDisputes(data.items || []);
                setDisputeTotal(data.total || 0);
                setDisputeTotalPages(Math.ceil((data.total || 0) / (data.limit || 10)));
            } else {
                // Fallback for non-paginated response (backward compatibility)
                setDisputes(Array.isArray(data) ? data : []);
                setDisputeTotal(Array.isArray(data) ? data.length : 0);
                setDisputeTotalPages(1);
            }
        } catch (err) {
            console.error('Failed to load disputes:', err);
            setDisputes([]);
        }
    }, [disputeStatusFilter, disputePage]);

    const resolveWithRefund = async () => {
        if (!selectedDispute || !resolutionNote.trim()) {
            setDisputeError('Please provide a resolution note');
            return;
        }

        setDisputeError('');
        setDisputeSuccess('');

        try {
            await axiosInstance.post(`/disputes/${selectedDispute._id}/refund`, {
                disputeId: selectedDispute._id,
                resolution: resolutionNote
            });

            setDisputeSuccess('Dispute resolved with full refund (15br)');
            setSelectedDispute(null);
            setResolutionNote('');
            await loadDisputes();
        } catch (err: unknown) {
            const errorMessage = axios.isAxiosError(err) ? err.response?.data?.message : 'Failed to process refund';
            setDisputeError(errorMessage || 'Failed to process refund');
        }
    };

    const rejectDispute = async () => {
        if (!selectedDispute || !resolutionNote.trim()) {
            setDisputeError('Please provide a rejection reason');
            return;
        }

        setDisputeError('');
        setDisputeSuccess('');

        try {
            await axiosInstance.post(`/disputes/${selectedDispute._id}/reject`, {
                disputeId: selectedDispute._id,
                resolution: resolutionNote
            });

            setDisputeSuccess('Dispute rejected');
            setSelectedDispute(null);
            setResolutionNote('');
            await loadDisputes();
        } catch (err: unknown) {
            const errorMessage = axios.isAxiosError(err) ? err.response?.data?.message : 'Failed to reject dispute';
            setDisputeError(errorMessage || 'Failed to reject dispute');
        }
    };

    const loadUsers = useCallback(async () => {
        setUserActionError('');
        setUserActionSuccess('');
        try {
            const res = await axiosInstance.get('/users', {
                params: {
                    q: userQuery || undefined,
                    role: userRoleFilter || undefined,
                    status: userStatusFilter || undefined
                }
            });
            const data = Array.isArray(res.data)
                ? res.data
                : (Array.isArray(res.data?.items) ? res.data.items : []);
            setUsers(data);
        } catch (err) {
            console.error('Users API error:', err);
            const message = axios.isAxiosError(err) && err.response?.data?.message
                ? err.response.data.message
                : 'Failed to load users. Please check your connection and try again.';
            setUserActionError(message);
        }
    }, [userQuery, userRoleFilter, userStatusFilter]);

    const loadSecurityEvents = useCallback(() => axiosInstance.get('/users/security-events?limit=50')
        .then(res => {
            const data = Array.isArray(res.data)
                ? res.data
                : (Array.isArray(res.data?.events) ? res.data.events : []);
            setSecurityEvents(data);
        })
        .catch(err => console.error(err)), []);

    const loadStats = useCallback((subCity?: string, woreda?: string, serviceId?: string) => {
        axiosInstance.get('/stats/summary', { params: { subCity: subCity || undefined, woreda: woreda || undefined, serviceId: serviceId || undefined } })
            .then(res => {
                const totals = res.data?.totals;
                setStats({
                    total: totals?.total ?? 0,
                    completed: totals?.completed ?? 0,
                    pending: totals?.pending ?? 0,
                    cancelled: totals?.cancelled ?? 0,
                    missed: totals?.missed ?? 0
                });
                const perProvider = Array.isArray(res.data?.perProvider)
                    ? res.data.perProvider.filter(Boolean)
                    : [];
                setPerProvider(perProvider);
            })
            .catch(err => {
                console.error(err);
                setError(t('adminDashboard.loadError'));
            });
    }, [t]);

    const loadPendingServices = useCallback(async () => {
        try {
            setPendingServicesError('');
            const res = await axiosInstance.get('/users/providers/requests');
            const data = Array.isArray(res.data)
                ? res.data
                : (Array.isArray(res.data?.items) ? res.data.items : []);
            setPendingServices(data);
        } catch (err: unknown) {
            console.error(err);
            const message = axios.isAxiosError(err) ? err.response?.data?.message : t('adminDashboard.loadProviderRequestsError');
            setPendingServicesError(message);
        }
    }, [t]);

    const loadServices = useCallback(async (search?: string, page?: number) => {
        setServiceLoading(true);
        setUserActionError('');
        try {
            const res = await axiosInstance.get('/services', {
                params: {
                    showAll: true,
                    q: search || undefined,
                    page: page || 1,
                    limit: 20
                }
            });
            const data = Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.items) ? res.data.items : []);
            setServices(data);

            // Set pagination info
            if (res.data?.total && res.data?.limit) {
                const totalPages = Math.ceil(res.data.total / res.data.limit);
                setServiceTotalPages(totalPages);
            }
        } catch (err) {
            console.error(err);
            setUserActionError('Failed to load services');
        } finally {
            setServiceLoading(false);
        }
    }, []);

    useEffect(() => {
        Promise.all([
            loadStats(),
            axiosInstance.get('/services', { params: { showAll: true } }),
            loadPendingServices()
        ]).then(([_, servicesRes]) => {
            const data = Array.isArray(servicesRes.data)
                ? servicesRes.data
                : (Array.isArray(servicesRes.data?.items) ? servicesRes.data.items : []);
            setServices(data);
        }).catch(err => console.error('Initial load error:', err));
    }, [loadStats, loadPendingServices]);

    useEffect(() => {
        if (activeSection === 'PROVIDERS') {
            loadPendingServices();
        }
    }, [activeSection, loadPendingServices]);

    useEffect(() => {
        if (activeSection === 'USERS') {
            loadUsers();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeSection]);

    useEffect(() => {
        if (activeSection === 'SECURITY') {
            loadSecurityEvents();
        }
    }, [activeSection, loadSecurityEvents]);

    useEffect(() => {
        if (activeSection === 'DISPUTES') {
            loadDisputes();
        }
    }, [activeSection, loadDisputes]);

    useEffect(() => {
        // Reset to page 1 when filter changes
        if (activeSection === 'DISPUTES') {
            setDisputePage(1);
        }
    }, [disputeStatusFilter, activeSection]);

    useEffect(() => {
        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const events = new EventSource(`${baseUrl}/events`, { withCredentials: true });

        const refreshSecurity = () => loadSecurityEvents();
        const refreshProviders = () => loadPendingServices();

        events.addEventListener('security-event-created', refreshSecurity);
        events.addEventListener('provider-service-created', refreshProviders);

        return () => {
            events.close();
        };
    }, [loadSecurityEvents, loadPendingServices]);

    useEffect(() => {
        loadStats(filterSubcity, filterWoreda, filterServiceId);
    }, [filterSubcity, filterWoreda, filterServiceId, loadStats]);

    useEffect(() => {
        if (activeSection === 'SERVICES') {
            loadServices('', 1);
            setServiceSearch('');
            setServicePage(1);
        }
    }, [activeSection, loadServices]);

    const approveService = async (serviceId: string) => {
        try {
            const res = await axiosInstance.patch(`/users/providers/services/${serviceId}/approve`);
            setPendingServices(current => current.filter(s => s._id !== serviceId));
            setServices(current => [res.data, ...current]);
            await loadPendingServices();
        } catch (err: unknown) {
            console.error(err);
            const message = axios.isAxiosError(err) ? err.response?.data?.message : t('adminDashboard.approveServiceError');
            setPendingServicesError(message);
        }
    };

    const declineService = async () => {
        if (!declineServiceId || !declineReason.trim()) {
            setPendingServicesError('Decline reason is required');
            return;
        }

        try {
            await axiosInstance.patch(`/users/providers/services/${declineServiceId}/decline`, {
                reason: declineReason.trim()
            });
            setPendingServices(current => current.filter(s => s._id !== declineServiceId));
            setDeclineServiceId(null);
            setDeclineReason('');
            await loadPendingServices();
        } catch (err: unknown) {
            console.error(err);
            const message = axios.isAxiosError(err) ? err.response?.data?.message : t('adminDashboard.declineServiceError', 'Failed to decline service');
            setPendingServicesError(message);
        }
    };

    const toggleServiceFreeze = async (serviceId: string, currentStatus: string) => {
        try {
            const newStatus = currentStatus === 'ACTIVE' ? 'DECLINED' : 'ACTIVE';
            await axiosInstance.patch(`/services/${serviceId}`, { status: newStatus });

            // Reload services list with current search and page
            await loadServices(serviceSearch, servicePage);

            setUserActionSuccess(newStatus === 'ACTIVE' ? 'Service unfrozen' : 'Service frozen - no new bookings allowed');
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : 'Failed to update service';
            setUserActionError(message);
        }
    };

    const updateUserStatus = async (id: string, action: 'DEACTIVATE' | 'ACTIVATE' | 'DELETE', userRole?: string) => {
        setUserActionError('');
        setUserActionSuccess('');
        try {
            if (action === 'DEACTIVATE') {
                await axiosInstance.patch(`/users/${id}/deactivate`);
                setUserActionSuccess('User deactivated.');
            } else if (action === 'ACTIVATE') {
                await axiosInstance.patch(`/users/${id}/activate`);
                setUserActionSuccess('User activated.');
            } else {
                // Confirm deletion for providers
                if (userRole === 'PROVIDER') {
                    const confirmed = window.confirm(
                        'Deleting a provider will:\n' +
                        '1. Freeze all their services\n' +
                        '2. Cancel future appointments\n' +
                        '3. Refund all affected customers\n' +
                        '4. Freeze the provider account\n\n' +
                        'This action affects customers. Are you sure?'
                    );
                    if (!confirmed) return;
                }

                const res = await axiosInstance.delete(`/users/${id}`);

                // Show detailed message for provider deletion
                if (res.data?.refundedAppointments !== undefined) {
                    setUserActionSuccess(
                        `Provider deleted successfully. ` +
                        `Services frozen: ${res.data.frozenServices || 0}. ` +
                        `Customers refunded: ${res.data.refundedAppointments || 0}.`
                    );
                } else {
                    setUserActionSuccess('User deleted.');
                }
            }
            await loadUsers();
        } catch (err: unknown) {
            let msg = 'Failed to update user.';
            if (axios.isAxiosError(err) && err.response?.data?.message) {
                msg = err.response.data.message;
            }
            setUserActionError(msg);
        }
    };

    const remindProviderInvoices = async (id: string) => {
        setUserActionError('');
        setUserActionSuccess('');
        try {
            const res = await axiosInstance.post(`/users/providers/${id}/remind-invoices`);
            const count = res.data?.count ?? 0;
            setUserActionSuccess(`Reminder sent. Overdue invoices: ${count}.`);
        } catch (err: unknown) {
            let msg = 'Failed to send reminder.';
            if (axios.isAxiosError(err) && err.response?.data?.message) {
                msg = err.response.data.message;
            }
            setUserActionError(msg);
        }
    };

    const setProviderFreeze = async (id: string, action: 'FREEZE' | 'UNFREEZE') => {
        setUserActionError('');
        setUserActionSuccess('');
        try {
            if (action === 'FREEZE') {
                await axiosInstance.patch(`/users/providers/${id}/freeze`);
                setUserActionSuccess('Provider frozen.');
            } else {
                await axiosInstance.patch(`/users/providers/${id}/unfreeze`);
                setUserActionSuccess('Provider unfrozen.');
            }
            await loadUsers();
        } catch (err: unknown) {
            let msg = 'Failed to update provider status.';
            if (axios.isAxiosError(err) && err.response?.data?.message) {
                msg = err.response.data.message;
            }
            setUserActionError(msg);
        }
    };

    const reset2FA = async (userId: string, userName: string) => {
        if (!confirm(`Reset 2FA for ${userName}? They will need to set up their authenticator app again on next login.`)) {
            return;
        }

        setUserActionError('');
        setUserActionSuccess('');
        try {
            await axiosInstance.post('/auth/admin/reset-2fa', { userId });
            setUserActionSuccess(`2FA reset successfully for ${userName}. They will set up a new authenticator on next login.`);
            await loadUsers();
        } catch (err: unknown) {
            let msg = 'Failed to reset 2FA.';
            if (axios.isAxiosError(err) && err.response?.data?.message) {
                msg = err.response.data.message;
            }
            setUserActionError(msg);
        }
    };

    const loadPayouts = async () => {
        if (!period) return;
        const res = await axiosInstance.get(`/payouts/preview?period=${period}`);
        setPayouts(res.data.items || []);
        setPayoutItems([]);
        setPayoutItemsServiceId('');
    };

    const markPayoutPaid = async (serviceId: string) => {
        await axiosInstance.post('/payouts/mark-paid', { period, serviceId });
        await loadPayouts();
    };

    const loadPayoutItems = async (serviceId: string) => {
        if (!period || !serviceId) return;
        const res = await axiosInstance.get(`/payouts/line-items?period=${period}&serviceId=${serviceId}`);
        setPayoutItems(res.data.items || []);
        setPayoutItemsServiceId(serviceId);
    };


    const loadPlatformEarnings = async () => {
        if (!platformPeriod) return;
        const res = await axiosInstance.get(`/platform/earnings?period=${platformPeriod}`);
        setPlatformEarnings(res.data);
    };

    const markPlatformWithdrawn = async () => {
        if (!platformPeriod) return;
        await axiosInstance.post('/platform/withdraw', { period: platformPeriod });
        await loadPlatformEarnings();
    };

    return (
        <Layout>
            <div className="max-w-7xl mx-auto mt-6 space-y-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <h2 className="text-2xl font-bold">{t('adminDashboard.title')}</h2>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                        {error}
                    </div>
                )}

                <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
                    {([
                        { key: 'OVERVIEW', label: t('adminDashboard.menu.overview'), icon: '📊' },
                        { key: 'PROVIDERS', label: t('adminDashboard.menu.providers'), icon: '🏢' },
                        { key: 'ADD_ONS', label: 'Add-Ons', icon: '⚙️' },
                        { key: 'SERVICES', label: 'Services', icon: '🛎️' },
                        { key: 'PAYOUTS', label: t('adminDashboard.menu.payouts'), icon: '💰' },
                        { key: 'SUBSCRIPTIONS', label: t('adminDashboard.menu.subscriptions'), icon: '💳' },
                        { key: 'PLATFORM', label: t('adminDashboard.menu.platform'), icon: '📈' },
                        { key: 'MONEY', label: 'Money Monitor', icon: '💵' },
                        { key: 'TAX_REPORTS', label: t('adminDashboard.menu.taxReports') || 'Tax Reports', icon: '🧾' },
                        { key: 'DISPUTES', label: 'Disputes', icon: '⚖️' },
                        { key: 'USERS', label: t('adminDashboard.menu.users'), icon: '👥' },
                        { key: 'SECURITY', label: t('adminDashboard.menu.security'), icon: '🔒' },
                        { key: 'AUDIT', label: 'Audit', icon: '📋' }
                    ] as const).map(item => (
                        <button
                            key={item.key}
                            type="button"
                            onClick={() => setActiveSection(item.key)}
                            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                                activeSection === item.key
                                    ? 'bg-blue-600 text-white shadow-md'
                                    : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
                            }`}
                        >
                            <span className="mr-1.5">{item.icon}</span>
                            {item.label}
                        </button>
                    ))}
                </div>
                {activeSection === 'OVERVIEW' && (
                    <AdminOverview
                        stats={stats}
                        services={services}
                        perProvider={perProvider}
                        filterSubcity={filterSubcity}
                        filterWoreda={filterWoreda}
                        filterServiceId={filterServiceId}
                        statsView={statsView}
                        onFilterSubcityChange={setFilterSubcity}
                        onFilterWoredaChange={setFilterWoreda}
                        onFilterServiceIdChange={setFilterServiceId}
                        onStatsViewChange={setStatsView}
                    />
                )}

                {activeSection === 'PROVIDERS' && (
                    <AdminProviders
                        pendingServices={pendingServices}
                        error={pendingServicesError}
                        onRefresh={loadPendingServices}
                        onApprove={approveService}
                        onDecline={setDeclineServiceId}
                    />
                )}

                {activeSection === 'ADD_ONS' && (
                    <AdminProviderAddOns
                        onRefresh={loadPendingServices}
                    />
                )}

                {activeSection === 'SERVICES' && (
                    <AdminServices
                        services={services}
                        serviceSearch={serviceSearch}
                        servicePage={servicePage}
                        serviceTotalPages={serviceTotalPages}
                        serviceLoading={serviceLoading}
                        error={userActionError}
                        success={userActionSuccess}
                        onSearchChange={setServiceSearch}
                        onPageChange={setServicePage}
                        onLoadServices={loadServices}
                        onToggleFreeze={toggleServiceFreeze}
                    />
                )}

                {activeSection === 'PAYOUTS' && (
                    <AdminPayouts
                        period={period}
                        payouts={payouts}
                        payoutItems={payoutItems}
                        payoutItemsServiceId={payoutItemsServiceId}
                        onPeriodChange={setPeriod}
                        onLoadPayouts={loadPayouts}
                        onMarkPaid={markPayoutPaid}
                        onViewItems={loadPayoutItems}
                    />
                )}

                {activeSection === 'SUBSCRIPTIONS' && (
                    <AdminSubscriptions
                        onError={setError}
                        onSuccess={(msg) => {
                            setError('');
                            // You can add success toast here if needed
                            console.log('Success:', msg);
                        }}
                    />
                )}

        {activeSection === 'PLATFORM' && (
            <AdminPlatform
                platformPeriod={platformPeriod}
                platformEarnings={platformEarnings}
                onPeriodChange={setPlatformPeriod}
                onLoadEarnings={loadPlatformEarnings}
                onMarkWithdrawn={markPlatformWithdrawn}
            />
        )}

        {activeSection === 'USERS' && (
            <AdminUsers
                users={users}
                userQuery={userQuery}
                userRoleFilter={userRoleFilter}
                userStatusFilter={userStatusFilter}
                error={userActionError}
                success={userActionSuccess}
                onQueryChange={setUserQuery}
                onRoleFilterChange={setUserRoleFilter}
                onStatusFilterChange={setUserStatusFilter}
                onLoadUsers={loadUsers}
                onUpdateUserStatus={updateUserStatus}
                onRemindInvoices={remindProviderInvoices}
                onProviderFreeze={setProviderFreeze}
                onReset2FA={reset2FA}
            />
        )}

        {activeSection === 'SECURITY' && (
            <AdminSecurity
                securityEvents={securityEvents}
                securityEventTypeFilter={securityEventTypeFilter}
                securityEventRoleFilter={securityEventRoleFilter}
                language={i18n.language as 'en' | 'am'}
                onTypeFilterChange={setSecurityEventTypeFilter}
                onRoleFilterChange={setSecurityEventRoleFilter}
                onRefresh={loadSecurityEvents}
            />
        )}

        {activeSection === 'MONEY' && (
            <div className="space-y-6">
                <AdminMoneyMonitoring />
            </div>
        )}

        {activeSection === 'TAX_REPORTS' && (
            <div className="space-y-6">
                <AdminTaxReport />
            </div>
        )}

        {activeSection === 'AUDIT' && (
            <div className="space-y-6">
                        <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-xl p-6">
                            <h3 className="text-2xl font-bold mb-2 text-blue-900">Audit & Activity Monitoring</h3>
                            <p className="text-gray-700">
                                Comprehensive activity tracking for customers and providers. Monitor all platform activities, view statistics, and identify patterns.
                            </p>
                        </div>

                        <div className="grid md:grid-cols-3 gap-6">
                            <Link
                                to="/admin/audit/stats"
                                className="block p-6 border-2 border-blue-200 rounded-xl hover:border-blue-500 hover:bg-blue-50 transition-all group"
                            >
                                <div className="flex items-center mb-3">
                                    <div className="p-3 bg-blue-100 rounded-lg group-hover:bg-blue-200 transition">
                                        <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                        </svg>
                                    </div>
                                </div>
                                <h3 className="text-xl font-bold mb-2 text-gray-900 group-hover:text-blue-600 transition">
                                    Audit Statistics
                                </h3>
                                <p className="text-sm text-gray-600 mb-3">
                                    View real-time statistics, trends, and success rates across all activities
                                </p>
                                <ul className="text-xs text-gray-500 space-y-1">
                                    <li>✓ Total events & success rate</li>
                                    <li>✓ Top actions breakdown</li>
                                    <li>✓ Activity by role</li>
                                    <li>✓ Recent activity feed</li>
                                </ul>
                            </Link>

                            <Link
                                to="/admin/audit/customers"
                                className="block p-6 border-2 border-green-200 rounded-xl hover:border-green-500 hover:bg-green-50 transition-all group"
                            >
                                <div className="flex items-center mb-3">
                                    <div className="p-3 bg-green-100 rounded-lg group-hover:bg-green-200 transition">
                                        <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                                        </svg>
                                    </div>
                                </div>
                                <h3 className="text-xl font-bold mb-2 text-gray-900 group-hover:text-green-600 transition">
                                    Customer Activity
                                </h3>
                                <p className="text-sm text-gray-600 mb-3">
                                    Monitor customer registrations, logins, appointments, and wallet activities
                                </p>
                                <ul className="text-xs text-gray-500 space-y-1">
                                    <li>✓ Registration tracking</li>
                                    <li>✓ Login monitoring</li>
                                    <li>✓ Appointment actions</li>
                                    <li>✓ Wallet transactions</li>
                                </ul>
                            </Link>

                            <Link
                                to="/admin/audit/providers"
                                className="block p-6 border-2 border-purple-200 rounded-xl hover:border-purple-500 hover:bg-purple-50 transition-all group"
                            >
                                <div className="flex items-center mb-3">
                                    <div className="p-3 bg-purple-100 rounded-lg group-hover:bg-purple-200 transition">
                                        <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                        </svg>
                                    </div>
                                </div>
                                <h3 className="text-xl font-bold mb-2 text-gray-900 group-hover:text-purple-600 transition">
                                    Provider Activity
                                </h3>
                                <p className="text-sm text-gray-600 mb-3">
                                    Track provider registrations, service management, and staff activities
                                </p>
                                <ul className="text-xs text-gray-500 space-y-1">
                                    <li>✓ Service management</li>
                                    <li>✓ Staff operations</li>
                                    <li>✓ Payout requests</li>
                                    <li>✓ Compliance monitoring</li>
                                </ul>
                            </Link>
                        </div>

                        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-5">
                            <div className="flex items-start">
                                <svg className="w-6 h-6 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <div>
                                    <h4 className="font-semibold text-yellow-900 mb-1">About Audit System</h4>
                                    <ul className="text-sm text-yellow-800 space-y-1">
                                        <li>• All activities are logged with complete context including IP addresses and timestamps</li>
                                        <li>• Use filters to quickly find specific activities or time periods</li>
                                        <li>• Failed actions are logged with error messages for troubleshooting</li>
                                        <li>• Monitor for suspicious patterns and security issues</li>
                                        <li>• Perfect for compliance audits and security investigations</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                </div>
            )}

            {/* DISPUTES SECTION */}
            {activeSection === 'DISPUTES' && (
                <AdminDisputes
                    disputes={disputes}
                    disputeStatusFilter={disputeStatusFilter}
                    disputePage={disputePage}
                    disputeTotalPages={disputeTotalPages}
                    disputeTotal={disputeTotal}
                    selectedDispute={selectedDispute}
                    resolutionNote={resolutionNote}
                    error={disputeError}
                    success={disputeSuccess}
                    language={i18n.language as 'en' | 'am'}
                    onStatusFilterChange={setDisputeStatusFilter}
                    onPageChange={setDisputePage}
                    onRefresh={loadDisputes}
                    onSelectDispute={handleSelectDispute}
                    onResolutionNoteChange={setResolutionNote}
                    onResolveWithRefund={resolveWithRefund}
                    onRejectDispute={rejectDispute}
                />
            )}

            {/* Decline Service Modal */}
            {declineServiceId && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
                        <h3 className="text-lg font-bold text-gray-900 mb-4">
                            {t('adminDashboard.declineServiceTitle', 'Decline Provider Service')}
                        </h3>
                        <p className="text-sm text-gray-600 mb-4">
                            {t('adminDashboard.declineServiceMessage', 'Please provide a reason for declining this service. This will be shown to the provider when they try to log in.')}
                        </p>
                        <textarea
                            className="w-full border border-gray-300 rounded-lg p-3 text-sm mb-4 min-h-[120px] focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none"
                            placeholder={t('adminDashboard.declineReasonPlaceholder', 'e.g., Business license does not match registered name')}
                            value={declineReason}
                            onChange={(e) => setDeclineReason(e.target.value)}
                        />
                        <div className="flex gap-3">
                            <button
                                onClick={declineService}
                                disabled={!declineReason.trim()}
                                className="flex-1 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white py-2 rounded-lg text-sm font-semibold"
                            >
                                {t('adminDashboard.confirmDecline', 'Confirm Decline')}
                            </button>
                            <button
                                onClick={() => {
                                    setDeclineServiceId(null);
                                    setDeclineReason('');
                                }}
                                className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 py-2 rounded-lg text-sm font-semibold"
                            >
                                {t('common.cancel', 'Cancel')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
        </Layout>
    );
}
