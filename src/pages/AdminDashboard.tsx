import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../api/axios';
import axios from 'axios';
import Layout from '../components/Layout';
import { useTranslation } from 'react-i18next';
import { openInvoicePrintWindow } from '../utils/printInvoice';
import AdminMoneyMonitoring from './AdminMoneyMonitoring';
import { formatEthiopianDateTime } from '../utils/ethiopianTime';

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
interface SubscriptionInvoice {
    _id: string;
    serviceId: Service;
    period: string;
    amount: number;
    status: 'PENDING' | 'PAID' | 'DECLINED';
    txId?: string;
    paymentMethod?: string;
    paymentSubmittedAt?: string;
    createdAt?: string;
    freeTrial?: boolean;
    declineReason?: string;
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
        appointmentDate: string;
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
    resolvedAt?: string;
    createdAt: string;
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
    const telebirrName = import.meta.env.VITE_TELEBIRR_NAME;
    const telebirrPhone = import.meta.env.VITE_TELEBIRR_NUMBER;
    const currencyLabel = import.meta.env.VITE_CURRENCY_LABEL || 'Br';
    const [stats, setStats] = useState<StatsTotals>({ total: 0, completed: 0, pending: 0, cancelled: 0, missed: 0 });
    const [error, setError] = useState('');
    const [services, setServices] = useState<Service[]>([]);
    const [pendingServices, setPendingServices] = useState<Service[]>([]);
    const [pendingServicesError, setPendingServicesError] = useState('');
    const [payouts, setPayouts] = useState<PayoutPreviewItem[]>([]);
    const [payoutItems, setPayoutItems] = useState<PayoutLineItem[]>([]);
    const [payoutItemsServiceId, setPayoutItemsServiceId] = useState('');
    const [period, setPeriod] = useState('');
    const [subscriptionPeriod, setSubscriptionPeriod] = useState('');
    const subscriptionBaseFee = Number(import.meta.env.VITE_PROVIDER_SUBSCRIPTION_FLAT || 1200);
    const [subscriptionAmount, setSubscriptionAmount] = useState(String(subscriptionBaseFee));
    const [subscriptionServiceId, setSubscriptionServiceId] = useState('');
    const [subscriptions, setSubscriptions] = useState<SubscriptionInvoice[]>([]);
    const [platformPeriod, setPlatformPeriod] = useState('');
    const [platformEarnings, setPlatformEarnings] = useState<PlatformEarnings | null>(null);
    const [filterSubcity, setFilterSubcity] = useState('');
    const [filterWoreda, setFilterWoreda] = useState('');
    const [filterServiceId, setFilterServiceId] = useState('');
    const [perProvider, setPerProvider] = useState<ProviderStats[]>([]);
    const [statsView, setStatsView] = useState<'ALL' | 'TOTAL' | 'COMPLETED' | 'PENDING' | 'CANCELLED' | 'MISSED'>('ALL');
    const [activeSection, setActiveSection] = useState<'OVERVIEW' | 'PROVIDERS' | 'SERVICES' | 'PAYOUTS' | 'SUBSCRIPTIONS' | 'PLATFORM' | 'MONEY' | 'USERS' | 'SECURITY' | 'AUDIT' | 'DISPUTES'>('OVERVIEW');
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
        loadStats();
        axiosInstance.get('/services', { params: { showAll: true } })
            .then(res => {
                const data = Array.isArray(res.data)
                    ? res.data
                    : (Array.isArray(res.data?.items) ? res.data.items : []);
                setServices(data);
            })
            .catch(err => console.error(err));
        loadPendingServices();
        axiosInstance.get('/subscriptions/invoices')
            .then(res => {
                const data = Array.isArray(res.data)
                    ? res.data
                    : (Array.isArray(res.data?.invoices) ? res.data.invoices : []);
                setSubscriptions(data);
            })
            .catch(err => console.error(err));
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

    const createInvoice = async () => {
        if (!subscriptionServiceId || !subscriptionPeriod || !subscriptionAmount) return;
        const res = await axiosInstance.post('/subscriptions/invoices', {
            serviceId: subscriptionServiceId,
            period: subscriptionPeriod,
            amount: Number(subscriptionAmount)
        });
        setSubscriptions(current => [res.data, ...current]);
        setSubscriptionAmount(String(subscriptionBaseFee));
    };

