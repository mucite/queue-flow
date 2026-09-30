import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, CircleCheck, CircleDot, CircleX, Clock, ClipboardList, LandPlot, Map, MapPin, TriangleAlert, type LucideIcon } from 'lucide-react';
import axios from 'axios';
import api from '../../api/axios';
import { useTgLang, type TgStrings } from '../../hooks/useTgLang';
import * as tg from './tgTheme';
import { safeExternalUrl } from '../../utils/sanitize';
import {
    formatEthiopianDateOnly,
    standardToEthiopianTime,
    formatEthiopianTimeWithPeriod,
} from '../../utils/ethiopian';
import { formatTicket } from '../../utils/ticket';
import { deskName, placeLabel } from '../../data/categories';

function formatAppointmentTime(iso: string, lang: 'en' | 'am'): string {
    if (!iso) return ', ';
    try {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Africa/Addis_Ababa',
            hour: '2-digit', minute: '2-digit', hour12: false,
        }).formatToParts(new Date(iso));
        const hour = Number(parts.find(p => p.type === 'hour')?.value ?? 0);
        const minute = Number(parts.find(p => p.type === 'minute')?.value ?? 0);
        const eth = standardToEthiopianTime(hour, minute);
        return formatEthiopianTimeWithPeriod(eth.hour, eth.minute, eth.period, lang);
    } catch {
        return new Date(iso).toLocaleTimeString();
    }
}

function buildLocation(appt: Appointment, s: TgStrings): string {
    const woreda = appt.woreda || appt.serviceId?.woreda;
    const parts = [
        appt.serviceId?.area,
        appt.serviceId?.landmark,
        appt.subCity || appt.serviceId?.subCity,
        woreda ? s.woreda(woreda) : null,
    ].filter(Boolean);
    // The dot stays with the part before it, so a wrapped line never starts with "·"
    return parts.join('\u00a0· ');
}

interface Appointment {
    _id: string;
    queueNumber: number;
    status: 'WAITING' | 'SERVING' | 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
    appointmentDate: string;
    assignedDeskNumber?: number;
    providerName?: string;
    subCity?: string;
    woreda?: string;
    serviceId?: {
        name: string;
        providerName?: string;
        category?: string;
        deskLabels?: string[];
        area?: string;
        landmark?: string;
        address?: string;
        mapUrl?: string;
        subCity?: string;
        woreda?: string;
    };
    userId?: {
        firstName?: string;
        fatherName?: string;
        grandfatherName?: string;
        phone?: string;
    };
}

