import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { TriangleAlert } from 'lucide-react';
import api from '../../api/axios';
import { useTgLang } from '../../hooks/useTgLang';

type Step = 'phone' | 'otp' | 'name';

export default function TelegramLogin() {
    const navigate = useNavigate();
    const location = useLocation();
    const state = (location.state || {}) as { telegramId?: string; firstName?: string };
    const { s, lang, toggle } = useTgLang();

    const [step, setStep] = useState<Step>('phone');
    const [phone, setPhone] = useState('');
    const [otp, setOtp] = useState('');
    const [firstName, setFirstName] = useState(state.firstName || '');
    const [fatherName, setFatherName] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [telegramId, setTelegramId] = useState(state.telegramId || '');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [resendTimer, setResendTimer] = useState(0);
    const [showRelinkConfirm, setShowRelinkConfirm] = useState(false);

    const twa = window.Telegram?.WebApp;

    // ── Mutable refs — always in sync with state ──
    const phoneRef = useRef(phone);
    const otpRef = useRef(otp);
    const firstNameRef = useRef(firstName);
    const fatherNameRef = useRef(fatherName);
    const passwordRef = useRef(password);
    const confirmPasswordRef = useRef(confirmPassword);
    const telegramIdRef = useRef(telegramId);
    const stepRef = useRef(step);
    const langRef = useRef(lang);

    phoneRef.current = phone;
    otpRef.current = otp;
    firstNameRef.current = firstName;
    fatherNameRef.current = fatherName;
    passwordRef.current = password;
    confirmPasswordRef.current = confirmPassword;
    telegramIdRef.current = telegramId;
    stepRef.current = step;
    langRef.current = lang;

    // Resolve telegramId from Telegram WebApp if not passed via state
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

    // Auto-submit when all 6 OTP digits are entered
    useEffect(() => {
        if (step === 'otp' && otp.length === 6 && !loading) {
            void handleVerifyOtp();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [otp]);

    // ── Stable handlers ──
    const handleRequestOtp = useCallback(async () => {
        const formatted = phoneRef.current.trim();
        if (!/^0[79]\d{8}$/.test(formatted)) {
            setError(s.invalidPhone);
            twa?.HapticFeedback.notificationOccurred('error');
            return;
        }
        setError('');
        setLoading(true);
        try {
            await api.post('/telegram/request-otp', { phone: formatted, telegramId: telegramIdRef.current, lang: langRef.current });
            twa?.HapticFeedback.notificationOccurred('success');
            setStep('otp');
            setResendTimer(60);
        } catch (e: any) {
            setError(e?.response?.data?.message || 'Failed to send OTP. Please try again.');
            twa?.HapticFeedback.notificationOccurred('error');
        } finally {
            setLoading(false);
        }
    }, [twa, s]);

    const doLink = useCallback(async (forceRelink = false) => {
        const currentOtp = otpRef.current;
        setError('');
        setLoading(true);
        try {
            const payload: Record<string, any> = {
                phone: phoneRef.current.trim(),
                otp: currentOtp,
                telegramId: telegramIdRef.current,
                lang: langRef.current,
            };
            if (firstNameRef.current) payload.firstName = firstNameRef.current;
            if (fatherNameRef.current) payload.fatherName = fatherNameRef.current;
            if (forceRelink) payload.forceRelink = true;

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
            const resData = e?.response?.data;
            if (e?.response?.status === 409 && resData?.canRelink) {
                // Account linked to a different Telegram — show re-link confirmation
                twa?.HapticFeedback.notificationOccurred('warning');
                setShowRelinkConfirm(true);
                return;
            }
            setError(resData?.message || 'Verification failed. Please try again.');
            twa?.HapticFeedback.notificationOccurred('error');
        } finally {
            setLoading(false);
        }
    }, [navigate, twa]);

    const handleVerifyOtp = useCallback(async () => {
        if (otpRef.current.length !== 6) {
            setError(s.invalidOtp);
            twa?.HapticFeedback.notificationOccurred('error');
            return;
        }
        await doLink(false);
    }, [doLink, twa, s]);

    const handleConfirmRelink = useCallback(async () => {
        setShowRelinkConfirm(false);
        await doLink(true);
    }, [doLink]);

    const handleLinkWithName = useCallback(async () => {
        const fn = firstNameRef.current.trim();
        const ln = fatherNameRef.current.trim();
        const pw = passwordRef.current;
        const cpw = confirmPasswordRef.current;

        if (!fn || !ln) {
            setError(s.nameRequired);
            twa?.HapticFeedback.notificationOccurred('error');
            return;
        }
        if (!pw || pw.length < 4) {
            setError(s.passwordWeak);
            twa?.HapticFeedback.notificationOccurred('error');
            return;
        }
        if (pw !== cpw) {
            setError(s.passwordMismatch);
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
                password: pw,
                lang: langRef.current,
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
    }, [navigate, twa, s]);

    // ── Single stable MainButton wrapper ──
    const currentActionRef = useRef<(() => void) | null>(null);
    const stableMainHandler = useRef(() => { currentActionRef.current?.(); });

    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;
        btn.onClick(stableMainHandler.current);
        return () => { btn.offClick(stableMainHandler.current); };
    }, [twa]);

    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;
        if (step === 'phone') {
            currentActionRef.current = handleRequestOtp;
            btn.setText(s.sendCode);
            btn.enable(); btn.show();
        } else if (step === 'otp') {
            currentActionRef.current = handleVerifyOtp;
            btn.setText(s.verify);
            btn.enable(); btn.show();
        } else if (step === 'name') {
            currentActionRef.current = handleLinkWithName;
            btn.setText(s.createBtn);
            btn.enable(); btn.show();
        }
    }, [step, handleRequestOtp, handleVerifyOtp, handleLinkWithName, twa, s]);

    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;
        if (loading) { btn.showProgress(false); btn.disable(); }
        else { btn.hideProgress(); btn.enable(); }
    }, [loading, twa]);

    useEffect(() => {
        const btn = twa?.BackButton;
        if (!btn) return;
        if (step === 'phone') { btn.hide(); return; }
        const goBack = () => {
            twa?.HapticFeedback.impactOccurred('light');
            setError('');
            if (step === 'otp') { setStep('phone'); setOtp(''); }
            else if (step === 'name') setStep('otp');
        };
        btn.show(); btn.onClick(goBack);
        return () => { btn.offClick(goBack); };
    }, [step, twa]);

    useEffect(() => {
        return () => { twa?.MainButton.hide(); twa?.BackButton.hide(); };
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

    const showFallback = !twa;
    const fallbackBtnStyle: React.CSSProperties = {
        width: '100%', padding: '14px', borderRadius: 12, border: 'none',
        backgroundColor: btn, color: 'var(--tg-theme-button-text-color, #ffffff)',
        fontSize: 16, fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer',
        opacity: loading ? 0.6 : 1, marginTop: 8,
    };

    const langBtnStyle: React.CSSProperties = {
        background: 'none', border: `1px solid ${hint}`, color: hint,
        borderRadius: 8, padding: '4px 10px', fontSize: 12, cursor: 'pointer',
    };

    const subtitle = step === 'phone' ? s.enterPhone
        : step === 'otp' ? s.enterOtp(phone)
        : s.createAccount;

    return (
        <div style={{ minHeight: '100vh', backgroundColor: bg, color: text, fontFamily: 'system-ui, sans-serif', padding: '32px 20px 120px' }}>
            <div style={{ maxWidth: 400, margin: '0 auto' }}>

                {/* Re-link confirmation dialog */}
                {showRelinkConfirm && (
                    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: 20 }}>
                        <div style={{ backgroundColor: bg, borderRadius: 16, padding: 24, maxWidth: 320, width: '100%' }}>
                            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 10, color: '#d97706' }}>
                                <TriangleAlert size={15} style={{ display: 'inline-block', verticalAlign: -2, marginRight: 6 }} aria-hidden="true" />
                                {s.relinkTitle}
                            </div>
                            <p style={{ fontSize: 13, color: hint, lineHeight: 1.6, margin: '0 0 20px' }}>{s.relinkBody}</p>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                <button
                                    style={{ padding: '12px', borderRadius: 10, border: 'none', backgroundColor: '#e53935', color: '#fff', fontWeight: 600, cursor: 'pointer', fontSize: 14 }}
                                    onClick={handleConfirmRelink}>
                                    {s.relinkBtn}
                                </button>
                                <button
                                    style={{ padding: '12px', borderRadius: 10, border: `1px solid ${hint}40`, backgroundColor: 'transparent', color: hint, fontWeight: 600, cursor: 'pointer', fontSize: 14 }}
                                    onClick={() => setShowRelinkConfirm(false)}>
                                    {s.relinkCancelBtn}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Language toggle */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
                    <button style={langBtnStyle} onClick={toggle}>{s.langToggle}</button>
                </div>

                {/* Header */}
                <div style={{ textAlign: 'center', marginBottom: 36 }}>
                    <div style={{ fontSize: 48, marginBottom: 12 }}>🇪🇹</div>
                    <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>{s.appName}</h1>
                    <p style={{ margin: '8px 0 0', color: hint, fontSize: 14 }}>{subtitle}</p>
                </div>

                {/* ── Phone ── */}
                {step === 'phone' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <input
                            style={inputStyle}
                            type="tel" inputMode="numeric"
                            placeholder={s.phonePlaceholder}
                            value={phone}
                            onChange={e => { setPhone(e.target.value); setError(''); }}
                            maxLength={10} autoFocus
                        />
                        {error && <p style={{ margin: 0, color: '#e53935', fontSize: 13 }}>{error}</p>}
                        {showFallback && (
                            <button style={fallbackBtnStyle} onClick={handleRequestOtp} disabled={loading}>
                                {loading ? s.sending : s.sendCode}
                            </button>
                        )}
                    </div>
                )}

                {/* ── OTP ── */}
                {step === 'otp' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <input
                            style={{ ...inputStyle, textAlign: 'center', letterSpacing: 10, fontSize: 26, fontWeight: 700 }}
                            type="number" inputMode="numeric"
                            placeholder="· · · · · ·"
                            value={otp}
                            onChange={e => { setOtp(e.target.value.slice(0, 6)); setError(''); }}
                            autoFocus
                        />
                        {error && <p style={{ margin: 0, color: '#e53935', fontSize: 13 }}>{error}</p>}
                        <div style={{ textAlign: 'center' }}>
                            {resendTimer > 0 ? (
                                <span style={{ color: hint, fontSize: 13 }}>{s.resendIn(resendTimer)}</span>
                            ) : (
                                <button
                                    style={{ background: 'none', border: 'none', color: btn, cursor: 'pointer', fontSize: 14, padding: 0 }}
                                    onClick={() => { setStep('phone'); setOtp(''); setError(''); }}
                                >
                                    {s.changeOrResend}
                                </button>
                            )}
                        </div>
                        {showFallback && (
                            <button style={fallbackBtnStyle} onClick={handleVerifyOtp} disabled={loading}>
                                {loading ? s.verifying : s.verify}
                            </button>
                        )}
                    </div>
                )}

                {/* ── Name + Password (new users only) ── */}
                {step === 'name' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <div>
                            <label style={{ display: 'block', fontSize: 13, color: hint, marginBottom: 6 }}>{s.firstNameLabel}</label>
                            <input
                                style={inputStyle}
                                type="text" placeholder={s.firstNamePlaceholder}
                                value={firstName}
                                onChange={e => { setFirstName(e.target.value); setError(''); }}
                                autoFocus
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: 13, color: hint, marginBottom: 6 }}>{s.fatherNameLabel}</label>
                            <input
                                style={inputStyle}
                                type="text" placeholder={s.fatherNamePlaceholder}
                                value={fatherName}
                                onChange={e => { setFatherName(e.target.value); setError(''); }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: 13, color: hint, marginBottom: 6 }}>{s.passwordLabel}</label>
                            <input
                                style={inputStyle}
                                type="password" placeholder={s.passwordPlaceholder}
                                value={password}
                                onChange={e => { setPassword(e.target.value); setError(''); }}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: 13, color: hint, marginBottom: 6 }}>{s.confirmPasswordLabel}</label>
                            <input
                                style={inputStyle}
                                type="password" placeholder={s.confirmPasswordPlaceholder}
                                value={confirmPassword}
                                onChange={e => { setConfirmPassword(e.target.value); setError(''); }}
                            />
                        </div>
                        {error && <p style={{ margin: 0, color: '#e53935', fontSize: 13 }}>{error}</p>}
                        {showFallback && (
                            <button style={fallbackBtnStyle} onClick={handleLinkWithName} disabled={loading}>
                                {loading ? s.creating : s.createBtn}
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
