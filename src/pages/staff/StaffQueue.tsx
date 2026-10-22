import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CopyableUrl from '../../components/ui/CopyableUrl';
import Modal from '../../components/ui/Modal';
import SearchInput from '../../components/ui/SearchInput';
import Select from '../../components/ui/Select';
import { FieldShell } from '../../components/ui/Field';
import QueueRowActions from '../../components/staff/QueueRowActions';
import ClinicTools from '../../components/staff/ClinicTools';
import type { Priority } from '../../data/priorities';
import axiosInstance from '../../api/axios';
import axios from 'axios';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';
import { formatEthiopianDateOnly, formatEthiopianDateTime, formatEthiopianTimeOnly } from '../../utils/ethiopian';
import StaffAssistedBookingModal from '../../components/staff/StaffAssistedBookingModal';
import Calendar from '../../components/ui/Calendar';
import { formatTicket } from '../../utils/ticket';
import { toDateObject, type BackendDateResponse } from '../../utils/dateResponse';
import { serverClockOffset } from '../../utils/queueCache';
import { placeLabel, placeWord } from '../../data/categories';
import { useWakeLock } from '../../hooks/useWakeLock';

/** Server default NO_SHOW_GRACE_MINUTES: no no-show before 15 minutes past the booked time */
const NO_SHOW_GRACE_MS = 15 * 60_000;

interface Appointment {
    _id: string;
    serviceId: {
        name: string;
        subCity?: string;
        woreda?: string;
        category?: string;
        _id?: string;
        deskCount?: number;
        deskLabels?: string[];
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
    calledAt?: string | BackendDateResponse;
    arrivedAt?: string | BackendDateResponse;   // only presence matters
    onHoldSince?: string | BackendDateResponse; // stepped away, coming back
    paymentMethod?: string;
    patientName?: string;   // booked on a relative's phone
    assistedByStaff?: string; // set when staff booked it at the desk
    cardNumber?: string;
    priority?: Priority;
}

// Emergencies, then other priority patients, then the rest, by number within
// each. The server counts "ahead of you" and orders the TV the same way.
const priorityRank = (a: Appointment) => (a.priority === 'EMERGENCY' ? 0 : a.priority ? 1 : 2);
const lineOrder = (a: Appointment, b: Appointment) => priorityRank(a) - priorityRank(b) || a.queueNumber - b.queueNumber;

interface StaffProfile {
    firstName: string;
    fatherName: string;
    role: string;
    assignedDeskNumber?: number;
    assignedServiceIds?: Array<{ _id?: string; name?: string; publicSlug?: string; deskCount?: number; deskLabels?: string[]; category?: string }>;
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
    const [activeSection, setActiveSection] = useState<'QUEUE' | 'DISPLAY' | 'SETTINGS'>('QUEUE');
    const [offlineSearch, setOfflineSearch] = useState('');
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    // Server clock minus this PC's, so the "not here yet" timer counts from the call
    const [clockOffset, setClockOffset] = useState<number | null>(null);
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