export default function TelegramStatus() {
    const navigate = useNavigate();
    const twa = window.Telegram?.WebApp;
    const { s, lang, toggle } = useTgLang();

    const [appointments, setAppointments] = useState<Appointment[] | undefined>(undefined);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
    const [cancelling, setCancelling] = useState(false);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [showUnlinkConfirm, setShowUnlinkConfirm] = useState(false);
    const [unlinking, setUnlinking] = useState(false);
    const [showPast, setShowPast] = useState(false);
    const [pastAppointments, setPastAppointments] = useState<Appointment[]>([]);
    const [loadingPast, setLoadingPast] = useState(false);
    const submitRef = useRef<(() => void) | null>(null);

    const statusConfig: Record<string, { label: string; color: string; icon: LucideIcon }> = {
        WAITING:   { label: s.statusWaiting,   color: '#f59e0b', icon: Clock },
        SERVING:   { label: s.statusServing,   color: '#10b981', icon: CircleDot },
        SCHEDULED: { label: s.statusScheduled, color: '#3b82f6', icon: Calendar },
        COMPLETED: { label: s.statusCompleted, color: '#6b7280', icon: CircleCheck },
        CANCELLED: { label: s.statusCancelled, color: '#ef4444', icon: CircleX },
        NO_SHOW:   { label: s.statusNoShow,    color: '#ef4444', icon: TriangleAlert },
    };

    // State is only set in the promise callbacks, never synchronously, so this
    // is safe to call straight from an effect.
    const fetchStatus = useCallback(() => api.get('/appointments', {
        params: { status: 'WAITING,SCHEDULED,SERVING', limit: 20 },
    }).then(({ data }) => {
        const list: Appointment[] = (Array.isArray(data?.items) ? data.items
            : Array.isArray(data) ? data : [])
            .sort((a: Appointment, b: Appointment) =>
                new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime()
            );
        setAppointments(list);
        setError('');
    }).catch((e: unknown) => {
        if (axios.isAxiosError(e) && e.response?.status === 401) {
            sessionStorage.removeItem('tg_token');
            sessionStorage.removeItem('tg_role');
            navigate('/tg', { replace: true });
            return;
        }
        setError('Failed to load appointments.');
    }), [navigate]);

    useEffect(() => {
        fetchStatus();
        const id = setInterval(fetchStatus, 30_000);
        return () => clearInterval(id);
    }, [fetchStatus]);

    const fetchPast = useCallback(async () => {
        setLoadingPast(true);
        try {
            const { data } = await api.get('/appointments', {
                params: { status: 'COMPLETED,CANCELLED,NO_SHOW', limit: 10 },
            });
            const list: Appointment[] = (Array.isArray(data?.items) ? data.items
                : Array.isArray(data) ? data : [])
                .sort((a: Appointment, b: Appointment) =>
                    new Date(b.appointmentDate).getTime() - new Date(a.appointmentDate).getTime()
                );
            setPastAppointments(list);
        } catch { /* non-critical */ }
        finally { setLoadingPast(false); }
    }, []);

    // ── MainButton: "Book Another" ──
    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;
        if (appointments === undefined) { btn.hide(); return; }

        const action = () => { twa?.HapticFeedback.impactOccurred('medium'); navigate('/tg/book'); };
        if (submitRef.current) btn.offClick(submitRef.current);
        submitRef.current = action;
        btn.setText(s.bookAnother);
        btn.enable(); btn.show();
        btn.onClick(action);
        return () => { if (submitRef.current) btn.offClick(submitRef.current); };
    }, [appointments, navigate, twa, s]);

    useEffect(() => {
        return () => { twa?.MainButton.hide(); twa?.BackButton.hide(); };
    }, [twa]);

    // Haptic when any appointment transitions to SERVING
    const prevStatuses = useRef<Record<string, string>>({});
    useEffect(() => {
        if (!appointments) return;
        appointments.forEach(a => {
            if (a.status === 'SERVING' && prevStatuses.current[a._id] !== 'SERVING') {
                twa?.HapticFeedback.notificationOccurred('success');
            }
            prevStatuses.current[a._id] = a.status;
        });
    }, [appointments, twa]);

    const handleCancelConfirm = async () => {
        if (!cancelTarget) return;
        setCancelling(true);
        try {
            const { data } = await api.patch(`/appointments/${cancelTarget._id}/cancel`);
            setAppointments(prev => prev?.filter(a => a._id !== cancelTarget._id));
            // Use the backend's descriptive message if available, otherwise fallback string
            setNotice(data?.message || s.cancelSuccess);
            setTimeout(() => setNotice(''), 5000);
        } catch (e: unknown) {
            const message = axios.isAxiosError<{ message?: string }>(e) ? e.response?.data?.message : undefined;
            setError(message || 'Failed to cancel.');
        } finally {
            setCancelling(false);
            setCancelTarget(null);
        }
    };

    const handleLogout = () => {
        twa?.HapticFeedback.impactOccurred('medium');
        sessionStorage.removeItem('tg_token');
        sessionStorage.removeItem('tg_role');
        // Go to the entry point so initData re-authenticates the linked account
        // automatically — no OTP needed for a user who is already linked.
        navigate('/tg', { replace: true });
    };

    const handleUnlink = async () => {
        setUnlinking(true);
        try {
            await api.post('/telegram/unlink');
            sessionStorage.removeItem('tg_token');
            sessionStorage.removeItem('tg_role');
            setShowUnlinkConfirm(false);
            setNotice(s.unlinkSuccess);
            // Navigate to login after a brief pause so user sees the notice
            setTimeout(() => navigate('/tg/login', { replace: true }), 2000);
        } catch (e: unknown) {
            const message = axios.isAxiosError<{ message?: string }>(e) ? e.response?.data?.message : undefined;
            setError(message || 'Failed to unlink. Please try again.');
        } finally {
            setUnlinking(false);
        }
    };

    // Styles
    // Shared with the other Telegram screens — see tgTheme.
    const bg = tg.surface;
    const text = tg.ink;
    const hint = tg.muted;
    const btnColor = tg.ACCENT;
    const btnTextColor = '#ffffff';
    const secondaryBg = tg.card;

    if (appointments === undefined) {
        // A bare spinner on an otherwise empty screen reads as a stall. The mark
        // and one line say which app is loading and what it is fetching.
        return (
            <div style={{ minHeight: '100vh', backgroundColor: bg, color: text, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, fontFamily: 'system-ui, -apple-system, sans-serif' }}>
                <div
                    aria-hidden="true"
                    style={{
                        width: 56, height: 56, borderRadius: 16,
                        background: `linear-gradient(135deg, ${tg.ACCENT_DEEP}, #10b981)`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: '#ffffff', fontSize: 31, fontWeight: 700, lineHeight: 1,
                    }}
                >
                    ተ
                </div>
                <div style={{ width: 26, height: 26, border: `3px solid ${btnColor}`, borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                <p style={{ margin: 0, color: hint, fontSize: 14, fontWeight: 600 }}>{s.myAppointment}</p>
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    const showFallbackButton = !twa;

    return (
        <div style={tg.page}>
            <div style={{ maxWidth: 440, margin: '0 auto' }}>

                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                    <h1 style={{ margin: 0, fontSize: 21, fontWeight: 800, letterSpacing: -0.3 }}>{s.myAppointment}</h1>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <button style={{ background: 'none', border: 'none', color: btnColor, cursor: 'pointer', fontSize: 13, padding: 0 }}
                            onClick={() => { twa?.HapticFeedback.impactOccurred('light'); fetchStatus(); }}>
                            {s.refresh}
                        </button>
                        <button style={tg.pill} onClick={toggle}>{s.langToggle}</button>
                    </div>
                </div>

                {/* Unlink confirmation dialog */}
                {showUnlinkConfirm && (
                    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 20 }}>
                        <div style={{ backgroundColor: bg, borderRadius: 16, padding: 24, maxWidth: 320, width: '100%' }}>
                            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>{s.unlinkBtn}</div>
                            <p style={{ fontSize: 13, color: hint, lineHeight: 1.6, margin: '0 0 20px' }}>{s.unlinkConfirm}</p>
                            <div style={{ display: 'flex', gap: 10 }}>
                                <button
                                    style={{ flex: 1, padding: '12px', borderRadius: 10, border: 'none', backgroundColor: '#e53935', color: '#fff', fontWeight: 600, cursor: unlinking ? 'not-allowed' : 'pointer', opacity: unlinking ? 0.6 : 1 }}
                                    onClick={handleUnlink} disabled={unlinking}>
                                    {s.yes}
                                </button>
                                <button
                                    style={{ flex: 1, padding: '12px', borderRadius: 10, border: 'none', backgroundColor: secondaryBg, color: text, fontWeight: 600, cursor: 'pointer' }}
                                    onClick={() => setShowUnlinkConfirm(false)} disabled={unlinking}>
                                    {s.no}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {notice && <div style={{ backgroundColor: '#e8f5e9', color: '#2e7d32', borderRadius: 10, padding: '10px 14px', marginBottom: 14, fontSize: 13 }}>{notice}</div>}
                {error && <div style={{ color: '#e53935', fontSize: 13, marginBottom: 14 }}>{error}</div>}

                {/* Cancel confirm dialog */}
                {cancelTarget && (
                    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 20 }}>
                        <div style={{ backgroundColor: bg, borderRadius: 16, padding: 24, maxWidth: 320, width: '100%' }}>
                            <p style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 600, textAlign: 'center' }}>{s.cancelConfirm}</p>
                            <div style={{ backgroundColor: '#eff6ff', border: '1px solid #2563eb40', borderRadius: 10, padding: '12px 14px', marginBottom: 20 }}>
                                <div style={{ fontSize: 13, color: '#2563eb', lineHeight: 1.5 }}>{s.cancelConfirmBody}</div>
                            </div>
                            <div style={{ display: 'flex', gap: 10 }}>
                                <button
                                    style={{ flex: 1, padding: '12px', borderRadius: 10, border: 'none', backgroundColor: '#e53935', color: '#fff', fontWeight: 600, cursor: cancelling ? 'not-allowed' : 'pointer', opacity: cancelling ? 0.6 : 1 }}
                                    onClick={handleCancelConfirm} disabled={cancelling}>
                                    {s.yes}
                                </button>
                                <button
                                    style={{ flex: 1, padding: '12px', borderRadius: 10, border: 'none', backgroundColor: secondaryBg, color: text, fontWeight: 600, cursor: 'pointer' }}
                                    onClick={() => setCancelTarget(null)} disabled={cancelling}>
                                    {s.no}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* No appointments */}
                {appointments.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '48px 0' }}>
                        <ClipboardList size={56} style={{ marginBottom: 16, color: hint }} aria-hidden="true" />
                        <p style={{ color: hint, marginBottom: 28, fontSize: 15 }}>{s.noActiveAppointment}</p>
                        {showFallbackButton && (
                            <button style={{ padding: '14px 28px', borderRadius: 12, border: 'none', backgroundColor: btnColor, color: btnTextColor, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}
                                onClick={() => navigate('/tg/book')}>{s.bookAppointment}
                            </button>
                        )}
                        <div style={{ marginTop: 32, paddingTop: 24, borderTop: `1px solid ${hint}20`, display: 'flex', justifyContent: 'center', gap: 24 }}>
                            <button
                                style={{ background: 'none', border: 'none', color: '#e53935', cursor: 'pointer', fontSize: 12, padding: 0 }}
                                onClick={handleLogout}>
                                {s.logout}
                            </button>
                            <button
                                style={{ background: 'none', border: 'none', color: hint, cursor: 'pointer', fontSize: 12, padding: 0, textDecoration: 'underline' }}
                                onClick={() => { twa?.HapticFeedback.impactOccurred('light'); setShowUnlinkConfirm(true); }}>
                                {s.unlinkBtn}
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        {appointments.map(appt => {
                            const cfg = statusConfig[appt.status] || statusConfig.WAITING;
                            const isExpanded = expandedId === appt._id;
                            const canCancel = appt.status === 'SCHEDULED' || appt.status === 'WAITING';
                            const canShowStaff = appt.status === 'SCHEDULED' || appt.status === 'WAITING' || appt.status === 'SERVING';

                            return (
                                <div key={appt._id} style={{ backgroundColor: secondaryBg, borderRadius: 16, marginBottom: 14, overflow: 'hidden' }}>

                                    {/* Queue number + status */}
                                    <div style={{ padding: '20px 20px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <div>
                                            <div style={{ fontSize: 11, color: hint, textTransform: 'uppercase', letterSpacing: 1 }}>{s.queueNumber}</div>
                                            <div style={{ fontSize: 52, fontWeight: 900, lineHeight: 1.1, color: btnColor }}>
                                                {formatTicket(appt.queueNumber)}
                                            </div>
                                        </div>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 14px', borderRadius: 20, backgroundColor: cfg.color, color: '#fff', fontSize: 12, fontWeight: 600 }}>
                                            <cfg.icon size={14} aria-hidden="true" /> {cfg.label}
                                        </span>
                                    </div>

                                    {/* Serving alert */}
                                    {appt.status === 'SERVING' && (
                                        <div style={{ margin: '12px 20px 0', padding: '10px 14px', borderRadius: 10, backgroundColor: '#10b981', color: '#fff', fontWeight: 600, fontSize: 14, textAlign: 'center' }}>
                                            {s.yourTurn}
                                        </div>
                                    )}

                                    {/* Appointment details — Queue (above), Date, Time, Location */}
                                    <div style={{ padding: '14px 20px' }}>
                                        {appt.serviceId?.name && (
                                            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 2 }}>{appt.serviceId.name}</div>
                                        )}
                                        {(appt.providerName || appt.serviceId?.providerName) && (
                                            <div style={{ fontSize: 12, color: hint, marginBottom: 10 }}>{appt.providerName || appt.serviceId?.providerName}</div>
                                        )}

                                        <div style={{ display: 'grid', gap: 8, fontSize: 13, color: text }}>
                                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                                <Calendar size={16} style={{ flexShrink: 0, marginTop: 2, color: hint }} aria-hidden="true" />
                                                <div style={{ flex: 1 }}>
                                                    <div style={{ fontSize: 11, color: hint, textTransform: 'uppercase', letterSpacing: 0.5 }}>{s.dateConfirmLabel}</div>
                                                    <div style={{ fontWeight: 600 }}>{formatEthiopianDateOnly(appt.appointmentDate, lang)}</div>
                                                </div>
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                                <Clock size={16} style={{ flexShrink: 0, marginTop: 2, color: hint }} aria-hidden="true" />
                                                <div style={{ flex: 1 }}>
                                                    <div style={{ fontSize: 11, color: hint, textTransform: 'uppercase', letterSpacing: 0.5 }}>{s.timeConfirmLabel}</div>
                                                    <div style={{ fontWeight: 600 }}>{formatAppointmentTime(appt.appointmentDate, lang)}</div>
                                                </div>
                                            </div>
                                            {buildLocation(appt, s) && (
                                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                                    <MapPin size={16} style={{ flexShrink: 0, marginTop: 2, color: hint }} aria-hidden="true" />
                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                        <div style={{ fontSize: 11, color: hint, textTransform: 'uppercase', letterSpacing: 0.5 }}>{s.locationLabel}</div>
                                                        <div style={{ fontWeight: 600, wordBreak: 'break-word' }}>{buildLocation(appt, s)}</div>
                                                        {appt.serviceId?.address && (
                                                            <div style={{ fontSize: 12, color: hint, marginTop: 2 }}>{appt.serviceId.address}</div>
                                                        )}
                                                        {safeExternalUrl(appt.serviceId?.mapUrl) && (
                                                            <a
                                                                href={safeExternalUrl(appt.serviceId?.mapUrl)}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    const mapUrl = safeExternalUrl(appt.serviceId?.mapUrl);
                                                                    if (mapUrl) twa?.openLink?.(mapUrl);
                                                                }}
                                                                style={{ display: 'inline-block', marginTop: 4, fontSize: 12, color: btnColor, textDecoration: 'none', fontWeight: 600 }}>
                                                                <Map size={12} style={{ display: 'inline-block', verticalAlign: -2, marginRight: 4 }} aria-hidden="true" />{s.openInMaps}
                                                            </a>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                            {appt.assignedDeskNumber && (
                                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                                    <LandPlot size={16} style={{ flexShrink: 0, marginTop: 2, color: hint }} aria-hidden="true" />
                                                    <div style={{ flex: 1 }}>
                                                        <div style={{ fontSize: 11, color: hint, textTransform: 'uppercase', letterSpacing: 0.5 }}>{placeLabel(appt.serviceId?.category, lang)}</div>
                                                        <div style={{ fontWeight: 600 }}>{deskName(appt.serviceId?.deskLabels, appt.assignedDeskNumber)}</div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Verification card (expanded) */}
                                    {isExpanded && canShowStaff && (
                                        <div style={{ margin: '0 14px 16px', backgroundColor: '#dbeafe', border: '2px solid #93c5fd', borderRadius: 14, padding: 16 }}>
                                            {/* Card header */}
                                            <div style={{ textAlign: 'center', fontSize: 11, fontWeight: 700, color: '#1d4ed8', textTransform: 'uppercase', letterSpacing: 1.4, marginBottom: 14 }}>
                                                {s.showToStaff}
                                            </div>

                                            {/* Queue number + customer name */}
                                            <div style={{ backgroundColor: '#ffffff', borderRadius: 12, padding: '18px 16px', textAlign: 'center', marginBottom: 10, boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
                                                <div style={{ fontSize: 76, fontWeight: 900, color: '#1d4ed8', lineHeight: 1, letterSpacing: -2 }}>
                                                    {formatTicket(appt.queueNumber)}
                                                </div>
                                                <div style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 1.2, marginTop: 4 }}>
                                                    {s.queueNumber}
                                                </div>

                                                {appt.userId?.firstName && (
                                                    <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid #f3f4f6' }}>
                                                        <div style={{ fontSize: 10, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 6 }}>
                                                            {s.customerNameLabel}
                                                        </div>
                                                        <div style={{ fontSize: 20, fontWeight: 800, color: '#111827' }}>
                                                            {[appt.userId.firstName, appt.userId.fatherName, appt.userId.grandfatherName].filter(Boolean).join(' ')}
                                                        </div>
                                                    </div>
                                                )}

                                                <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 10, letterSpacing: 0.5 }}>
                                                    {s.bookingIdLabel}: <strong style={{ color: '#6b7280' }}>{appt._id.slice(-8).toUpperCase()}</strong>
                                                </div>
                                            </div>

                                            {/* Detail rows */}
                                            <div style={{ backgroundColor: '#ffffff', borderRadius: 12, padding: '4px 16px', marginBottom: 10, boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
                                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, lineHeight: 1.4 }}><tbody>
                                                {([
                                                    appt.serviceId?.name ? { label: s.serviceLabel, value: appt.serviceId.name } : null,
                                                    (appt.providerName || appt.serviceId?.providerName) ? { label: s.providerLabel, value: (appt.providerName || appt.serviceId?.providerName)! } : null,
                                                    { label: s.dateConfirmLabel, value: formatEthiopianDateOnly(appt.appointmentDate, lang) },
                                                    { label: s.timeConfirmLabel, value: formatAppointmentTime(appt.appointmentDate, lang) },
                                                    buildLocation(appt, s) ? { label: s.locationLabel, value: buildLocation(appt, s) } : null,
                                                    appt.assignedDeskNumber ? { label: placeLabel(appt.serviceId?.category, lang), value: deskName(appt.serviceId?.deskLabels, appt.assignedDeskNumber) } : null,
                                                    { label: s.statusLabel, value: cfg.label, valueColor: cfg.color },
                                                ] as ({ label: string; value: string; valueColor?: string } | null)[]).filter((r): r is { label: string; value: string; valueColor?: string } => r !== null).map((row, i, arr) => {
                                                    // A real two-column table: labels in one column as wide as the
                                                    // longest, values all starting on the same line, a long location
                                                    // wrapping under itself, a divider across the whole row.
                                                    const divider = i < arr.length - 1 ? '1px solid #f3f4f6' : 'none';
                                                    const cell = { padding: '10px 0', borderBottom: divider, verticalAlign: 'top' as const };
                                                    return (
                                                        <tr key={i}>
                                                            <th scope="row" style={{ ...cell, paddingRight: 16, textAlign: 'left', fontWeight: 400, color: '#6b7280', whiteSpace: 'nowrap', width: '1%' }}>{row.label}</th>
                                                            <td style={{ ...cell, fontWeight: 700, color: row.valueColor || '#111827', overflowWrap: 'anywhere' }}>{row.value}</td>
                                                        </tr>
                                                    );
                                                })}
                                                </tbody></table>
                                            </div>

                                            {/* Staff instruction */}
                                            <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 10, padding: '10px 14px', fontSize: 12, color: '#92400e', lineHeight: 1.5 }}>
                                                <strong>ℹ️</strong> {s.forStaffNote}
                                            </div>
                                        </div>
                                    )}

                                    {/* Action buttons */}
                                    <div style={{ padding: '0 16px 16px', display: 'flex', gap: 8 }}>
                                        {canShowStaff && (
                                            <button
                                                style={{ flex: 1, padding: '10px', borderRadius: 10, border: 'none', backgroundColor: btnColor, color: btnTextColor, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                                                onClick={() => {
                                                    twa?.HapticFeedback.impactOccurred('medium');
                                                    setExpandedId(isExpanded ? null : appt._id);
                                                }}>
                                                {isExpanded ? s.hideDetails : s.showToStaff}
                                            </button>
                                        )}
                                        {canCancel && (
                                            <button
                                                style={{ padding: '10px 16px', borderRadius: 10, border: 'none', backgroundColor: secondaryBg, color: '#e53935', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                                                onClick={() => {
                                                    twa?.HapticFeedback.impactOccurred('light');
                                                    setCancelTarget(appt);
                                                }}>
                                                {s.cancelBtn}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}

                        {showFallbackButton && (
                            <button
                                style={{ width: '100%', padding: '14px', borderRadius: 12, border: 'none', backgroundColor: secondaryBg, color: text, fontSize: 15, fontWeight: 600, cursor: 'pointer', marginTop: 8 }}
                                onClick={() => navigate('/tg/book')}>
                                {s.bookAnother}
                            </button>
                        )}

                        {/* Past appointments toggle */}
                        <div style={{ marginTop: 16 }}>
                            <button
                                style={{ background: 'none', border: 'none', color: btnColor, cursor: 'pointer', fontSize: 13, fontWeight: 600, padding: '8px 0' }}
                                onClick={() => { if (!showPast) void fetchPast(); setShowPast(p => !p); }}>
                                {showPast ? s.hideHistory : s.showHistory} {showPast ? '▴' : '▾'}
                            </button>
                        </div>

                        {showPast && (
                            <div style={{ marginBottom: 8 }}>
                                {loadingPast ? (
                                    <p style={{ color: hint, fontSize: 13, padding: '8px 0' }}>...</p>
                                ) : pastAppointments.length === 0 ? (
                                    <p style={{ color: hint, fontSize: 13, padding: '12px 0' }}>{s.noPastAppointments}</p>
                                ) : (
                                    pastAppointments.map(appt => {
                                        const cfg = statusConfig[appt.status] || statusConfig.WAITING;
                                        return (
                                            <div key={appt._id} style={{ backgroundColor: secondaryBg, borderRadius: 12, marginBottom: 10, padding: '12px 16px' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                        {appt.serviceId?.name && (
                                                            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>{appt.serviceId.name}</div>
                                                        )}
                                                        <div style={{ fontSize: 12, color: hint }}>
                                                            <Calendar size={12} style={{ display: 'inline-block', verticalAlign: -2, marginRight: 4 }} aria-hidden="true" />
                                                            {formatEthiopianDateOnly(appt.appointmentDate, lang)} ·{' '}
                                                            <Clock size={12} style={{ display: 'inline-block', verticalAlign: -2, marginRight: 4 }} aria-hidden="true" />
                                                            {formatAppointmentTime(appt.appointmentDate, lang)}
                                                        </div>
                                                        {buildLocation(appt, s) && (
                                                            <div style={{ fontSize: 12, color: hint, marginTop: 2 }}>
                                                                <MapPin size={12} style={{ display: 'inline-block', verticalAlign: -2, marginRight: 4 }} aria-hidden="true" />
                                                                {buildLocation(appt, s)}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <span style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 20, backgroundColor: cfg.color, color: '#fff', fontSize: 11, fontWeight: 600 }}>
                                                        <cfg.icon size={12} aria-hidden="true" /> {cfg.label}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}

                        <div style={{ marginTop: 8, paddingTop: 16, borderTop: `1px solid ${hint}20`, display: 'flex', justifyContent: 'center', gap: 24 }}>
                            <button
                                style={{ background: 'none', border: 'none', color: '#e53935', cursor: 'pointer', fontSize: 12, padding: 0 }}
                                onClick={handleLogout}>
                                {s.logout}
                            </button>
                            <button
                                style={{ background: 'none', border: 'none', color: hint, cursor: 'pointer', fontSize: 12, padding: 0, textDecoration: 'underline' }}
                                onClick={() => { twa?.HapticFeedback.impactOccurred('light'); setShowUnlinkConfirm(true); }}>
                                {s.unlinkBtn}
                            </button>
                        </div>
                    </>
                )}

            </div>
        </div>
    );
}
