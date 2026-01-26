import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../api/axios';
import axios from 'axios';
import Layout from '../components/Layout';
import { useTranslation } from 'react-i18next';
import { openInvoicePrintWindow } from '../utils/printInvoice';
import Modal from '../components/Modal';
import AdminMoneyMonitoring from './AdminMoneyMonitoring';

interface StatsTotals { total: number; completed: number; pending: number; cancelled: number; missed: number; }
interface TopUpRequest {
    _id: string;
    userId: { firstName: string; fatherName: string; phone: string };
    amount: number;
    txId: string;
    status: 'PENDING' | 'APPROVED' | 'DECLINED';
    createdAt: string;
}
interface BookingFeeRequest {
    _id: string;
    userId: { firstName: string; fatherName: string; phone: string };
    appointmentId?: {
        appointmentDate?: string;
        status?: string;
        serviceId?: { name?: string; providerName?: string; subCity?: string; subcity?: string; woreda?: string };
    };
    amount: number;
    status: 'PENDING' | 'APPROVED' | 'DECLINED';
    createdAt: string;
}
interface PenaltyRequest {
    _id: string;
    userId: { firstName: string; fatherName: string; phone: string };
    appointmentId?: {
        appointmentDate?: string;
        status?: string;
        serviceId?: { name?: string; providerName?: string; subCity?: string; subcity?: string; woreda?: string };
    };
    type: 'NO_SHOW' | 'LATE_CANCEL';
    amount: number;
    platformShare: number;
    providerShare: number;
    status: 'PENDING' | 'APPROVED' | 'DECLINED';
    createdAt: string;
}
interface Service {
    _id: string;
    name: string;
    providerName?: string;
    subCity?: string;
    subcity?: string;
    woreda?: string;
    status?: 'PENDING' | 'ACTIVE';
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
    const { t } = useTranslation();
    const telebirrName = import.meta.env.VITE_TELEBIRR_NAME;
    const telebirrPhone = import.meta.env.VITE_TELEBIRR_NUMBER;
    const currencyLabel = import.meta.env.VITE_CURRENCY_LABEL || 'Br';
    const [stats, setStats] = useState<StatsTotals>({ total: 0, completed: 0, pending: 0, cancelled: 0, missed: 0 });
    const [error, setError] = useState('');
    const [topUps, setTopUps] = useState<TopUpRequest[]>([]);
    const [txSearch, setTxSearch] = useState('');
    const [bookingFees, setBookingFees] = useState<BookingFeeRequest[]>([]);
    const [selectedBookingMonth, setSelectedBookingMonth] = useState('');
    const [penalties, setPenalties] = useState<PenaltyRequest[]>([]);
    const [penaltySearch, setPenaltySearch] = useState('');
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
    const [subscriptionTx, setSubscriptionTx] = useState<Record<string, string>>({});
    const [platformPeriod, setPlatformPeriod] = useState('');
    const [platformEarnings, setPlatformEarnings] = useState<PlatformEarnings | null>(null);
    const [filterSubcity, setFilterSubcity] = useState('');
    const [filterWoreda, setFilterWoreda] = useState('');
    const [filterServiceId, setFilterServiceId] = useState('');
    const [perProvider, setPerProvider] = useState<ProviderStats[]>([]);
    const [statsView, setStatsView] = useState<'ALL' | 'TOTAL' | 'COMPLETED' | 'PENDING' | 'CANCELLED' | 'MISSED'>('ALL');
    const [activeSection, setActiveSection] = useState<'OVERVIEW' | 'REQUESTS' | 'PROVIDERS' | 'PAYOUTS' | 'SUBSCRIPTIONS' | 'PLATFORM' | 'MONEY' | 'USERS' | 'SECURITY' | 'AUDIT'>('OVERVIEW');
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [userQuery, setUserQuery] = useState('');
    const [userRoleFilter, setUserRoleFilter] = useState('');
    const [userStatusFilter, setUserStatusFilter] = useState('');
    const [userActionError, setUserActionError] = useState('');
    const [userActionSuccess, setUserActionSuccess] = useState('');
    const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
    const [securityEventTypeFilter, setSecurityEventTypeFilter] = useState('');
    const [securityEventRoleFilter, setSecurityEventRoleFilter] = useState('');
    const [promptState, setPromptState] = useState<{
        open: boolean;
        title: string;
        action: 'TOPUP_DECLINE' | 'INVOICE_DECLINE' | null;
        targetId?: string;
        reason: string;
    }>({ open: false, title: '', action: null, reason: '' });

