import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useTgLang } from '../../hooks/useTgLang';

const STORAGE_KEY = 'tg_pending_payment';
const POLL_INTERVAL_MS = 4000;
const MAX_POLLS = 60; // 4 min total

export default function TelegramPaymentPending() {
    const navigate = useNavigate();
    const twa = window.Telegram?.WebApp;
    const { s, toggle } = useTgLang();

    const [status, setStatus] = useState<'polling' | 'confirmed' | 'failed'>('polling');
    const pollCount = useRef(0);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const paymentId = localStorage.getItem(STORAGE_KEY);

    const checkPayment = async () => {
        if (!paymentId) {
            // No pending payment — go to status page
            navigate('/tg/status', { replace: true });
            return;
        }

        try {
            const { data } = await api.get(`/payments/payment-status/${paymentId}`);

            if (data.status === 'COMPLETED') {
                clearInterval(intervalRef.current!);
                localStorage.removeItem(STORAGE_KEY);
                setStatus('confirmed');
                twa?.HapticFeedback.notificationOccurred('success');
                setTimeout(() => navigate('/tg/status', { replace: true }), 1500);
                return;
            }

            if (data.status === 'FAILED' || data.status === 'EXPIRED') {
                clearInterval(intervalRef.current!);
                localStorage.removeItem(STORAGE_KEY);
                setStatus('failed');
                twa?.HapticFeedback.notificationOccurred('error');
                return;
            }

            // Still PENDING — keep polling
            pollCount.current += 1;
            if (pollCount.current >= MAX_POLLS) {
                clearInterval(intervalRef.current!);
                localStorage.removeItem(STORAGE_KEY);
                setStatus('failed');
            }
        } catch (e: any) {
            if (e?.response?.status === 401) {
                clearInterval(intervalRef.current!);
                localStorage.removeItem(STORAGE_KEY);
                navigate('/tg', { replace: true });
            }
            // Other errors: keep polling (transient network issues)
        }
    };

    useEffect(() => {
        twa?.BackButton.hide();

        if (!paymentId) {
            navigate('/tg/status', { replace: true });
            return;
        }

        // Immediate first check
        void checkPayment();

        intervalRef.current = setInterval(checkPayment, POLL_INTERVAL_MS);

        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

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
                        <p style={{ margin: 0, color: hint, fontSize: 14, lineHeight: 1.5 }}>{s.paymentPendingBody}</p>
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
