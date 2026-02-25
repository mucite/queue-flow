import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useTgLang } from '../../hooks/useTgLang';

const STORAGE_KEY = 'tg_pending_payment';
const DEADLINE_KEY = 'tg_pending_deadline';
const POLL_INTERVAL_MS = 4000;
const MAX_POLLS = 30;          // 2 min of polling before giving up
const CANCEL_SHOW_AFTER_MS = 30_000; // show "cancel" option after 30 s
const MAX_CONSECUTIVE_ERRORS = 5;   // stop polling after 5 back-to-back errors

export default function TelegramPaymentPending() {
    const navigate = useNavigate();
    const twa = window.Telegram?.WebApp;
    const { s, toggle } = useTgLang();

    const [status, setStatus] = useState<'polling' | 'confirmed' | 'failed'>('polling');
    const [showCancel, setShowCancel] = useState(false);

    const pollCount = useRef(0);
    const errorCount = useRef(0);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const cancelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isMountedRef = useRef(true);

    const paymentId = localStorage.getItem(STORAGE_KEY);
    const deadlineMs = Number(localStorage.getItem(DEADLINE_KEY) || '0');

    const stopPolling = () => {
        if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
        if (cancelTimerRef.current) { clearTimeout(cancelTimerRef.current); cancelTimerRef.current = null; }
    };

    const markFailed = () => {
        stopPolling();
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(DEADLINE_KEY);
        if (isMountedRef.current) {
            setStatus('failed');
            twa?.HapticFeedback.notificationOccurred('error');
        }
    };

    const checkPayment = async (force = false) => {
        if (!paymentId) {
            navigate('/tg/status', { replace: true });
            return;
        }

        // Client-side deadline: if reservedUntil has passed, no point polling
        if (deadlineMs && Date.now() > deadlineMs + 60_000) {
            markFailed();
            return;
        }

        try {
            const url = force
                ? `/payments/payment-status/${paymentId}?force=true`
                : `/payments/payment-status/${paymentId}`;
            const { data } = await api.get(url);
            errorCount.current = 0; // reset on success

            if (!isMountedRef.current) return;

            if (data.status === 'COMPLETED') {
                stopPolling();
                localStorage.removeItem(STORAGE_KEY);
                localStorage.removeItem(DEADLINE_KEY);
                setStatus('confirmed');
                twa?.HapticFeedback.notificationOccurred('success');
                setTimeout(() => navigate('/tg/status', { replace: true }), 1500);
                return;
            }

            if (data.status === 'FAILED' || data.status === 'EXPIRED') {
                markFailed();
                return;
            }

            // PENDING or PROCESSING — keep polling
            pollCount.current += 1;
            if (pollCount.current >= MAX_POLLS) {
                markFailed();
            }
        } catch (e: any) {
            if (!isMountedRef.current) return;

            if (e?.response?.status === 401) {
                stopPolling();
                localStorage.removeItem(STORAGE_KEY);
                localStorage.removeItem(DEADLINE_KEY);
                navigate('/tg', { replace: true });
                return;
            }

            // Count consecutive errors — stop if too many
            errorCount.current += 1;
            if (errorCount.current >= MAX_CONSECUTIVE_ERRORS) {
                markFailed();
            }
        }
    };

    useEffect(() => {
        isMountedRef.current = true;
        twa?.BackButton.hide();

        if (!paymentId) {
            navigate('/tg/status', { replace: true });
            return;
        }

        // If deadline already passed, fail immediately — no need to poll
        if (deadlineMs && Date.now() > deadlineMs + 60_000) {
            markFailed();
            return;
        }

        // Immediate first check — force bypasses the 30s Chapa throttle
        void checkPayment(true);

        intervalRef.current = setInterval(() => checkPayment(false), POLL_INTERVAL_MS);

        // Show cancel option after 30 s so user isn't trapped
        cancelTimerRef.current = setTimeout(() => {
            if (isMountedRef.current) setShowCancel(true);
        }, CANCEL_SHOW_AFTER_MS);

        // When user returns from the external Chapa browser, force-check immediately
        const onVisible = () => {
            if (document.visibilityState === 'visible') void checkPayment(true);
        };
        document.addEventListener('visibilitychange', onVisible);

        return () => {
            isMountedRef.current = false;
            stopPolling();
            document.removeEventListener('visibilitychange', onVisible);
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleCancel = () => {
        stopPolling();
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(DEADLINE_KEY);
        navigate('/tg/book', { replace: true });
    };

    const bg = 'var(--tg-theme-bg-color, #ffffff)';
    const text = 'var(--tg-theme-text-color, #000000)';
    const hint = 'var(--tg-theme-hint-color, #707579)';
    const btnColor = 'var(--tg-theme-button-color, #2481cc)';
    const btnTextColor = 'var(--tg-theme-button-text-color, #ffffff)';
    const langBtnStyle: React.CSSProperties = {
        background: 'none', border: `1px solid ${hint}`, color: hint,
        borderRadius: 8, padding: '4px 10px', fontSize: 12, cursor: 'pointer',
    };

    return (
        <div style={{ minHeight: '100vh', backgroundColor: bg, color: text, fontFamily: 'system-ui, sans-serif', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 24px' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%', maxWidth: 380, marginBottom: 32 }}>
                <button style={langBtnStyle} onClick={toggle}>{s.langToggle}</button>
            </div>

            <div style={{ textAlign: 'center', maxWidth: 320 }}>
                {status === 'polling' && (
                    <>
                        <div style={{ width: 56, height: 56, border: `4px solid ${btnColor}`, borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.9s linear infinite', margin: '0 auto 24px' }} />
                        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                        <h2 style={{ margin: '0 0 10px', fontSize: 20, fontWeight: 700 }}>{s.paymentPendingTitle}</h2>
                        <p style={{ margin: '0 0 24px', color: hint, fontSize: 14, lineHeight: 1.5 }}>{s.paymentPendingBody}</p>

                        {showCancel && (
                            <button
                                style={{ background: 'none', border: 'none', color: hint, cursor: 'pointer', fontSize: 14, padding: '8px 0', textDecoration: 'underline' }}
                                onClick={handleCancel}
                            >
                                {s.backToBook}
                            </button>
                        )}
                    </>
                )}

                {status === 'confirmed' && (
                    <>
                        <div style={{ fontSize: 64, marginBottom: 20 }}>✅</div>
                        <h2 style={{ margin: '0 0 10px', fontSize: 20, fontWeight: 700 }}>{s.paymentConfirmed}</h2>
                    </>
                )}

                {status === 'failed' && (
                    <>
                        <div style={{ fontSize: 64, marginBottom: 20 }}>❌</div>
                        <h2 style={{ margin: '0 0 16px', fontSize: 20, fontWeight: 700 }}>{s.paymentFailed}</h2>
                        <button
                            style={{ padding: '14px 28px', borderRadius: 12, border: 'none', backgroundColor: btnColor, color: btnTextColor, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}
                            onClick={() => navigate('/tg/book', { replace: true })}
                        >
                            {s.backToBook}
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
