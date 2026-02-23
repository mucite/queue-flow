import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { ADDIS_ABABA_SUBCITIES } from '../../data/subcities';
import { useTgLang } from '../../hooks/useTgLang';
import {
    generateEthiopianTimeSlots,
    createEthiopianDateTime,
    getTodayEthiopian,
    ethiopianToGregorian,
    getEthiopianMonthName,
    getDaysInEthiopianMonth,
    type EthiopianDate,
} from '../../utils/ethiopian';

type Step = 'subcity' | 'service' | 'datetime' | 'confirm';

interface Service {
    _id: string;
    name: string;
    subCity: string;
    woreda?: string;
    startTime?: string;
    endTime?: string;
    slotDuration?: number;
    slotInterval?: number;
    bookingFee?: number;
    availableDays?: number[]; // 0=Sun, 1=Mon … 6=Sat; default [1,2,3,4,5,6]
}

export default function TelegramBook() {
    const navigate = useNavigate();
    const twa = window.Telegram?.WebApp;
    const { s, lang, toggle } = useTgLang();

    const [step, setStep] = useState<Step>('subcity');
    const [selectedSubcity, setSelectedSubcity] = useState('');
    const [services, setServices] = useState<Service[]>([]);
    const [loadingServices, setLoadingServices] = useState(false);
    const [selectedService, setSelectedService] = useState<Service | null>(null);
    const [selectedDate, setSelectedDate] = useState<EthiopianDate | null>(null);
    const [selectedTime, setSelectedTime] = useState('');
    const [booking, setBooking] = useState(false);
    const [error, setError] = useState('');

    const submitRef = useRef<(() => void) | null>(null);

    const loadServices = useCallback(async (subCity: string) => {
        setLoadingServices(true);
        setError('');
        try {
            const { data } = await api.get('/services', { params: { subCity, limit: 50 } });
            const list: Service[] = Array.isArray(data?.items) ? data.items
                : Array.isArray(data) ? data : [];
            setServices(list);
        } catch {
            setError('Failed to load services. Please try again.');
        } finally {
            setLoadingServices(false);
        }
    }, []);

    useEffect(() => {
        if (selectedSubcity) loadServices(selectedSubcity);
    }, [selectedSubcity, loadServices]);

    // ── BackButton ──
    useEffect(() => {
        const btn = twa?.BackButton;
        if (!btn) return;
        if (step === 'subcity') { btn.hide(); return; }
        const goBack = () => {
            twa?.HapticFeedback.impactOccurred('light');
            setError('');
            if (step === 'service') setStep('subcity');
            else if (step === 'datetime') setStep('service');
            else if (step === 'confirm') setStep('datetime');
        };
        btn.show(); btn.onClick(goBack);
        return () => { btn.offClick(goBack); };
    }, [step, twa]);

    // ── MainButton ──
    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;
        if (step === 'subcity' || step === 'service') {
            btn.hide();
            if (submitRef.current) btn.offClick(submitRef.current);
            submitRef.current = null;
            return;
        }

        let label = '';
        let action: (() => void) | null = null;
        let enabled = true;

        if (step === 'datetime') {
            label = s.continueBtn;
            enabled = !!(selectedDate && selectedTime);
            action = () => {
                if (!selectedDate || !selectedTime) return;
                twa?.HapticFeedback.impactOccurred('medium');
                setStep('confirm');
            };
        } else if (step === 'confirm') {
            label = booking ? s.booking : s.confirmBooking;
            action = handleBook;
        }

        if (!action) return;

        if (submitRef.current) btn.offClick(submitRef.current);
        submitRef.current = action;
        btn.setText(label); btn.show();
        if (enabled) btn.enable(); else btn.disable();
        btn.onClick(action);

        return () => { if (submitRef.current) btn.offClick(submitRef.current); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step, selectedDate, selectedTime, booking, twa, s]);

    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;
        if (booking) { btn.showProgress(false); btn.disable(); }
        else { btn.hideProgress(); if (step === 'confirm') btn.enable(); }
    }, [booking, step, twa]);

    useEffect(() => {
        return () => { twa?.MainButton.hide(); twa?.BackButton.hide(); };
    }, [twa]);

    const handleBook = async () => {
        if (!selectedService || !selectedDate || !selectedTime) return;
        setBooking(true);
        setError('');
        try {
            const greg = ethiopianToGregorian(selectedDate);
            const gregStr = `${greg.getFullYear()}-${String(greg.getMonth() + 1).padStart(2, '0')}-${String(greg.getDate()).padStart(2, '0')}`;
            const appointmentDate = createEthiopianDateTime(gregStr, selectedTime);

            const { data } = await api.post('/telegram/book', {
                serviceId: selectedService._id,
                appointmentDate,
            });

            twa?.HapticFeedback.notificationOccurred('success');
            if (data.chapaCheckoutUrl) {
                twa?.openLink(data.chapaCheckoutUrl);
            }
            navigate('/tg/status', { replace: true });
        } catch (e: any) {
            twa?.HapticFeedback.notificationOccurred('error');
            setError(e?.response?.data?.message || 'Booking failed. Please try again.');
        } finally {
            setBooking(false);
        }
    };

    // Available dates: today + 6 days
    const today = getTodayEthiopian();
    const availableDates: EthiopianDate[] = [];
    for (let i = 0; i < 7; i++) {
        let { year, month, day } = today;
        day += i;
        const daysInMonth = getDaysInEthiopianMonth(year, month);
        if (day > daysInMonth) { day -= daysInMonth; month += 1; if (month > 13) { month = 1; year += 1; } }
        availableDates.push({ year, month, day });
    }

    const timeSlots = selectedService ? (() => {
        const [startH, startM] = (selectedService.startTime || '08:00').split(':').map(Number);
        const [endH, endM] = (selectedService.endTime || '17:00').split(':').map(Number);
        const interval = selectedService.slotDuration || selectedService.slotInterval || 30;
        return generateEthiopianTimeSlots(startH, startM, endH, endM, interval);
    })() : [];

    // CSS variable aliases
    const bg = 'var(--tg-theme-bg-color, #ffffff)';
    const text = 'var(--tg-theme-text-color, #000000)';
    const hint = 'var(--tg-theme-hint-color, #707579)';
    const btnColor = 'var(--tg-theme-button-color, #2481cc)';
    const btnText = 'var(--tg-theme-button-text-color, #ffffff)';
    const secondaryBg = 'var(--tg-theme-secondary-bg-color, #f1f1f1)';

    const card = (selected = false): React.CSSProperties => ({
        padding: '14px 16px', borderRadius: 12,
        backgroundColor: selected ? btnColor : secondaryBg,
        color: selected ? btnText : text,
        cursor: 'pointer', marginBottom: 8, transition: 'background-color 0.15s',
    });

    const showFallbackButton = !twa;
    const fallbackBtnStyle = (disabled = false): React.CSSProperties => ({
        width: '100%', padding: '14px', borderRadius: 12, border: 'none',
        backgroundColor: btnColor, color: btnText, fontSize: 16, fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1, marginTop: 12,
    });

    const langBtnStyle: React.CSSProperties = {
        background: 'none', border: `1px solid ${hint}`, color: hint,
        borderRadius: 8, padding: '4px 10px', fontSize: 12, cursor: 'pointer',
    };

    // Day names in both languages
    const dayNames = lang === 'am'
        ? ['እሁድ', 'ሰኞ', 'ማክሰ', 'ረቡዕ', 'ሐሙስ', 'አርብ', 'ቅዳሜ']
        : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return (
        <div style={{ minHeight: '100vh', backgroundColor: bg, color: text, fontFamily: 'system-ui, sans-serif', padding: '24px 20px 120px' }}>
            <div style={{ maxWidth: 420, margin: '0 auto' }}>

                {/* Language toggle — visible on subcity step where there's no back button */}
                {step === 'subcity' && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
                        <button style={langBtnStyle} onClick={toggle}>{s.langToggle}</button>
                    </div>
                )}

                {/* ── Step: Subcity ── */}
                {step === 'subcity' && (
                    <>
                        <h2 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700 }}>{s.selectArea}</h2>
                        <p style={{ margin: '0 0 20px', color: hint, fontSize: 14 }}>{s.chooseSubcity}</p>
                        {ADDIS_ABABA_SUBCITIES.map(sc => (
                            <div
                                key={sc.id}
                                style={card(selectedSubcity === sc.nameEn)}
                                onClick={() => {
                                    twa?.HapticFeedback.selectionChanged();
                                    setSelectedSubcity(sc.nameEn);
                                    setStep('service');
                                }}
                            >
                                <div style={{ fontWeight: 600 }}>{lang === 'am' ? sc.nameAm : sc.nameEn}</div>
                                <div style={{ fontSize: 13, opacity: 0.75, marginTop: 2 }}>{lang === 'am' ? sc.nameEn : sc.nameAm}</div>
                            </div>
                        ))}
                    </>
                )}

                {/* ── Step: Service ── */}
                {step === 'service' && (
                    <>
                        <h2 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700 }}>{s.selectService}</h2>
                        <p style={{ margin: '0 0 20px', color: hint, fontSize: 14 }}>{selectedSubcity}</p>
                        {loadingServices && <p style={{ color: hint }}>{s.loadingServices}</p>}
                        {error && <p style={{ color: '#e53935', fontSize: 13 }}>{error}</p>}
                        {!loadingServices && services.length === 0 && !error && (
                            <p style={{ color: hint, textAlign: 'center', paddingTop: 24 }}>{s.noServices}</p>
                        )}
                        {services.map(svc => (
                            <div
                                key={svc._id}
                                style={card()}
                                onClick={() => {
                                    twa?.HapticFeedback.selectionChanged();
                                    setSelectedService(svc);
                                    setSelectedDate(null);
                                    setSelectedTime('');
                                    setStep('datetime');
                                }}
                            >
                                <div style={{ fontWeight: 600 }}>{svc.name}</div>
                                {svc.woreda && <div style={{ fontSize: 13, color: hint, marginTop: 2 }}>{s.woreda(svc.woreda)}</div>}
                            </div>
                        ))}
                        {showFallbackButton && (
                            <button
                                style={{ background: 'none', border: 'none', color: btnColor, cursor: 'pointer', fontSize: 14, padding: '12px 0' }}
                                onClick={() => setStep('subcity')}
                            >
                                {s.changeArea}
                            </button>
                        )}
                    </>
                )}

                {/* ── Step: Date & Time ── */}
                {step === 'datetime' && (
                    <>
                        <h2 style={{ margin: '0 0 20px', fontSize: 20, fontWeight: 700 }}>{s.chooseDatetime}</h2>

                        <p style={{ margin: '0 0 10px', fontWeight: 600, fontSize: 14 }}>{s.dateLabel}</p>
                        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8, marginBottom: 20, scrollbarWidth: 'none' }}>
                            {availableDates.map((d, i) => {
                                const greg = ethiopianToGregorian(d);
                                const dow = greg.getDay(); // 0=Sun … 6=Sat
                                const allowed = selectedService?.availableDays ?? [1, 2, 3, 4, 5, 6];
                                const isDisabled = !allowed.includes(dow);
                                const isSelected = !isDisabled && selectedDate?.day === d.day && selectedDate?.month === d.month;
                                const dayName = dayNames[dow];
                                return (
                                    <div
                                        key={i}
                                        onClick={() => {
                                            if (isDisabled) return;
                                            twa?.HapticFeedback.selectionChanged();
                                            setSelectedDate(d);
                                        }}
                                        style={{
                                            flexShrink: 0, width: 60, padding: '10px 0',
                                            borderRadius: 12, textAlign: 'center',
                                            cursor: isDisabled ? 'not-allowed' : 'pointer',
                                            backgroundColor: isSelected ? btnColor : secondaryBg,
                                            color: isSelected ? btnText : text,
                                            opacity: isDisabled ? 0.35 : 1,
                                            transition: 'background-color 0.15s',
                                        }}
                                    >
                                        <div style={{ fontSize: 11, opacity: 0.75 }}>{dayName}</div>
                                        <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.2, marginTop: 2 }}>{d.day}</div>
                                        <div style={{ fontSize: 10, opacity: 0.75, marginTop: 2 }}>{getEthiopianMonthName(d.month, lang).slice(0, 3)}</div>
                                    </div>
                                );
                            })}
                        </div>

                        <p style={{ margin: '0 0 10px', fontWeight: 600, fontSize: 14 }}>{s.timeLabel}</p>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 20 }}>
                            {timeSlots.map(slot => (
                                <div
                                    key={slot.standardTime}
                                    onClick={() => { twa?.HapticFeedback.selectionChanged(); setSelectedTime(slot.standardTime); }}
                                    style={{
                                        padding: '10px 4px', borderRadius: 10, textAlign: 'center', cursor: 'pointer',
                                        backgroundColor: selectedTime === slot.standardTime ? btnColor : secondaryBg,
                                        color: selectedTime === slot.standardTime ? btnText : text,
                                        transition: 'background-color 0.15s',
                                    }}
                                >
                                    <div style={{ fontWeight: 600, fontSize: 13 }}>{slot.ethiopianTime}</div>
                                    <div style={{ fontSize: 11, opacity: 0.7, marginTop: 1 }}>{slot.period}</div>
                                </div>
                            ))}
                        </div>

                        {showFallbackButton && (
                            <button
                                style={fallbackBtnStyle(!(selectedDate && selectedTime))}
                                disabled={!(selectedDate && selectedTime)}
                                onClick={() => { if (selectedDate && selectedTime) setStep('confirm'); }}
                            >
                                {s.continueBtn}
                            </button>
                        )}
                    </>
                )}

                {/* ── Step: Confirm ── */}
                {step === 'confirm' && selectedService && selectedDate && selectedTime && (
                    <>
                        <h2 style={{ margin: '0 0 20px', fontSize: 20, fontWeight: 700 }}>{s.confirmBooking}</h2>

                        <div style={{ ...card(), cursor: 'default', padding: '20px', marginBottom: 0 }}>
                            {[
                                { label: s.serviceLabel, value: selectedService.name },
                                { label: s.locationLabel, value: [selectedSubcity, selectedService.woreda && s.woreda(selectedService.woreda)].filter(Boolean).join(', ') },
                                { label: s.dateConfirmLabel, value: `${getEthiopianMonthName(selectedDate.month, lang)} ${selectedDate.day}, ${selectedDate.year}` },
                                { label: s.timeConfirmLabel, value: selectedTime },
                            ].map((row, i, arr) => (
                                <div
                                    key={row.label}
                                    style={{
                                        display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
                                        paddingBottom: i < arr.length - 1 ? 12 : 0,
                                        marginBottom: i < arr.length - 1 ? 12 : 0,
                                        borderBottom: i < arr.length - 1 ? '1px solid rgba(0,0,0,0.07)' : 'none',
                                    }}
                                >
                                    <span style={{ fontSize: 13, color: hint }}>{row.label}</span>
                                    <span style={{ fontSize: 14, fontWeight: 600, textAlign: 'right', maxWidth: '60%' }}>{row.value}</span>
                                </div>
                            ))}
                        </div>

                        {error && <p style={{ color: '#e53935', fontSize: 13, marginTop: 12 }}>{error}</p>}

                        {showFallbackButton && (
                            <button style={fallbackBtnStyle(booking)} disabled={booking} onClick={handleBook}>
                                {booking ? s.booking : s.confirmBooking}
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
