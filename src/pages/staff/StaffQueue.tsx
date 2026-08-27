import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axiosInstance from '../../api/axios';
import axios from 'axios';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';
import { formatEthiopianDateTime } from '../../utils/ethiopian';
import StaffAssistedBookingModal from '../../components/staff/StaffAssistedBookingModal';
import Calendar from '../../components/ui/Calendar';
import { Check } from 'lucide-react';

interface Appointment {
    _id: string;
    serviceId: {
        name: string;
    };
    appointmentDate: string;
    userId: {
        firstName: string;
        fatherName: string;
        grandfatherName: string;
        phone?: string;
    };
    queueNumber: number;
    status: 'WAITING' | 'SERVING' | 'COMPLETED' | 'MISSED' | 'MISSED_TIMEOUT' | 'MISSED_EXPIRED' | 'CANCELLED' | 'SCHEDULED';
    providerName: string;
    subCity: string;
    woreda: string;
    assignedDeskNumber?: number;
    paymentMethod?: string;
}

interface StaffProfile {
    firstName: string;
    fatherName: string;
    role: string;
    assignedDeskNumber?: number;
    assignedServiceIds?: Array<{ _id?: string; name?: string; publicSlug?: string }>;
    assignedServiceId?: { _id?: string; name?: string; publicSlug?: string };
    staffRoleTitle?: string;
}

const getAddisToday = () =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa' }).format(new Date());

