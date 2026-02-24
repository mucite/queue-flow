import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';

/**
 * TelegramApp — Entry point at /tg
 *
 * 1. Waits up to 2 s for the Telegram SDK to set window.Telegram.WebApp
 *    (the SDK script is synchronous, but on slow devices it can lag).
 * 2. Sends initData to the backend for authentication.
 * 3. Routes to /tg/status (active appointment) or /tg/book (new booking).
 */
export default function TelegramApp() {
    const navigate = useNavigate();
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let attempts = 0;
        const maxAttempts = 20; // poll every 100 ms → 2 s total

        const init = () => {
            const twa = (window as any).Telegram?.WebApp;

            if (!twa) {
                if (++attempts < maxAttempts) {
                    setTimeout(init, 100);
                    return;
                }
                // SDK never appeared — not inside Telegram, or the script was blocked
                setError('Please open this app inside Telegram.');
                return;
            }

            twa.ready();
            twa.expand();

            const initData: string = twa.initData;

            // No initData → browser / dev mode, go straight to phone login
            if (!initData) {
                navigate('/tg/login');
                return;
            }

            void authenticate(initData);
        };

        const authenticate = async (initData: string) => {
            try {
                const { data } = await api.post('/telegram/auth', { initData });

                if (data.token) {
                    sessionStorage.setItem('tg_token', data.token);
                    sessionStorage.setItem('tg_role', data.role);

                    // If there's a pending payment from a previous session, resume the pending flow
                    const pendingPaymentId = localStorage.getItem('tg_pending_payment');

                    // Check for active appointment first (webhook may have already processed)
                    try {
                        const { data: appts } = await api.get('/appointments', {
                            params: { status: 'WAITING,SCHEDULED,SERVING', limit: 1 },
                        });
                        const hasActive = Array.isArray(appts?.items)
                            ? appts.items.length > 0
                            : Array.isArray(appts) && appts.length > 0;

                        if (hasActive) {
                            // Appointment found — payment was processed; clear any stale pending flags
                            localStorage.removeItem('tg_pending_payment');
                            localStorage.removeItem('tg_pending_deadline');
                            navigate('/tg/status', { replace: true });
                        } else if (pendingPaymentId) {
                            // No appointment yet but payment was initiated — poll for confirmation
                            navigate('/tg/pending', { replace: true });
                        } else {
                            navigate('/tg/book', { replace: true });
                        }
                    } catch {
                        navigate(pendingPaymentId ? '/tg/pending' : '/tg/book', { replace: true });
                    }
                } else if (data.requiresPhone) {
                    navigate('/tg/login', {
                        replace: true,
                        state: { telegramId: data.telegramId, firstName: data.firstName },
                    });
                } else {
                    setError('Unexpected response from server.');
                }
            } catch (err: any) {
                const msg = err?.response?.data?.message || 'Authentication failed. Please try again.';
                setError(msg);
            }
        };

        init();
    }, [navigate]);

    if (error) {
        return (
            <div
                style={{
                    minHeight: '100vh',
                    backgroundColor: 'var(--tg-theme-bg-color, #ffffff)',
                    color: 'var(--tg-theme-text-color, #000000)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '24px',
                    textAlign: 'center',
                    fontFamily: 'system-ui, sans-serif',
                }}
            >
                <div>
                    <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
                    <p style={{ fontSize: 16, lineHeight: 1.5 }}>{error}</p>
                </div>
            </div>
        );
    }

    return (
        <div
            style={{
                minHeight: '100vh',
                backgroundColor: 'var(--tg-theme-bg-color, #ffffff)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            <div
                style={{
                    width: 40,
                    height: 40,
                    border: '3px solid var(--tg-theme-button-color, #2481cc)',
                    borderTopColor: 'transparent',
                    borderRadius: '50%',
                    animation: 'spin 0.8s linear infinite',
                }}
            />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
    );
}
