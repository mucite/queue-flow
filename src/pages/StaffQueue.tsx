import { useCallback, useEffect, useMemo, useState } from 'react';
import axiosInstance from '../api/axios';
import axios from 'axios';
import Layout from '../components/Layout';
import { useTranslation } from 'react-i18next';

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
        phone: string;
        fin?: string;
    };
    queueNumber: number;
    status: 'WAITING' | 'SERVING' | 'COMPLETED' | 'MISSED' | 'CANCELLED';
    providerName: string;
    subCity: string;
    woreda: string;
    assignedDeskNumber?: number;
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

export default function StaffQueue() {
    const { t } = useTranslation();
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [error, setError] = useState('');
    const [staffProfile, setStaffProfile] = useState<StaffProfile | null>(null);
    const [autoNext, setAutoNext] = useState(true);
    const [activeSection, setActiveSection] = useState<'OVERVIEW' | 'QUEUE' | 'DISPLAY' | 'SETTINGS'>('QUEUE');
    const [offlineSearch, setOfflineSearch] = useState('');
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    const today = new Date().toISOString().split('T')[0];
    const STORAGE_KEY = `staff_appointments_${today}`;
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

    const fetchAppointments = useCallback(async () => {
        try {
            const res = await axiosInstance.get(`/appointments/today?date=${today}`);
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

            // Try to load from localStorage if online fetch fails
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                try {
                    const { data, timestamp } = JSON.parse(stored);
                    setAppointments(data);
                    setLastUpdated(new Date(timestamp));
                    setError('Using offline data (network unavailable)');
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
                ? t('staffQueue.errors.providerAssignmentRequired')
                : backendMessage || t('staffQueue.errors.fetchFailed');
            setError(friendlyMessage);
            return [];
        }
    }, [today, STORAGE_KEY]);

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

        // Then fetch fresh data
        const loadData = async () => {
            await fetchAppointments();
            fetchStaffProfile();
        };
        void loadData();
    }, [fetchAppointments, today, STORAGE_KEY]);

    const filteredAppointments = useMemo(() => {
        if (!offlineSearch.trim()) return appointments;

        const searchTerm = offlineSearch.toLowerCase().trim();
        return appointments.filter(appointment => {
            // Search by queue number
            if (appointment.queueNumber.toString().includes(searchTerm)) return true;

            // Search by customer name
            const fullName = `${appointment.userId?.firstName || ''} ${appointment.userId?.fatherName || ''} ${appointment.userId?.grandfatherName || ''}`.toLowerCase();
            if (fullName.includes(searchTerm)) return true;

            // Search by phone
            if (appointment.userId?.phone?.includes(searchTerm)) return true;

            // Search by FIN
            if (appointment.userId?.fin?.toLowerCase().includes(searchTerm)) return true;

            return false;
        });
    }, [appointments, offlineSearch]);

    const waitingList = useMemo(
        () => filteredAppointments.filter(a => a.status === 'WAITING').sort((a, b) => a.queueNumber - b.queueNumber),
        [filteredAppointments]
    );
    const serving = useMemo(
        () => filteredAppointments.find(a => a.status === 'SERVING'),
        [filteredAppointments]
    );
    const stats = useMemo(() => ({
        total: filteredAppointments.length,
        waiting: filteredAppointments.filter(a => a.status === 'WAITING').length,
        serving: filteredAppointments.filter(a => a.status === 'SERVING').length,
        completed: filteredAppointments.filter(a => a.status === 'COMPLETED').length,
        missed: filteredAppointments.filter(a => a.status === 'MISSED').length,
        cancelled: filteredAppointments.filter(a => a.status === 'CANCELLED').length
    }), [filteredAppointments]);

    const formatDateTime = (isoString: string) => {
        const d = new Date(isoString);
        return d.toLocaleString([], { timeStyle: 'short' });
    };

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

    const serve = async (id: string) => updateStatusOptimistic(id, 'SERVING', 'serve');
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
    const miss = async (id: string) => updateStatusOptimistic(id, 'MISSED', 'miss');
    const release = async (id: string) => updateStatusOptimistic(id, 'CANCELLED', 'release');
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
    const serveNext = async () => {
        const next = waitingList[0];
        if (!next) return;
        await serve(next._id);
        await fetchAppointments();
    };

    const copyToClipboard = async (value: string) => {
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
        } catch (err) {
            console.error(err);
        }
    };

    return (
        <Layout>
            <div className="max-w-6xl mx-auto bg-white p-6 rounded-2xl shadow-sm mt-6 border border-gray-100">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
                    <div>
                        <h2 className="text-2xl font-semibold text-blue-800">{t('staffQueue.title')}</h2>
                        <div className="text-sm text-gray-500 mt-1">
                            {assignedServiceNames.length > 0 ? `${t('staffQueue.services')}: ${assignedServiceNames.join(', ')}` : `${t('staffQueue.services')}: —`}
                            {staffProfile?.assignedDeskNumber ? ` • ${t('staffQueue.counter')} ${staffProfile.assignedDeskNumber}` : ` • ${t('staffQueue.counter')} —`}
                            {staffProfile?.staffRoleTitle ? ` • ${staffProfile.staffRoleTitle}` : ''}
                        </div>
                    </div>
                </div>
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
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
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
                            <div className="p-4 rounded-xl border border-gray-100 bg-gray-100 text-center">
                                <div className="text-xs uppercase tracking-wider text-gray-500 font-bold">{t('staffQueue.stats.cancelled')}</div>
                                <div className="mt-2 text-2xl font-extrabold text-gray-700">{stats.cancelled}</div>
                            </div>
                        </div>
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
                )}

                {activeSection === 'DISPLAY' && (
                    <div className="grid gap-4 md:grid-cols-3">
                        <div className="md:col-span-2 border border-gray-100 rounded-2xl p-4 bg-gray-50">
                            <div className="text-xs uppercase tracking-wider text-gray-500 font-bold">{t('staffQueue.queueDisplay')}</div>
                            {combinedSlug ? (
                                <div className="mt-3 space-y-2 text-sm text-gray-700">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-semibold">{t('staffQueue.publicUrl')}</span>
                                        <span className="text-gray-600">{queueDisplayUrl}</span>
                                        <button
                                            type="button"
                                            onClick={() => copyToClipboard(queueDisplayUrl)}
                                            className="text-xs font-semibold rounded-full border border-blue-100 px-2.5 py-1 text-blue-700 hover:border-blue-200"
                                        >
                                            {t('staffQueue.copy')}
                                        </button>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-semibold">{t('staffQueue.kioskUrl')}</span>
                                        <span className="text-gray-600">{queueKioskUrl}</span>
                                        <button
                                            type="button"
                                            onClick={() => copyToClipboard(queueKioskUrl)}
                                            className="text-xs font-semibold rounded-full border border-blue-100 px-2.5 py-1 text-blue-700 hover:border-blue-200"
                                        >
                                            {t('staffQueue.copy')}
                                        </button>
                                    </div>
                                    {assignedServiceNames.length > 0 && (
                                        <div className="text-xs text-gray-500">{t('staffQueue.includes', { services: assignedServiceNames.join(', ') })}</div>
                                    )}
                                    <div className="text-xs text-gray-500">{t('staffQueue.kioskNote')}</div>
                                </div>
                            ) : (
                                <div className="mt-3 text-sm text-gray-500">
                                    {t('staffQueue.noPublicUrl')}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeSection === 'SETTINGS' && (
                    <div className="border border-gray-100 rounded-2xl p-4 bg-white max-w-md">
                        <div className="text-xs uppercase tracking-wider text-gray-500 font-bold">{t('staffQueue.autoNext')}</div>
                        <div className="mt-3 text-sm text-gray-600">
                            {t('staffQueue.autoNextDesc')}
                        </div>
                        <label className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-gray-700">
                            <input
                                type="checkbox"
                                checked={autoNext}
                                onChange={e => setAutoNext(e.target.checked)}
                            />
                            {t('staffQueue.enabled')}
                        </label>
                    </div>
                )}

                {activeSection === 'QUEUE' && (
                    <>
                        <div className="mb-4 bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm">
                            <div className="flex items-start gap-2">
                                <span className="text-base">ℹ️</span>
                                <div className="text-blue-700">
                                    <strong>Offline Verification:</strong> Appointments loaded at {lastUpdated ? lastUpdated.toLocaleTimeString() : 'startup'} are saved locally.
                                    <ul className="mt-2 text-xs space-y-1 list-disc ml-4">
                                        <li><strong>For customers in this list:</strong> Use search box below (works offline)</li>
                                        <li><strong>For customers NOT in list:</strong> Ask them to show full booking confirmation on their phone. Manually verify all details (queue#, name, date, service, "PAID" status). When internet returns, confirm in system.</li>
                                        <li><strong>Data age:</strong> {lastUpdated && `${Math.floor((Date.now() - lastUpdated.getTime()) / 60000)} minutes old`}</li>
                                    </ul>
                                </div>
                            </div>
                        </div>

                        <div className="mb-4">
                            <label className="block text-xs font-semibold text-gray-600 mb-1">
                                🔍 Quick Search (works offline)
                            </label>
                            <input
                                type="text"
                                value={offlineSearch}
                                onChange={e => setOfflineSearch(e.target.value)}
                                placeholder="Search by queue number, name, phone, or FIN..."
                                className="w-full border-2 border-blue-300 bg-white p-3 rounded-lg text-sm font-medium focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                            />
                            {offlineSearch && (
                                <div className="mt-1 text-xs text-gray-600">
                                    Found {filteredAppointments.length} of {appointments.length} appointments
                                </div>
                            )}
                        </div>

                        <div className="grid lg:grid-cols-3 gap-4 mb-6">
                            <div className="lg:col-span-1 border border-gray-100 rounded-2xl p-4 bg-gray-50">
                                <div className="text-xs uppercase tracking-wider text-gray-500 font-bold">{t('staffQueue.nowServingSection')}</div>
                                {serving ? (
                                    <div className="mt-3">
                                        <div className="text-2xl font-bold text-gray-900">#{serving.queueNumber}</div>
                                        <div className="text-base font-semibold text-gray-800">
                                            {serving.userId?.firstName} {serving.userId?.fatherName} {serving.userId?.grandfatherName}
                                        </div>
                                        <div className="text-sm text-gray-600 mt-1">
                                            {serving.userId?.fin ? `FIN ${serving.userId.fin}` : 'FIN —'} • {serving.userId?.phone || 'Phone —'}
                                        </div>
                                        <div className="text-sm text-gray-500 mt-2">{serving.serviceId?.name}</div>
                                    </div>
                                ) : (
                                    <div className="mt-3 text-sm text-gray-500">{t('staffQueue.noOneServed')}</div>
                                )}
                            </div>
                            <div className="lg:col-span-2 border border-gray-100 rounded-2xl p-4">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="text-xs uppercase tracking-wider text-gray-500 font-bold">{t('staffQueue.waitingQueue')}</div>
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
                            {filteredAppointments.length === 0 ? (
                                <div className="text-center py-6 text-gray-500">
                                    {offlineSearch ? `No appointments match "${offlineSearch}"` : t('staffQueue.noAppointments')}
                                </div>
                            ) : filteredAppointments.map(a => (
                                <div key={a._id} className={`border border-gray-100 rounded-2xl p-4 shadow-sm ${offlineSearch ? 'bg-yellow-50' : 'bg-white'}`}>
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className="text-lg font-bold text-gray-900">
                                                {a.userId?.firstName} {a.userId?.fatherName} {a.userId?.grandfatherName}
                                            </div>
                                            <div className="text-sm text-gray-600 mt-1">
                                                {a.userId?.fin ? `FIN ${a.userId.fin}` : 'FIN —'} • {a.userId?.phone || 'Phone —'}
                                            </div>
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
                                            'bg-blue-100 text-blue-800'
                                        }`}>
                                            {a.status}
                                        </span>
                                    </div>
                                    <div className="mt-4 grid grid-cols-2 gap-2">
                                        {a.status === 'WAITING' && (
                                            <>
                                                <button onClick={()=>serve(a._id)} className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                    {t('staffQueue.buttons.serve')}
                                                </button>
                                                <button onClick={()=>miss(a._id)} className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                    {t('staffQueue.buttons.miss')}
                                                </button>
                                                <button onClick={()=>release(a._id)} className="col-span-2 bg-gray-700 hover:bg-gray-800 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                    {t('staffQueue.buttons.release')}
                                                </button>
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
                                                <button onClick={()=>miss(a._id)} className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                    {t('staffQueue.buttons.miss')}
                                                </button>
                                                <button onClick={()=>release(a._id)} className="bg-gray-700 hover:bg-gray-800 text-white px-4 py-2 rounded-lg text-sm font-bold transition">
                                                    {t('staffQueue.buttons.release')}
                                                </button>
                                            </>
                                        )}
                                        {a.status === 'COMPLETED' && (
                                            <span className="text-gray-400 text-xs italic">{t('staffQueue.buttons.finished')}</span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="hidden md:block overflow-x-auto">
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
                                {filteredAppointments.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="text-center py-4 text-gray-500">
                                            {offlineSearch ? `No appointments match "${offlineSearch}"` : t('staffQueue.noAppointments')}
                                        </td>
                                    </tr>
                                ) : filteredAppointments.map(a => (
                                    <tr key={a._id} className={`hover:bg-gray-50 ${offlineSearch ? 'bg-yellow-50' : ''}`}>
                                        <td className="border px-3 py-3">
                                            <div className="font-semibold">
                                                {a.userId?.firstName} {a.userId?.fatherName} {a.userId?.grandfatherName}
                                            </div>
                                            <div className="text-sm text-gray-600">
                                                {a.userId?.fin ? `FIN ${a.userId.fin}` : 'FIN —'} • {a.userId?.phone || 'Phone —'}
                                            </div>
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
                                                'bg-blue-100 text-blue-800'
                                            }`}>
                                                {a.status}
                                            </span>
                                        </td>
                                        <td className="border px-3 py-2 text-center">
                                            <div className="flex justify-center space-x-2">
                                                {a.status === 'WAITING' && (
                                                    <>
                                                        <button onClick={()=>serve(a._id)} className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm transition">
                                                            {t('staffQueue.buttons.serve')}
                                                        </button>
                                                        <button onClick={()=>miss(a._id)} className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1 rounded text-sm transition">
                                                            {t('staffQueue.buttons.miss')}
                                                        </button>
                                                        <button onClick={()=>release(a._id)} className="bg-gray-700 hover:bg-gray-800 text-white px-3 py-1 rounded text-sm transition">
                                                            {t('staffQueue.buttons.release')}
                                                        </button>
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
                                                        <button onClick={()=>miss(a._id)} className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1 rounded text-sm transition">
                                                            {t('staffQueue.buttons.miss')}
                                                        </button>
                                                        <button onClick={()=>release(a._id)} className="bg-gray-700 hover:bg-gray-800 text-white px-3 py-1 rounded text-sm transition">
                                                            {t('staffQueue.buttons.release')}
                                                        </button>
                                                    </>
                                                )}
                                                {a.status === 'COMPLETED' && (
                                                    <span className="text-gray-400 text-sm italic">{t('staffQueue.buttons.finished')}</span>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
        </Layout>
    );
}