    // `silent`: refreshes after a tap or on a timer, which shouldn't blur the
    // page with the loading overlay; the screen has already updated
    const fetchAppointments = useCallback(async (silent = false) => {
        try {
            const res = await axiosInstance.get(`/appointments/today?date=${selectedDate}`, { silent });
            const offset = serverClockOffset(res.headers?.['x-server-time']);
            if (offset !== null) setClockOffset(offset);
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

    // A provider runs the same queue screen over all of their own services;
    // staff over the services they were assigned.
    const fetchStaffProfile = async () => {
        try {
            const res = await axiosInstance.get('/users/me');
            if (res.data?.role === 'PROVIDER') {
                const servicesRes = await axiosInstance.get('/providers/me/services');
                setStaffProfile({ ...res.data, assignedServiceIds: servicesRes.data || [] });
            } else {
                setStaffProfile(res.data);
            }
        } catch (err) {
            console.error(err);
        }
    };
    const isProvider = staffProfile?.role === 'PROVIDER';
    // The business's sector names its places: room, chair, office or window
    const sector = staffProfile?.assignedServiceIds?.find(sv => sv.category)?.category ?? appointments.find(a => a.serviceId?.category)?.serviceId.category;
    // Where a call goes: staff with a window of their own (a bank teller, a
    // doctor calling their own patients) call to it. Anyone without one, the
    // provider or a receptionist, picks the room or chair per call when the
    // service has several: a clinic's reception sends each patient to a doctor.
    const fixedDesk = isProvider ? null : (staffProfile?.assignedDeskNumber ?? null);
    const [pickFor, setPickFor] = useState<Appointment | null>(null);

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
                        const todayDate = new Date(getAddisToday());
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
                // eslint-disable-next-line react-hooks/set-state-in-effect -- shows the cached queue for the newly selected date (STORAGE_KEY follows it) until the fetch below resolves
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
        const start = () => { id = window.setInterval(() => { void fetchAppointments(true); }, 15_000); };
        const stop = () => { if (id !== null) { window.clearInterval(id); id = null; } };
        const onVisibility = () => { if (document.hidden) stop(); else start(); };
        if (!document.hidden) start();
        document.addEventListener('visibilitychange', onVisibility);
        return () => { stop(); document.removeEventListener('visibilitychange', onVisibility); };
    }, [selectedDate, today, fetchAppointments]);

    // SSE: instant update pushed from backend; auto-reconnects on failure
    useEffect(() => {
        const baseUrl = import.meta.env.VITE_API_URL || '/api';
        let es: EventSource | null = null;
        let retryTimer: number | null = null;
        let destroyed = false;

        const connect = () => {
            if (destroyed) return;
            es = new EventSource(`${baseUrl}/events`, { withCredentials: true });
            const refresh = () => { void fetchAppointments(true); };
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
            if (appointment.patientName?.toLowerCase().includes(searchTerm)) return true;
            if (appointment.cardNumber?.toLowerCase().includes(searchTerm)) return true;

            // Search by phone
            return !!appointment.userId?.phone?.includes(searchTerm);
        });
    }, [activeAppointments, offlineSearch]);

    // The counter and Call next ignore the search; only the Up next list follows it.
    // Someone who stepped away (sent for a test) is out of the line until called back.
    const waitingList = useMemo(() => {
        return activeAppointments.filter(a => ['SCHEDULED', 'WAITING'].includes(a.status) && !a.onHoldSince).sort(lineOrder);
    }, [activeAppointments]);
    // Nobody is called before their booked time (walk-ins are always due), so
    // Call next and auto-next take the first in line whose time has come.
    // Late is fine: a busy day just calls them when it gets to them.
    const [now, setNow] = useState(Date.now);
    useEffect(() => {
        const tick = window.setInterval(() => setNow(Date.now()), 15_000);
        return () => window.clearInterval(tick);
    }, []);
    const isDue = (a: Appointment, at = now) => !(Date.parse(a.appointmentDate) > at);
    // A no-show can only be recorded once the grace period after the booked
    // time is over (the server enforces the same NO_SHOW_GRACE_MINUTES)
    const noShowAllowed = (a: Appointment) => !(Date.parse(a.appointmentDate) + NO_SHOW_GRACE_MS > now);
    const nextDue = waitingList.find(a => isDue(a));
    const timeOf = (a: Appointment) => formatEthiopianTimeOnly(a.appointmentDate, i18n.language as 'en' | 'am');
    const awayList = useMemo(() => {
        return activeAppointments.filter(a => a.status === 'WAITING' && a.onHoldSince).sort((a, b) => a.queueNumber - b.queueNumber);
    }, [activeAppointments]);
    // The window this screen works: staff have one assigned, a provider picks
    // one when the service has several. The card shows that window's person;
    // anyone being served at another window is listed under it.
    const myDesk = fixedDesk;
    const servingAll = useMemo(
        () => activeAppointments
            .filter(a => a.status === 'SERVING')
            .sort((a, b) => (toDateObject(a.calledAt)?.getTime() ?? 0) - (toDateObject(b.calledAt)?.getTime() ?? 0)),
        [activeAppointments]
    );
    const serving = myDesk
        ? servingAll.find(a => a.assignedDeskNumber === myDesk) ?? servingAll.find(a => !a.assignedDeskNumber)
        : servingAll[0];
    const otherServing = servingAll.filter(a => a !== serving);
    // The rooms or chairs to offer when sending someone: a busy one shows who
    // is in it and can't be picked (the server refuses it anyway)
    const pickPlaces = pickFor
        ? Array.from({ length: pickFor.serviceId?.deskCount ?? 1 }, (_, i) => i + 1).map(desk => {
            const inIt = servingAll.find(a => a.serviceId?._id === pickFor.serviceId?._id && a.assignedDeskNumber === desk);
            return {
                desk,
                label: placeLabel(pickFor.serviceId?.category ?? sector, i18n.language, desk, pickFor.serviceId?.deskLabels),
                busyWith: inIt ? formatTicket(inIt.queueNumber) : '',
            };
        })
        : [];
    const completedList = useMemo(
        () => filteredAppointments.filter(a => a.status === 'COMPLETED').sort((a, b) => b.queueNumber - a.queueNumber),
        [filteredAppointments]
    );
    const missedList = useMemo(
        () => filteredAppointments.filter(a => ['MISSED', 'MISSED_TIMEOUT', 'MISSED_EXPIRED'].includes(a.status)).sort((a, b) => b.queueNumber - a.queueNumber),
        [filteredAppointments]
    );
    const stats = useMemo(() => ({
        total: activeAppointments.length,
        waiting: waitingList.length, // same count as Up next: people who stepped away aren't in the line
        serving: activeAppointments.filter(a => a.status === 'SERVING').length,
        completed: activeAppointments.filter(a => a.status === 'COMPLETED').length,
        missed: activeAppointments.filter(a => ['MISSED', 'MISSED_TIMEOUT', 'MISSED_EXPIRED'].includes(a.status)).length
    }), [activeAppointments, waitingList]);