export default function StaffQueue() {
    const { t, i18n } = useTranslation();
    const [today, setToday] = useState(getAddisToday);
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [error, setError] = useState('');
    const [staffProfile, setStaffProfile] = useState<StaffProfile | null>(null);
    const [autoNext, setAutoNext] = useState(true);
    const [onSiteBookingEnabled, setOnSiteBookingEnabled] = useState(true);
    const [activeSection, setActiveSection] = useState<'OVERVIEW' | 'QUEUE' | 'DISPLAY' | 'SETTINGS'>('QUEUE');
    const [offlineSearch, setOfflineSearch] = useState('');
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    const [showCompleted, setShowCompleted] = useState(false);
    const [showMissed, setShowMissed] = useState(false);
    const [showBookingModal, setShowBookingModal] = useState(false);
    const [showCalendar, setShowCalendar] = useState(false);
    const [selectedDate, setSelectedDate] = useState(today);
    const [copiedField, setCopiedField] = useState<'public' | 'kiosk' | null>(null);
    const [cancelModal, setCancelModal] = useState<{ show: boolean; appointmentId: string | null; appointmentInfo: string }>({
        show: false,
        appointmentId: null,
        appointmentInfo: ''
    });
    const [cancelReason, setCancelReason] = useState('');
    const STORAGE_KEY = `staff_appointments_${selectedDate}`;
    const displayBaseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const assignedServices = useMemo(() => {
        if (staffProfile?.assignedServiceIds?.length) return staffProfile.assignedServiceIds;
        if (staffProfile?.assignedServiceId) return [staffProfile.assignedServiceId];
        return [];
    }, [staffProfile]);
    const queueSlugs = assignedServices.map(service => service.publicSlug).filter(Boolean) as string[];
    const combinedSlug = queueSlugs.join(',');
    const queueDisplayUrl = combinedSlug ? `${displayBaseUrl}/display/${combinedSlug}` : '';
    const queueKioskUrl = combinedSlug ? `${queueDisplayUrl}?kiosk=1` : '';
    const assignedServiceNames = assignedServices.map(service => service.name).filter(Boolean);

    // `t` changes identity on every language switch. Held in a ref so
    // fetchAppointments stays stable — it is a dependency of the SSE effect
    // below, which would otherwise drop and rebuild the EventSource.
    const tRef = useRef(t);
    useEffect(() => { tRef.current = t; }, [t]);

    const fetchAppointments = useCallback(async () => {
        try {
            const res = await axiosInstance.get(`/appointments/today?date=${selectedDate}`);
            const data = Array.isArray(res.data)
                ? res.data
                : (Array.isArray(res.data?.items) ? res.data.items : []);

            setAppointments(data);

            // Store in localStorage for offline access
            const now = new Date();
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ data, timestamp: now.toISOString() }));
            setLastUpdated(now);

            return data;
        } catch (err: unknown) {
            console.error(err);
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                try {
                    const { data, timestamp } = JSON.parse(stored);
                    setAppointments(data);
                    setLastUpdated(new Date(timestamp));
                    setError(tRef.current('staffQueue.offlineDataWarning'));
                    return data;
                } catch (parseErr) {
                    console.error('Failed to parse stored data', parseErr);
                }
            }

            let backendMessage = '';
            if (axios.isAxiosError(err)) {
                backendMessage = err.response?.data?.message || '';
            }
            const friendlyMessage = backendMessage === 'Provider assignment required'
                ? tRef.current('staffQueue.errors.providerAssignmentRequired')
                : backendMessage || tRef.current('staffQueue.errors.fetchFailed');
            setError(friendlyMessage);
            return [];
        }
    }, [selectedDate, STORAGE_KEY]);

    const fetchStaffProfile = () => {
        axiosInstance.get('/users/me')
            .then(res => setStaffProfile(res.data))
            .catch(err => console.error(err));
    };

    useEffect(() => {
        // Clean up old localStorage entries (keep only last 3 days to prevent memory issues)
        try {
            const keysToRemove: string[] = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key?.startsWith('staff_appointments_')) {
                    const dateMatch = key.match(/staff_appointments_(\d{4}-\d{2}-\d{2})/);
                    if (dateMatch) {
                        const keyDate = new Date(dateMatch[1]);
                        const todayDate = new Date(today);
                        const daysDiff = Math.floor((todayDate.getTime() - keyDate.getTime()) / (1000 * 60 * 60 * 24));
                        if (daysDiff > 3) {
                            keysToRemove.push(key);
                        }
                    }
                }
            }
            keysToRemove.forEach(key => localStorage.removeItem(key));
        } catch (err) {
            console.error('Failed to clean localStorage', err);
        }

        // Load from localStorage immediately
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            try {
                const { data, timestamp } = JSON.parse(stored);
                setAppointments(data);
                setLastUpdated(new Date(timestamp));
            } catch (err) {
                console.error('Failed to parse stored data', err);
            }
        }

        // Fetch appointments and staff profile in parallel
        void Promise.all([fetchAppointments(), fetchStaffProfile()]);
    }, [fetchAppointments, selectedDate, STORAGE_KEY]);

    // Roll over at midnight (Addis Ababa). `today` used to be recomputed inline on
    // every render while `selectedDate` stayed on the previous day, so a screen
    // left open overnight silently stopped polling (the poll below is gated on
    // selectedDate === today) and dropped into view-only mode.
    useEffect(() => {
        const id = window.setInterval(() => {
            const current = getAddisToday();
            setToday(prev => {
                if (prev === current) return prev;
                // Only follow the date forward if staff were watching today's
                // queue; an explicitly chosen past date stays put.
                setSelectedDate(selected => (selected === prev ? current : selected));
                return current;
            });
        }, 30_000);
        return () => window.clearInterval(id);
    }, []);

    // 15 s poll when today's date is visible — reliable fallback if SSE drops
    useEffect(() => {
        if (selectedDate !== today) return;
        let id: number | null = null;
        const start = () => { id = window.setInterval(() => { void fetchAppointments(); }, 15_000); };
        const stop = () => { if (id !== null) { window.clearInterval(id); id = null; } };
        const onVisibility = () => { document.hidden ? stop() : start(); };
        if (!document.hidden) start();
        document.addEventListener('visibilitychange', onVisibility);
        return () => { stop(); document.removeEventListener('visibilitychange', onVisibility); };
    }, [selectedDate, today, fetchAppointments]);

    // SSE: instant update pushed from backend; auto-reconnects on failure
    useEffect(() => {
        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        let es: EventSource | null = null;
        let retryTimer: number | null = null;
        let destroyed = false;

        const connect = () => {
            if (destroyed) return;
            es = new EventSource(`${baseUrl}/events`, { withCredentials: true });
            const refresh = () => { void fetchAppointments(); };
            es.addEventListener('provider-appointment-created', refresh);
            es.addEventListener('provider-appointment-updated', refresh);
            es.onerror = () => {
                es?.close();
                es = null;
                if (!destroyed) retryTimer = window.setTimeout(connect, 5_000);
            };
        };

        connect();
        return () => {
            destroyed = true;
            if (retryTimer !== null) window.clearTimeout(retryTimer);
            es?.close();
        };
    }, [fetchAppointments]);

    // Exclude CANCELLED appointments from staff view (they have no use for staff)
    const activeAppointments = useMemo(() => {
        return appointments.filter(a => a.status !== 'CANCELLED');
    }, [appointments]);

    const filteredAppointments = useMemo(() => {
        if (!offlineSearch.trim()) return activeAppointments;

        const searchTerm = offlineSearch.toLowerCase().trim();
        return activeAppointments.filter(appointment => {
            // Search by queue number
            if (appointment.queueNumber.toString().includes(searchTerm)) return true;

            // Search by customer name
            const fullName = `${appointment.userId?.firstName || ''} ${appointment.userId?.fatherName || ''} ${appointment.userId?.grandfatherName || ''}`.toLowerCase();
            if (fullName.includes(searchTerm)) return true;

            // Search by phone
            return !!appointment.userId?.phone?.includes(searchTerm);
        });
    }, [activeAppointments, offlineSearch]);

    const waitingList = useMemo(() => {
        return filteredAppointments.filter(a => ['SCHEDULED', 'WAITING'].includes(a.status)).sort((a, b) => a.queueNumber - b.queueNumber);
    }, [filteredAppointments]);
    const serving = useMemo(
        () => filteredAppointments.find(a => a.status === 'SERVING'),
        [filteredAppointments]
    );
    const completedList = useMemo(
        () => filteredAppointments.filter(a => a.status === 'COMPLETED').sort((a, b) => b.queueNumber - a.queueNumber),
        [filteredAppointments]
    );
    const missedList = useMemo(
        () => filteredAppointments.filter(a => ['MISSED', 'MISSED_TIMEOUT', 'MISSED_EXPIRED'].includes(a.status)).sort((a, b) => b.queueNumber - a.queueNumber),
        [filteredAppointments]
    );
    const stats = useMemo(() => ({
        total: filteredAppointments.length,
        waiting: filteredAppointments.filter(a => ['SCHEDULED', 'WAITING'].includes(a.status)).length,
        serving: filteredAppointments.filter(a => a.status === 'SERVING').length,
        completed: filteredAppointments.filter(a => a.status === 'COMPLETED').length,
        missed: filteredAppointments.filter(a => ['MISSED', 'MISSED_TIMEOUT', 'MISSED_EXPIRED'].includes(a.status)).length
    }), [filteredAppointments]);

    const formatDateTime = (isoString: string) => {
        return formatEthiopianDateTime(isoString, i18n.language as 'en' | 'am');
    };

    const canStaffCancel = (appointment: Appointment) => {
        return appointment.paymentMethod === 'WALK_IN_ASSISTED';
    };

    const isViewingToday = selectedDate === today;

    const updateStatusOptimistic = async (id: string, nextStatus: Appointment['status'], endpoint: string) => {
        setError('');
        const previous = appointments;
        setAppointments(current => current.map(app => (
            app._id === id ? { ...app, status: nextStatus } : app
        )));
        try {
            await axiosInstance.patch(`/appointments/${id}/${endpoint}`);
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : '';
            setError(message || t('staffQueue.errors.updateFailed'));
            setAppointments(previous);
        }
    };

    const serve = async (id: string) => {
        await updateStatusOptimistic(id, 'SERVING', 'serve');
        // Refetch to ensure display is updated
        await fetchAppointments();
    };
    const complete = async (id: string) => {
        await updateStatusOptimistic(id, 'COMPLETED', 'complete');
        if (!autoNext) return;
        const latest = await fetchAppointments();
        const next = latest.filter((a: Appointment) => a.status === 'WAITING').sort((a: Appointment, b: Appointment) => a.queueNumber - b.queueNumber)[0];
        if (next) {
            await serve(next._id);
            await fetchAppointments();
        }
    };
    const miss = async (id: string) => {
        await updateStatusOptimistic(id, 'MISSED', 'miss');
        await fetchAppointments();
    };
    const release = async (id: string) => {
        await updateStatusOptimistic(id, 'CANCELLED', 'release');
        await fetchAppointments();
    };

    const cancelAppointment = async (id: string, reason: string) => {
        setError('');
        try {
            // Staff uses the release endpoint (sets status to CANCELLED with reason)
            await axiosInstance.patch(`/appointments/${id}/release`, { reason });
            await fetchAppointments();
            setCancelModal({ show: false, appointmentId: null, appointmentInfo: '' });
            setCancelReason('');
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : '';
            setError(message || t('staffQueue.errors.cancelFailed'));
        }
    };

    const openCancelModal = (id: string, info: string) => {
        setCancelModal({ show: true, appointmentId: id, appointmentInfo: info });
        setCancelReason('');
    };

    const closeCancelModal = () => {
        setCancelModal({ show: false, appointmentId: null, appointmentInfo: '' });
        setCancelReason('');
    };

    const requeue = async (id: string) => {
        setError('');
        try {
            await axiosInstance.patch(`/appointments/${id}/requeue`);
            await fetchAppointments();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : '';
            setError(message || t('staffQueue.errors.requeueFailed'));
        }
    };
    const reactivate = async (id: string) => {
        setError('');
        try {
            await axiosInstance.patch(`/appointments/${id}/reactivate`);
            await fetchAppointments();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : '';
            setError(message || t('staffQueue.errors.reactivateFailed', 'Failed to reactivate appointment'));
        }
    };
    const serveNext = async () => {
        const next = waitingList[0];
        if (!next) return;
        await serve(next._id);
        await fetchAppointments();
    };

    const copyToClipboard = async (value: string, field?: 'public' | 'kiosk') => {
        if (!value) return;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(value);
            } else {
                const textarea = document.createElement('textarea');
                textarea.value = value;
                textarea.style.position = 'fixed';
                textarea.style.left = '-9999px';
                document.body.appendChild(textarea);
                textarea.focus();
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
            }
            if (field) {
                setCopiedField(field);
                window.setTimeout(() => setCopiedField(curr => (curr === field ? null : curr)), 1600);
            }
        } catch (err) {
            console.error(err);
        }
    };

    return (
        <Layout>
            <div className="max-w-7xl mx-auto mt-6 space-y-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold text-gray-800">{t('staffQueue.title')}</h2>
                        <div className="text-sm text-gray-500 mt-1">
                            {assignedServiceNames.length > 0 ? `${t('staffQueue.services')}: ${assignedServiceNames.join(', ')}` : `${t('staffQueue.services')}: —`}
                            {staffProfile?.assignedDeskNumber ? ` • ${t('staffQueue.counter')} ${staffProfile.assignedDeskNumber}` : ` • ${t('staffQueue.counter')} —`}
                            {staffProfile?.staffRoleTitle ? ` • ${staffProfile.staffRoleTitle}` : ''}
                        </div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
                        <div className="flex items-center gap-2">
                            <label className="text-sm font-semibold text-gray-700 shrink-0">{t('staffQueue.selectDate')}:</label>
                            <button
                                type="button"
                                onClick={() => setShowCalendar(true)}
                                className="flex-1 sm:flex-none px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white hover:bg-gray-50 transition flex items-center gap-2"
                            >
                                <svg className="w-4 h-4 text-gray-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                <span className="truncate">{formatDateTime(selectedDate).split(' at ')[0]}</span>
                            </button>
                        </div>
                        <button
                            type="button"
                            onClick={fetchAppointments}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold flex items-center justify-center gap-2 transition"
                        >
                            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            {t('staffQueue.refreshQueue')}
                        </button>
                    </div>
                </div>
                {!isViewingToday && (
                    <div className="mb-4 px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800 flex items-center gap-2">
                        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>{t('staffQueue.viewOnlyMode', 'View only — switch back to today to serve, miss, or release appointments.')}</span>
                    </div>
                )}
                <div className="flex flex-wrap gap-2 justify-center md:justify-start mb-6">
                    {([
                        { key: 'OVERVIEW', label: t('staffQueue.tabs.overview') },
                        { key: 'QUEUE', label: t('staffQueue.tabs.queue') },
                        { key: 'DISPLAY', label: t('staffQueue.tabs.display') },
                        { key: 'SETTINGS', label: t('staffQueue.tabs.settings') }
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
                {error && (
                    <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
                        <span className="block sm:inline text-sm">{error}</span>
                    </div>
                )}
                {activeSection === 'OVERVIEW' && (
                    <div className="space-y-6">
                        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                            <h3 className="text-lg font-semibold mb-4">{t('staffQueue.stats.title', 'Today\'s Statistics')}</h3>
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                                <div className="p-4 rounded-xl border border-gray-100 bg-gray-50 text-center">
                                    <div className="text-xs uppercase tracking-wider text-gray-400 font-bold">{t('staffQueue.stats.total')}</div>
                                    <div className="mt-2 text-2xl font-extrabold text-gray-900">{stats.total}</div>
                                </div>
                                <div className="p-4 rounded-xl border border-gray-100 bg-blue-50 text-center">
                                    <div className="text-xs uppercase tracking-wider text-blue-600 font-bold">{t('staffQueue.stats.waiting')}</div>
                                    <div className="mt-2 text-2xl font-extrabold text-blue-800">{stats.waiting}</div>
                                </div>
                                <div className="p-4 rounded-xl border border-gray-100 bg-yellow-50 text-center">
                                    <div className="text-xs uppercase tracking-wider text-yellow-700 font-bold">{t('staffQueue.stats.serving')}</div>
                                    <div className="mt-2 text-2xl font-extrabold text-yellow-800">{stats.serving}</div>
                                </div>
                                <div className="p-4 rounded-xl border border-gray-100 bg-emerald-50 text-center">
                                    <div className="text-xs uppercase tracking-wider text-emerald-600 font-bold">{t('staffQueue.stats.completed')}</div>
                                    <div className="mt-2 text-2xl font-extrabold text-emerald-800">{stats.completed}</div>
                                </div>
                                <div className="p-4 rounded-xl border border-gray-100 bg-red-50 text-center">
                                    <div className="text-xs uppercase tracking-wider text-red-600 font-bold">{t('staffQueue.stats.missed')}</div>
                                    <div className="mt-2 text-2xl font-extrabold text-red-700">{stats.missed}</div>
                                </div>
                            </div>
                        </div>
                        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                            <h3 className="text-lg font-semibold mb-4">{t('staffQueue.quickActions', 'Quick Actions')}</h3>
                            <div className="flex flex-wrap items-center gap-3">
                                <button
                                    type="button"
                                    onClick={serveNext}
                                    disabled={waitingList.length === 0 || Boolean(serving)}
                                    className={`px-4 py-2 rounded-lg text-sm font-bold ${
                                        waitingList.length === 0 || serving
                                            ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                            : 'bg-blue-600 text-white hover:bg-blue-700'
                                    }`}
                                >
                                    {t('staffQueue.serveNext')}
                                </button>
                                <div className="text-sm text-gray-600">
                                    {serving ? t('staffQueue.nowServing', { number: serving.queueNumber }) : t('staffQueue.noOneServed')}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeSection === 'DISPLAY' && (
                    <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                        <h3 className="text-lg font-semibold mb-4">{t('staffQueue.queueDisplay')}</h3>
                        {combinedSlug ? (
                            <div className="space-y-4 text-sm text-gray-700">
                                <div className="flex flex-wrap items-center gap-2 relative">
                                    <span className="font-semibold">{t('staffQueue.publicUrl')}</span>
                                    <button
                                        type="button"
                                        onClick={() => copyToClipboard(queueDisplayUrl, 'public')}
                                        title={t('staffQueue.copy')}
                                        className={`text-gray-700 break-all text-left rounded-md px-2 py-1 -mx-2 transition border ${copiedField === 'public' ? 'bg-emerald-50 border-emerald-200' : 'border-transparent hover:bg-blue-50 hover:border-blue-100'}`}
                                    >
                                        {queueDisplayUrl}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => copyToClipboard(queueDisplayUrl, 'public')}
                                        className="text-xs font-semibold rounded-full border border-blue-100 px-2.5 py-1 text-blue-700 hover:border-blue-200"
                                    >
                                        {copiedField === 'public' ? (
                                            <span className="inline-flex items-center gap-1">
                                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                                {t('staffQueue.copied', 'Copied!')}
                                            </span>
                                        ) : t('staffQueue.copy')}
                                    </button>
                                    {copiedField === 'public' && (
                                        <span className="absolute -top-6 left-0 pointer-events-none text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full shadow-sm animate-fade-slide-up">
                                            <Check className="w-3.5 h-3.5 inline-block -mt-0.5 mr-0.5" aria-hidden="true" />
                                            {t('staffQueue.copied', 'Copied!')}
                                        </span>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 relative">
                                    <span className="font-semibold">{t('staffQueue.kioskUrl')}</span>
                                    <button
                                        type="button"
                                        onClick={() => copyToClipboard(queueKioskUrl, 'kiosk')}
                                        title={t('staffQueue.copy')}
                                        className={`text-gray-700 break-all text-left rounded-md px-2 py-1 -mx-2 transition border ${copiedField === 'kiosk' ? 'bg-emerald-50 border-emerald-200' : 'border-transparent hover:bg-blue-50 hover:border-blue-100'}`}
                                    >
                                        {queueKioskUrl}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => copyToClipboard(queueKioskUrl, 'kiosk')}
                                        className="text-xs font-semibold rounded-full border border-blue-100 px-2.5 py-1 text-blue-700 hover:border-blue-200"
                                    >
                                        {copiedField === 'kiosk' ? (
                                            <span className="inline-flex items-center gap-1">
                                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                                {t('staffQueue.copied', 'Copied!')}
                                            </span>
                                        ) : t('staffQueue.copy')}
                                    </button>
                                    {copiedField === 'kiosk' && (
                                        <span className="absolute -top-6 left-0 pointer-events-none text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full shadow-sm animate-fade-slide-up">
                                            <Check className="w-3.5 h-3.5 inline-block -mt-0.5 mr-0.5" aria-hidden="true" />
                                            {t('staffQueue.copied', 'Copied!')}
                                        </span>
                                    )}
                                </div>
                                {assignedServiceNames.length > 0 && (
                                    <div className="text-xs text-gray-500">{t('staffQueue.includes', { services: assignedServiceNames.join(', ') })}</div>
                                )}
                                <div className="text-xs text-gray-500">{t('staffQueue.kioskNote')}</div>
                            </div>
                        ) : (
                            <div className="text-sm text-gray-500">
                                {t('staffQueue.noPublicUrl')}
                            </div>
                        )}
                    </div>
                )}

                {activeSection === 'SETTINGS' && (
                    <div className="space-y-6">
                        {/* Auto Next Setting */}
                        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                            <h3 className="text-lg font-semibold mb-4">{t('staffQueue.autoNext')}</h3>
                            <div className="text-sm text-gray-600 mb-4">
                                {t('staffQueue.autoNextDesc')}
                            </div>
                            <label className="inline-flex items-center gap-2 text-sm font-semibold text-gray-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={autoNext}
                                    onChange={e => setAutoNext(e.target.checked)}
                                    className="w-4 h-4"
                                />
                                {t('staffQueue.enabled')}
                            </label>
                        </div>

                        {/* On-Site Booking Setting */}
                        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                            <h3 className="text-lg font-semibold mb-4">{t('staffQueue.onSiteBooking')}</h3>
                            <div className="text-sm text-gray-600 mb-4">
                                {t('staffQueue.onSiteBookingDesc')}
                            </div>
                            <label className="inline-flex items-center gap-2 text-sm font-semibold text-gray-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={onSiteBookingEnabled}
                                    onChange={e => setOnSiteBookingEnabled(e.target.checked)}
                                    className="w-4 h-4"
                                />
                                {t('staffQueue.enabled')}
                            </label>
                        </div>
                    </div>
                )}

                {activeSection === 'QUEUE' && (
                    <div className="space-y-6">
                        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm">
                            <div className="flex items-start gap-2">
                                <span className="text-base">ℹ️</span>
                                <div className="text-blue-700">
                                    <strong>{t('staffQueue.offlineVerification.title')}</strong> {t('staffQueue.offlineVerification.loadedAt')} {lastUpdated ? (() => {
                                        const fullDateTime = formatEthiopianDateTime(lastUpdated.toISOString(), i18n.language as 'en' | 'am');
                                        // Extract just the time part (after "at" or "በ")
                                        return i18n.language === 'am'
                                            ? fullDateTime.split(' በ ')[1] || fullDateTime
                                            : fullDateTime.split(' at ')[1] || fullDateTime;
                                    })() : t('staffQueue.offlineVerification.startup')} {t('staffQueue.offlineVerification.savedLocally')}
                                    <ul className="mt-2 text-xs space-y-1 list-disc ml-4">
                                        <li><strong>{t('staffQueue.offlineVerification.forCustomersInList')}</strong> {t('staffQueue.offlineVerification.useSearchBox')}</li>
                                        <li><strong>{t('staffQueue.offlineVerification.forCustomersNotInList')}</strong> {t('staffQueue.offlineVerification.manualVerify')}</li>
                                    </ul>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                {t('staffQueue.quickSearch')}
                            </label>
                            <input
                                type="text"
                                value={offlineSearch}
                                onChange={e => setOfflineSearch(e.target.value)}
                                placeholder={t('staffQueue.searchPlaceholder')}
                                className="w-full border-2 border-blue-300 bg-white p-3 rounded-lg text-sm font-medium focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                            />
                            {offlineSearch && (
                                <div className="mt-2 text-xs text-gray-600">
                                    {t('staffQueue.foundResults', {
                                        active: filteredAppointments.filter(a => ['SCHEDULED', 'WAITING', 'SERVING'].includes(a.status)).length,
                                        completed: filteredAppointments.filter(a => a.status === 'COMPLETED').length > 0
                                            ? t('staffQueue.completedCount', { count: filteredAppointments.filter(a => a.status === 'COMPLETED').length })
                                            : '',
                                        missed: filteredAppointments.filter(a => a.status === 'MISSED').length > 0
                                            ? t('staffQueue.missedCount', { count: filteredAppointments.filter(a => a.status === 'MISSED').length })
                                            : '',
                                        total: activeAppointments.length
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-sm">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
                            <div className="lg:col-span-1 border border-gray-200 rounded-xl p-4 bg-gray-50">
                                <div className="text-xs uppercase tracking-wider text-gray-500 font-bold">{t('staffQueue.nowServingSection')}</div>
                                {serving ? (
                                    <div className="mt-3">
                                        <div className="text-2xl font-bold text-gray-900">#{serving.queueNumber}</div>
                                        <div className="text-base font-semibold text-gray-800">
                                            {serving.userId?.firstName} {serving.userId?.fatherName} {serving.userId?.grandfatherName}
                                        </div>
                                        {serving.userId?.phone && (
                                            <div className="text-sm text-gray-600 mt-1">
                                                {serving.userId.phone}
                                            </div>
                                        )}
                                        <div className="text-sm text-gray-500 mt-2">{serving.serviceId?.name}</div>
                                    </div>
                                ) : (
                                    <div className="mt-3 text-sm text-gray-500">{t('staffQueue.noOneServed')}</div>
                                )}
                            </div>
                            <div className="lg:col-span-2 border border-gray-100 rounded-2xl p-4">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="text-xs uppercase tracking-wider text-gray-500 font-bold">{t('staffQueue.waitingQueue')}</div>
                                    <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                                        <button
                                            type="button"
                                            onClick={() => setShowBookingModal(true)}
                                            disabled={!onSiteBookingEnabled}
                                            title={!onSiteBookingEnabled ? t('staffQueue.onSiteBookingDisabled') : ''}
                                            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-bold ${
                                                onSiteBookingEnabled
                                                    ? 'bg-green-600 text-white hover:bg-green-700'
                                                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                            }`}
                                        >
                                            {t('staffQueue.bookForCitizen')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={serveNext}
                                            disabled={waitingList.length === 0 || Boolean(serving) || !isViewingToday}
                                            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-bold ${
                                                waitingList.length === 0 || serving || !isViewingToday
                                                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                                    : 'bg-blue-600 text-white hover:bg-blue-700'
                                            }`}
                                        >
                                            {t('staffQueue.serveNext')}
                                        </button>
                                    </div>
                                </div>
                                {waitingList.length === 0 ? (
                                    <div className="mt-3 text-sm text-gray-500">{t('staffQueue.noOneWaiting')}</div>
                                ) : (
                                    <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                                        {waitingList.map(a => (
                                            <div key={a._id} className="border border-gray-100 rounded-lg p-2 text-center">
                                                <div className="text-sm font-bold text-blue-700">#{a.queueNumber}</div>
                                                <div className="text-xs text-gray-500">{a.userId?.firstName}</div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="space-y-4 md:hidden">
                            {/* Active Queue (SCHEDULED, WAITING and SERVING) */}
                            {filteredAppointments.filter(a => ['SCHEDULED', 'WAITING', 'SERVING'].includes(a.status)).length === 0 ? (
                                <div className="text-center py-6 text-gray-500">
                                    {offlineSearch ? t('staffQueue.noMatchingAppointments', { query: offlineSearch }) : t('staffQueue.noAppointments')}
                                </div>
                            ) : filteredAppointments.filter(a => ['SCHEDULED', 'WAITING', 'SERVING'].includes(a.status)).map(a => (
                                <div key={a._id} className={`border border-gray-100 rounded-2xl p-4 shadow-sm ${offlineSearch ? 'bg-yellow-50' : 'bg-white'}`}>
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2 mb-1">
                                                <div className="text-lg font-bold text-gray-900">
                                                    {a.userId?.firstName} {a.userId?.fatherName} {a.userId?.grandfatherName}
                                                </div>
                                                {canStaffCancel(a) ? (
                                                    <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-semibold">{t('staffQueue.walkIn')}</span>
                                                ) : (
                                                    <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full font-semibold">{t('staffQueue.online')}</span>
                                                )}
                                            </div>
                                            {a.userId?.phone && (
                                                <div className="text-sm text-gray-600 mt-1">
                                                    {a.userId.phone}
                                                </div>
                                            )}
                                        </div>
                                        <div className="text-right text-sm text-gray-500">
                                            {formatDateTime(a.appointmentDate)}
                                        </div>
                                    </div>
                                    <div className="mt-3 text-sm font-semibold text-gray-900">{a.serviceId?.name}</div>
                                    <div className="text-sm text-gray-600">{a.providerName}</div>
                                    <div className="text-sm text-gray-500">{a.subCity}, {a.woreda}</div>
                                    <div className="mt-3 flex items-center justify-between">
                                        <span className={`px-2.5 py-1.5 rounded-full text-xs font-semibold ${
                                            a.status === 'SERVING' ? 'bg-yellow-100 text-yellow-800' :
                                            a.status === 'COMPLETED' ? 'bg-green-100 text-green-800' :
                                            a.status === 'MISSED' ? 'bg-red-100 text-red-800' :
                                            a.status === 'CANCELLED' ? 'bg-gray-200 text-gray-700' :
                                            a.status === 'SCHEDULED' ? 'bg-purple-100 text-purple-800' :
                                            'bg-blue-100 text-blue-800'
                                        }`}>
                                            {a.status}
                                        </span>
                                    </div>
                                    <div className="mt-4 grid grid-cols-2 gap-2">
                                        {isViewingToday && (a.status === 'SCHEDULED' || a.status === 'WAITING') && (
                                            <>
                                                <button onClick={()=>serve(a._id)} className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                    {t('staffQueue.buttons.serve')}
                                                </button>
                                                <button onClick={()=>miss(a._id)} className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                    {t('staffQueue.buttons.miss')}
                                                </button>
                                                <button onClick={()=>release(a._id)} className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                    {t('staffQueue.buttons.release')}
                                                </button>
                                                {canStaffCancel(a) && (
                                                    <button onClick={()=>openCancelModal(a._id, `${a.userId?.firstName} ${a.userId?.fatherName} - ${a.serviceId?.name}`)} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                        {t('staffQueue.buttons.cancel')}
                                                    </button>
                                                )}
                                            </>
                                        )}
                                        {a.status === 'SERVING' && (
                                            <>
                                                <button onClick={()=>complete(a._id)} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                    {t('staffQueue.buttons.complete')}
                                                </button>
                                                <button onClick={()=>requeue(a._id)} className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                    {t('staffQueue.buttons.requeue')}
                                                </button>
                                                {isViewingToday && (
                                                  <>
                                                <button onClick={()=>miss(a._id)} className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                    {t('staffQueue.buttons.miss')}
                                                </button>
                                                <button onClick={()=>release(a._id)} className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                    {t('staffQueue.buttons.release')}
                                                </button>
                                                  </>
                                                )}
                                                {canStaffCancel(a) && (
                                                    <button onClick={()=>openCancelModal(a._id, `${a.userId?.firstName} ${a.userId?.fatherName} - ${a.serviceId?.name}`)} className="col-span-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                        {t('staffQueue.buttons.cancel')}
                                                    </button>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>
                            ))}

                            {/* Completed Section (Collapsible) */}
                            {completedList.length > 0 && (
                                <div className="mt-6 border border-gray-200 rounded-xl overflow-hidden">
                                    <button
                                        type="button"
                                        onClick={() => setShowCompleted(!showCompleted)}
                                        className="w-full px-4 py-3 bg-emerald-50 hover:bg-emerald-100 flex items-center justify-between text-emerald-800 font-semibold"
                                    >
                                        <span>{t('staffQueue.completedSection')} ({completedList.length})</span>
                                        <span>{showCompleted ? '−' : '+'}</span>
                                    </button>
                                    {showCompleted && (
                                        <div className="p-4 space-y-3 bg-emerald-50/30">
                                            {completedList.map(a => (
                                                <div key={a._id} className="border border-emerald-200 rounded-lg p-3 bg-white">
                                                    <div className="font-semibold text-sm">
                                                        #{a.queueNumber} - {a.userId?.firstName} {a.userId?.fatherName} {a.userId?.grandfatherName}
                                                    </div>
                                                    <div className="text-xs text-gray-600 mt-1">{a.serviceId?.name}</div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Missed Section (Collapsible) */}
                            {missedList.length > 0 && (
                                <div className="mt-6 border border-gray-200 rounded-xl overflow-hidden">
                                    <button
                                        type="button"
                                        onClick={() => setShowMissed(!showMissed)}
                                        className="w-full px-4 py-3 bg-red-50 hover:bg-red-100 flex items-center justify-between text-red-800 font-semibold"
                                    >
                                        <span>{t('staffQueue.missedSection')} ({missedList.length})</span>
                                        <span>{showMissed ? '−' : '+'}</span>
                                    </button>
                                    {showMissed && (
                                        <div className="p-4 space-y-3 bg-red-50/30">
                                            {missedList.map(a => (
                                                <div key={a._id} className="border border-red-200 rounded-lg p-3 bg-white">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div>
                                                            <div className="font-semibold text-sm">
                                                                #{a.queueNumber} - {a.userId?.firstName} {a.userId?.fatherName} {a.userId?.grandfatherName}
                                                            </div>
                                                            <div className="text-xs text-gray-600 mt-1">{a.serviceId?.name}</div>
                                                        </div>
                                                        <button onClick={() => reactivate(a._id)} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-xs font-bold transition shrink-0">
                                                            {t('staffQueue.buttons.reactivate', 'Reactivate')}
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                        <div className="hidden md:block overflow-x-auto space-y-6">
                            {/* Active Queue Table (SCHEDULED, WAITING and SERVING) */}
                            <div>
                                <h3 className="text-lg font-semibold text-gray-800 mb-3">{t('staffQueue.activeQueue')}</h3>
                                <table className="table-auto w-full border-collapse border border-gray-300 text-base">
                                    <thead className="bg-gray-100">
                                    <tr>
                                        <th className="border px-3 py-2 text-left">{t('staffQueue.customer')}</th>
                                        <th className="border px-3 py-2 text-left">{t('staffQueue.service')}</th>
                                        <th className="border px-3 py-2 text-center">{t('staffQueue.time')}</th>
                                        <th className="border px-3 py-2 text-center">{t('staffQueue.queueNumber')}</th>
                                        <th className="border px-3 py-2 text-center">{t('staffQueue.status')}</th>
                                        <th className="border px-3 py-2 text-center">{t('staffQueue.actions')}</th>
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {filteredAppointments.filter(a => ['SCHEDULED', 'WAITING', 'SERVING'].includes(a.status)).length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="text-center py-4 text-gray-500">
                                                {offlineSearch ? t('staffQueue.noMatchingAppointments', { query: offlineSearch }) : t('staffQueue.noAppointments')}
                                            </td>
                                        </tr>
                                    ) : filteredAppointments.filter(a => ['SCHEDULED', 'WAITING', 'SERVING'].includes(a.status)).map(a => (
                                    <tr key={a._id} className={`hover:bg-gray-50 ${offlineSearch ? 'bg-yellow-50' : ''}`}>
                                        <td className="border px-3 py-3">
                                            <div className="flex items-center gap-2">
                                                <div className="font-semibold">
                                                    {a.userId?.firstName} {a.userId?.fatherName} {a.userId?.grandfatherName}
                                                </div>
                                                {canStaffCancel(a) ? (
                                                    <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-semibold">{t('staffQueue.walkIn')}</span>
                                                ) : (
                                                    <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full font-semibold">{t('staffQueue.online')}</span>
                                                )}
                                            </div>
                                            {a.userId?.phone && (
                                                <div className="text-sm text-gray-600 mt-1">
                                                    {a.userId.phone}
                                                </div>
                                            )}
                                        </td>
                                        <td className="border px-3 py-2">
                                            <div className="font-medium">{a.serviceId?.name}</div>
                                            <div className="text-xs text-gray-600">{a.providerName}</div>
                                            <div className="text-xs text-gray-500">{a.subCity}, {a.woreda}</div>
                                        </td>
                                        <td className="border px-3 py-2 text-center text-sm font-semibold">{formatDateTime(a.appointmentDate)}</td>
                                        <td className="border px-3 py-2 text-center font-bold text-blue-600 text-lg">#{a.queueNumber}</td>
                                        <td className="border px-3 py-2 text-center">
                                            <span className={`px-2 py-1 rounded text-xs font-semibold ${
                                                a.status === 'SERVING' ? 'bg-yellow-100 text-yellow-800' :
                                                a.status === 'COMPLETED' ? 'bg-green-100 text-green-800' :
                                                a.status === 'MISSED' ? 'bg-red-100 text-red-800' :
                                                a.status === 'CANCELLED' ? 'bg-gray-200 text-gray-700' :
                                                a.status === 'SCHEDULED' ? 'bg-purple-100 text-purple-800' :
                                                'bg-blue-100 text-blue-800'
                                            }`}>
                                                {a.status}
                                            </span>
                                        </td>
                                        <td className="border px-3 py-2 text-center">
                                            <div className="flex flex-wrap justify-center gap-1">
                                                {isViewingToday && (a.status === 'SCHEDULED' || a.status === 'WAITING') && (
                                                    <>
                                                        <button onClick={()=>serve(a._id)} className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm transition">
                                                            {t('staffQueue.buttons.serve')}
                                                        </button>
                                                        <button onClick={()=>miss(a._id)} className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1 rounded text-sm transition">
                                                            {t('staffQueue.buttons.miss')}
                                                        </button>
                                                        <button onClick={()=>release(a._id)} className="bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-1 rounded text-sm transition">
                                                            {t('staffQueue.buttons.release')}
                                                        </button>
                                                        {canStaffCancel(a) && (
                                                            <button onClick={()=>openCancelModal(a._id, `${a.userId?.firstName} ${a.userId?.fatherName} - ${a.serviceId?.name}`)} className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm transition">
                                                                {t('staffQueue.buttons.cancel')}
                                                            </button>
                                                        )}
                                                    </>
                                                )}
                                                {a.status === 'SERVING' && (
                                                    <>
                                                        <button onClick={()=>complete(a._id)} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm transition">
                                                            {t('staffQueue.buttons.complete')}
                                                        </button>
                                                        <button onClick={()=>requeue(a._id)} className="bg-purple-600 hover:bg-purple-700 text-white px-3 py-1 rounded text-sm transition">
                                                            {t('staffQueue.buttons.requeue')}
                                                        </button>
                                                        {isViewingToday && (
                                                          <>
                                                        <button onClick={()=>miss(a._id)} className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1 rounded text-sm transition">
                                                            {t('staffQueue.buttons.miss')}
                                                        </button>
                                                        <button onClick={()=>release(a._id)} className="bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-1 rounded text-sm transition">
                                                            {t('staffQueue.buttons.release')}
                                                        </button>
                                                          </>
                                                        )}
                                                        {canStaffCancel(a) && (
                                                            <button onClick={()=>openCancelModal(a._id, `${a.userId?.firstName} ${a.userId?.fatherName} - ${a.serviceId?.name}`)} className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm transition">
                                                                {t('staffQueue.buttons.cancel')}
                                                            </button>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                            </div>

                            {/* Completed Section (Collapsible) */}
                            {completedList.length > 0 && (
                                <div className="border border-gray-200 rounded-xl overflow-hidden">
                                    <button
                                        type="button"
                                        onClick={() => setShowCompleted(!showCompleted)}
                                        className="w-full px-4 py-3 bg-emerald-50 hover:bg-emerald-100 flex items-center justify-between text-emerald-800 font-semibold"
                                    >
                                        <span>{t('staffQueue.completedSection')} ({completedList.length})</span>
                                        <span className="text-2xl">{showCompleted ? '−' : '+'}</span>
                                    </button>
                                    {showCompleted && (
                                        <table className="table-auto w-full border-collapse border border-gray-300 text-base">
                                            <thead className="bg-emerald-50">
                                            <tr>
                                                <th className="border px-3 py-2 text-left">{t('staffQueue.customer')}</th>
                                                <th className="border px-3 py-2 text-left">{t('staffQueue.service')}</th>
                                                <th className="border px-3 py-2 text-center">{t('staffQueue.queueNumber')}</th>
                                            </tr>
                                            </thead>
                                            <tbody>
                                            {completedList.map(a => (
                                                <tr key={a._id} className="bg-white hover:bg-emerald-50/30">
                                                    <td className="border px-3 py-2">
                                                        <div className="font-semibold text-sm">
                                                            {a.userId?.firstName} {a.userId?.fatherName} {a.userId?.grandfatherName}
                                                        </div>
                                                        {a.userId?.phone && (
                                                            <div className="text-xs text-gray-600 mt-1">
                                                                {a.userId.phone}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="border px-3 py-2 text-sm">{a.serviceId?.name}</td>
                                                    <td className="border px-3 py-2 text-center font-bold text-emerald-600">#{a.queueNumber}</td>
                                                </tr>
                                            ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            )}

                            {/* Missed Section (Collapsible) */}
                            {missedList.length > 0 && (
                                <div className="border border-gray-200 rounded-xl overflow-hidden">
                                    <button
                                        type="button"
                                        onClick={() => setShowMissed(!showMissed)}
                                        className="w-full px-4 py-3 bg-red-50 hover:bg-red-100 flex items-center justify-between text-red-800 font-semibold"
                                    >
                                        <span>{t('staffQueue.missedSection')} ({missedList.length})</span>
                                        <span className="text-2xl">{showMissed ? '−' : '+'}</span>
                                    </button>
                                    {showMissed && (
                                        <table className="table-auto w-full border-collapse border border-gray-300 text-base">
                                            <thead className="bg-red-50">
                                            <tr>
                                                <th className="border px-3 py-2 text-left">{t('staffQueue.customer')}</th>
                                                <th className="border px-3 py-2 text-left">{t('staffQueue.service')}</th>
                                                <th className="border px-3 py-2 text-center">{t('staffQueue.queueNumber')}</th>
                                                <th className="border px-3 py-2 text-center">{t('staffQueue.actions')}</th>
                                            </tr>
                                            </thead>
                                            <tbody>
                                            {missedList.map(a => (
                                                <tr key={a._id} className="bg-white hover:bg-red-50/30">
                                                    <td className="border px-3 py-2">
                                                        <div className="font-semibold text-sm">
                                                            {a.userId?.firstName} {a.userId?.fatherName} {a.userId?.grandfatherName}
                                                        </div>
                                                        {a.userId?.phone && (
                                                            <div className="text-xs text-gray-600 mt-1">
                                                                {a.userId.phone}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="border px-3 py-2 text-sm">{a.serviceId?.name}</td>
                                                    <td className="border px-3 py-2 text-center font-bold text-red-600">#{a.queueNumber}</td>
                                                    <td className="border px-3 py-2 text-center">
                                                        <button onClick={() => reactivate(a._id)} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm transition">
                                                            {t('staffQueue.buttons.reactivate', 'Reactivate')}
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            )}
                        </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Staff-Assisted Booking Modal */}
            <StaffAssistedBookingModal
                open={showBookingModal}
                onClose={() => setShowBookingModal(false)}
                onSuccess={() => {
                    // Refresh queue list in background — don't close modal here.
                    // The modal shows a success message for 8s so staff can write queue# on paper,
                    // then calls onClose() itself after the timer.
                    fetchAppointments();
                }}
                assignedServiceIds={assignedServices.map(s => s._id).filter(Boolean) as string[]}
            />

            {/* Cancel Confirmation Modal */}
            {cancelModal.show && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg max-w-md w-full p-4 sm:p-6 shadow-xl max-h-[90vh] overflow-y-auto">
                        <h3 className="text-lg font-bold text-gray-900 mb-2">{t('staffQueue.cancelModal.title')}</h3>
                        <p className="text-sm text-gray-600 mb-4">{cancelModal.appointmentInfo}</p>

                        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
                            <p className="text-sm text-yellow-800">
                                <strong>{t('staffQueue.cancelModal.warning')}</strong> {t('staffQueue.cancelModal.permanent')}
                            </p>
                        </div>

                        <div className="mb-4">
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                {t('staffQueue.cancelModal.reasonLabel')} <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500"
                            >
                                <option value="">{t('staffQueue.cancelModal.selectReason')}</option>
                                <option value="NO_SHOW">{t('staffQueue.cancelModal.reasons.noShow')}</option>
                                <option value="CITIZEN_REQUESTED">{t('staffQueue.cancelModal.reasons.citizenRequested')}</option>
                                <option value="WRONG_BOOKING">{t('staffQueue.cancelModal.reasons.wrongBooking')}</option>
                                <option value="DUPLICATE">{t('staffQueue.cancelModal.reasons.duplicate')}</option>
                                <option value="OTHER">{t('staffQueue.cancelModal.reasons.other')}</option>
                            </select>
                        </div>

                        <div className="flex items-center justify-end gap-3">
                            <button
                                type="button"
                                onClick={closeCancelModal}
                                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-semibold hover:bg-gray-50 transition"
                            >
                                {t('common.cancel')}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    if (!cancelReason) {
                                        setError(t('staffQueue.cancelModal.reasonRequired'));
                                        return;
                                    }
                                    if (cancelModal.appointmentId) {
                                        cancelAppointment(cancelModal.appointmentId, cancelReason);
                                    }
                                }}
                                disabled={!cancelReason}
                                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition"
                            >
                                {t('staffQueue.cancelModal.confirmCancel')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Ethiopian Calendar Modal */}
            {showCalendar && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg max-w-md w-full p-4 sm:p-6 shadow-xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-bold text-gray-900">{t('staffQueue.selectDate')}</h3>
                            <button
                                type="button"
                                onClick={() => setShowCalendar(false)}
                                className="text-gray-400 hover:text-gray-600 transition"
                            >
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        <Calendar
                            selectedDate={selectedDate}
                            onDateSelect={(date) => {
                                setSelectedDate(date);
                                setShowCalendar(false);
                            }}
                            serviceId=""
                            slotInterval={60}
                            bookedSlotsByDate={{}}
                        />
                    </div>
                </div>
            )}
        </Layout>
    );
}
