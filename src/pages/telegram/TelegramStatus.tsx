import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { formatEthiopianDateOnly } from '../../utils/ethiopian';

interface Appointment {
    _id: string;
    queueNumber: number;
    status: 'WAITING' | 'SERVING' | 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
    appointmentDate: string;
    serviceId?: {
        name: string;
        subCity?: string;
        woreda?: string;
    };
}

const STATUS_CONFIG: Record<string, { label: string; color: string; emoji: string }> = {
    WAITING:   { label: 'Waiting',     color: '#f59e0b', emoji: '⏳' },
    SERVING:   { label: 'Now Serving', color: '#10b981', emoji: '🟢' },
    SCHEDULED: { label: 'Scheduled',   color: '#3b82f6', emoji: '📅' },
    COMPLETED: { label: 'Completed',   color: '#6b7280', emoji: '✅' },
    CANCELLED: { label: 'Cancelled',   color: '#ef4444', emoji: '❌' },
    NO_SHOW:   { label: 'No Show',     color: '#ef4444', emoji: '⚠️' },
};

/**
 * TelegramStatus — /tg/status
 *
 * Uses native Telegram MainButton for "Book Another Appointment".
 * Polls every 30 seconds. Handles 401 by clearing token and returning to /tg.
 */
export default function TelegramStatus() {
    const navigate = useNavigate();
    const twa = window.Telegram?.WebApp;

    const [appointment, setAppointment] = useState<Appointment | null | undefined>(undefined); // undefined = loading
    const [error, setError] = useState('');
    const submitRef = useRef<(() => void) | null>(null);

    const fetchStatus = useCallback(async () => {
        try {
            const { data } = await api.get('/appointments', {
                params: { status: 'WAITING,SCHEDULED,SERVING', limit: 1 }
            });
            const list: Appointment[] = Array.isArray(data?.appointments)
                ? data.appointments
                : Array.isArray(data) ? data : [];
            setAppointment(list[0] ?? null);
            setError('');
        } catch (e: any) {
            if (e?.response?.status === 401) {
                sessionStorage.removeItem('tg_token');
                sessionStorage.removeItem('tg_role');
                navigate('/tg', { replace: true });
                return;
            }
            setError('Failed to load appointment status.');
        }
    }, [navigate]);

    // Initial load + 30-second poll
    useEffect(() => {
        fetchStatus();
        const id = setInterval(fetchStatus, 30_000);
        return () => clearInterval(id);
    }, [fetchStatus]);

    // ── MainButton: "Book Another" ──
    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;

        // Don't show until we know if there's an appointment
        if (appointment === undefined) {
            btn.hide();
            return;
        }

        const action = () => {
            twa?.HapticFeedback.impactOccurred('medium');
            navigate('/tg/book');
        };

        if (submitRef.current) btn.offClick(submitRef.current);
        submitRef.current = action;

        btn.setText('Book Another Appointment');
        btn.enable();
        btn.show();
        btn.onClick(action);

        return () => {
            if (submitRef.current) btn.offClick(submitRef.current);
        };
    }, [appointment, navigate, twa]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            twa?.MainButton.hide();
            twa?.BackButton.hide();
        };
    }, [twa]);

    // Haptic when status changes to SERVING
    const prevStatusRef = useRef<string | undefined>(undefined);
    useEffect(() => {
        if (!appointment) return;
        if (appointment.status === 'SERVING' && prevStatusRef.current !== 'SERVING') {
            twa?.HapticFeedback.notificationOccurred('success');
        }
        prevStatusRef.current = appointment.status;
    }, [appointment, twa]);

    const bg = 'var(--tg-theme-bg-color, #ffffff)';
    const text = 'var(--tg-theme-text-color, #000000)';
    const hint = 'var(--tg-theme-hint-color, #707579)';
    const btnColor = 'var(--tg-theme-button-color, #2481cc)';
    const btnTextColor = 'var(--tg-theme-button-text-color, #ffffff)';
    const secondaryBg = 'var(--tg-theme-secondary-bg-color, #f1f1f1)';

    if (appointment === undefined) {
        return (
            <div style={{ minHeight: '100vh', backgroundColor: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ width: 36, height: 36, border: `3px solid ${btnColor}`, borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    const showFallbackButton = !twa;

    return (
        <div style={{ minHeight: '100vh', backgroundColor: bg, color: text, fontFamily: 'system-ui, sans-serif', padding: '28px 20px 120px' }}>
            <div style={{ maxWidth: 420, margin: '0 auto' }}>

                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                    <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>My Appointment</h2>
                    <button
                        style={{ background: 'none', border: 'none', color: btnColor, cursor: 'pointer', fontSize: 13, padding: 0 }}
                        onClick={() => { twa?.HapticFeedback.impactOccurred('light'); fetchStatus(); }}
                    >
                        Refresh ↻
                    </button>
                </div>

                {error && <p style={{ color: '#e53935', fontSize: 13, marginBottom: 16 }}>{error}</p>}

                {appointment === null ? (
                    /* ── No active appointment ── */
                    <div style={{ textAlign: 'center', padding: '48px 0' }}>
                        <div style={{ fontSize: 56, marginBottom: 16 }}>📋</div>
                        <p style={{ color: hint, marginBottom: 28, fontSize: 15 }}>You have no active appointments.</p>
                        {showFallbackButton && (
                            <button
                                style={{ padding: '14px 28px', borderRadius: 12, border: 'none', backgroundColor: btnColor, color: btnTextColor, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}
                                onClick={() => navigate('/tg/book')}
                            >
                                Book an Appointment
                            </button>
                        )}
                    </div>
                ) : (
                    /* ── Active appointment ── */
                    <>
                        {/* Queue number badge */}
                        <div style={{
                            textAlign: 'center',
                            padding: '36px 20px 28px',
                            borderRadius: 16,
                            backgroundColor: secondaryBg,
                            marginBottom: 14,
                        }}>
                            <div style={{ fontSize: 12, color: hint, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 8 }}>
                                Queue Number
                            </div>
                            <div style={{ fontSize: 80, fontWeight: 900, lineHeight: 1, color: btnColor, fontVariantNumeric: 'tabular-nums' }}>
                                #{String(appointment.queueNumber).padStart(3, '0')}
                            </div>
                            <div style={{ marginTop: 18 }}>
                                <span style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 6,
                                    padding: '5px 16px',
                                    borderRadius: 20,
                                    backgroundColor: STATUS_CONFIG[appointment.status]?.color || '#6b7280',
                                    color: '#fff',
                                    fontSize: 13,
                                    fontWeight: 600,
                                }}>
                                    {STATUS_CONFIG[appointment.status]?.emoji}
                                    {STATUS_CONFIG[appointment.status]?.label || appointment.status}
                                </span>
                            </div>
                        </div>

                        {/* Serving alert */}
                        {appointment.status === 'SERVING' && (
                            <div style={{
                                textAlign: 'center', padding: '12px 16px', borderRadius: 12,
                                backgroundColor: '#10b981', color: '#fff', fontWeight: 600,
                                fontSize: 15, marginBottom: 14,
                            }}>
                                🎉 It's your turn — please proceed!
                            </div>
                        )}

                        {/* Detail card */}
                        <div style={{ backgroundColor: secondaryBg, borderRadius: 14, padding: '18px', marginBottom: 14 }}>
                            {appointment.serviceId && (
                                <>
                                    <DetailRow label="Service" value={appointment.serviceId.name} hint={hint} />
                                    {(appointment.serviceId.subCity || appointment.serviceId.woreda) && (
                                        <DetailRow
                                            label="Location"
                                            value={[appointment.serviceId.subCity, appointment.serviceId.woreda && `Woreda ${appointment.serviceId.woreda}`].filter(Boolean).join(', ')}
                                            hint={hint}
                                        />
                                    )}
                                </>
                            )}
                            <DetailRow
                                label="Date"
                                value={formatEthiopianDateOnly(appointment.appointmentDate, 'en')}
                                hint={hint}
                                last
                            />
                        </div>

                        {showFallbackButton && (
                            <button
                                style={{ width: '100%', padding: '14px', borderRadius: 12, border: 'none', backgroundColor: secondaryBg, color: text, fontSize: 15, fontWeight: 600, cursor: 'pointer' }}
                                onClick={() => navigate('/tg/book')}
                            >
                                Book Another Appointment
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

function DetailRow({ label, value, hint, last }: { label: string; value: string; hint: string; last?: boolean }) {
    return (
        <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            paddingBottom: last ? 0 : 12, marginBottom: last ? 0 : 12,
            borderBottom: last ? 'none' : '1px solid rgba(0,0,0,0.06)',
        }}>
            <span style={{ fontSize: 13, color: hint }}>{label}</span>
            <span style={{ fontSize: 14, fontWeight: 600, textAlign: 'right', maxWidth: '62%' }}>{value}</span>
        </div>
    );
}