    // Booked at the desk. paymentMethod was never set by the API, so every
    // booking showed as Online; assistedByStaff is what the API records.
    const canStaffCancel = (appointment: Appointment) => {
        return Boolean(appointment.assistedByStaff) || appointment.paymentMethod === 'WALK_IN_ASSISTED';
    };
    // A walk-in with no phone is stored against a placeholder account
    // ("walkin-<business>"); show that as such, never the placeholder itself
    const noPhone = (a: Appointment) => Boolean(a.userId?.phone?.startsWith('walkin-'));
    const phoneOf = (a: Appointment) => (noPhone(a) ? t('staffQueue.noPhone', 'No phone') : a.userId?.phone);

    const isViewingToday = selectedDate === today;
    // A reception screen that locks itself stops showing who to call next
    useWakeLock(isViewingToday && activeSection === 'QUEUE');

    const updateStatusOptimistic = async (id: string, nextStatus: Appointment['status'], endpoint: string, body?: Record<string, unknown>) => {
        setError('');
        const previous = appointments;
        setAppointments(current => current.map(app => (
            app._id === id ? { ...app, status: nextStatus } : app
        )));
        try {
            await axiosInstance.patch(`/appointments/${id}/${endpoint}`, body, { silent: true });
            return true;
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : '';
            setError(message || t('staffQueue.errors.updateFailed'));
            setAppointments(previous);
            return false;
        }
    };

    // `desk`: the room or chair to send them to. Left out, someone without a
    // window of their own is asked which, when the service has several.
    const serve = async (id: string, desk?: number) => {
        const appt = appointments.find(a => a._id === id);
        if (desk === undefined && !fixedDesk && (appt?.serviceId?.deskCount ?? 1) > 1) {
            setPickFor(appt ?? null);
            return;
        }
        setPickFor(null);
        await updateStatusOptimistic(id, 'SERVING', 'serve', desk ? { deskNumber: desk } : undefined);
        // Refetch for the server's call time and window
        await fetchAppointments(true);
    };
    // After Complete or Not here, auto-next calls the next in line (never
    // someone who stepped away) so staff don't need a second tap.
    // The next one goes to the room that just came free, when it's for the
    // same service; another service's rooms are asked for.
    const callNextAfter = async (freed?: { desk?: number; serviceId?: string }) => {
        const latest: Appointment[] = await fetchAppointments(true);
        if (!autoNext) return;
        const next = latest
            .filter(a => ['SCHEDULED', 'WAITING'].includes(a.status) && !a.onHoldSince && isDue(a, Date.now()))
            .sort(lineOrder)[0];
        const sameService = freed?.serviceId && next?.serviceId?._id === freed.serviceId;
        if (next) await serve(next._id, !fixedDesk && sameService ? freed.desk : undefined);
    };
    const deskOf = (id: string) => {
        const appt = appointments.find(a => a._id === id);
        return { desk: appt?.assignedDeskNumber, serviceId: appt?.serviceId?._id };
    };
    const complete = async (id: string) => {
        const freed = deskOf(id);
        if (await updateStatusOptimistic(id, 'COMPLETED', 'complete')) await callNextAfter(freed);
    };
    const hold = async (id: string) => {
        const freed = deskOf(id);
        const stamp = new Date().toISOString();
        setAppointments(current => current.map(app => (
            app._id === id ? { ...app, status: 'WAITING', onHoldSince: stamp, arrivedAt: undefined, calledAt: undefined } : app
        )));
        try {
            await axiosInstance.patch(`/appointments/${id}/hold`, undefined, { silent: true });
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : '';
            setError(message || t('staffQueue.errors.holdFailed'));
        }
        await callNextAfter(freed);
    };
    const markArrived = async (id: string) => {
        setError('');
        const previous = appointments;
        const stamp = new Date().toISOString();
        setAppointments(current => current.map(app => (app._id === id ? { ...app, arrivedAt: stamp } : app)));
        try {
            await axiosInstance.patch(`/appointments/${id}/arrived`, undefined, { silent: true });
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : '';
            setError(message || t('staffQueue.errors.arrivedFailed'));
            setAppointments(previous);
        }
    };
    const returnToLine = async (id: string) => {
        setError('');
        setAppointments(current => current.map(app => (app._id === id ? { ...app, onHoldSince: undefined } : app)));
        try {
            await axiosInstance.patch(`/appointments/${id}/requeue`, undefined, { silent: true });
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : '';
            setError(message || t('staffQueue.errors.updateFailed'));
        }
        await fetchAppointments(true);
    };
    const miss = async (id: string) => {
        const freed = deskOf(id);
        if (await updateStatusOptimistic(id, 'MISSED', 'miss')) await callNextAfter(freed);
        else await fetchAppointments(true);
    };
    const release = async (id: string) => {
        await updateStatusOptimistic(id, 'CANCELLED', 'release');
        await fetchAppointments(true);
    };

