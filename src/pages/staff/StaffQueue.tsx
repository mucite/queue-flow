import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CopyableUrl from '../../components/ui/CopyableUrl';
import Modal from '../../components/ui/Modal';
import SearchInput from '../../components/ui/SearchInput';
import Select from '../../components/ui/Select';
import { FieldShell } from '../../components/ui/Field';
import QueueRowActions from '../../components/staff/QueueRowActions';
import ClinicTools from '../../components/staff/ClinicTools';
import FollowUpModal, { type FollowUpPatient } from '../../components/staff/FollowUpModal';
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
import { ArrowLeft, ArrowRight, MoreHorizontal, Plus, X } from 'lucide-react';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';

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
    followUpOf?: string;    // booked by the doctor at an earlier visit
}

// Emergencies, then other priority patients, then the rest, by number within
// each. The server counts "ahead of you" and orders the TV the same way.
const priorityRank = (a: Appointment) => (a.priority === 'EMERGENCY' ? 0 : a.priority ? 1 : 2);
const lineOrder = (a: Appointment, b: Appointment) => priorityRank(a) - priorityRank(b) || a.queueNumber - b.queueNumber;

// A patient sent from one of this person's rooms to a room they don't see
interface SentOn {
    _id: string;
    queueNumber: number;
    name: string;
    cardNumber?: string;
    status: string;
    service: { name?: string; category?: string; deskLabels?: string[] } | null;
    assignedDeskNumber?: number;
}

interface StaffProfile {
    firstName: string;
    fatherName: string;
    role: string;
    assignedDeskNumber?: number;
    assignedServiceIds?: Array<{ _id?: string; name?: string; publicSlug?: string; deskCount?: number; deskLabels?: string[]; category?: string }>;
    assignedServiceId?: { _id?: string; name?: string; publicSlug?: string };
    // Every room of the clinic, for the one waiting-room TV
    clinicServices?: Array<{ name?: string; publicSlug?: string }>;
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
    // The patient whose details (send on, priority, card) are open
    const [detailsId, setDetailsId] = useState<string | null>(null);
    const [followUpFor, setFollowUpFor] = useState<FollowUpPatient | null>(null);
    const openFollowUp = (a: Appointment) => setFollowUpFor({
        _id: a._id,
        queueNumber: a.queueNumber,
        name: a.patientName ?? `${a.userId?.firstName ?? ''} ${a.userId?.fatherName ?? ''}`.trim(),
        serviceId: a.serviceId ? { _id: a.serviceId._id, name: a.serviceId.name } : undefined,
    });
    const [menuOpen, setMenuOpen] = useState(false);
    const { isOnline } = useNetworkStatus();
    // Server clock minus this PC's, so the "not here yet" timer counts from the call
    const [clockOffset, setClockOffset] = useState<number | null>(null);
    const [showCompleted, setShowCompleted] = useState(false);
    const [showMissed, setShowMissed] = useState(false);
    const [sentOn, setSentOn] = useState<SentOn[]>([]);
    const [showSentOn, setShowSentOn] = useState(true);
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
    // The TV board covers the whole clinic: one screen in the waiting room
    const boardServices = staffProfile?.clinicServices?.length ? staffProfile.clinicServices : assignedServices;
    const queueSlugs = boardServices.map(service => service.publicSlug).filter(Boolean) as string[];
    const combinedSlug = queueSlugs.join(',');
    const queueDisplayUrl = combinedSlug ? `${displayBaseUrl}/display/${combinedSlug}` : '';
    const queueKioskUrl = combinedSlug ? `${queueDisplayUrl}?kiosk=1` : '';
    const assignedServiceNames = assignedServices.map(service => service.name).filter(Boolean);