    const generateMonthlyInvoices = async () => {
        if (!subscriptionPeriod) return;
        const res = await axiosInstance.post('/subscriptions/invoices/generate', { period: subscriptionPeriod });
        if (res.data?.createdCount > 0) {
            const list = await axiosInstance.get('/subscriptions/invoices');
            const data = Array.isArray(list.data)
                ? list.data
                : (Array.isArray(list.data?.invoices) ? list.data.invoices : []);
            setSubscriptions(data);
        }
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
                        { key: 'SERVICES', label: 'Services', icon: '🛎️' },
                        { key: 'PAYOUTS', label: t('adminDashboard.menu.payouts'), icon: '💰' },
                        { key: 'SUBSCRIPTIONS', label: t('adminDashboard.menu.subscriptions'), icon: '💳' },
                        { key: 'PLATFORM', label: t('adminDashboard.menu.platform'), icon: '📈' },
                        { key: 'MONEY', label: 'Money Monitor', icon: '💵' },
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
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase">{t('adminDashboard.totalAppointments')}</p>
                                        <p className="text-3xl font-bold text-gray-900 mt-1">{stats.total}</p>
                                    </div>
                                    <div className="bg-gray-100 rounded-full p-3">
                                        <span className="text-2xl">📅</span>
                                    </div>
                                </div>
                            </div>
                            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase">{t('adminDashboard.completed')}</p>
                                        <p className="text-3xl font-bold text-green-600 mt-1">{stats.completed}</p>
                                    </div>
                                    <div className="bg-green-100 rounded-full p-3">
                                        <span className="text-2xl">✅</span>
                                    </div>
                                </div>
                            </div>
                            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase">{t('adminDashboard.pending')}</p>
                                        <p className="text-3xl font-bold text-yellow-600 mt-1">{stats.pending}</p>
                                    </div>
                                    <div className="bg-yellow-100 rounded-full p-3">
                                        <span className="text-2xl">⏳</span>
                                    </div>
                                </div>
                            </div>
                            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase">{t('adminDashboard.cancelled')}</p>
                                        <p className="text-3xl font-bold text-red-600 mt-1">{stats.cancelled}</p>
                                    </div>
                                    <div className="bg-red-100 rounded-full p-3">
                                        <span className="text-2xl">❌</span>
                                    </div>
                                </div>
                            </div>
                            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase">{t('adminDashboard.noShow')}</p>
                                        <p className="text-3xl font-bold text-orange-600 mt-1">{stats.missed}</p>
                                    </div>
                                    <div className="bg-orange-100 rounded-full p-3">
                                        <span className="text-2xl">👻</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                    <h3 className="text-lg font-semibold">{t('adminDashboard.providerStats')}</h3>
                    <div className="flex flex-col sm:flex-row gap-3">
                        <select
                            value={filterSubcity}
                            onChange={e => {
                                setFilterSubcity(e.target.value);
                                setFilterWoreda('');
                                setFilterServiceId('');
                            }}
                            className="border border-gray-200 rounded-lg p-2 text-sm"
                        >
                            <option value="">{t('adminDashboard.allSubcities')}</option>
                            {Array.from(new Set(services.map(s => s.subCity || s.subcity).filter(Boolean) as string[]))
                                .sort()
                                .map(sub => (
                                    <option key={sub} value={sub}>{sub}</option>
                                ))}
                        </select>
                        <select
                            value={filterWoreda}
                            onChange={e => {
                                setFilterWoreda(e.target.value);
                                setFilterServiceId('');
                            }}
                            className="border border-gray-200 rounded-lg p-2 text-sm"
                        >
                            <option value="">{t('adminDashboard.allWoredas')}</option>
                            {Array.from(new Set(
                                services
                                    .filter(s => !filterSubcity || (s.subCity || s.subcity) === filterSubcity)
                                    .map(s => s.woreda)
                                    .filter(Boolean) as string[]
                            ))
                                .sort()
                                .map(w => (
                                    <option key={w} value={w}>{w}</option>
                                ))}
                        </select>
                        <select
                            value={filterServiceId}
                            onChange={e => setFilterServiceId(e.target.value)}
                            className="border border-gray-200 rounded-lg p-2 text-sm"
                        >
                            <option value="">{t('adminDashboard.allServices')}</option>
                            {services
                                .filter(s => !filterSubcity || (s.subCity || s.subcity) === filterSubcity)
                                .filter(s => !filterWoreda || s.woreda === filterWoreda)
                                .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
                                .map(service => (
                                    <option key={service._id} value={service._id}>
                                        {service.name} • {service.providerName || t('common.dash')}
                                    </option>
                                ))}
                        </select>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {([
                            { key: 'ALL', label: t('adminDashboard.all') },
                            { key: 'TOTAL', label: t('adminDashboard.total') },
                            { key: 'COMPLETED', label: t('adminDashboard.completed') },
                            { key: 'PENDING', label: t('adminDashboard.pending') },
                            { key: 'CANCELLED', label: t('adminDashboard.cancelled') },
                            { key: 'MISSED', label: t('adminDashboard.noShow') }
                        ] as const).map(tab => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setStatsView(tab.key)}
                                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                                    statsView === tab.key
                                        ? 'bg-blue-600 text-white border-blue-600'
                                        : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    {perProvider.length === 0 ? (
                        <p className="text-sm text-gray-500">{t('adminDashboard.noProviderStats')}</p>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {perProvider.map(row => {
                                const value = statsView === 'ALL' ? null
                                    : statsView === 'TOTAL' ? row.total
                                    : statsView === 'COMPLETED' ? row.completed
                                    : statsView === 'PENDING' ? row.pending
                                    : statsView === 'CANCELLED' ? row.cancelled
                                    : row.missed;
                                return (
                                    <div key={row.serviceId} className="border border-gray-100 rounded-xl p-4 bg-white shadow-sm">
                                        <div className="text-xs uppercase tracking-wider text-gray-400 font-bold">
                                            {row.providerName}
                                        </div>
                                        <div className="text-sm text-gray-600 mt-1">{row.serviceName}</div>
                                        <div className="text-xs text-gray-400 mt-1">{row.subCity} • {row.woreda}</div>
                                        {value !== null ? (
                                            <div className="mt-3 text-3xl font-extrabold text-gray-900">{value}</div>
                                        ) : (
                                            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                                                <div className="rounded-lg bg-gray-50 p-2">
                                                    <div className="text-gray-400">{t('adminDashboard.total')}</div>
                                                    <div className="text-lg font-bold text-gray-900">{row.total}</div>
                                                </div>
                                                <div className="rounded-lg bg-gray-50 p-2">
                                                    <div className="text-gray-400">{t('adminDashboard.completed')}</div>
                                                    <div className="text-lg font-bold text-gray-900">{row.completed}</div>
                                                </div>
                                                <div className="rounded-lg bg-gray-50 p-2">
                                                    <div className="text-gray-400">{t('adminDashboard.pending')}</div>
                                                    <div className="text-lg font-bold text-gray-900">{row.pending}</div>
                                                </div>
                                                <div className="rounded-lg bg-gray-50 p-2">
                                                    <div className="text-gray-400">{t('adminDashboard.cancelled')}</div>
                                                    <div className="text-lg font-bold text-gray-900">{row.cancelled}</div>
                                                </div>
                                                <div className="rounded-lg bg-gray-50 p-2">
                                                    <div className="text-gray-400">{t('adminDashboard.noShow')}</div>
                                                    <div className="text-lg font-bold text-gray-900">{row.missed}</div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
                    </div>
                )}

                {activeSection === 'PROVIDERS' && (
                    <div className="space-y-6">
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold">{t('adminDashboard.providerApprovals')}</h3>
                        <button
                            type="button"
                            onClick={loadPendingServices}
                            className="text-sm font-semibold text-blue-600 hover:text-blue-700"
                        >
                            {t('adminDashboard.refresh')}
                        </button>
                    </div>
                    {pendingServicesError && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-lg text-sm mb-4">
                            {pendingServicesError}
                        </div>
                    )}
                    {pendingServices.length === 0 ? (
                        <p className="text-sm text-gray-500">{t('adminDashboard.noProviderRequests')}</p>
                    ) : (
                        <div className="space-y-3">
                            {pendingServices.map(service => (
                                <div key={service._id} className="border border-gray-100 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                    <div className="text-sm">
                                        <div className="font-semibold text-base">{service.name}</div>
                                        {service.providerUserId && (
                                            <div className="mt-1">
                                                <div className="font-bold text-gray-900">{service.providerUserId.businessName}</div>
                                                <div className="text-xs text-gray-500">by {service.providerUserId.firstName} {service.providerUserId.fatherName}</div>
                                            </div>
                                        )}
                                        <div className="text-gray-500 text-xs mt-2">
                                            📍 {service.subCity}, {service.woreda} • {service.address} {service.buildingName ? `• ${service.buildingName}` : ''}
                                        </div>
                                        {service.providerUserId && (
                                            <div className="text-gray-400 text-xs mt-1">
                                                {t('adminDashboard.license')}: {service.providerUserId.licenseNumber} • {t('adminDashboard.contact')}: {service.providerUserId.phone}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={() => approveService(service._id)} className="px-3 py-1.5 text-sm font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700">{t('adminDashboard.approve')}</button>
                                        <button onClick={() => setDeclineServiceId(service._id)} className="px-3 py-1.5 text-sm font-bold rounded-lg bg-red-600 text-white hover:bg-red-700">{t('adminDashboard.decline', 'Decline')}</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                    </div>
                )}

                {activeSection === 'SERVICES' && (
                    <div className="space-y-6">
                        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                            <div className="mb-4">
                                <h3 className="text-lg font-semibold mb-4">Service Management</h3>

                                {/* Search and Controls */}
                                <div className="flex flex-col sm:flex-row gap-3">
                                    <input
                                        type="text"
                                        value={serviceSearch}
                                        onChange={(e) => {
                                            setServiceSearch(e.target.value);
                                            setServicePage(1); // Reset to first page on search
                                        }}
                                        placeholder="Search by service name, provider, location..."
                                        className="flex-1 border border-gray-300 rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => loadServices(serviceSearch, 1)}
                                        disabled={serviceLoading}
                                        className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
                                    >
                                        {serviceLoading ? 'Loading...' : 'Search'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setServiceSearch('');
                                            setServicePage(1);
                                            loadServices('', 1);
                                        }}
                                        className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300"
                                    >
                                        Clear
                                    </button>
                                </div>
                            </div>
                            {userActionError && (
                                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium mb-4">
                                    {userActionError}
                                </div>
                            )}
                            {userActionSuccess && (
                                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium mb-4">
                                    {userActionSuccess}
                                </div>
                            )}
                            {services.length === 0 ? (
                                <p className="text-sm text-gray-500">No services found.</p>
                            ) : (
                                <div className="space-y-6">
                                    {(() => {
                                        // Group services by provider
                                        const grouped = services.reduce((acc, service) => {
                                            const providerId = service.providerUserId ? `${service.providerUserId.phone}` : 'no-provider';
                                            if (!acc[providerId]) {
                                                acc[providerId] = {
                                                    provider: service.providerUserId,
                                                    providerName: service.providerName || 'Unknown Provider',
                                                    services: []
                                                };
                                            }
                                            acc[providerId].services.push(service);
                                            return acc;
                                        }, {} as Record<string, { provider: Service['providerUserId']; providerName: string; services: Service[] }>);

                                        return Object.values(grouped).map((group, idx) => (
                                            <div key={group.provider?.phone || idx} className="border-2 border-gray-200 rounded-2xl p-4 bg-gray-50">
                                                {/* Provider Header */}
                                                <div className="mb-4 pb-3 border-b border-gray-300">
                                                    <div className="flex items-start justify-between">
                                                        <div>
                                                            <div className="font-bold text-lg text-gray-900">{group.providerName}</div>
                                                            {group.provider && (
                                                                <div className="text-sm text-gray-600 mt-1">
                                                                    {group.provider.firstName} {group.provider.fatherName} • {group.provider.phone}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="text-sm font-semibold text-gray-500">
                                                            {group.services.length} {group.services.length === 1 ? 'service' : 'services'}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Services List */}
                                                <div className="space-y-3">
                                                    {group.services.map(service => (
                                                        <div key={service._id} className="border border-gray-200 bg-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                                            <div className="text-sm flex-1">
                                                                <div className="font-semibold text-base">{service.name}</div>
                                                                <div className="text-gray-500 text-xs mt-2">
                                                                    📍 {service.subCity}, {service.woreda}
                                                                    {service.address && ` • ${service.address}`}
                                                                    {service.buildingName && ` • ${service.buildingName}`}
                                                                </div>
                                                                <div className="mt-2">
                                                                    <span className={`inline-block px-2 py-1 rounded text-xs font-bold ${
                                                                        service.status === 'ACTIVE'
                                                                            ? 'bg-emerald-100 text-emerald-700'
                                                                            : service.status === 'PENDING'
                                                                            ? 'bg-amber-100 text-amber-700'
                                                                            : 'bg-red-100 text-red-700'
                                                                    }`}>
                                                                        {service.status === 'ACTIVE' ? '✓ Active' : service.status === 'PENDING' ? '⏳ Pending' : '🔒 Frozen'}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            <div className="flex gap-2">
                                                                {service.status === 'ACTIVE' && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => toggleServiceFreeze(service._id, service.status || 'ACTIVE')}
                                                                        className="px-3 py-1.5 text-sm font-bold rounded-lg bg-red-600 text-white hover:bg-red-700"
                                                                    >
                                                                        Freeze
                                                                    </button>
                                                                )}
                                                                {service.status === 'DECLINED' && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => toggleServiceFreeze(service._id, service.status || 'DECLINED')}
                                                                        className="px-3 py-1.5 text-sm font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                                                    >
                                                                        Unfreeze
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ));
                                    })()}

                                    {/* Pagination Controls */}
                                    {serviceTotalPages > 1 && (
                                        <div className="flex items-center justify-center gap-2 mt-6 pt-4 border-t border-gray-200">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const newPage = servicePage - 1;
                                                    setServicePage(newPage);
                                                    loadServices(serviceSearch, newPage);
                                                }}
                                                disabled={servicePage === 1 || serviceLoading}
                                                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                                            >
                                                Previous
                                            </button>

                                            <div className="flex items-center gap-2">
                                                {Array.from({ length: Math.min(5, serviceTotalPages) }, (_, i) => {
                                                    // Show pages around current page
                                                    let pageNum;
                                                    if (serviceTotalPages <= 5) {
                                                        pageNum = i + 1;
                                                    } else if (servicePage <= 3) {
                                                        pageNum = i + 1;
                                                    } else if (servicePage >= serviceTotalPages - 2) {
                                                        pageNum = serviceTotalPages - 4 + i;
                                                    } else {
                                                        pageNum = servicePage - 2 + i;
                                                    }

                                                    return (
                                                        <button
                                                            key={pageNum}
                                                            type="button"
                                                            onClick={() => {
                                                                setServicePage(pageNum);
                                                                loadServices(serviceSearch, pageNum);
                                                            }}
                                                            disabled={serviceLoading}
                                                            className={`px-3 py-2 rounded-lg font-semibold ${
                                                                servicePage === pageNum
                                                                    ? 'bg-emerald-600 text-white'
                                                                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                                                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                                                        >
                                                            {pageNum}
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const newPage = servicePage + 1;
                                                    setServicePage(newPage);
                                                    loadServices(serviceSearch, newPage);
                                                }}
                                                disabled={servicePage === serviceTotalPages || serviceLoading}
                                                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                                            >
                                                Next
                                            </button>

                                            <span className="ml-4 text-sm text-gray-600">
                                                Page {servicePage} of {serviceTotalPages}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeSection === 'PAYOUTS' && (
                    <div className="space-y-6">
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                    <h3 className="text-lg font-semibold">{t('adminDashboard.providerPayouts')}</h3>
                    <div className="flex flex-col sm:flex-row gap-3">
                        <input
                            type="month"
                            value={period}
                            onChange={e => setPeriod(e.target.value)}
                            className="border border-gray-200 rounded-lg p-2"
                        />
                        <button onClick={loadPayouts} className="px-4 py-2 bg-blue-600 text-white rounded-lg font-bold">{t('adminDashboard.load')}</button>
                    </div>
                    {payouts.length === 0 ? (
                        <p className="text-sm text-gray-500">{t('adminDashboard.noPayouts')}</p>
                    ) : (
                        <div className="space-y-3">
                            {payouts.map(p => (
                                <div key={p.serviceId} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-gray-100 rounded-xl p-3">
                                    <div className="text-sm">
                                        <div className="font-semibold">{p.serviceName} • {p.providerName}</div>
                                        <div className="text-gray-500">{p.subCity} {p.woreda} • {t('adminDashboard.count')}: {p.appointmentCount}</div>
                                        <div className="text-gray-500 text-xs">
                                            {p.payoutMethod === 'BANK' && (
                                                <>
                                                    {t('adminDashboard.payoutBank')}: {p.payoutAccountName || t('common.dash')} • {p.payoutAccountNumber || t('common.dash')}
                                                </>
                                            )}
                                            {p.payoutMethod === 'MOBILE' && (
                                                <>
                                                    {t('adminDashboard.payoutMobile')}: {p.payoutMobileName || t('common.dash')} • {p.payoutMobilePhone || t('common.dash')}
                                                </>
                                            )}
                                            {!p.payoutMethod && (
                                                <>
                                                    {t('adminDashboard.payoutMissing')}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="font-semibold">{p.amount} birr</div>
                                        <button onClick={() => loadPayoutItems(p.serviceId)} className="px-3 py-1.5 text-sm font-bold rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300">{t('adminDashboard.viewItems')}</button>
                                        <button onClick={() => markPayoutPaid(p.serviceId)} className="px-3 py-1.5 text-sm font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700">{t('adminDashboard.markPaid')}</button>
                                    </div>
                                    {payoutItemsServiceId === p.serviceId && payoutItems.length > 0 && (
                                        <div className="w-full bg-gray-50 rounded-lg p-3 text-xs text-gray-600">
                                            <div className="font-semibold mb-2">{t('adminDashboard.payoutItems')}</div>
                                            <div className="space-y-2">
                                                {payoutItems.map(item => (
                                                    <div key={item._id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border border-gray-100 rounded-md p-2 bg-white">
                                                        <div>
                                                            <div className="font-semibold">
                                                                {item.serviceId?.name || t('common.dash')} • {item.penaltyType ? t(`adminDashboard.penaltyType.${item.penaltyType}`) : t('common.dash')}
                                                            </div>
                                                            <div className="text-gray-500">
                                                                {formatEthiopianDateTime(item.appointmentDate, i18n.language as 'en' | 'am')}
                                                            </div>
                                                        </div>
                                                        <div className="text-right">
                                                            <div>{t('adminDashboard.providerShare')}: {item.providerShare}</div>
                                                            <div>{t('adminDashboard.platformShare')}: {item.platformShare}</div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                    </div>
                )}

                {activeSection === 'SUBSCRIPTIONS' && (
                    <div className="space-y-6">
                        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                            <h3 className="text-lg font-semibold">{t('adminDashboard.providerSubscriptions')}</h3>
                            <div className="grid sm:grid-cols-3 gap-3">
                                <div className="relative">
                                    <select value={subscriptionServiceId} onChange={e => setSubscriptionServiceId(e.target.value)} className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-2.5 pr-10 text-sm font-semibold text-gray-800 shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100">
                                        <option value="">{t('adminDashboard.selectService')}</option>
                                        {services.map(s => (
                                            <option key={s._id} value={s._id}>{s.name} ({s.subCity || s.subcity} {s.woreda})</option>
                                        ))}
                                    </select>
                                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                        </svg>
                                    </span>
                                </div>
                                <input type="month" value={subscriptionPeriod} onChange={e => setSubscriptionPeriod(e.target.value)} className="border border-gray-200 rounded-lg p-2" />
                                <input type="number" value={subscriptionAmount} onChange={e => setSubscriptionAmount(e.target.value)} className="border border-gray-200 rounded-lg p-2" placeholder={t('adminDashboard.amount')} />
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <button onClick={createInvoice} className="px-4 py-2 bg-blue-600 text-white rounded-lg font-bold">{t('adminDashboard.createInvoice')}</button>
                                <button
                                    onClick={generateMonthlyInvoices}
                                    disabled={!subscriptionPeriod || subscriptionPeriod !== new Date().toISOString().slice(0, 7)}
                                    className={`px-4 py-2 rounded-lg font-bold border ${
                                        subscriptionPeriod && subscriptionPeriod === new Date().toISOString().slice(0, 7)
                                            ? 'bg-gray-100 text-gray-700 border-gray-200 hover:bg-gray-50'
                                            : 'bg-gray-50 text-gray-400 border-gray-100 cursor-not-allowed'
                                    }`}
                                >
                                    Generate Monthly Invoices
                                </button>
                            </div>
                            {subscriptions.length === 0 ? (
                                <p className="text-sm text-gray-500">{t('adminDashboard.noInvoices')}</p>
                            ) : (
                                <div className="space-y-3">
                                    {subscriptions.filter(inv => (inv.status === 'PENDING' || inv.status === 'DECLINED') && !inv.freeTrial).map(inv => (
                                        <div key={inv._id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-gray-100 rounded-xl p-3">
                                    <div className="text-sm">
                                        <div className="font-semibold">{inv.serviceId?.name} • {inv.period}</div>
                                        <div className="text-gray-500">
                                            {inv.serviceId?.providerName ? `${inv.serviceId.providerName} • ` : ''}
                                            {t('adminDashboard.amount')}: {inv.amount} • {t('adminDashboard.status')}: {inv.status}
                                        </div>
                                        {inv.declineReason && (
                                            <div className="text-xs text-red-600 mt-1">Declined: {inv.declineReason}</div>
                                        )}
                                        {inv.txId && (
                                            <div className="text-xs text-gray-500 mt-1">Chapa Tx: {inv.txId}</div>
                                        )}
                                        {inv.paymentSubmittedAt && (
                                            <div className="text-xs text-gray-500">Submitted: {formatEthiopianDateTime(inv.paymentSubmittedAt, i18n.language as 'en' | 'am')}</div>
                                        )}
                                    </div>
                                    {(inv.status === 'PENDING' || inv.status === 'DECLINED') && (
                                        <div className="text-xs text-amber-600 font-medium">
                                            {t('adminDashboard.subscriptionAwaitingPayment')}
                                        </div>
                                    )}
                                    <button
                                        onClick={() => openInvoicePrintWindow({
                                            invoiceNo: inv._id,
                                            issuedAt: inv.createdAt ? formatEthiopianDateTime(inv.createdAt, i18n.language as 'en' | 'am') : formatEthiopianDateTime(new Date().toISOString(), i18n.language as 'en' | 'am'),
                                            period: inv.period,
                                            amount: inv.amount,
                                            status: inv.status,
                                            serviceName: inv.serviceId?.name,
                                            providerName: inv.serviceId?.providerName,
                                            subCity: inv.serviceId?.subCity || inv.serviceId?.subcity,
                                            woreda: inv.serviceId?.woreda,
                                            txId: inv.txId,
                                            paymentMethod: inv.paymentMethod || 'TELEBIRR',
                                            payToName: telebirrName,
                                            payToPhone: telebirrPhone,
                                            currencyLabel
                                        })}
                                        className="px-3 py-1.5 text-sm font-bold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
                                    >
                                        Print Invoice
                                    </button>
                                </div>
                            ))}
                            {subscriptions.some(inv => inv.status === 'PAID' || inv.freeTrial) && (
                                <div className="pt-4">
                                    <div className="text-xs uppercase tracking-wider text-gray-400 mb-2">Archived</div>
                                    <div className="space-y-3">
                                        {subscriptions.filter(inv => inv.status === 'PAID' || inv.freeTrial).map(inv => (
                                            <div key={inv._id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-gray-100 rounded-xl p-3 bg-gray-50">
                                                <div className="text-sm">
                                                    <div className="font-semibold">{inv.serviceId?.name} • {inv.period}</div>
                                                    <div className="text-gray-500">
                                                        {inv.serviceId?.providerName ? `${inv.serviceId.providerName} • ` : ''}
                                                        {t('adminDashboard.amount')}: {inv.amount} • {t('adminDashboard.status')}: {inv.status}
                                                        {inv.freeTrial ? ' • Trial' : ''}
                                                    </div>
                                                    {inv.txId && (
                                                        <div className="text-xs text-gray-500 mt-1">Chapa Tx: {inv.txId}</div>
                                                    )}
                                                </div>
                                                <button
                                                    onClick={() => openInvoicePrintWindow({
                                                        invoiceNo: inv._id,
                                                        issuedAt: inv.createdAt ? formatEthiopianDateTime(inv.createdAt, i18n.language as 'en' | 'am') : formatEthiopianDateTime(new Date().toISOString(), i18n.language as 'en' | 'am'),
                                                        period: inv.period,
                                                        amount: inv.amount,
                                                        status: inv.status,
                                                        serviceName: inv.serviceId?.name,
                                                        providerName: inv.serviceId?.providerName,
                                                        subCity: inv.serviceId?.subCity || inv.serviceId?.subcity,
                                                        woreda: inv.serviceId?.woreda,
                                                        txId: inv.txId,
                                                        paymentMethod: inv.paymentMethod || 'TELEBIRR',
                                                        payToName: telebirrName,
                                                        payToPhone: telebirrPhone,
                                                        currencyLabel
                                                    })}
                                                    className="px-3 py-1.5 text-sm font-bold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
                                                >
                                                    Print Invoice
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        )}

        {activeSection === 'PLATFORM' && (
            <div className="space-y-6">
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                    <h3 className="text-lg font-semibold">{t('adminDashboard.platformEarnings')}</h3>
                    <p className="text-sm text-gray-500">
                        This is the monthly total after Booking Fee and Penalty approvals. Pending requests are not included.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3">
                        <input type="month" value={platformPeriod} onChange={e => setPlatformPeriod(e.target.value)} className="border border-gray-200 rounded-lg p-2" />
                        <button onClick={loadPlatformEarnings} className="px-4 py-2 bg-blue-600 text-white rounded-lg font-bold">{t('adminDashboard.load')}</button>
                    </div>
                    {platformEarnings ? (
                        <div className="space-y-2 text-sm">
                            <div>{t('adminDashboard.bookingFees')}: <span className="font-semibold">{platformEarnings.bookingFees}</span></div>
                            <div>{t('adminDashboard.noShowShare')}: <span className="font-semibold">{platformEarnings.noShowPlatform}</span></div>
                            <div>{t('adminDashboard.total')}: <span className="font-semibold">{platformEarnings.total}</span></div>
                            {typeof platformEarnings.count === 'number' && (
                                <div>Appointments: <span className="font-semibold">{platformEarnings.count}</span></div>
                            )}
                            <button
                                onClick={markPlatformWithdrawn}
                                disabled={platformEarnings.total <= 0}
                                className={`mt-2 px-4 py-2 rounded-lg font-bold ${
                                    platformEarnings.total > 0 ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                }`}
                            >
                                Withdraw (mark paid)
                            </button>
                        </div>
                    ) : (
                        <p className="text-sm text-gray-500">{t('adminDashboard.noEarnings')}</p>
                    )}
                </div>
            </div>
        )}

        {activeSection === 'USERS' && (
            <div className="space-y-6">
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                        <h3 className="text-lg font-semibold">User Management</h3>
                        <div className="grid gap-3 sm:grid-cols-3">
                            <input
                                type="text"
                                value={userQuery}
                                onChange={e => setUserQuery(e.target.value)}
                                placeholder="Search name or phone"
                                className="border border-gray-200 rounded-lg p-2"
                            />
                            <select
                                value={userRoleFilter}
                                onChange={e => setUserRoleFilter(e.target.value)}
                                className="border border-gray-200 rounded-lg p-2"
                            >
                                <option value="">All roles</option>
                                <option value="ADMIN">Admin</option>
                                <option value="PROVIDER">Provider</option>
                                <option value="STAFF">Staff</option>
                                <option value="CUSTOMER">Customer</option>
                            </select>
                            <select
                                value={userStatusFilter}
                                onChange={e => setUserStatusFilter(e.target.value)}
                                className="border border-gray-200 rounded-lg p-2"
                            >
                                <option value="">All statuses</option>
                                <option value="ACTIVE">Active</option>
                                <option value="DEACTIVATED">Deactivated</option>
                                <option value="FROZEN">Frozen/Declined</option>
                            </select>
                        </div>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={loadUsers}
                                className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold"
                            >
                                Load
                            </button>
                        </div>
                        {userActionError && (
                            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                                {userActionError}
                            </div>
                        )}
                        {userActionSuccess && (
                            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium">
                                {userActionSuccess}
                            </div>
                        )}
                        {users.length === 0 ? (
                            <p className="text-sm text-gray-500">No users found.</p>
                        ) : (
                            <div className="space-y-2 text-sm">
                                {users.map(user => (
                                    <div key={user._id} className="border border-gray-100 rounded-xl p-3">
                                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                            <div>
                                                {user.businessName && user.role === 'PROVIDER' ? (
                                                    <>
                                                        <div className="font-bold text-gray-900">{user.businessName}</div>
                                                        <div className="text-xs text-gray-500">by {user.firstName} {user.fatherName}</div>
                                                    </>
                                                ) : (
                                                    <div className="font-semibold text-gray-900">
                                                        {user.firstName} {user.fatherName}
                                                    </div>
                                                )}
                                                <div className="text-gray-500 text-xs mt-1">{user.phone} • {user.role}</div>
                                                <div className="text-xs text-gray-400">
                                                    {user.isActive === false ? 'Deactivated' : 'Active'}
                                                    {user.isFrozen ? ` • Frozen` : ''}
                                                    {['STAFF', 'ADMIN', 'PROVIDER'].includes(user.role) && (
                                                        <span className={user.twoFactorEnabled ? 'text-emerald-600 font-semibold' : 'text-amber-600'}>
                                                            {' • '}
                                                            {user.twoFactorEnabled ? '🔐 2FA Enabled' : '⚠️ 2FA Not Set'}
                                                        </span>
                                                    )}
                                                </div>
                                                {user.isFrozen && user.frozenReason && (
                                                    <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2 py-1 mt-1">
                                                        <strong>Reason:</strong> {user.frozenReason}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                {user.isActive === false ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => updateUserStatus(user._id, 'ACTIVATE')}
                                                        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                                    >
                                                        Activate
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => updateUserStatus(user._id, 'DEACTIVATE')}
                                                        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-600 text-white hover:bg-amber-700"
                                                    >
                                                        Deactivate
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => updateUserStatus(user._id, 'DELETE', user.role)}
                                                    className="px-3 py-1.5 text-xs font-bold rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                                                >
                                                    Delete
                                                </button>
                                                {['STAFF', 'ADMIN', 'PROVIDER'].includes(user.role) && user.twoFactorEnabled && (
                                                    <button
                                                        type="button"
                                                        onClick={() => reset2FA(user._id, `${user.firstName} ${user.fatherName}`)}
                                                        className="px-3 py-1.5 text-xs font-bold rounded-lg border border-purple-200 text-purple-600 hover:bg-purple-50"
                                                        title="Reset Two-Factor Authentication"
                                                    >
                                                        🔐 Reset 2FA
                                                    </button>
                                                )}
                                                {user.role === 'PROVIDER' && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => remindProviderInvoices(user._id)}
                                                            className="px-3 py-1.5 text-xs font-bold rounded-lg border border-blue-200 text-blue-600 hover:bg-blue-50"
                                                        >
                                                            Remind invoices
                                                        </button>
                                                        {user.isFrozen ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => setProviderFreeze(user._id, 'UNFREEZE')}
                                                                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                                            >
                                                                Unfreeze
                                                            </button>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={() => setProviderFreeze(user._id, 'FREEZE')}
                                                                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-red-600 text-white hover:bg-red-700"
                                                            >
                                                                Freeze
                                                            </button>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {activeSection === 'SECURITY' && (
                <div className="space-y-6">
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {[
                                { role: 'CUSTOMER', label: 'Customers', icon: '👥', color: 'bg-blue-100 border-blue-200 text-blue-700' },
                                { role: 'PROVIDER', label: 'Providers', icon: '🏢', color: 'bg-purple-100 border-purple-200 text-purple-700' },
                                { role: 'STAFF', label: 'Staff', icon: '👨‍💼', color: 'bg-teal-100 border-teal-200 text-teal-700' },
                                { role: 'ADMIN', label: 'Admins', icon: '👑', color: 'bg-red-100 border-red-200 text-red-700' }
                            ].map(({ role, label, icon, color }) => {
                                const count = securityEvents.filter(e => e.userId?.role === role).length;
                                const failures = securityEvents.filter(e =>
                                    e.userId?.role === role &&
                                    (e.type.includes('FAILED') || e.type.includes('RATE_LIMIT') || e.type.includes('UNAUTHORIZED'))
                                ).length;
                                return (
                                    <button
                                        key={role}
                                        type="button"
                                        onClick={() => setSecurityEventRoleFilter(securityEventRoleFilter === role ? '' : role)}
                                        className={`border-2 rounded-xl p-3 transition-all ${
                                            securityEventRoleFilter === role
                                                ? `${color} shadow-md`
                                                : 'bg-white border-gray-100 hover:border-gray-200'
                                        }`}
                                    >
                                        <div className="text-2xl mb-1">{icon}</div>
                                        <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{label}</div>
                                        <div className="text-2xl font-extrabold mt-1">{count}</div>
                                        {failures > 0 && (
                                            <div className="text-xs text-red-600 font-bold mt-1">{failures} issues</div>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                            <div className="flex flex-col gap-4">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-lg font-semibold">Security Events</h3>
                                    <button
                                        type="button"
                                        onClick={loadSecurityEvents}
                                        className="px-3 py-1.5 text-xs font-bold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
                                    >
                                        Refresh
                                    </button>
                                </div>
                            <div className="flex flex-col sm:flex-row gap-2">
                                <select
                                    value={securityEventTypeFilter}
                                    onChange={e => setSecurityEventTypeFilter(e.target.value)}
                                    className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
                                >
                                    <option value="">All Event Types</option>
                                    <option value="LOGIN_FAILED">Login Failed</option>
                                    <option value="LOGIN_RATE_LIMIT">Login Rate Limit</option>
                                    <option value="API_RATE_LIMIT">API Rate Limit</option>
                                </select>
                                <select
                                    value={securityEventRoleFilter}
                                    onChange={e => setSecurityEventRoleFilter(e.target.value)}
                                    className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
                                >
                                    <option value="">All User Types</option>
                                    <option value="CUSTOMER">Customer</option>
                                    <option value="PROVIDER">Provider</option>
                                    <option value="STAFF">Staff</option>
                                    <option value="ADMIN">Admin</option>
                                </select>
                            </div>
                        </div>
                        {securityEvents
                            .filter(e => !securityEventTypeFilter || e.type === securityEventTypeFilter)
                            .filter(e => !securityEventRoleFilter || e.userId?.role === securityEventRoleFilter)
                            .length === 0 ? (
                            <div className="text-center py-12">
                                <svg className="mx-auto h-12 w-12 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                </svg>
                                <p className="mt-4 text-sm text-gray-500">No security events found.</p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {securityEvents
                                    .filter(e => !securityEventTypeFilter || e.type === securityEventTypeFilter)
                                    .filter(e => !securityEventRoleFilter || e.userId?.role === securityEventRoleFilter)
                                    .map(event => {
                                        const isRateLimit = event.type.includes('RATE_LIMIT');
                                        const isFailed = event.type.includes('FAILED') || event.type.includes('UNAUTHORIZED');
                                        const isSuccess = event.type.includes('SUCCESS');

                                        let bgColor = 'bg-white';
                                        let borderColor = 'border-gray-100';
                                        let iconColor = 'text-gray-400';
                                        let badgeColor = 'bg-gray-100 text-gray-600';

                                        if (isRateLimit) {
                                            bgColor = 'bg-red-50';
                                            borderColor = 'border-red-200';
                                            iconColor = 'text-red-500';
                                            badgeColor = 'bg-red-100 text-red-700';
                                        } else if (isFailed) {
                                            bgColor = 'bg-amber-50';
                                            borderColor = 'border-amber-200';
                                            iconColor = 'text-amber-500';
                                            badgeColor = 'bg-amber-100 text-amber-700';
                                        } else if (isSuccess) {
                                            bgColor = 'bg-emerald-50';
                                            borderColor = 'border-emerald-200';
                                            iconColor = 'text-emerald-500';
                                            badgeColor = 'bg-emerald-100 text-emerald-700';
                                        }

                                        // Role-specific colors
                                        const userRole = event.userId?.role;
                                        let roleBadgeColor = 'bg-gray-100 text-gray-700';
                                        let roleIcon = '👤';

                                        if (userRole === 'CUSTOMER') {
                                            roleBadgeColor = 'bg-blue-600 text-white';
                                            roleIcon = '👥';
                                        } else if (userRole === 'PROVIDER') {
                                            roleBadgeColor = 'bg-purple-600 text-white';
                                            roleIcon = '🏢';
                                        } else if (userRole === 'STAFF') {
                                            roleBadgeColor = 'bg-teal-600 text-white';
                                            roleIcon = '👨‍💼';
                                        } else if (userRole === 'ADMIN') {
                                            roleBadgeColor = 'bg-red-600 text-white';
                                            roleIcon = '👑';
                                        }

                                        return (
                                            <div key={event._id} className={`border ${borderColor} ${bgColor} rounded-xl p-4 transition-all hover:shadow-sm`}>
                                                <div className="flex items-start gap-3">
                                                    <div className={`flex-shrink-0 mt-0.5 ${iconColor}`}>
                                                        {isRateLimit ? (
                                                            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                            </svg>
                                                        ) : isFailed ? (
                                                            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                            </svg>
                                                        ) : isSuccess ? (
                                                            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                            </svg>
                                                        ) : (
                                                            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                            </svg>
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex flex-wrap items-center gap-2 mb-2">
                                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${badgeColor}`}>
                                                                {event.type.replace(/_/g, ' ')}
                                                            </span>
                                                            {event.userId && (
                                                                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${roleBadgeColor} shadow-sm`}>
                                                                    <span>{roleIcon}</span>
                                                                    <span>{event.userId.role}</span>
                                                                </span>
                                                            )}
                                                            {event.ip && (
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono bg-gray-100 text-gray-600">
                                                                    {event.ip}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-sm text-gray-700 mb-2">
                                                            {event.message || 'Security event logged'}
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                                                            {event.userId && (
                                                                <div className="flex items-center gap-1.5">
                                                                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                                    </svg>
                                                                    <span className="font-semibold text-gray-700">
                                                                        {event.userId.firstName} {event.userId.fatherName}
                                                                    </span>
                                                                    <span className="text-gray-400">•</span>
                                                                    <span className="font-medium">{event.userId.phone}</span>
                                                                </div>
                                                            )}
                                                            {event.createdAt && (
                                                                <div className="flex items-center gap-1">
                                                                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                                    </svg>
                                                                    <span>{formatEthiopianDateTime(event.createdAt, i18n.language as 'en' | 'am')}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        )}

        {activeSection === 'MONEY' && (
            <div className="space-y-6">
                <AdminMoneyMonitoring />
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
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                    <h3 className="text-lg font-semibold mb-4">Customer Disputes</h3>
                    <p className="text-sm text-gray-600 mb-4">
                        Review and resolve customer complaints about missed services. Choose to reschedule for free or issue a full refund.
                    </p>

                    {disputeError && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm">{disputeError}</div>
                    )}
                    {disputeSuccess && (
                        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-xl mb-4 text-sm">{disputeSuccess}</div>
                    )}

                    <div className="flex items-center gap-3 mb-4">
                        <select
                            value={disputeStatusFilter}
                            onChange={(e) => setDisputeStatusFilter(e.target.value)}
                            className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        >
                            <option value="">All Statuses</option>
                            <option value="PENDING">Pending</option>
                            <option value="APPROVED_REFUND">Approved - Refund</option>
                            <option value="REJECTED">Rejected</option>
                        </select>
                        <button
                            onClick={loadDisputes}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold"
                        >
                            Refresh
                        </button>
                    </div>

                    {disputes.length === 0 ? (
                        <p className="text-sm text-gray-500 text-center py-8">No disputes found</p>
                    ) : (
                        <div className="space-y-4">
                            {disputes.map(dispute => (
                                <div
                                    key={dispute._id}
                                    className={`border-2 rounded-xl p-4 ${
                                        dispute.status === 'PENDING' ? 'border-orange-300 bg-orange-50' :
                                        dispute.status === 'APPROVED_REFUND' ? 'border-blue-300 bg-blue-50' :
                                        'border-gray-300 bg-gray-50'
                                    }`}
                                >
                                    <div className="grid md:grid-cols-3 gap-4">
                                        <div>
                                            <div className="text-xs text-gray-500 uppercase font-bold mb-1">Customer</div>
                                            <div className="font-semibold text-gray-900">
                                                {dispute.userId.firstName} {dispute.userId.fatherName} {dispute.userId.grandfatherName}
                                            </div>
                                            <div className="text-xs text-gray-600">{dispute.userId.phone}</div>
                                            {dispute.userId.email && (
                                                <div className="text-xs text-gray-600">{dispute.userId.email}</div>
                                            )}
                                        </div>

                                        <div>
                                            <div className="text-xs text-gray-500 uppercase font-bold mb-1">Appointment</div>
                                            <div className="font-semibold text-blue-600">
                                                Window #{dispute.appointmentId.queueNumber}
                                            </div>
                                            <div className="text-xs text-gray-600">
                                                {dispute.appointmentId.serviceId?.name}
                                            </div>
                                            <div className="text-xs text-gray-600">
                                                {formatEthiopianDateTime(dispute.appointmentId.appointmentDate, i18n.language as 'en' | 'am')}
                                            </div>
                                        </div>

                                        <div>
                                            <div className="text-xs text-gray-500 uppercase font-bold mb-1">Status</div>
                                            <div className={`inline-flex px-2 py-1 rounded-full text-xs font-bold ${
                                                dispute.status === 'PENDING' ? 'bg-orange-100 text-orange-700' :
                                                dispute.status === 'APPROVED_REFUND' ? 'bg-blue-100 text-blue-700' :
                                                'bg-gray-200 text-gray-700'
                                            }`}>
                                                {dispute.status}
                                            </div>
                                            <div className="text-xs text-gray-500 mt-2">
                                                Submitted: {formatEthiopianDateTime(dispute.createdAt, i18n.language as 'en' | 'am')}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-3 border-t border-gray-200 pt-3">
                                        <div className="text-xs text-gray-500 uppercase font-bold mb-1">Customer's Complaint</div>
                                        <div className="text-sm text-gray-800 bg-white rounded p-2 border border-gray-200">
                                            {dispute.reason}
                                        </div>
                                    </div>

                                    {dispute.resolution && (
                                        <div className="mt-3 border-t border-gray-200 pt-3">
                                            <div className="text-xs text-gray-500 uppercase font-bold mb-1">Admin Resolution</div>
                                            <div className="text-sm text-gray-800 bg-white rounded p-2 border border-gray-200">
                                                {dispute.resolution}
                                            </div>
                                            {dispute.resolvedAt && (
                                                <div className="text-xs text-gray-500 mt-1">
                                                    Resolved: {formatEthiopianDateTime(dispute.resolvedAt, i18n.language as 'en' | 'am')}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {dispute.status === 'PENDING' && (
                                        <div className="mt-4 flex gap-2">
                                            <button
                                                onClick={() => {
                                                    setSelectedDispute(dispute);
                                                    setDisputeError('');
                                                    setDisputeSuccess('');
                                                }}
                                                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold"
                                            >
                                                Resolve
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Pagination */}
                    {disputeTotalPages > 1 && (
                        <div className="mt-6 flex items-center justify-between border-t border-gray-200 pt-4">
                            <div className="text-sm text-gray-600">
                                Showing {disputes.length > 0 ? ((disputePage - 1) * 10 + 1) : 0} to {Math.min(disputePage * 10, disputeTotal)} of {disputeTotal} disputes
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setDisputePage(prev => Math.max(1, prev - 1))}
                                    disabled={disputePage === 1}
                                    className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                                        disputePage === 1
                                            ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                            : 'bg-blue-600 hover:bg-blue-700 text-white'
                                    }`}
                                >
                                    Previous
                                </button>
                                <span className="px-4 py-2 text-sm font-semibold text-gray-700">
                                    Page {disputePage} of {disputeTotalPages}
                                </span>
                                <button
                                    onClick={() => setDisputePage(prev => Math.min(disputeTotalPages, prev + 1))}
                                    disabled={disputePage === disputeTotalPages}
                                    className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                                        disputePage === disputeTotalPages
                                            ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                            : 'bg-blue-600 hover:bg-blue-700 text-white'
                                    }`}
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Resolution Modal */}
                    {selectedDispute && (
                        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                            <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
                                <h3 className="text-xl font-bold mb-4">Resolve Dispute</h3>

                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                                    <div className="text-sm font-semibold text-blue-900 mb-2">
                                        Customer: {selectedDispute.userId.firstName} {selectedDispute.userId.fatherName}
                                    </div>
                                    <div className="text-xs text-blue-800">
                                        Window #{selectedDispute.appointmentId.queueNumber} • {selectedDispute.appointmentId.serviceId?.name}
                                    </div>
                                    <div className="text-xs text-blue-700 mt-2">
                                        <strong>Their complaint:</strong> {selectedDispute.reason}
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                                            Resolution Notes (required)
                                        </label>
                                        <textarea
                                            value={resolutionNote}
                                            onChange={(e) => setResolutionNote(e.target.value)}
                                            placeholder="Explain your decision to the customer..."
                                            className="w-full border border-gray-300 rounded-lg p-3 text-sm h-24"
                                            maxLength={500}
                                        />
                                    </div>

                                    <div className="border-t border-gray-200 pt-4">
                                        <div className="text-sm font-semibold text-gray-700 mb-3">Choose Resolution:</div>

                                        <div className="space-y-3">
                                            <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
                                                <div className="font-semibold text-blue-900 mb-2">Option 1: Full Refund (15br)</div>
                                                <div className="text-xs text-blue-800 mb-3">
                                                    • Customer gets full 15br refund via Chapa<br />
                                                    • Any no-show debt (25br) is forgiven<br />
                                                    • Customer can rebook themselves when ready
                                                </div>
                                                <button
                                                    onClick={resolveWithRefund}
                                                    disabled={!resolutionNote.trim()}
                                                    className={`w-full py-2 rounded-lg text-sm font-semibold ${
                                                        resolutionNote.trim()
                                                            ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                                            : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                                    }`}
                                                >
                                                    Approve Refund
                                                </button>
                                            </div>

                                            <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4">
                                                <div className="font-semibold text-red-900 mb-2">Option 2: Reject</div>
                                                <div className="text-xs text-red-800 mb-3">
                                                    • No refund<br />
                                                    • Debt remains (if applicable)<br />
                                                    • Use only if complaint is invalid
                                                </div>
                                                <button
                                                    onClick={rejectDispute}
                                                    disabled={!resolutionNote.trim()}
                                                    className={`w-full py-2 rounded-lg text-sm font-semibold ${
                                                        resolutionNote.trim()
                                                            ? 'bg-red-600 hover:bg-red-700 text-white'
                                                            : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                                    }`}
                                                >
                                                    Reject Dispute
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="border-t border-gray-200 pt-4">
                                        <button
                                            onClick={() => {
                                                setSelectedDispute(null);
                                                setResolutionNote('');
                                            }}
                                            className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 py-2 rounded-lg text-sm font-semibold"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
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