    const cancelAppointment = async (id: string, reason: string) => {
        setError('');
        try {
            // Staff uses the release endpoint (sets status to CANCELLED with reason)
            await axiosInstance.patch(`/appointments/${id}/release`, { reason });
            await fetchAppointments(true);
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

    const reactivate = async (id: string) => {
        setError('');
        try {
            await axiosInstance.patch(`/appointments/${id}/reactivate`, undefined, { silent: true });
            await fetchAppointments(true);
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : '';
            setError(message || t('staffQueue.errors.reactivateFailed', 'Failed to reactivate appointment'));
        }
    };
    const serveNext = async () => {
        const next = nextDue;
        if (!next) return;
        await serve(next._id);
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
                        {isProvider && (
                            <Link to="/provider" className="inline-flex items-center text-sm font-semibold text-blue-600 hover:text-blue-700 mb-1">
                                ← {t('staffQueue.backToDashboard')}
                            </Link>
                        )}
                        <h2 className="text-2xl font-bold text-gray-800">{isProvider ? t('staffQueue.providerTitle') : t('staffQueue.title')}</h2>
                        <div className="text-sm text-gray-500 mt-1">
                            {assignedServiceNames.length > 0 ? `${t('staffQueue.services')}: ${assignedServiceNames.join(', ')}` : ''}
                            {!isProvider && staffProfile?.assignedDeskNumber ? ` • ${placeLabel(sector, i18n.language, staffProfile.assignedDeskNumber, staffProfile.assignedServiceIds?.find(sv => sv.deskLabels?.length)?.deskLabels)}` : ''}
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
                                <span className="truncate">{formatEthiopianDateOnly(selectedDate, i18n.language as 'en' | 'am')}</span>
                            </button>
                        </div>
                        <button
                            type="button"
                            onClick={() => void fetchAppointments()}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold flex items-center justify-center gap-2 transition"
                        >
                            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            {t('staffQueue.refreshQueue')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowBookingModal(true)}
                            disabled={!onSiteBookingEnabled}
                            title={!onSiteBookingEnabled ? t('staffQueue.onSiteBookingDisabled') : ''}
                            className="px-4 py-2 rounded-lg font-semibold bg-green-600 hover:bg-green-700 text-white disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed transition"
                        >
                            {t('staffQueue.bookForCitizen')}
                        </button>
                    </div>
                </div>
                {!isViewingToday && (
                    <div className="mb-4 px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800 flex items-center gap-2">
                        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>{t('staffQueue.viewOnlyMode', 'View only, switch back to today to serve, miss, or release appointments.')}</span>
                    </div>
                )}
                <div className="flex gap-2 overflow-x-auto" role="tablist">
                    {([
                        { key: 'QUEUE', label: t('staffQueue.tabs.queue') },
                        { key: 'DISPLAY', label: t('staffQueue.tabs.display') },
                        { key: 'SETTINGS', label: t('staffQueue.tabs.settings') }
                    ] as const).map(item => (
                        <button
                            key={item.key}
                            type="button"
                            role="tab"
                            aria-selected={activeSection === item.key}
                            onClick={() => setActiveSection(item.key)}
                            className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold border transition ${
                                activeSection === item.key
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                            }`}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
                {error && (
                    <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-sm relative mb-4" role="alert">
                        <span className="block sm:inline text-sm">{error}</span>
                    </div>
                )}
                {activeSection === 'DISPLAY' && (
                    <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-xs">
                        <h3 className="text-lg font-semibold mb-4">{t('staffQueue.queueDisplay')}</h3>
                        {combinedSlug ? (
                            <div className="space-y-4 text-sm text-gray-700">
                                <CopyableUrl
                                    label={t('staffQueue.publicUrl')}
                                    url={queueDisplayUrl}
                                    copied={copiedField === 'public'}
                                    onCopy={() => copyToClipboard(queueDisplayUrl, 'public')}
                                    copyLabel={t('staffQueue.copy')}
                                    copiedLabel={t('staffQueue.copied', 'Copied!')}
                                />
                                <CopyableUrl
                                    label={t('staffQueue.kioskUrl')}
                                    url={queueKioskUrl}
                                    copied={copiedField === 'kiosk'}
                                    onCopy={() => copyToClipboard(queueKioskUrl, 'kiosk')}
                                    copyLabel={t('staffQueue.copy')}
                                    copiedLabel={t('staffQueue.copied', 'Copied!')}
                                />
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
                        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-xs">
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
                        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-xs">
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
                    <div className="space-y-5">
                        {/* Today at a glance */}
                        <div className="grid grid-cols-4 rounded-2xl border border-gray-100 bg-white shadow-xs divide-x divide-gray-100">
                            {([
                                [t('staffQueue.stats.waiting'), stats.waiting, 'text-sky-700'],
                                [t('staffQueue.stats.serving'), stats.serving, 'text-emerald-700'],
                                [t('staffQueue.stats.completed'), stats.completed, 'text-gray-900'],
                                [t('staffQueue.stats.missed'), stats.missed, 'text-red-600'],
                            ] as const).map(([label, value, tone]) => (
                                <div key={label} className="min-w-0 px-1 py-3 text-center">
                                    <div className={`text-2xl font-extrabold tabular-nums ${tone}`}>{value}</div>
                                    <div className="text-xs text-gray-500 leading-tight wrap-break-word">{label}</div>
                                </div>
                            ))}
                        </div>

                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.25fr_1fr]">
                            {/* Now serving: the person at the counter, and what to do with them */}
                            <section className="min-w-0 rounded-3xl bg-slate-900 text-white p-5 sm:p-7 flex flex-col gap-5 min-h-[320px]">
                                <div className="text-sm font-black uppercase tracking-wide text-emerald-400">
                                    {t('staffQueue.nowServingSection')}
                                </div>
                                {serving ? (
                                    <>
                                        <div className="flex-1 flex flex-col items-center justify-center text-center">
                                            <div className="font-black tabular-nums leading-none text-[clamp(64px,12vw,140px)]">
                                                {formatTicket(serving.queueNumber)}
                                            </div>
                                            {/* Where they were sent, as the TV shows it */}
                                            {serving.assignedDeskNumber && (serving.serviceId?.deskCount ?? 1) > 1 && (
                                                <div className="mt-3 text-2xl font-black text-emerald-300 wrap-break-word">
                                                    → {placeLabel(serving.serviceId?.category ?? sector, i18n.language, serving.assignedDeskNumber, serving.serviceId?.deskLabels)}
                                                </div>
                                            )}
                                            <div className="mt-4 text-xl font-bold wrap-break-word">
                                                {serving.patientName ?? `${serving.userId?.firstName ?? ''} ${serving.userId?.fatherName ?? ''} ${serving.userId?.grandfatherName ?? ''}`}
                                                {serving.priority && <PriorityBadge priority={serving.priority} />}
                                            </div>
                                            <div className="mt-1 text-sm text-slate-300">
                                                {[
                                                    serving.serviceId?.name,
                                                    serving.cardNumber && t('staffQueue.clinic.cardShort', { number: serving.cardNumber, defaultValue: 'Card {{number}}' }),
                                                    serving.patientName && !noPhone(serving) && t('staffQueue.clinic.bookedBy', { name: `${serving.userId?.firstName ?? ''} ${serving.userId?.fatherName ?? ''}`.trim(), defaultValue: 'via {{name}}' }),
                                                    phoneOf(serving),
                                                    canStaffCancel(serving) ? t('staffQueue.walkIn') : t('staffQueue.online'),
                                                ].filter(Boolean).join(' · ')}
                                            </div>
                                        </div>
                                        <QueueRowActions
                                            key={serving._id}
                                            noShowAllowed={noShowAllowed(serving)}
                                            appointment={serving}
                                            isViewingToday={isViewingToday}
                                            canCancel={canStaffCancel(serving)}
                                            layout="hero"
                                            clockOffset={clockOffset}
                                            onServe={serve}
                                            onMiss={miss}
                                            onRelease={release}
                                            onComplete={complete}
                                            onArrived={markArrived}
                                            onHold={hold}
                                            onReturn={returnToLine}
                                            nextNumber={autoNext && nextDue ? formatTicket(nextDue.queueNumber) : undefined}
                                            onCancel={openCancelModal}
                                        />
                                        {isViewingToday && <ClinicTools appointment={serving} tone="dark" onChanged={() => fetchAppointments(true)} />}
                                    </>
                                ) : (
                                    <div className="flex-1 flex flex-col items-center justify-center text-center gap-5">
                                        <div className="text-slate-300">{t('staffQueue.noOneServed')}</div>
                                        <button
                                            type="button"
                                            onClick={serveNext}
                                            disabled={!nextDue || !isViewingToday}
                                            className="min-h-[64px] w-full max-w-sm rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xl font-black transition disabled:bg-white/10 disabled:text-slate-500 disabled:cursor-not-allowed"
                                        >
                                            {nextDue
                                                ? t('staffQueue.callNextNumber', { number: formatTicket(nextDue.queueNumber), defaultValue: 'Call next · {{number}}' })
                                                : waitingList.length > 0
                                                    ? t('staffQueue.nextAt', { time: timeOf(waitingList.reduce((a, b) => (Date.parse(a.appointmentDate) <= Date.parse(b.appointmentDate) ? a : b))) })
                                                    : t('staffQueue.noOneWaiting')}
                                        </button>
                                    </div>
                                )}
                                {otherServing.length > 0 && (
                                    <div className="text-sm text-slate-300">
                                        <span className="font-bold text-slate-400">{t('staffQueue.alsoCalled')}:</span>{' '}
                                        {otherServing.map(a => `${formatTicket(a.queueNumber)}${a.assignedDeskNumber ? ` · ${placeLabel(a.serviceId?.category ?? sector, i18n.language, a.assignedDeskNumber, a.serviceId?.deskLabels)}` : ''}`).join(', ')}
                                    </div>
                                )}
                                <label className="flex items-center gap-2 text-xs text-slate-400">
                                    <input type="checkbox" checked={autoNext} onChange={e => setAutoNext(e.target.checked)} className="h-4 w-4 rounded-sm" />
                                    {t('staffQueue.autoNextShort', 'Call the next person automatically after Complete')}
                                </label>
                            </section>

                            {/* Up next, in queue order */}
                            <section className="min-w-0 rounded-3xl bg-white border border-gray-100 shadow-xs p-4 sm:p-5 flex flex-col gap-3 min-h-0">
                                <div className="flex items-center justify-between gap-3">
                                    <h3 className="text-sm font-black uppercase tracking-wide text-sky-700">{t('staffQueue.upNext', 'Up next')}</h3>
                                    <span className="rounded-full bg-sky-50 text-sky-700 font-bold px-3 py-0.5 text-sm tabular-nums">{waitingList.length}</span>
                                </div>
                                <SearchInput
                                    value={offlineSearch}
                                    onChange={setOfflineSearch}
                                    placeholder={t('staffQueue.searchPlaceholder')}
                                    label={t('staffQueue.quickSearch')}
                                />
                                {(() => {
                                    const rows = offlineSearch.trim() ? waitingList.filter(a => filteredAppointments.includes(a)) : waitingList;
                                    if (rows.length === 0) {
                                        return (
                                            <p className="py-8 text-center text-sm text-gray-500">
                                                {offlineSearch ? t('staffQueue.noMatchingAppointments', { query: offlineSearch }) : t('staffQueue.noOneWaiting')}
                                            </p>
                                        );
                                    }
                                    return (
                                        <ul className="divide-y divide-gray-100 -mx-1">
                                            {rows.map(a => (
                                                <li key={a._id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-1 py-3 ${offlineSearch ? 'bg-yellow-50/60' : ''}`}>
                                                    <span className="w-14 shrink-0 text-center text-xl font-extrabold tabular-nums text-sky-700">{formatTicket(a.queueNumber)}</span>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="font-semibold text-gray-900 truncate">
                                                            {a.patientName ?? `${a.userId?.firstName ?? ''} ${a.userId?.fatherName ?? ''}`}
                                                            {a.priority && <PriorityBadge priority={a.priority} />}
                                                            <span className={`ml-2 align-middle text-[11px] px-1.5 py-0.5 rounded-full font-semibold ${canStaffCancel(a) ? 'bg-green-50 text-green-700' : 'bg-blue-50 text-blue-700'}`}>
                                                                {canStaffCancel(a) ? t('staffQueue.walkIn') : t('staffQueue.online')}
                                                            </span>
                                                        </div>
                                                        <div className="text-xs text-gray-500 truncate">
                                                            {[a.serviceId?.name, timeOf(a), a.cardNumber && t('staffQueue.clinic.cardShort', { number: a.cardNumber, defaultValue: 'Card {{number}}' }), phoneOf(a)].filter(Boolean).join(' · ')}
                                                        </div>
                                                    </div>
                                                    <QueueRowActions
                                                        appointment={a}
                                                        isViewingToday={isViewingToday}
                                                        canCancel={canStaffCancel(a)}
                                                        layout="row"
                                                        onServe={serve}
                                                        onMiss={miss}
                                                        onRelease={release}
                                                        onComplete={complete}
                                                        onArrived={markArrived}
                                                        onHold={hold}
                                                        onReturn={returnToLine}
                                                        onCancel={openCancelModal}
                                                        dueLabel={isDue(a) ? undefined : timeOf(a)}
                                                        noShowAllowed={noShowAllowed(a)}
                                                    />
                                                    {isViewingToday && (
                                                        <div className="basis-full pl-17">
                                                            <ClinicTools appointment={a} onChanged={() => fetchAppointments(true)} />
                                                        </div>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    );
                                })()}

                                {/* Sent for a test or similar: out of the line, one tap to call back */}
                                {awayList.length > 0 && (
                                    <div className="mt-2 rounded-2xl bg-amber-50 border border-amber-100 p-3">
                                        <div className="text-sm font-black uppercase tracking-wide text-amber-800">{t('staffQueue.awaySection')}</div>
                                        <div className="text-xs text-amber-700 mb-1">{t('staffQueue.awayHint')}</div>
                                        <ul className="divide-y divide-amber-100">
                                            {awayList.map(a => (
                                                <li key={a._id} className="flex items-center gap-3 py-2">
                                                    <span className="w-14 shrink-0 text-center text-xl font-extrabold tabular-nums text-amber-800">{formatTicket(a.queueNumber)}</span>
                                                    <div className="min-w-0 flex-1 font-semibold text-gray-900 truncate">{a.patientName ?? `${a.userId?.firstName ?? ''} ${a.userId?.fatherName ?? ''}`}</div>
                                                    <QueueRowActions
                                                        appointment={a}
                                                        isViewingToday={isViewingToday}
                                                        canCancel={canStaffCancel(a)}
                                                        layout="row"
                                                        onServe={serve}
                                                        onMiss={miss}
                                                        onRelease={release}
                                                        onComplete={complete}
                                                        onArrived={markArrived}
                                                        onHold={hold}
                                                        onReturn={returnToLine}
                                                        onCancel={openCancelModal}
                                                        windowBusy={Boolean(serving)}
                                                        noShowAllowed={noShowAllowed(a)}
                                                    />
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </section>
                        </div>

                        {/* Done and missed, folded away */}
                        {([
                            ['done', completedList, showCompleted, setShowCompleted, t('staffQueue.completedSection')],
                            ['missed', missedList, showMissed, setShowMissed, t('staffQueue.missedSection')],
                        ] as const).map(([key, list, open, setOpen, title]) => list.length > 0 && (
                            <div key={key} className="rounded-2xl bg-white border border-gray-100 shadow-xs overflow-hidden">
                                <button
                                    type="button"
                                    onClick={() => setOpen(!open)}
                                    aria-expanded={open}
                                    className="w-full px-5 py-3 flex items-center justify-between text-sm font-bold text-gray-800 hover:bg-gray-50"
                                >
                                    <span>{title} <span className="text-gray-400 font-semibold">{list.length}</span></span>
                                    <span className="text-gray-400 text-lg leading-none" aria-hidden="true">{open ? '−' : '+'}</span>
                                </button>
                                {open && (
                                    <ul className="divide-y divide-gray-100 border-t border-gray-100">
                                        {list.map(a => (
                                            <li key={a._id} className="flex items-center gap-3 px-5 py-2.5">
                                                <span className={`w-14 shrink-0 text-center font-extrabold tabular-nums ${key === 'done' ? 'text-emerald-700' : 'text-red-600'}`}>{formatTicket(a.queueNumber)}</span>
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-sm font-semibold text-gray-900 truncate">{a.patientName ?? `${a.userId?.firstName ?? ''} ${a.userId?.fatherName ?? ''} ${a.userId?.grandfatherName ?? ''}`}</div>
                                                    <div className="text-xs text-gray-500 truncate">{[a.serviceId?.name, phoneOf(a)].filter(Boolean).join(' · ')}</div>
                                                </div>
                                                {key === 'missed' && (
                                                    <button onClick={() => reactivate(a._id)} className="shrink-0 px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-semibold text-blue-700 hover:bg-blue-50">
                                                        {t('staffQueue.buttons.reactivate', 'Reactivate')}
                                                    </button>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        ))}

                        {/* Works offline once loaded: search above still finds people */}
                        <p className="text-xs text-gray-500">
                            {t('staffQueue.offlineHint', {
                                time: lastUpdated ? (formatEthiopianDateTime(lastUpdated.toISOString(), i18n.language as 'en' | 'am').split(i18n.language === 'am' ? ' በ ' : ' at ')[1] || '') : '—',
                                defaultValue: 'Saved on this device at {{time}}: if the internet drops, search still finds people; check anyone not listed against their booking confirmation.',
                            })}
                        </p>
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
                    void fetchAppointments(true);
                }}
                assignedServiceIds={assignedServices.map(s => s._id).filter(Boolean) as string[]}
            />

            {/* Cancel Confirmation Modal */}
            {/* Which room or chair: reception sends each person to one. A busy
                one is shown with who is in it; the server refuses it anyway. */}
            {pickFor && (
                <Modal
                    open
                    title={t('staffQueue.pickPlace.title', { ticket: formatTicket(pickFor.queueNumber), place: placeWord(pickFor.serviceId?.category ?? sector, i18n.language) })}
                    onClose={() => setPickFor(null)}
                    secondaryLabel={t('common.cancel', 'Cancel')}
                >
                    <div className="grid grid-cols-2 gap-2">
                        {pickPlaces.map(place => (
                            <button
                                key={place.desk}
                                type="button"
                                disabled={Boolean(place.busyWith)}
                                onClick={() => void serve(pickFor._id, place.desk)}
                                className="min-h-[56px] rounded-xl border-2 border-blue-200 bg-blue-50 px-3 py-2 text-left font-bold text-blue-900 hover:bg-blue-100 disabled:border-gray-200 disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed"
                            >
                                <div className="truncate">{place.label}</div>
                                {place.busyWith && (
                                    <div className="text-xs font-semibold">{t('staffQueue.pickPlace.busy', { ticket: place.busyWith })}</div>
                                )}
                            </button>
                        ))}
                    </div>
                </Modal>
            )}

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

                        <FieldShell
                            className="mb-4"
                            label={t('staffQueue.cancelModal.reasonLabel')}
                        >
                            <Select
                                value={cancelReason}
                                onChange={setCancelReason}
                                placeholder={t('staffQueue.cancelModal.selectReason')}
                                options={[
                                    { value: 'NO_SHOW', label: t('staffQueue.cancelModal.reasons.noShow') },
                                    { value: 'CITIZEN_REQUESTED', label: t('staffQueue.cancelModal.reasons.citizenRequested') },
                                    { value: 'WRONG_BOOKING', label: t('staffQueue.cancelModal.reasons.wrongBooking') },
                                    { value: 'DUPLICATE', label: t('staffQueue.cancelModal.reasons.duplicate') },
                                    { value: 'OTHER', label: t('staffQueue.cancelModal.reasons.other') },
                                ]}
                            />
                        </FieldShell>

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

function PriorityBadge({ priority }: { priority: Priority }) {
    const { t } = useTranslation();
    return (
        <span className={`ml-2 align-middle text-[11px] px-1.5 py-0.5 rounded-full font-bold ${priority === 'EMERGENCY' ? 'bg-red-600 text-white' : 'bg-amber-400 text-slate-950'}`}>
            {t(`staffQueue.clinic.priorities.${priority}`)}
        </span>
    );
}