    // `t` changes identity on every language switch. Held in a ref so
    // fetchAppointments stays stable — it is a dependency of the SSE effect
    // below, which would otherwise drop and rebuild the EventSource.
    const tRef = useRef(t);
    // Only a screen that mixes queues needs to say which one each person is in
    const multiService = assignedServiceNames.length > 1;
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
            // Where the patients sent on from here are now; refreshed with the queue
            if (selectedDate === getAddisToday()) {
                axiosInstance.get('/appointments/sent-on', { silent: true })
                    .then(r => setSentOn(Array.isArray(r.data) ? r.data : []))
                    .catch(() => { /* keep the last list */ });
            } else {
                setSentOn([]);
            }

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
    // The business's sector names its places: a room for a clinic, else a window
    const sector = staffProfile?.assignedServiceIds?.find(sv => sv.category)?.category ?? appointments.find(a => a.serviceId?.category)?.serviceId.category;
    // Where a call goes: staff with a room of their own (a doctor calling
    // their own patients) call to it. Anyone without one, the
    // provider or a receptionist, picks the room per call when the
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
        <Layout hideFooter>
            <div className="max-w-7xl mx-auto mt-4 space-y-4">
                {/* One slim bar: which queue, and the one thing staff add by hand */}
                <div className="flex items-center gap-2">
                    {isProvider && (
                        <Link to="/provider" aria-label={t('staffQueue.backToDashboard')} className="shrink-0 rounded-md p-2 text-muted hover:text-ink hover:bg-subtle transition-colors"><ArrowLeft className="w-5 h-5" aria-hidden="true" /></Link>
                    )}
                    <h2 className="min-w-0 flex-1 truncate text-xl text-ink">
                        {assignedServiceNames.length > 0 ? assignedServiceNames.join(' · ') : (isProvider ? t('staffQueue.providerTitle') : t('staffQueue.title'))}
                    </h2>
                    <button
                        type="button"
                        onClick={() => setShowBookingModal(true)}
                        disabled={!onSiteBookingEnabled || !isViewingToday}
                        title={!onSiteBookingEnabled ? t('staffQueue.onSiteBookingDisabled') : ''}
                        className="shrink-0 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        {t('staffQueue.walkInShort', 'Walk-in')}
                    </button>
                    {/* Everything used now and then: another day, the TV links, settings */}
                    <div className="relative shrink-0">
                        <button
                            type="button"
                            onClick={() => setMenuOpen(o => !o)}
                            aria-expanded={menuOpen}
                            aria-label={t('staffQueue.buttons.more', 'More')}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-3 rounded-full border border-line bg-white text-body hover:bg-subtle transition-colors"
                        >
                            <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
                        </button>
                        {menuOpen && (
                            <div className="absolute right-0 mt-1 w-56 bg-white border border-line rounded-lg shadow-xs z-30 py-1 text-sm">
                                <button type="button" onClick={() => { setMenuOpen(false); setShowCalendar(true); }} className="block w-full text-left px-4 py-3 text-body hover:bg-subtle hover:text-ink transition-colors">{t('staffQueue.selectDate')}</button>
                                <button type="button" onClick={() => { setMenuOpen(false); void fetchAppointments(); }} className="block w-full text-left px-4 py-3 text-body hover:bg-subtle hover:text-ink transition-colors">{t('staffQueue.refreshQueue')}</button>
                                <button type="button" onClick={() => { setMenuOpen(false); setActiveSection('DISPLAY'); }} className="block w-full text-left px-4 py-3 text-body hover:bg-subtle hover:text-ink transition-colors">{t('staffQueue.tabs.display')}</button>
                                <button type="button" onClick={() => { setMenuOpen(false); setActiveSection('SETTINGS'); }} className="block w-full text-left px-4 py-3 text-body hover:bg-subtle hover:text-ink transition-colors">{t('staffQueue.tabs.settings')}</button>
                            </div>
                        )}
                    </div>
                </div>
                {!isViewingToday && (
                    <button
                        type="button"
                        onClick={() => setSelectedDate(today)}
                        className="w-full px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg text-sm font-medium text-amber-900 text-left hover:bg-amber-100 transition-colors"
                    >
                        {formatEthiopianDateOnly(selectedDate, i18n.language as 'en' | 'am')} · {t('staffQueue.viewOnlyMode', 'View only, switch back to today to serve, miss, or release appointments.')} <ArrowRight className="inline w-4 h-4 align-[-3px]" aria-hidden="true" /> <span className="font-semibold underline-offset-2 underline">{t('staffQueue.backToToday', 'Back to today')}</span>
                    </button>
                )}
                {activeSection !== 'QUEUE' && (
                    <button type="button" onClick={() => setActiveSection('QUEUE')} className="inline-flex items-center gap-1.5 py-1 text-sm font-medium text-brand hover:text-brand-dark transition-colors">
                        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                        {t('staffQueue.tabs.queue')}
                    </button>
                )}
                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg relative" role="alert">
                        <span className="block sm:inline text-sm">{error}</span>
                    </div>
                )}
                {activeSection === 'DISPLAY' && (
                    <div className="bg-white border border-line rounded-lg p-5 sm:p-6">
                        <h3 className="text-base font-semibold text-ink mb-4">{t('staffQueue.queueDisplay')}</h3>
                        {combinedSlug ? (
                            <div className="space-y-4 text-sm text-body">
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
                                {boardServices.length > 0 && (
                                    <div className="text-sm text-muted">{t('staffQueue.includes', { services: boardServices.map(sv => sv.name).filter(Boolean).join(', ') })}</div>
                                )}
                                <div className="text-sm text-muted">{t('staffQueue.kioskNote')}</div>
                            </div>
                        ) : (
                            <div className="text-sm text-muted">
                                {t('staffQueue.noPublicUrl')}
                            </div>
                        )}
                    </div>
                )}

                {activeSection === 'SETTINGS' && (
                    <div className="space-y-4">
                        {/* Auto Next Setting */}
                        <div className="bg-white border border-line rounded-lg p-5 sm:p-6">
                            <h3 className="text-base font-semibold text-ink mb-2">{t('staffQueue.autoNext')}</h3>
                            <div className="text-sm text-muted mb-4">
                                {t('staffQueue.autoNextDesc')}
                            </div>
                            <label className="inline-flex items-center gap-2 min-h-[44px] text-sm font-medium text-body cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={autoNext}
                                    onChange={e => setAutoNext(e.target.checked)}
                                    className="w-5 h-5 accent-brand"
                                />
                                {t('staffQueue.enabled')}
                            </label>
                        </div>

                        {/* On-Site Booking Setting */}
                        <div className="bg-white border border-line rounded-lg p-5 sm:p-6">
                            <h3 className="text-base font-semibold text-ink mb-2">{t('staffQueue.onSiteBooking')}</h3>
                            <div className="text-sm text-muted mb-4">
                                {t('staffQueue.onSiteBookingDesc')}
                            </div>
                            <label className="inline-flex items-center gap-2 min-h-[44px] text-sm font-medium text-body cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={onSiteBookingEnabled}
                                    onChange={e => setOnSiteBookingEnabled(e.target.checked)}
                                    className="w-5 h-5 accent-brand"
                                />
                                {t('staffQueue.enabled')}
                            </label>
                        </div>
                    </div>
                )}

                {activeSection === 'QUEUE' && (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.25fr_1fr]">
                            {/* Now serving: the person at the counter, and what to do with them */}
                            <section className="min-w-0 rounded-lg bg-emerald-900 text-white p-5 sm:p-7 flex flex-col gap-5 min-h-[320px]">
                                <div className="text-sm font-medium text-emerald-200">
                                    {t('staffQueue.nowServingSection')}
                                </div>
                                {serving ? (
                                    <>
                                        <div className="flex-1 flex flex-col items-center justify-center text-center">
                                            <div className="font-semibold tabular-nums leading-none text-[clamp(64px,12vw,140px)]">
                                                {formatTicket(serving.queueNumber)}
                                            </div>
                                            {/* Where they were sent, as the TV shows it */}
                                            {serving.assignedDeskNumber && (serving.serviceId?.deskCount ?? 1) > 1 && (
                                                <div className="mt-3 text-2xl font-semibold text-emerald-200 wrap-break-word">
                                                    → {placeLabel(serving.serviceId?.category ?? sector, i18n.language, serving.assignedDeskNumber, serving.serviceId?.deskLabels)}
                                                </div>
                                            )}
                                            <div className="mt-4 text-xl font-semibold wrap-break-word">
                                                {serving.patientName ?? `${serving.userId?.firstName ?? ''} ${serving.userId?.fatherName ?? ''} ${serving.userId?.grandfatherName ?? ''}`}
                                                {serving.priority && <span className="ml-2"><PriorityBadge priority={serving.priority} /></span>}
                                            </div>
                                            {(multiService || serving.cardNumber) && (
                                                <div className="mt-1 text-sm text-emerald-200">
                                                    {[
                                                        multiService && serving.serviceId?.name,
                                                        serving.cardNumber && t('staffQueue.clinic.cardShort', { number: serving.cardNumber, defaultValue: 'Card {{number}}' }),
                                                    ].filter(Boolean).join(' · ')}
                                                </div>
                                            )}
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
                                        {isViewingToday && (
                                            <button
                                                type="button"
                                                onClick={() => openFollowUp(serving)}
                                                className="self-start inline-flex items-center gap-1 py-1 text-sm font-medium text-emerald-200 hover:text-white underline-offset-2 hover:underline"
                                            >
                                                {t('followUp.open', 'Book follow-up visit')}
                                            </button>
                                        )}
                                    </>
                                ) : (
                                    <div className="flex-1 flex flex-col items-center justify-center text-center gap-5">
                                        <div className="text-emerald-200">{t('staffQueue.noOneServed')}</div>
                                        <button
                                            type="button"
                                            onClick={serveNext}
                                            disabled={!nextDue || !isViewingToday}
                                            className="min-h-[64px] w-full max-w-sm rounded-full bg-white hover:bg-emerald-50 text-emerald-900 text-xl font-semibold transition-colors disabled:bg-white/10 disabled:text-emerald-300 disabled:cursor-not-allowed"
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
                                    <div className="text-sm text-emerald-200">
                                        <span className="font-medium text-white">{t('staffQueue.alsoCalled')}:</span>{' '}
                                        {otherServing.map(a => `${formatTicket(a.queueNumber)}${a.assignedDeskNumber ? ` · ${placeLabel(a.serviceId?.category ?? sector, i18n.language, a.assignedDeskNumber, a.serviceId?.deskLabels)}` : ''}`).join(', ')}
                                    </div>
                                )}
                            </section>

                            {/* Up next, in queue order */}
                            <section className="min-w-0 rounded-lg bg-white border border-line p-4 sm:p-5 flex flex-col gap-3 min-h-0">
                                <div className="flex items-center justify-between gap-3">
                                    <h3 className="text-base font-semibold text-ink">{t('staffQueue.upNext', 'Up next')}</h3>
                                    <span className="rounded-full bg-emerald-50 text-emerald-700 font-semibold px-2.5 py-0.5 text-sm tabular-nums">{waitingList.length}</span>
                                </div>
                                {/* Only a long line needs searching */}
                                {(waitingList.length > 5 || offlineSearch) && <SearchInput
                                    value={offlineSearch}
                                    onChange={setOfflineSearch}
                                    placeholder={t('staffQueue.searchPlaceholder')}
                                    label={t('staffQueue.quickSearch')}
                                />}
                                {(() => {
                                    const rows = offlineSearch.trim() ? waitingList.filter(a => filteredAppointments.includes(a)) : waitingList;
                                    if (rows.length === 0) {
                                        return (
                                            <p className="py-8 text-center text-sm text-muted">
                                                {offlineSearch ? t('staffQueue.noMatchingAppointments', { query: offlineSearch }) : t('staffQueue.noOneWaiting')}
                                            </p>
                                        );
                                    }
                                    return (
                                        <ul className="divide-y divide-line -mx-1">
                                            {rows.map(a => (
                                                <li key={a._id} className={`flex items-center gap-3 px-1 py-3 ${offlineSearch ? 'bg-emerald-50/60' : ''}`}>
                                                    <span className="w-12 shrink-0 text-center text-xl font-semibold tabular-nums text-brand">{formatTicket(a.queueNumber)}</span>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="font-semibold text-ink truncate">{a.patientName ?? `${a.userId?.firstName ?? ''} ${a.userId?.fatherName ?? ''}`}</div>
                                                        {(a.priority || multiService || a.followUpOf) && (
                                                            // Under the name, so a badge never cuts it short on a phone
                                                            <div className="flex items-center gap-2 min-w-0 text-xs text-muted">
                                                                {a.priority && <PriorityBadge priority={a.priority} />}
                                                                {a.followUpOf && <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-brand">{t('followUp.tag', 'Follow-up')}</span>}
                                                                {multiService && <span className="truncate">{a.serviceId?.name}</span>}
                                                            </div>
                                                        )}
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
                                                        onDetails={() => setDetailsId(a._id)}
                                                    />
                                                </li>
                                            ))}
                                        </ul>
                                    );
                                })()}

                                {/* Sent for a test or similar: out of the line, one tap to call back */}
                                {awayList.length > 0 && (
                                    <div className="mt-2 rounded-lg bg-amber-50 border border-amber-200 p-3">
                                        <div className="text-sm font-semibold text-amber-900">{t('staffQueue.awaySection')}</div>
                                        <div className="text-xs text-amber-800 mb-1">{t('staffQueue.awayHint')}</div>
                                        <ul className="divide-y divide-amber-200">
                                            {awayList.map(a => (
                                                <li key={a._id} className="flex items-center gap-3 py-2">
                                                    <span className="w-14 shrink-0 text-center text-xl font-semibold tabular-nums text-amber-800">{formatTicket(a.queueNumber)}</span>
                                                    <div className="min-w-0 flex-1 font-semibold text-ink truncate">{a.patientName ?? `${a.userId?.firstName ?? ''} ${a.userId?.fatherName ?? ''}`}</div>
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

                        {/* Sent to rooms this screen doesn't show: is the patient still
                            waiting there, being seen, or done? */}
                        {sentOn.length > 0 && (
                            <div className="rounded-lg bg-white border border-line overflow-hidden">
                                <button
                                    type="button"
                                    onClick={() => setShowSentOn(!showSentOn)}
                                    aria-expanded={showSentOn}
                                    className="w-full min-h-[48px] px-5 py-3 flex items-center justify-between text-sm font-semibold text-ink hover:bg-subtle transition-colors"
                                >
                                    <span>{t('staffQueue.sentOn.title', 'Sent on today')} <span className="text-muted font-medium tabular-nums">{sentOn.length}</span></span>
                                    <span className="text-muted text-lg leading-none" aria-hidden="true">{showSentOn ? '−' : '+'}</span>
                                </button>
                                {showSentOn && (
                                    <ul className="divide-y divide-line border-t border-line">
                                        {sentOn.map(a => {
                                            const where = a.status === 'SERVING'
                                                ? (a.assignedDeskNumber
                                                    ? t('staffQueue.sentOn.servingAt', { place: placeLabel(a.service?.category ?? sector, i18n.language, a.assignedDeskNumber, a.service?.deskLabels), defaultValue: 'Being seen · {{place}}' })
                                                    : t('staffQueue.sentOn.serving', 'Being seen'))
                                                : a.status === 'COMPLETED' ? t('staffQueue.sentOn.done', 'Done')
                                                : a.status === 'WAITING' ? t('staffQueue.sentOn.waiting', 'Waiting')
                                                : t('staffQueue.sentOn.missed', 'Missed');
                                            const tone = a.status === 'SERVING' ? 'bg-emerald-50 text-emerald-800'
                                                : a.status === 'COMPLETED' ? 'bg-subtle text-muted'
                                                : a.status === 'WAITING' ? 'bg-amber-50 text-amber-800'
                                                : 'bg-red-50 text-red-700';
                                            return (
                                                <li key={a._id} className="flex items-center gap-3 px-5 py-2.5">
                                                    <span className="w-14 shrink-0 text-center font-semibold tabular-nums text-ink">{formatTicket(a.queueNumber)}</span>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="text-sm font-semibold text-ink truncate">{a.name}</div>
                                                        <div className="text-xs text-muted truncate">
                                                            → {[a.service?.name, a.cardNumber && t('staffQueue.clinic.cardShort', { number: a.cardNumber, defaultValue: 'Card {{number}}' })].filter(Boolean).join(' · ')}
                                                        </div>
                                                    </div>
                                                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{where}</span>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </div>
                        )}

                        {/* Done and missed, folded away */}
                        {([
                            ['done', completedList, showCompleted, setShowCompleted, t('staffQueue.completedSection')],
                            ['missed', missedList, showMissed, setShowMissed, t('staffQueue.missedSection')],
                        ] as const).map(([key, list, open, setOpen, title]) => list.length > 0 && (
                            <div key={key} className="rounded-lg bg-white border border-line overflow-hidden">
                                <button
                                    type="button"
                                    onClick={() => setOpen(!open)}
                                    aria-expanded={open}
                                    className="w-full min-h-[48px] px-5 py-3 flex items-center justify-between text-sm font-semibold text-ink hover:bg-subtle transition-colors"
                                >
                                    <span>{title} <span className="text-muted font-medium tabular-nums">{list.length}</span></span>
                                    <span className="text-muted text-lg leading-none" aria-hidden="true">{open ? '−' : '+'}</span>
                                </button>
                                {open && (
                                    <ul className="divide-y divide-line border-t border-line">
                                        {list.map(a => (
                                            <li key={a._id} className="flex items-center gap-3 px-5 py-2.5">
                                                <span className={`w-14 shrink-0 text-center font-semibold tabular-nums ${key === 'done' ? 'text-green-700' : 'text-red-700'}`}>{formatTicket(a.queueNumber)}</span>
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-sm font-semibold text-ink truncate">{a.patientName ?? `${a.userId?.firstName ?? ''} ${a.userId?.fatherName ?? ''} ${a.userId?.grandfatherName ?? ''}`}</div>
                                                    {multiService && <div className="text-xs text-muted truncate">{a.serviceId?.name}</div>}
                                                </div>
                                                {key === 'missed' && (
                                                    <button onClick={() => reactivate(a._id)} className="shrink-0 min-h-[40px] px-4 py-1.5 rounded-full border border-line bg-white text-sm font-semibold text-brand hover:bg-subtle transition-colors">
                                                        {t('staffQueue.buttons.reactivate', 'Reactivate')}
                                                    </button>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        ))}

                        {/* Only said when it applies: the internet is down and this is the saved list */}
                        {!isOnline && (
                            <p className="text-xs font-medium text-amber-800">
                                {t('staffQueue.offlineHint', {
                                    time: lastUpdated ? (formatEthiopianDateTime(lastUpdated.toISOString(), i18n.language as 'en' | 'am').split(i18n.language === 'am' ? ' በ ' : ' at ')[1] || '') : '-',
                                    defaultValue: 'Saved on this device at {{time}}: if the internet drops, search still finds people; check anyone not listed against their booking confirmation.',
                                })}
                            </p>
                        )}
                    </div>
                )}
            </div>

            {(() => {
                const d = detailsId ? appointments.find(x => x._id === detailsId) : undefined;
                if (!d) return null;
                const name = d.patientName ?? `${d.userId?.firstName ?? ''} ${d.userId?.fatherName ?? ''}`.trim();
                return (
                    <Modal open title={`${formatTicket(d.queueNumber)} · ${name}`} onClose={() => setDetailsId(null)} hideActions>
                        <div className="space-y-4">
                            <div className="text-sm text-muted">
                                {[
                                    d.serviceId?.name,
                                    timeOf(d),
                                    phoneOf(d),
                                    d.patientName && !noPhone(d) && t('staffQueue.clinic.bookedBy', { name: `${d.userId?.firstName ?? ''} ${d.userId?.fatherName ?? ''}`.trim(), defaultValue: 'via {{name}}' }),
                                    canStaffCancel(d) ? t('staffQueue.walkIn') : t('staffQueue.online'),
                                ].filter(Boolean).join(' · ')}
                            </div>
                            <ClinicTools appointment={d} expanded onChanged={async () => { await fetchAppointments(true); }} />
                            <button
                                type="button"
                                onClick={() => { setDetailsId(null); openFollowUp(d); }}
                                className="rounded-full border border-line bg-white hover:bg-subtle text-brand text-sm font-semibold px-4 py-2"
                            >
                                {t('followUp.open', 'Book follow-up visit')}
                            </button>
                        </div>
                    </Modal>
                );
            })()}

            {followUpFor && <FollowUpModal patient={followUpFor} onClose={() => setFollowUpFor(null)} />}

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
                                className="min-h-[56px] rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-left font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors disabled:border-line disabled:bg-subtle disabled:text-gray-400 disabled:cursor-not-allowed"
                            >
                                <div className="truncate">{place.label}</div>
                                {place.busyWith && (
                                    <div className="text-xs font-medium">{t('staffQueue.pickPlace.busy', { ticket: place.busyWith })}</div>
                                )}
                            </button>
                        ))}
                    </div>
                </Modal>
            )}

            {cancelModal.show && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white border border-line rounded-lg max-w-md w-full p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
                        <h3 className="text-lg font-semibold text-ink mb-2">{t('staffQueue.cancelModal.title')}</h3>
                        <p className="text-sm text-muted mb-4">{cancelModal.appointmentInfo}</p>

                        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-4">
                            <p className="text-sm text-amber-900">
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
                                className="inline-flex items-center justify-center rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-5 py-2.5 transition-colors"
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
                                className="inline-flex items-center justify-center rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-5 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                {t('staffQueue.cancelModal.confirmCancel')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Ethiopian Calendar Modal */}
            {showCalendar && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white border border-line rounded-lg max-w-md w-full p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-ink">{t('staffQueue.selectDate')}</h3>
                            <button
                                type="button"
                                onClick={() => setShowCalendar(false)}
                                className="p-2 rounded-md text-muted hover:text-ink hover:bg-subtle transition-colors"
                            >
                                <X className="w-5 h-5" aria-hidden="true" />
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
        <span className={`shrink-0 inline-flex items-center align-middle text-xs px-2.5 py-0.5 rounded-full font-medium ${priority === 'EMERGENCY' ? 'bg-red-600 text-white' : 'bg-amber-100 text-amber-900'}`}>
            {t(`staffQueue.clinic.priorities.${priority}`)}
        </span>
    );
}
