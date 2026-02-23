import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../../api/axios';

type Step = 'phone' | 'otp' | 'name';

/**
 * TelegramLogin — /tg/login
 *
 * Uses the native Telegram BackButton (header) and MainButton (bottom bar).
 *
 * Stale-closure pattern: all handlers are stable useCallback refs that read
 * from mutable refs (phoneRef, otpRef, etc.) so that the Telegram MainButton
 * always calls the handler with the CURRENT input value, even though MainButton
 * onClick is registered once per step change rather than on every keystroke.
 */
export default function TelegramLogin() {
    const navigate = useNavigate();
    const location = useLocation();
    const state = (location.state || {}) as { telegramId?: string; firstName?: string };

    const [step, setStep] = useState<Step>('phone');
    const [phone, setPhone] = useState('');
    const [otp, setOtp] = useState('');
    const [firstName, setFirstName] = useState(state.firstName || '');
    const [fatherName, setFatherName] = useState('');
    const [telegramId, setTelegramId] = useState(state.telegramId || '');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [resendTimer, setResendTimer] = useState(0);

    const twa = window.Telegram?.WebApp;

    // ── Mutable refs — always in sync with state, safe to read inside stable callbacks ──
    const phoneRef = useRef(phone);
    const otpRef = useRef(otp);
    const firstNameRef = useRef(firstName);
    const fatherNameRef = useRef(fatherName);
    const telegramIdRef = useRef(telegramId);
    const stepRef = useRef(step);

    phoneRef.current = phone;
    otpRef.current = otp;
    firstNameRef.current = firstName;
    fatherNameRef.current = fatherName;
    telegramIdRef.current = telegramId;
    stepRef.current = step;

    // Resolve telegramId from Telegram WebApp if not in location state
    useEffect(() => {
        if (!telegramId && twa?.initDataUnsafe?.user?.id) {
            setTelegramId(String(twa.initDataUnsafe.user.id));
        }
    }, [telegramId, twa]);

    // Resend countdown
    useEffect(() => {
        if (resendTimer <= 0) return;
        const id = setInterval(() => setResendTimer(t => t - 1), 1000);
        return () => clearInterval(id);
    }, [resendTimer]);

    // ── Stable handlers — read from refs, never capture stale state ──
    const handleRequestOtp = useCallback(async () => {
        const formatted = phoneRef.current.trim();
        if (!/^0[79]\d{8}$/.test(formatted)) {
            setError('Enter a valid Ethiopian phone number (09... or 07...)');
            twa?.HapticFeedback.notificationOccurred('error');
            return;
        }
        setError('');
        setLoading(true);
        try {
            await api.post('/telegram/request-otp', { phone: formatted });
            twa?.HapticFeedback.notificationOccurred('success');
            setStep('otp');
            setResendTimer(60);
        } catch (e: any) {
            setError(e?.response?.data?.message || 'Failed to send OTP. Please try again.');
            twa?.HapticFeedback.notificationOccurred('error');
        } finally {
            setLoading(false);
        }
    }, [twa]); // stable: reads state via refs

    const handleVerifyOtp = useCallback(async () => {
        const currentOtp = otpRef.current;
        if (currentOtp.length !== 6) {
            setError('Enter the 6-digit code');
            twa?.HapticFeedback.notificationOccurred('error');
            return;
        }
        setError('');
        setLoading(true);
        try {
            const payload: Record<string, string> = {
                phone: phoneRef.current.trim(),
                otp: currentOtp,
                telegramId: telegramIdRef.current,
            };
            if (firstNameRef.current) payload.firstName = firstNameRef.current;
            if (fatherNameRef.current) payload.fatherName = fatherNameRef.current;

            const { data } = await api.post('/telegram/link', payload);

            if (data.requiresName) {
                twa?.HapticFeedback.impactOccurred('medium');
                setStep('name');
                return;
            }
            if (data.token) {
                sessionStorage.setItem('tg_token', data.token);
                sessionStorage.setItem('tg_role', data.role);
                twa?.HapticFeedback.notificationOccurred('success');
                navigate('/tg/book', { replace: true });
            }
        } catch (e: any) {
            setError(e?.response?.data?.message || 'Verification failed. Please try again.');
            twa?.HapticFeedback.notificationOccurred('error');
        } finally {
            setLoading(false);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [navigate, twa]); // stable: reads state via refs

    const handleLinkWithName = useCallback(async () => {
        const fn = firstNameRef.current.trim();
        const ln = fatherNameRef.current.trim();
        if (!fn || !ln) {
            setError('Both names are required');
            twa?.HapticFeedback.notificationOccurred('error');
            return;
        }
        setError('');
        setLoading(true);
        try {
            const { data } = await api.post('/telegram/link', {
                phone: phoneRef.current.trim(),
                otp: otpRef.current,
                telegramId: telegramIdRef.current,
                firstName: fn,
                fatherName: ln,
            });
            if (data.token) {
                sessionStorage.setItem('tg_token', data.token);
                sessionStorage.setItem('tg_role', data.role);
                twa?.HapticFeedback.notificationOccurred('success');
                navigate('/tg/book', { replace: true });
            }
        } catch (e: any) {
            setError(e?.response?.data?.message || 'Failed to create account. Please try again.');
            twa?.HapticFeedback.notificationOccurred('error');
        } finally {
            setLoading(false);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [navigate, twa]); // stable: reads state via refs

    // ── Register a single stable wrapper on MainButton that always delegates to the current action ──
    // This avoids re-registering on every step change while still calling the right handler.
    const currentActionRef = useRef<(() => void) | null>(null);
    const stableMainHandler = useRef(() => { currentActionRef.current?.(); });

    // Register the stable wrapper exactly once (per twa instance)
    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;
        btn.onClick(stableMainHandler.current);
        return () => { btn.offClick(stableMainHandler.current); };
    }, [twa]);

    // Update what the stable wrapper calls + button appearance on step change
    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;

        if (step === 'phone') {
            currentActionRef.current = handleRequestOtp;
            btn.setText('Send Code');
            btn.enable();
            btn.show();
        } else if (step === 'otp') {
            currentActionRef.current = handleVerifyOtp;
            btn.setText('Verify');
            btn.enable();
            btn.show();
        } else if (step === 'name') {
            currentActionRef.current = handleLinkWithName;
            btn.setText('Create Account');
            btn.enable();
            btn.show();
        }
    }, [step, handleRequestOtp, handleVerifyOtp, handleLinkWithName, twa]);

    // Show/hide progress while loading
    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;
        if (loading) {
            btn.showProgress(false); // false = disable button during progress
            btn.disable();
        } else {
            btn.hideProgress();
            btn.enable();
        }
    }, [loading, twa]);

    // ── BackButton: show on OTP + name steps ──
    useEffect(() => {
        const btn = twa?.BackButton;
        if (!btn) return;

        if (step === 'phone') {
            btn.hide();
            return;
        }

        const goBack = () => {
            twa?.HapticFeedback.impactOccurred('light');
            setError('');
            if (step === 'otp') { setStep('phone'); setOtp(''); }
            else if (step === 'name') setStep('otp');
        };

        btn.show();
        btn.onClick(goBack);
        return () => { btn.offClick(goBack); };
    }, [step, twa]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            twa?.MainButton.hide();
            twa?.BackButton.hide();
        };
    }, [twa]);

    // ── Styles ──
    const bg = 'var(--tg-theme-bg-color, #ffffff)';
    const text = 'var(--tg-theme-text-color, #000000)';
    const hint = 'var(--tg-theme-hint-color, #707579)';
    const btn = 'var(--tg-theme-button-color, #2481cc)';
    const inputBg = 'var(--tg-theme-secondary-bg-color, #f1f1f1)';

    const inputStyle: React.CSSProperties = {
        width: '100%', padding: '14px 16px', borderRadius: 12, border: 'none',
        backgroundColor: inputBg, color: text, fontSize: 16, outline: 'none', boxSizing: 'border-box',
    };

    // Only render a fallback HTML button outside Telegram (browser dev/testing)
    const showFallback = !twa;
    const fallbackBtn: React.CSSProperties = {
        width: '100%', padding: '14px', borderRadius: 12, border: 'none',
        backgroundColor: btn, color: 'var(--tg-theme-button-text-color, #ffffff)',
        fontSize: 16, fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer',
        opacity: loading ? 0.6 : 1, marginTop: 8,
    };

    return (
        <div style={{ minHeight: '100vh', backgroundColor: bg, color: text, fontFamily: 'system-ui, sans-serif', padding: '32px 20px 120px' }}>
            <div style={{ maxWidth: 400, margin: '0 auto' }}>

                {/* Header */}
                <div style={{ textAlign: 'center', marginBottom: 36 }}>
                    <div style={{ fontSize: 48, marginBottom: 12 }}>🇪🇹</div>
                    <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Tera Queue</h1>
                    <p style={{ margin: '8px 0 0', color: hint, fontSize: 14 }}>
                        {step === 'phone' && 'Enter your phone number to continue'}
                        {step === 'otp' && `Enter the 6-digit code sent to ${phone}`}
                        {step === 'name' && 'Create your account to continue'}
                    </p>
                </div>

                {/* ── Phone ── */}
                {step === 'phone' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <input
                            style={inputStyle}
                            type="tel"
                            inputMode="numeric"
                            placeholder="09xxxxxxxx"
                            value={phone}
                            onChange={e => { setPhone(e.target.value); setError(''); }}
                            maxLength={10}
                            autoFocus
                        />
                        {error && <p style={{ margin: 0, color: '#e53935', fontSize: 13 }}>{error}</p>}
                        {showFallback && (
                            <button style={fallbackBtn} onClick={handleRequestOtp} disabled={loading}>
                                {loading ? 'Sending...' : 'Send Code'}
                            </button>
                        )}
                    </div>
                )}

                {/* ── OTP ── */}
                {step === 'otp' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <input
                            style={{ ...inputStyle, textAlign: 'center', letterSpacing: 10, fontSize: 26, fontWeight: 700 }}
                            type="number"
                            inputMode="numeric"
                            placeholder="· · · · · ·"
                            value={otp}
                            onChange={e => { setOtp(e.target.value.slice(0, 6)); setError(''); }}
                            autoFocus
                        />
                        {error && <p style={{ margin: 0, color: '#e53935', fontSize: 13 }}>{error}</p>}
                        <div style={{ textAlign: 'center' }}>
                            {resendTimer > 0 ? (
                                <span style={{ color: hint, fontSize: 13 }}>Resend in {resendTimer}s</span>
                            ) : (
                                <button
                                    style={{ background: 'none', border: 'none', color: btn, cursor: 'pointer', fontSize: 14, padding: 0 }}
                                    onClick={() => { setStep('phone'); setOtp(''); setError(''); }}
                                >
                                    Change number or resend
                                </button>
                            )}
                        </div>
                        {showFallback && (
                            <button style={fallbackBtn} onClick={handleVerifyOtp} disabled={loading}>
                                {loading ? 'Verifying...' : 'Verify'}
                            </button>
                        )}
                    </div>
                )}

                {/* ── Name (new users) ── */}
                {step === 'name' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <div>
                            <label style={{ display: 'block', fontSize: 13, color: hint, marginBottom: 6 }}>First Name</label>
                            <input
                                style={inputStyle}
                                type="text"
                                placeholder="Your first name"
                                value={firstName}
                                onChange={e => { setFirstName(e.target.value); setError(''); }}
                                autoFocus
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: 13, color: hint, marginBottom: 6 }}>Father's Name</label>
                            <input
                                style={inputStyle}
                                type="text"
                                placeholder="Your father's name"
                                value={fatherName}
                                onChange={e => { setFatherName(e.target.value); setError(''); }}
                            />
                        </div>
                        {error && <p style={{ margin: 0, color: '#e53935', fontSize: 13 }}>{error}</p>}
                        {showFallback && (
                            <button style={fallbackBtn} onClick={handleLinkWithName} disabled={loading}>
                                {loading ? 'Creating account...' : 'Create Account'}
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