    const loadTopUps = useCallback(() => axiosInstance.get('/wallet/topup-requests?status=PENDING')
        .then(res => {
            const data = Array.isArray(res.data)
                ? res.data
                : (Array.isArray(res.data?.items) ? res.data.items : []);
            setTopUps(data);
        })
        .catch(err => console.error(err)), []);

    const loadBookingFees = useCallback(() => axiosInstance.get('/wallet/booking-fee-requests?status=PENDING')
        .then(res => {
            const data = Array.isArray(res.data)
                ? res.data
                : (Array.isArray(res.data?.items) ? res.data.items : []);
            setBookingFees(data);
        })
        .catch(err => console.error(err)), []);

    const loadPenalties = useCallback(() => axiosInstance.get('/wallet/penalty-requests?status=PENDING')
        .then(res => {
            const data = Array.isArray(res.data)
                ? res.data
                : (Array.isArray(res.data?.items) ? res.data.items : []);
            setPenalties(data);
        })
        .catch(err => console.error(err)), []);
    const loadUsers = useCallback(() => {
        setUserActionError('');
        setUserActionSuccess('');
        return axiosInstance.get('/users', {
            params: {
                q: userQuery || undefined,
                role: userRoleFilter || undefined,
                status: userStatusFilter || undefined
            }
        })
            .then(res => {
                const data = Array.isArray(res.data)
                    ? res.data
                    : (Array.isArray(res.data?.items) ? res.data.items : []);
                setUsers(data);
            })
            .catch(err => {
                console.error('Users API error:', err);
                const message = axios.isAxiosError(err) && err.response?.data?.message
                    ? err.response.data.message
                    : 'Failed to load users. Please check your connection and try again.';
                setUserActionError(message);
            });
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

    useEffect(() => {
        loadStats();
        loadTopUps();
        loadBookingFees();
        loadPenalties();
        axiosInstance.get('/services')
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
    }, [loadTopUps, loadBookingFees, loadPenalties, loadStats, loadPendingServices]);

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

    const bookingFeeGroups = useMemo(() => {
        return bookingFees.reduce<Record<string, { total: number; count: number }>>((acc, req) => {
            const date = new Date(req.createdAt);
            if (Number.isNaN(date.getTime())) return acc;
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            if (!acc[key]) acc[key] = { total: 0, count: 0 };
            acc[key].total += req.amount || 0;
            acc[key].count += 1;
            return acc;
        }, {});
    }, [bookingFees]);

    const bookingFeeMonths = useMemo(() => {
        return Object.keys(bookingFeeGroups).sort((a, b) => b.localeCompare(a));
    }, [bookingFeeGroups]);

    const displayBookingMonth = selectedBookingMonth && bookingFeeMonths.includes(selectedBookingMonth)
        ? selectedBookingMonth
        : (bookingFeeMonths[0] || '');

    const selectedBookingFees = useMemo(() => {
        if (!displayBookingMonth) return [];
        return bookingFees.filter(req => {
            const date = new Date(req.createdAt);
            if (Number.isNaN(date.getTime())) return false;
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            return key === displayBookingMonth;
        });
    }, [bookingFees, displayBookingMonth]);

    useEffect(() => {
        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const events = new EventSource(`${baseUrl}/events`, { withCredentials: true });

        const refreshTopUps = () => loadTopUps();
        const refreshBookingFees = () => loadBookingFees();
        const refreshPenalties = () => loadPenalties();
        const refreshSecurity = () => loadSecurityEvents();
        const refreshProviders = () => loadPendingServices();

        events.addEventListener('topup-request-created', refreshTopUps);
        events.addEventListener('topup-request-updated', refreshTopUps);
        events.addEventListener('booking-fee-request-created', refreshBookingFees);
        events.addEventListener('booking-fee-request-updated', refreshBookingFees);
        events.addEventListener('penalty-request-created', refreshPenalties);
        events.addEventListener('penalty-request-updated', refreshPenalties);
        events.addEventListener('security-event-created', refreshSecurity);
        events.addEventListener('provider-service-created', refreshProviders);

        return () => {
            events.close();
        };
    }, [loadTopUps, loadBookingFees, loadPenalties, loadSecurityEvents, loadPendingServices]);

    useEffect(() => {
        loadStats(filterSubcity, filterWoreda, filterServiceId);
    }, [filterSubcity, filterWoreda, filterServiceId, loadStats]);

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

    const approveTopUp = async (id: string) => {
        await axiosInstance.patch(`/wallet/topup-requests/${id}/approve`);
        setTopUps(current => current.filter(r => r._id !== id));
    };

    const declineTopUp = async (id: string, reason?: string) => {
        await axiosInstance.patch(`/wallet/topup-requests/${id}/decline`, { reason });
        setTopUps(current => current.filter(r => r._id !== id));
    };

    const approveBookingMonth = async (monthKey: string) => {
        await axiosInstance.post('/wallet/booking-fee-requests/approve-month', { month: monthKey });
        setBookingFees(current => current.filter(req => {
            const date = new Date(req.createdAt);
            if (Number.isNaN(date.getTime())) return true;
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            return key !== monthKey;
        }));
    };

    const approvePenalty = async (id: string) => {
        await axiosInstance.patch(`/wallet/penalty-requests/${id}/approve`);
        setPenalties(current => current.filter(r => r._id !== id));
    };

    const declinePenalty = async (id: string) => {
        await axiosInstance.patch(`/wallet/penalty-requests/${id}/decline`);
        setPenalties(current => current.filter(r => r._id !== id));
    };

    const updateUserStatus = async (id: string, action: 'DEACTIVATE' | 'ACTIVATE' | 'DELETE') => {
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
                await axiosInstance.delete(`/users/${id}`);
                setUserActionSuccess('User deleted.');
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

    const markInvoicePaid = async (id: string) => {
        const tx = subscriptionTx[id]?.trim();
        const res = await axiosInstance.patch(`/subscriptions/invoices/${id}/paid`, { txId: tx || undefined });
        setSubscriptions(current => current.map(inv => inv._id === id ? res.data : inv));
        setSubscriptionTx(current => ({ ...current, [id]: '' }));
    };

    const declineInvoice = async (id: string, reason?: string) => {
        const res = await axiosInstance.patch(`/subscriptions/invoices/${id}/decline`, { reason });
        setSubscriptions(current => current.map(inv => inv._id === id ? res.data : inv));
    };

    const openPrompt = (action: 'TOPUP_DECLINE' | 'INVOICE_DECLINE', targetId: string) => {
        setPromptState({
            open: true,
            title: action === 'TOPUP_DECLINE' ? 'Decline top-up request' : 'Decline subscription invoice',
            action,
            targetId,
            reason: ''
        });
    };

    const handlePromptSubmit = async () => {
        if (!promptState.action || !promptState.targetId) return;
        const reason = promptState.reason.trim() || undefined;
        if (promptState.action === 'TOPUP_DECLINE') {
            await declineTopUp(promptState.targetId, reason);
        } else {
            await declineInvoice(promptState.targetId, reason);
        }
        setPromptState(prev => ({ ...prev, open: false }));
    };

    const handleSubscriptionTxChange = (id: string, value: string) => {
        setSubscriptionTx(current => ({ ...current, [id]: value }));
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
                        { key: 'REQUESTS', label: t('adminDashboard.menu.requests'), icon: '📝' },
                        { key: 'PROVIDERS', label: t('adminDashboard.menu.providers'), icon: '🏢' },
                        { key: 'PAYOUTS', label: t('adminDashboard.menu.payouts'), icon: '💰' },
                        { key: 'SUBSCRIPTIONS', label: t('adminDashboard.menu.subscriptions'), icon: '💳' },
                        { key: 'PLATFORM', label: t('adminDashboard.menu.platform'), icon: '📈' },
                        { key: 'MONEY', label: 'Money Monitor', icon: '💵' },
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

                {activeSection === 'REQUESTS' && (
                    <div className="space-y-6">
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                    <h3 className="text-lg font-semibold mb-4">{t('adminDashboard.topUpRequests')}</h3>
                    <div className="mb-4">
                        <input
                            type="text"
                            value={txSearch}
                            onChange={e => setTxSearch(e.target.value)}
                            placeholder={t('adminDashboard.searchTxId')}
                            className="w-full sm:max-w-sm border border-gray-200 rounded-lg p-2 text-sm"
                        />
                    </div>
                    {topUps.length === 0 ? (
                        <p className="text-sm text-gray-500">{t('adminDashboard.noTopUps')}</p>
                    ) : (
                        <div className="space-y-3">
                            {topUps
                                .filter(req => req.txId.toLowerCase().includes(txSearch.trim().toLowerCase()))
                                .map(req => (
                                <div key={req._id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-gray-100 rounded-xl p-3">
                                    <div className="text-sm">
                                        <div className="font-semibold">{req.userId?.firstName} {req.userId?.fatherName} • {req.userId?.phone}</div>
                                        <div className="text-gray-500">{t('adminDashboard.amount')}: {req.amount} • Tx: {req.txId}</div>
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={() => approveTopUp(req._id)} className="px-3 py-1.5 text-sm font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700">{t('adminDashboard.approve')}</button>
                                        <button onClick={() => openPrompt('TOPUP_DECLINE', req._id)} className="px-3 py-1.5 text-sm font-bold rounded-lg bg-gray-700 text-white hover:bg-gray-800">{t('adminDashboard.decline')}</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                    <h3 className="text-lg font-semibold mb-4">{t('adminDashboard.bookingFeeRequests')}</h3>
                    {bookingFees.length === 0 ? (
                        <p className="text-sm text-gray-500">{t('adminDashboard.noBookingFees')}</p>
                    ) : (
                        <div className="grid lg:grid-cols-3 gap-4">
                            <div className="lg:col-span-1 space-y-3">
                                {bookingFeeMonths.map(month => {
                                    const info = bookingFeeGroups[month];
                                    const isActive = month === displayBookingMonth;
                                    return (
                                        <button
                                            key={month}
                                            type="button"
                                            onClick={() => setSelectedBookingMonth(month)}
                                            className={`w-full text-left border rounded-xl p-3 transition ${
                                                isActive ? 'border-blue-200 bg-blue-50' : 'border-gray-100 bg-white hover:border-gray-200'
                                            }`}
                                        >
                                            <div className="text-xs uppercase tracking-wide text-gray-400">Month</div>
                                            <div className="text-lg font-bold text-gray-900">{month}</div>
                                            <div className="text-sm text-gray-600 mt-1">{info.count} items</div>
                                            <div className="text-sm font-semibold text-gray-900 mt-2">{info.total} birr</div>
                                        </button>
                                    );
                                })}
                            </div>
                            <div className="lg:col-span-2 border border-gray-100 rounded-2xl p-4">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                                    <div>
                                        <div className="text-xs uppercase tracking-wider text-gray-400">Line items</div>
                                        <div className="text-lg font-semibold text-gray-900">{displayBookingMonth || t('common.dash')}</div>
                                    </div>
                                    <button
                                        onClick={() => displayBookingMonth && approveBookingMonth(displayBookingMonth)}
                                        disabled={!displayBookingMonth}
                                        className={`px-4 py-2 rounded-lg text-sm font-bold ${
                                            displayBookingMonth ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                        }`}
                                    >
                                        {t('adminDashboard.withdraw')}
                                    </button>
                                </div>
                                <div className="space-y-3">
                                    {selectedBookingFees.map(req => (
                                        <div key={req._id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-gray-100 rounded-xl p-3">
                                            <div className="text-sm">
                                                <div className="font-semibold">
                                                    {req.userId?.firstName} {req.userId?.fatherName} • {req.userId?.phone}
                                                </div>
                                                <div className="text-gray-500">
                                                    {t('adminDashboard.amount')}: {req.amount} • {req.appointmentId?.serviceId?.name || t('common.dash')}
                                                </div>
                                                <div className="text-gray-400 text-xs">
                                                    {req.appointmentId?.appointmentDate ? new Date(req.appointmentId.appointmentDate).toLocaleString() : t('common.dash')}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                    <h3 className="text-lg font-semibold mb-4">{t('adminDashboard.penaltyRequests')}</h3>
                    <div className="mb-4">
                        <input
                            type="text"
                            value={penaltySearch}
                            onChange={e => setPenaltySearch(e.target.value)}
                            placeholder={t('adminDashboard.searchPenalty')}
                            className="w-full sm:max-w-sm border border-gray-200 rounded-lg p-2 text-sm"
                        />
                    </div>
                    {penalties.length === 0 ? (
                        <p className="text-sm text-gray-500">{t('adminDashboard.noPenalties')}</p>
                    ) : (
                        <div className="space-y-3">
                            {penalties
                                .filter(req => {
                                    const name = `${req.userId?.firstName || ''} ${req.userId?.fatherName || ''} ${req.userId?.phone || ''}`.toLowerCase();
                                    const serviceName = req.appointmentId?.serviceId?.name?.toLowerCase() || '';
                                    return `${name} ${serviceName}`.includes(penaltySearch.trim().toLowerCase());
                                })
                                .map(req => (
                                <div key={req._id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-gray-100 rounded-xl p-3">
                                    <div className="text-sm">
                                        <div className="font-semibold">
                                            {req.userId?.firstName} {req.userId?.fatherName} • {req.userId?.phone}
                                        </div>
                                        <div className="text-gray-500">
                                            {t('adminDashboard.amount')}: {req.amount} • {req.appointmentId?.serviceId?.name || t('common.dash')} • {t(`adminDashboard.penaltyType.${req.type}`)}
                                        </div>
                                        <div className="text-gray-400 text-xs">
                                            {t('adminDashboard.platformShare')}: {req.platformShare} • {t('adminDashboard.providerShare')}: {req.providerShare}
                                        </div>
                                        <div className="text-gray-400 text-xs">
                                            {req.appointmentId?.appointmentDate ? new Date(req.appointmentId.appointmentDate).toLocaleString() : t('common.dash')}
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={() => approvePenalty(req._id)} className="px-3 py-1.5 text-sm font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700">{t('adminDashboard.withdraw')}</button>
                                        <button onClick={() => declinePenalty(req._id)} className="px-3 py-1.5 text-sm font-bold rounded-lg bg-gray-700 text-white hover:bg-gray-800">{t('adminDashboard.decline')}</button>
                                    </div>
                                </div>
                            ))}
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
                                        <div className="font-semibold">{service.name} • {service.providerName}</div>
                                        <div className="text-gray-500">{service.subCity}, {service.woreda} • {service.address} {service.buildingName ? `• ${service.buildingName}` : ''} </div>
                                        {service.providerUserId && (
                                            <div className="text-gray-500 text-xs">{t('adminDashboard.business')}: {service.providerUserId.businessName} • {t('adminDashboard.license')}: {service.providerUserId.licenseNumber} • {t('adminDashboard.contact')}: {service.providerUserId.firstName} {service.providerUserId.fatherName} • {service.providerUserId.phone}</div>
                                        )}
                                    </div>
                                    <button onClick={() => approveService(service._id)} className="px-3 py-1.5 text-sm font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700">{t('adminDashboard.approve')}</button>
                                </div>
                            ))}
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
                                                                {new Date(item.appointmentDate).toLocaleString()}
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
                                            <div className="text-xs text-gray-500 mt-1">Telebirr Tx: {inv.txId}</div>
                                        )}
                                        {inv.paymentSubmittedAt && (
                                            <div className="text-xs text-gray-500">Submitted: {new Date(inv.paymentSubmittedAt).toLocaleString()}</div>
                                        )}
                                    </div>
                                    {(inv.status === 'PENDING' || inv.status === 'DECLINED') && (
                                        <div className="flex flex-wrap items-center gap-2">
                                            <input
                                                value={subscriptionTx[inv._id] || ''}
                                                onChange={e => handleSubscriptionTxChange(inv._id, e.target.value)}
                                                className="border border-gray-200 rounded-lg p-2 text-sm"
                                                placeholder={t('adminDashboard.txId')}
                                            />
                                            <button onClick={() => markInvoicePaid(inv._id)} className="px-3 py-1.5 text-sm font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700">{t('adminDashboard.markPaid')}</button>
                                            <button onClick={() => openPrompt('INVOICE_DECLINE', inv._id)} className="px-3 py-1.5 text-sm font-bold rounded-lg border border-red-200 text-red-600 hover:bg-red-50">Decline</button>
                                        </div>
                                    )}
                                    <button
                                        onClick={() => openInvoicePrintWindow({
                                            invoiceNo: inv._id,
                                            issuedAt: inv.createdAt ? new Date(inv.createdAt).toLocaleDateString() : new Date().toLocaleDateString(),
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
                                                        <div className="text-xs text-gray-500 mt-1">Telebirr Tx: {inv.txId}</div>
                                                    )}
                                                </div>
                                                <button
                                                    onClick={() => openInvoicePrintWindow({
                                                        invoiceNo: inv._id,
                                                        issuedAt: inv.createdAt ? new Date(inv.createdAt).toLocaleDateString() : new Date().toLocaleDateString(),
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
                                                <div className="font-semibold text-gray-900">
                                                    {user.firstName} {user.fatherName}
                                                </div>
                                                <div className="text-gray-500">{user.phone} • {user.role}</div>
                                                {user.businessName && (
                                                    <div className="text-gray-500">{user.businessName}</div>
                                                )}
                                                <div className="text-xs text-gray-400">
                                                    {user.isActive === false ? 'Deactivated' : 'Active'}
                                                    {user.isFrozen ? ` • Frozen` : ''}
                                                </div>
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
                                                    onClick={() => updateUserStatus(user._id, 'DELETE')}
                                                    className="px-3 py-1.5 text-xs font-bold rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                                                >
                                                    Delete
                                                </button>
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
                                                                    <span>{new Date(event.createdAt).toLocaleString()}</span>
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
        </div>
        <Modal
                open={promptState.open}
                title={promptState.title}
                description="Add a decline reason to help the customer fix the issue."
                primaryLabel="Decline"
                secondaryLabel={t('common.cancel')}
                onClose={() => setPromptState(prev => ({ ...prev, open: false }))}
                onPrimary={handlePromptSubmit}
            >
                <input
                    type="text"
                    value={promptState.reason}
                    onChange={e => setPromptState(prev => ({ ...prev, reason: e.target.value }))}
                    placeholder="e.g. Transaction not received"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                />
            </Modal>
        </Layout>
    );
}
