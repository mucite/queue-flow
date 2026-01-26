import { useCallback, useEffect, useMemo, useState } from 'react';
import axiosInstance from '../api/axios';
import axios from 'axios';
import Layout from '../components/Layout';
import { useTranslation } from 'react-i18next';
import { openInvoicePrintWindow } from '../utils/printInvoice';
import Modal from '../components/Modal';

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
    const [activeSection, setActiveSection] = useState<'OVERVIEW' | 'REQUESTS' | 'PROVIDERS' | 'PAYOUTS' | 'SUBSCRIPTIONS' | 'PLATFORM' | 'USERS' | 'SECURITY'>('OVERVIEW');
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [userQuery, setUserQuery] = useState('');
    const [userRoleFilter, setUserRoleFilter] = useState('');
    const [userStatusFilter, setUserStatusFilter] = useState('');
    const [userActionError, setUserActionError] = useState('');
    const [userActionSuccess, setUserActionSuccess] = useState('');
    const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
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
                : (Array.isArray(res.data?.requests) ? res.data.requests : []);
            setTopUps(data);
        })
        .catch(err => console.error(err)), []);

    const loadBookingFees = useCallback(() => axiosInstance.get('/wallet/booking-fee-requests?status=PENDING')
        .then(res => {
            const data = Array.isArray(res.data)
                ? res.data
                : (Array.isArray(res.data?.requests) ? res.data.requests : []);
            setBookingFees(data);
        })
        .catch(err => console.error(err)), []);

    const loadPenalties = useCallback(() => axiosInstance.get('/wallet/penalty-requests?status=PENDING')
        .then(res => {
            const data = Array.isArray(res.data)
                ? res.data
                : (Array.isArray(res.data?.requests) ? res.data.requests : []);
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
                : (Array.isArray(res.data?.services) ? res.data.services : []);
            setPendingServices(data);
        } catch (err: any) {
            console.error(err);
            const message = err.response?.data?.message || t('adminDashboard.loadProviderRequestsError');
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
                    : (Array.isArray(res.data?.services) ? res.data.services : []);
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
    }, [loadTopUps, loadBookingFees, loadPenalties, loadSecurityEvents]);

    useEffect(() => {
        loadStats(filterSubcity, filterWoreda, filterServiceId);
    }, [filterSubcity, filterWoreda, filterServiceId, loadStats]);

    const approveService = async (serviceId: string) => {
        try {
            const res = await axiosInstance.patch(`/users/providers/services/${serviceId}/approve`);
            setPendingServices(current => current.filter(s => s._id !== serviceId));
            setServices(current => [res.data, ...current]);
            await loadPendingServices();
        } catch (err: any) {
            console.error(err);
            const message = err.response?.data?.message || t('adminDashboard.approveServiceError');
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
            <div className="max-w-5xl mx-auto mt-6 space-y-10">
                <h2 className="text-2xl mb-4 font-semibold text-center">{t('adminDashboard.title')}</h2>
                {error && (
                    <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
                        <span className="block sm:inline text-sm">{error}</span>
                    </div>
                )}
                <div className="flex flex-wrap gap-2 justify-center">
                    {([
                        { key: 'OVERVIEW', label: t('adminDashboard.menu.overview') },
                        { key: 'REQUESTS', label: t('adminDashboard.menu.requests') },
                        { key: 'PROVIDERS', label: t('adminDashboard.menu.providers') },
                        { key: 'PAYOUTS', label: t('adminDashboard.menu.payouts') },
                        { key: 'SUBSCRIPTIONS', label: t('adminDashboard.menu.subscriptions') },
                        { key: 'PLATFORM', label: t('adminDashboard.menu.platform') },
                        { key: 'USERS', label: t('adminDashboard.menu.users') },
                        { key: 'SECURITY', label: t('adminDashboard.menu.security') }
                    ] as const).map(item => (
                        <button
                            key={item.key}
                            type="button"
                            onClick={() => setActiveSection(item.key)}
                            className={`px-4 py-2 rounded-full text-sm font-semibold border transition ${
                                activeSection === item.key
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                            }`}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
                {activeSection === 'OVERVIEW' && (
                    <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="p-4 bg-gray-200 rounded-2xl text-center">
                        <h3 className="text-lg">{t('adminDashboard.totalAppointments')}</h3>
                        <p className="text-2xl">{stats.total}</p>
                    </div>
                    <div className="p-4 bg-green-200 rounded-2xl text-center">
                        <h3 className="text-lg">{t('adminDashboard.completed')}</h3>
                        <p className="text-2xl">{stats.completed}</p>
                    </div>
                    <div className="p-4 bg-yellow-200 rounded-2xl text-center">
                        <h3 className="text-lg">{t('adminDashboard.pending')}</h3>
                        <p className="text-2xl">{stats.pending}</p>
                    </div>
                    <div className="p-4 bg-red-100 rounded-2xl text-center">
                        <h3 className="text-lg">{t('adminDashboard.cancelled')}</h3>
                        <p className="text-2xl">{stats.cancelled}</p>
                    </div>
                    <div className="p-4 bg-orange-100 rounded-2xl text-center">
                        <h3 className="text-lg">{t('adminDashboard.noShow')}</h3>
                        <p className="text-2xl">{stats.missed}</p>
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
                    </>
                )}

                {activeSection === 'REQUESTS' && (
                    <>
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
                    </>
                )}

                {activeSection === 'PROVIDERS' && (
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
                )}

                {activeSection === 'PAYOUTS' && (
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
                )}

                {activeSection === 'SUBSCRIPTIONS' && (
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
                )}

                {activeSection === 'PLATFORM' && (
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
                )}

                {activeSection === 'USERS' && (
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
                )}

                {activeSection === 'SECURITY' && (
                    <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-lg font-semibold">Security Events</h3>
                            <button
                                type="button"
                                onClick={loadSecurityEvents}
                                className="px-3 py-1.5 text-xs font-bold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
                            >
                                Refresh
                            </button>
                        </div>
                        {securityEvents.length === 0 ? (
                            <p className="text-sm text-gray-500">No security events.</p>
                        ) : (
                            <div className="space-y-2 text-sm">
                                {securityEvents.map(event => (
                                    <div key={event._id} className="border border-gray-100 rounded-xl p-3">
                                        <div className="font-semibold">{event.type}</div>
                                        <div className="text-gray-500">
                                            {event.message || 'Security event'} {event.ip ? `• ${event.ip}` : ''}
                                        </div>
                                        {event.userId && (
                                            <div className="text-xs text-gray-400">
                                                {event.userId.firstName} {event.userId.fatherName} • {event.userId.phone} • {event.userId.role}
                                            </div>
                                        )}
                                        <div className="text-xs text-gray-400">
                                            {event.createdAt ? new Date(event.createdAt).toLocaleString() : '—'}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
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
