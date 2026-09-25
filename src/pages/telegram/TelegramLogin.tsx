import { useState, useEffect, useRef, useCallback } from 'react';
import TelegramField from '../../components/telegram/TelegramField';
import { useNavigate, useLocation } from 'react-router-dom';
import { BellRing, Check, TriangleAlert, Users, Wallet } from 'lucide-react';
import axios from 'axios';
import api from '../../api/axios';
import { useTgLang } from '../../hooks/useTgLang';

/**
 * Signing in inside Telegram.
 *
 * The flow used to ask for five things — phone, an SMS code, first name,
 * father's name and a password — from someone whose identity Telegram had
 * already established, and it cost an SMS on every signup. Telegram's own
 * contact prompt hands over a number it has signed, so the default path is now
 * one tap and no code.
 *
 * Typing the number stays as a fallback: requestContact needs a recent client,
 * and anyone can decline the prompt. Neither path asks for a password now —
 * this account is reached through Telegram, and the web reset sets one if its
 * owner ever wants it.
 */

type Step = 'welcome' | 'phone' | 'otp' | 'name';

/** Error body of the /telegram/* link endpoints. */
interface LinkErrorBody {
    message?: string;
    canRelink?: boolean;
}

export default function TelegramLogin() {
    const navigate = useNavigate();
    const location = useLocation();
    const state = (location.state || {}) as { telegramId?: string; firstName?: string };
    const { s, lang, toggle } = useTgLang();

    const twa = window.Telegram?.WebApp;
    const canShareContact = typeof twa?.requestContact === 'function' && Boolean(twa?.initData);

    const [step, setStep] = useState<Step>(canShareContact ? 'welcome' : 'phone');
    const [phone, setPhone] = useState('');
    const [otp, setOtp] = useState('');
    const [firstName, setFirstName] = useState(state.firstName || '');
    const [fatherName, setFatherName] = useState('');
    // Falls back to the id Telegram reports for the current user.
    const telegramId = state.telegramId
        || (twa?.initDataUnsafe?.user?.id ? String(twa.initDataUnsafe.user.id) : '');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [resendTimer, setResendTimer] = useState(0);
    const [showRelinkConfirm, setShowRelinkConfirm] = useState(false);

    // ── Mutable refs — always in sync with state ──
    const phoneRef = useRef(phone);
    const otpRef = useRef(otp);
    const firstNameRef = useRef(firstName);
    const fatherNameRef = useRef(fatherName);
    const telegramIdRef = useRef(telegramId);
    const langRef = useRef(lang);
    const pendingContactRef = useRef('');

    useEffect(() => {
        phoneRef.current = phone;
        otpRef.current = otp;
        firstNameRef.current = firstName;
        fatherNameRef.current = fatherName;
        telegramIdRef.current = telegramId;
        langRef.current = lang;
    });

    useEffect(() => {
        if (resendTimer <= 0) return;
        const id = setInterval(() => setResendTimer(t => t - 1), 1000);
        return () => clearInterval(id);
    }, [resendTimer]);

    const finish = useCallback((data: { token: string; role: string }) => {
        sessionStorage.setItem('tg_token', data.token);
        sessionStorage.setItem('tg_role', data.role);
        twa?.HapticFeedback.notificationOccurred('success');
        navigate('/tg/book', { replace: true });
    }, [navigate, twa]);

    // ── One tap: the number arrives from Telegram, already signed ──
    const linkContact = useCallback(async (contact: string, forceRelink = false) => {
        setError('');
        setLoading(true);
        try {
            const { data } = await api.post('/telegram/link-contact', {
                initData: twa?.initData,
                contact,
                ...(forceRelink ? { forceRelink: true } : {}),
            });
            if (data.token) finish(data);
        } catch (e: unknown) {
            const res = axios.isAxiosError<LinkErrorBody>(e) ? e.response : undefined;
            if (res?.status === 409 && res.data?.canRelink) {
                pendingContactRef.current = contact;
                twa?.HapticFeedback.notificationOccurred('warning');
                setShowRelinkConfirm(true);
                return;
            }
            setError(res?.data?.message || 'Could not connect your account. Please try again.');
            twa?.HapticFeedback.notificationOccurred('error');
        } finally {
            setLoading(false);
        }
    }, [twa, finish]);

    const handleShare = useCallback(() => {
        if (!twa?.requestContact) return;
        setError('');
        setNotice('');
        twa.HapticFeedback.impactOccurred('medium');

        twa.requestContact((granted, response) => {
            // Older clients answer with the flag alone and deliver the contact to
            // the bot instead, where this screen cannot see it — so anything
            // without a signed payload falls back to typing the number.
            if (!granted || !response?.response) {
                setNotice(s.shareDeclined);
                setStep('phone');
                return;
            }
            void linkContact(response.response);
        });
    }, [twa, linkContact, s]);

    // ── Fallback: type the number, verify by SMS ──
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
        } catch (e: unknown) {
            const message = axios.isAxiosError<LinkErrorBody>(e) ? e.response?.data?.message : undefined;
            setError(message || 'Failed to send OTP. Please try again.');
            twa?.HapticFeedback.notificationOccurred('error');
        } finally {
            setLoading(false);
        }
    }, [twa, s]);

    const doLink = useCallback(async (forceRelink = false) => {
        setError('');
        setLoading(true);
        try {
            const payload: Record<string, unknown> = {
                phone: phoneRef.current.trim(),
                otp: otpRef.current,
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
            if (data.token) finish(data);
        } catch (e: unknown) {
            const res = axios.isAxiosError<LinkErrorBody>(e) ? e.response : undefined;
            if (res?.status === 409 && res.data?.canRelink) {
                twa?.HapticFeedback.notificationOccurred('warning');
                setShowRelinkConfirm(true);
                return;
            }
            setError(res?.data?.message || 'Verification failed. Please try again.');
            twa?.HapticFeedback.notificationOccurred('error');
        } finally {
            setLoading(false);
        }
    }, [twa, finish]);

    const handleVerifyOtp = useCallback(async () => {
        if (otpRef.current.length !== 6) {
            setError(s.invalidOtp);
            twa?.HapticFeedback.notificationOccurred('error');
            return;
        }
        await doLink(false);
    }, [doLink, twa, s]);

    useEffect(() => {
        if (step === 'otp' && otp.length === 6 && !loading) {
            void handleVerifyOtp();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [otp]);

    const handleConfirmRelink = useCallback(async () => {
        setShowRelinkConfirm(false);
        const contact = pendingContactRef.current;
        if (contact) {
            pendingContactRef.current = '';
            await linkContact(contact, true);
            return;
        }
        await doLink(true);
    }, [doLink, linkContact]);

    const handleLinkWithName = useCallback(async () => {
        if (!firstNameRef.current.trim() || !fatherNameRef.current.trim()) {
            setError(s.nameRequired);
            twa?.HapticFeedback.notificationOccurred('error');
            return;
        }
        await doLink(false);
    }, [doLink, twa, s]);

    // ── Telegram's own buttons ──
    const currentActionRef = useRef<(() => void) | null>(null);
    const stableMainHandler = useRef(() => { currentActionRef.current?.(); });

    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;
        const handler = stableMainHandler.current;
        btn.onClick(handler);
        return () => { btn.offClick(handler); };
    }, [twa]);

    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;
        if (step === 'welcome') {
            currentActionRef.current = handleShare;
            btn.setText(s.shareBtn);
        } else if (step === 'phone') {
            currentActionRef.current = handleRequestOtp;
            btn.setText(s.sendCode);
        } else if (step === 'otp') {
            currentActionRef.current = handleVerifyOtp;
            btn.setText(s.verify);
        } else {
            currentActionRef.current = handleLinkWithName;
            btn.setText(s.createBtn);
        }
        btn.enable();
        btn.show();
    }, [step, handleShare, handleRequestOtp, handleVerifyOtp, handleLinkWithName, twa, s]);

    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;
        if (loading) { btn.showProgress(false); btn.disable(); }
        else { btn.hideProgress(); btn.enable(); }
    }, [loading, twa]);

    useEffect(() => {
        const btn = twa?.BackButton;
        if (!btn) return;
        if (step === 'welcome' || (step === 'phone' && !canShareContact)) { btn.hide(); return; }
        const goBack = () => {
            twa?.HapticFeedback.impactOccurred('light');
            setError('');
            if (step === 'phone') setStep('welcome');
            else if (step === 'otp') { setStep('phone'); setOtp(''); }
            else if (step === 'name') setStep('otp');
        };
        btn.show(); btn.onClick(goBack);
        return () => { btn.offClick(goBack); };
    }, [step, twa, canShareContact]);

    useEffect(() => () => { twa?.MainButton.hide(); twa?.BackButton.hide(); }, [twa]);

    // ── Styles: Telegram's theme first, brand green only as the accent ──
    const bg = 'var(--tg-theme-bg-color, #ffffff)';
    const text = 'var(--tg-theme-text-color, #0f172a)';
    const hint = 'var(--tg-theme-hint-color, #64748b)';
    const card = 'var(--tg-theme-secondary-bg-color, #f4f4f5)';
    const accent = '#059669';


    // Telegram draws its own MainButton; only a plain browser needs one here.
    const showFallbackButton = !twa;
    const buttonStyle: React.CSSProperties = {
        width: '100%', padding: 15, borderRadius: 14, border: 'none',
        backgroundColor: accent, color: '#ffffff',
        fontSize: 16, fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer',
        opacity: loading ? 0.6 : 1,
    };

    const linkStyle: React.CSSProperties = {
        background: 'none', border: 'none', color: accent,
        fontSize: 15, fontWeight: 600, cursor: 'pointer', padding: 8,
    };

    const perks = [
        { icon: Wallet, label: s.perkBooking },
        { icon: BellRing, label: s.perkReminder },
        { icon: Users, label: s.perkQueue },
    ];

    return (
        <div style={{ minHeight: '100vh', backgroundColor: bg, color: text, fontFamily: 'system-ui, -apple-system, sans-serif', padding: '20px 20px 120px' }}>
            <div style={{ maxWidth: 420, margin: '0 auto' }}>

                {showRelinkConfirm && (
                    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: 20 }}>
                        <div style={{ backgroundColor: bg, borderRadius: 18, padding: 24, maxWidth: 330, width: '100%' }}>
                            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 10, color: '#b45309' }}>
                                <TriangleAlert size={15} style={{ display: 'inline-block', verticalAlign: -2, marginRight: 6 }} aria-hidden="true" />
                                {s.relinkTitle}
                            </div>
                            <p style={{ fontSize: 13.5, color: hint, lineHeight: 1.6, margin: '0 0 20px' }}>{s.relinkBody}</p>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                <button style={{ padding: 13, borderRadius: 12, border: 'none', backgroundColor: '#dc2626', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 14 }} onClick={handleConfirmRelink}>
                                    {s.relinkBtn}
                                </button>
                                <button style={{ padding: 13, borderRadius: 12, border: '1px solid rgba(100,116,139,0.35)', backgroundColor: 'transparent', color: hint, fontWeight: 600, cursor: 'pointer', fontSize: 14 }} onClick={() => setShowRelinkConfirm(false)}>
                                    {s.relinkCancelBtn}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
                    <button
                        style={{ background: 'none', border: '1px solid rgba(100,116,139,0.35)', color: hint, borderRadius: 999, padding: '6px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                        onClick={toggle}
                    >
                        {s.langToggle}
                    </button>
                </div>

                {/* Brand mark — the tile the app and the site already use */}
                <div style={{ textAlign: 'center', marginBottom: 26 }}>
                    <div
                        aria-hidden="true"
                        style={{
                            width: 64, height: 64, margin: '0 auto 16px', borderRadius: 18,
                            background: 'linear-gradient(135deg, #047857, #10b981)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            color: '#ffffff', fontSize: 36, fontWeight: 700, lineHeight: 1,
                            boxShadow: '0 8px 24px rgba(5,150,105,0.28)',
                        }}
                    >
                        ተ
                    </div>
                    <h1 style={{ margin: 0, fontSize: step === 'welcome' ? 26 : 20, fontWeight: 800, letterSpacing: -0.4 }}>
                        {step === 'welcome' ? s.welcomeTitle : s.appName}
                    </h1>
                    <p style={{ margin: '10px 0 0', color: hint, fontSize: 15, lineHeight: 1.5 }}>
                        {step === 'welcome' ? s.welcomeBody
                            : step === 'phone' ? s.enterPhone
                            : step === 'otp' ? s.enterOtp(phone)
                            : s.createAccount}
                    </p>
                </div>

                {notice && (
                    <p style={{ margin: '0 0 16px', padding: '12px 14px', borderRadius: 12, backgroundColor: card, color: hint, fontSize: 13.5, lineHeight: 1.5 }}>
                        {notice}
                    </p>
                )}

                {step === 'welcome' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {perks.map(({ icon: Icon, label }) => (
                                <li key={label} style={{ display: 'flex', alignItems: 'center', gap: 13, padding: '13px 15px', borderRadius: 14, backgroundColor: card }}>
                                    <span style={{ width: 34, height: 34, flexShrink: 0, borderRadius: 10, backgroundColor: 'rgba(5,150,105,0.12)', color: accent, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <Icon size={17} aria-hidden="true" />
                                    </span>
                                    <span style={{ fontSize: 15, fontWeight: 600 }}>{label}</span>
                                </li>
                            ))}
                        </ul>

                        {error && <p style={{ margin: 0, color: '#dc2626', fontSize: 13.5 }}>{error}</p>}

                        {showFallbackButton && (
                            <button style={buttonStyle} onClick={handleShare} disabled={loading}>
                                {loading ? s.sharing : s.shareBtn}
                            </button>
                        )}

                        <p style={{ margin: 0, color: hint, fontSize: 13, lineHeight: 1.55, textAlign: 'center' }}>{s.shareWhy}</p>

                        <div style={{ textAlign: 'center' }}>
                            <button style={linkStyle} onClick={() => { setError(''); setNotice(''); setStep('phone'); }}>
                                {s.manualLink}
                            </button>
                        </div>
                    </div>
                )}

                {step === 'phone' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <TelegramField
                            label={s.phoneLabel}
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel-national"
                            placeholder={s.phonePlaceholder}
                            value={phone}
                            onChange={e => { setPhone(e.target.value); setError(''); }}
                            maxLength={10}
                            autoFocus
                            error={error || undefined}
                        />
                        {showFallbackButton && (
                            <button style={buttonStyle} onClick={handleRequestOtp} disabled={loading}>
                                {loading ? s.sending : s.sendCode}
                            </button>
                        )}
                        {canShareContact && (
                            <div style={{ textAlign: 'center' }}>
                                <button style={linkStyle} onClick={() => { setError(''); setNotice(''); setStep('welcome'); }}>
                                    {s.shareInstead}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {step === 'otp' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <TelegramField
                            label={s.otpLabel}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            placeholder="······"
                            value={otp}
                            onChange={e => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
                            autoFocus
                            error={error || undefined}
                            inputStyle={{ textAlign: 'center', letterSpacing: 12, fontSize: 28, fontWeight: 700 }}
                        />
                        <div style={{ textAlign: 'center' }}>
                            {resendTimer > 0
                                ? <span style={{ color: hint, fontSize: 13.5 }}>{s.resendIn(resendTimer)}</span>
                                : <button style={linkStyle} onClick={() => { setStep('phone'); setOtp(''); setError(''); }}>{s.changeOrResend}</button>}
                        </div>
                        {showFallbackButton && (
                            <button style={buttonStyle} onClick={handleVerifyOtp} disabled={loading}>
                                {loading ? s.verifying : s.verify}
                            </button>
                        )}
                    </div>
                )}

                {step === 'name' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <TelegramField
                            id="tg-first"
                            label={s.firstNameLabel}
                            placeholder={s.firstNamePlaceholder}
                            autoComplete="given-name"
                            value={firstName}
                            onChange={e => { setFirstName(e.target.value); setError(''); }}
                            autoFocus
                        />
                        <TelegramField
                            id="tg-father"
                            label={s.fatherNameLabel}
                            placeholder={s.fatherNamePlaceholder}
                            autoComplete="family-name"
                            value={fatherName}
                            onChange={e => { setFatherName(e.target.value); setError(''); }}
                            error={error || undefined}
                        />
                        {showFallbackButton && (
                            <button style={buttonStyle} onClick={handleLinkWithName} disabled={loading}>
                                {loading ? s.creating : s.createBtn}
                            </button>
                        )}
                        <p style={{ margin: 0, color: hint, fontSize: 13, display: 'flex', alignItems: 'center', gap: 7 }}>
                            <Check size={14} color={accent} aria-hidden="true" />
                            {s.perkBooking}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
