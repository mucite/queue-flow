import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getHolidaysInMonth } from 'kenat';
import api from '../../api/axios';
import { ADDIS_ABABA_SUBCITIES } from '../../data/subcities';
import { useTgLang } from '../../hooks/useTgLang';

const OFFICIAL_HOLIDAY_KEYS = new Set([
    'enkutatash', 'meskel', 'gena', 'timket', 'adwa', 'fasika',
    'eidFitr', 'eidAdha', 'moulid', 'labour', 'patriots', 'beherbehereseb',
]);
import {
    generateEthiopianTimeSlots,
    createEthiopianDateTime,
    getTodayEthiopian,
    ethiopianToGregorian,
    getEthiopianMonthName,
    getDaysInEthiopianMonth,
    getCurrentEthiopianTime,
    standardToEthiopianTime,
    formatEthiopianTimeWithPeriod,
    type EthiopianDate,
} from '../../utils/ethiopian';

type Step = 'subcity' | 'woreda' | 'service' | 'datetime' | 'confirm';

const STEPS: Step[] = ['subcity', 'woreda', 'service', 'datetime', 'confirm'];

interface BreakPeriod {
    startTime: string;
    endTime: string;
    type: 'lunch' | 'coffee' | 'meeting' | 'custom';
    label?: string;
    daysOfWeek?: number[]; // 0=Sun … 6=Sat
}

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
    deskCount?: number;
    availableDays?: number[]; // 0=Sun, 1=Mon … 6=Sat; default [1,2,3,4,5,6]
    breakPeriods?: BreakPeriod[];
}

function parseAvailabilityData(appointments: { appointmentDate: string }[]): Record<string, Record<string, number>> {
    const booked: Record<string, Record<string, number>> = {};
    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Addis_Ababa',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false,
    });
    appointments.forEach(app => {
        const parts = formatter.formatToParts(new Date(app.appointmentDate));
        const get = (type: string) => parts.find(p => p.type === type)?.value;
        const datePart = `${get('year')}-${get('month')}-${get('day')}`;
        const timePart = `${get('hour')}:${get('minute')}`;
        if (!booked[datePart]) booked[datePart] = {};
        booked[datePart][timePart] = (booked[datePart][timePart] || 0) + 1;
    });
    return booked;
}

export default function TelegramBook() {
    const navigate = useNavigate();
    const twa = window.Telegram?.WebApp;
    const { s, lang, toggle, translateBookingError } = useTgLang();
    const sRef = useRef(s);
    sRef.current = s;

    const [step, setStep] = useState<Step>('subcity');
    const [selectedSubcity, setSelectedSubcity] = useState('');
    const [selectedWoreda, setSelectedWoreda] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [services, setServices] = useState<Service[]>([]);
    const [loadingServices, setLoadingServices] = useState(false);
    const [selectedService, setSelectedService] = useState<Service | null>(null);
    const [selectedDate, setSelectedDate] = useState<EthiopianDate | null>(null);
    const [selectedTime, setSelectedTime] = useState('');
    const [booking, setBooking] = useState(false);
    const [error, setError] = useState('');
    const [bookedSlotsByDate, setBookedSlotsByDate] = useState<Record<string, Record<string, number>>>({});
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [userDebt, setUserDebt] = useState(0);
    const [clockTick, setClockTick] = useState(0); // ticks every minute to expire past slots

    const submitRef = useRef<(() => void) | null>(null);

    // Tick every minute so past time slots auto-disappear without waiting for a poll
    useEffect(() => {
        const id = setInterval(() => setClockTick(t => t + 1), 60_000);
        return () => clearInterval(id);
    }, []);

    // Fetch outstanding debt once on mount
    useEffect(() => {
        api.get('/wallet/debt').then(r => setUserDebt(r.data?.walletDebt || 0)).catch(() => {});
    }, []);

    const loadServices = useCallback(async (subCity: string) => {
        setLoadingServices(true);
        setError('');
        try {
            const { data } = await api.get('/services', { params: { subCity, limit: 50 } });
            const list: Service[] = Array.isArray(data?.items) ? data.items
                : Array.isArray(data) ? data : [];
            setServices(list);
        } catch {
            setError(sRef.current.serviceLoadError);
        } finally {
            setLoadingServices(false);
        }
    }, []);

    const loadAvailability = useCallback(async (serviceId: string) => {
        setLoadingSlots(true);
        try {
            const { data } = await api.get('/appointments/availability', { params: { serviceId } });
            if (Array.isArray(data)) {
                setBookedSlotsByDate(parseAvailabilityData(data));
            }
        } catch {
            // non-critical — slots still render, just without booking count
        } finally {
            setLoadingSlots(false);
        }
    }, []);

    // Unique woredas extracted from loaded services
    const woredas = useMemo(() =>
        [...new Set(services.map(s => s.woreda).filter(Boolean))].sort() as string[],
        [services]
    );

    // Services filtered by selected woreda and search query
    const filteredServices = useMemo(() =>
        services.filter(s =>
            (!selectedWoreda || s.woreda === selectedWoreda) &&
            (!searchQuery || s.name.toLowerCase().includes(searchQuery.toLowerCase()))
        ),
        [services, selectedWoreda, searchQuery]
    );

    const getAvailableTimeSlots = useCallback((d: EthiopianDate | null) => {
        if (!selectedService || !d) return [];

        const greg = ethiopianToGregorian(d);
        const gregStr = `${greg.getFullYear()}-${String(greg.getMonth() + 1).padStart(2, '0')}-${String(greg.getDate()).padStart(2, '0')}`;
        const dayOfWeek = greg.getDay();

        const bookedForDate = bookedSlotsByDate[gregStr] || {};
        const capacity = selectedService.deskCount || 1;
        const breakPeriods = selectedService.breakPeriods || [];

        const [startH, startM] = (selectedService.startTime || '08:00').split(':').map(Number);
        const [endH, endM] = (selectedService.endTime || '17:00').split(':').map(Number);
        const interval = selectedService.slotDuration || selectedService.slotInterval || 30;

        const allSlots = generateEthiopianTimeSlots(startH, startM, endH, endM, interval);

        const today = getTodayEthiopian();
        const isToday = d.year === today.year && d.month === today.month && d.day === today.day;
        const nowMinutes = isToday ? getCurrentEthiopianTime().totalMinutes : -1;

        const isInBreak = (timeStr: string): boolean => {
            const [h, m] = timeStr.split(':').map(Number);
            const mins = h * 60 + m;
            return breakPeriods.some(bp => {
                if (bp.daysOfWeek?.length && !bp.daysOfWeek.includes(dayOfWeek)) return false;
                const [bsh, bsm] = bp.startTime.split(':').map(Number);
                const [beh, bem] = bp.endTime.split(':').map(Number);
                return mins >= bsh * 60 + bsm && mins < beh * 60 + bem;
            });
        };

        return allSlots.filter(slot => {
            const [sh, sm] = slot.standardTime.split(':').map(Number);
            const isPast = isToday && sh * 60 + sm <= nowMinutes;
            const inBreak = isInBreak(slot.standardTime);
            const bookedCount = bookedForDate[slot.standardTime] || 0;
            return !isPast && !inBreak && bookedCount < capacity;
        });
    }, [selectedService, bookedSlotsByDate, clockTick]);

    // Poll availability every 10 seconds while on the datetime step
    useEffect(() => {
        if (step !== 'datetime' || !selectedService) return;
        const id = setInterval(() => loadAvailability(selectedService._id), 10_000);
        return () => clearInterval(id);
    }, [step, selectedService, loadAvailability]);

    useEffect(() => {
        if (selectedSubcity) loadServices(selectedSubcity);
    }, [selectedSubcity, loadServices]);

    // Clear selected time if it's no longer in the available slots (e.g., after availability reloads)
    useEffect(() => {
        if (!selectedTime || !selectedDate) return;
        const available = getAvailableTimeSlots(selectedDate);
        if (!available.some(sl => sl.standardTime === selectedTime)) {
            setSelectedTime('');
        }
    }, [bookedSlotsByDate, selectedDate, selectedTime, getAvailableTimeSlots]);

    // ── BackButton ──
    useEffect(() => {
        const btn = twa?.BackButton;
        if (!btn) return;
        if (step === 'subcity') { btn.hide(); return; }
        const goBack = () => {
            twa?.HapticFeedback.impactOccurred('light');
            setError('');
            if (step === 'woreda') setStep('subcity');
            else if (step === 'service') { setSearchQuery(''); setStep('woreda'); }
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
        if (step === 'subcity' || step === 'woreda' || step === 'service') {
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

            // Store paymentId + deadline so the pending screen can detect expiry without polling
            if (data.paymentId) {
                localStorage.setItem('tg_pending_payment', data.paymentId);
                if (data.reservedUntil) {
                    localStorage.setItem('tg_pending_deadline', String(new Date(data.reservedUntil).getTime()));
                }
            }

            twa?.HapticFeedback.notificationOccurred('success');
            if (data.chapaCheckoutUrl) {
                twa?.openLink(data.chapaCheckoutUrl);
            }
            // Navigate to the pending page (polls payment status, then goes to /tg/status on confirmation)
            navigate('/tg/pending', { replace: true });
        } catch (e: any) {
            twa?.HapticFeedback.notificationOccurred('error');
            setError(translateBookingError(e?.response?.data?.message || ''));
        } finally {
            setBooking(false);
        }
    };

    // Available dates: today + 6 days
    const today = getTodayEthiopian();
    const availableDates = useMemo<EthiopianDate[]>(() => {
        const dates: EthiopianDate[] = [];
        for (let i = 0; i < 7; i++) {
            let { year, month, day } = today;
            day += i;
            const daysInMonth = getDaysInEthiopianMonth(year, month);
            if (day > daysInMonth) { day -= daysInMonth; month += 1; if (month > 13) { month = 1; year += 1; } }
            dates.push({ year, month, day });
        }
        return dates;
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [today.year, today.month, today.day]);

    // Holiday set for the 7-day window — keyed as "year-month-day" (Ethiopian)
    const holidayDays = useMemo(() => {
        const set = new Set<string>();
        const monthsToCheck = new Set(availableDates.map(d => `${d.year}|${d.month}`));
        monthsToCheck.forEach(key => {
            const [year, month] = key.split('|').map(Number);
            try {
                getHolidaysInMonth(year, month).forEach((h: any) => {
                    if (OFFICIAL_HOLIDAY_KEYS.has(h.key) && h.ethiopian?.day) {
                        set.add(`${h.ethiopian.year}-${h.ethiopian.month}-${h.ethiopian.day}`);
                    }
                });
            } catch { /* ignore */ }
        });
        return set;
    }, [availableDates]);

    const timeSlots = getAvailableTimeSlots(selectedDate);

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

                {/* Step progress + lang toggle — always visible */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <div style={{ display: 'flex', gap: 4 }}>
                        {STEPS.map((stepId, i) => {
                            const currentIndex = STEPS.indexOf(step);
                            return (
                                <div key={stepId} style={{
                                    height: 4, borderRadius: 2,
                                    width: i === currentIndex ? 20 : 8,
                                    backgroundColor: i <= currentIndex ? btnColor : `${hint}30`,
                                    transition: 'all 0.2s',
                                }} />
                            );
                        })}
                    </div>
                    <button style={langBtnStyle} onClick={toggle}>{s.langToggle}</button>
                </div>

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
                                    setSelectedWoreda('');
                                    setSearchQuery('');
                                    setStep('woreda');
                                }}
                            >
                                <div style={{ fontWeight: 600 }}>{lang === 'am' ? sc.nameAm : sc.nameEn}</div>
                                <div style={{ fontSize: 13, opacity: 0.75, marginTop: 2 }}>{lang === 'am' ? sc.nameEn : sc.nameAm}</div>
                            </div>
                        ))}
                    </>
                )}

                {/* ── Step: Woreda ── */}
                {step === 'woreda' && (
                    <>
                        <h2 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700 }}>{s.selectWoreda}</h2>
                        <p style={{ margin: '0 0 20px', color: hint, fontSize: 14 }}>{selectedSubcity}</p>
                        {loadingServices && <p style={{ color: hint }}>{s.loadingServices}</p>}
                        {error && <p style={{ color: '#e53935', fontSize: 13 }}>{error}</p>}
                        {!loadingServices && woredas.length === 0 && !error && (
                            <p style={{ color: hint, textAlign: 'center', paddingTop: 24 }}>{s.noServices}</p>
                        )}
                        {woredas.map(w => (
                            <div
                                key={w}
                                style={card()}
                                onClick={() => {
                                    twa?.HapticFeedback.selectionChanged();
                                    setSelectedWoreda(w);
                                    setSearchQuery('');
                                    setStep('service');
                                }}
                            >
                                <div style={{ fontWeight: 600 }}>{s.woreda(w)}</div>
                            </div>
                        ))}
                    </>
                )}

                {/* ── Step: Service ── */}
                {step === 'service' && (
                    <>
                        <h2 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700 }}>{s.selectService}</h2>
                        <p style={{ margin: '0 0 16px', color: hint, fontSize: 14 }}>{selectedSubcity} · {s.woreda(selectedWoreda)}</p>

                        {/* Search bar */}
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            placeholder={s.searchServices}
                            style={{
                                width: '100%', boxSizing: 'border-box',
                                padding: '10px 14px', borderRadius: 10, border: `1px solid ${hint}40`,
                                backgroundColor: secondaryBg, color: text, fontSize: 14,
                                marginBottom: 16, outline: 'none',
                            }}
                        />

                        {loadingServices && <p style={{ color: hint }}>{s.loadingServices}</p>}
                        {error && <p style={{ color: '#e53935', fontSize: 13 }}>{error}</p>}
                        {!loadingServices && filteredServices.length === 0 && !error && (
                            <p style={{ color: hint, textAlign: 'center', paddingTop: 24 }}>{s.noServices}</p>
                        )}
                        {filteredServices.map(svc => (
                            <div
                                key={svc._id}
                                style={card()}
                                onClick={() => {
                                    twa?.HapticFeedback.selectionChanged();
                                    setSelectedService(svc);
                                    setSelectedDate(null);
                                    setSelectedTime('');
                                    setBookedSlotsByDate({});
                                    setStep('datetime');
                                    void loadAvailability(svc._id);
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                    <div style={{ fontWeight: 600, flex: 1 }}>{svc.name}</div>
                                    <span style={{
                                        fontSize: 11, fontWeight: 700, flexShrink: 0,
                                        padding: '3px 8px', borderRadius: 8,
                                        backgroundColor: svc.bookingFee && svc.bookingFee > 0 ? `${btnColor}22` : '#10b98122',
                                        color: svc.bookingFee && svc.bookingFee > 0 ? btnColor : '#10b981',
                                    }}>
                                        {svc.bookingFee && svc.bookingFee > 0 ? `${svc.bookingFee} ETB` : s.free}
                                    </span>
                                </div>
                            </div>
                        ))}
                        {showFallbackButton && (
                            <button
                                style={{ background: 'none', border: 'none', color: btnColor, cursor: 'pointer', fontSize: 14, padding: '12px 0' }}
                                onClick={() => { setSearchQuery(''); setStep('woreda'); }}
                            >
                                ← {s.selectWoreda}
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
                                const isHoliday = holidayDays.has(`${d.year}-${d.month}-${d.day}`);
                                const isDisabled = !allowed.includes(dow) || isHoliday;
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
                                            backgroundColor: isSelected ? btnColor : isHoliday ? '#fef3c7' : secondaryBg,
                                            color: isSelected ? btnText : isHoliday ? '#d97706' : text,
                                            opacity: isDisabled && !isHoliday ? 0.35 : 1,
                                            transition: 'background-color 0.15s',
                                        }}
                                    >
                                        <div style={{ fontSize: 11, opacity: 0.75 }}>{dayName}</div>
                                        <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.2, marginTop: 2 }}>{d.day}</div>
                                        <div style={{ fontSize: 10, opacity: 0.75, marginTop: 2 }}>
                                            {isHoliday ? '🎉' : getEthiopianMonthName(d.month, lang).slice(0, 3)}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <p style={{ margin: '0 0 10px', fontWeight: 600, fontSize: 14 }}>{s.timeLabel}</p>
                        {loadingSlots ? (
                            <p style={{ color: hint, fontSize: 13, marginBottom: 20 }}>{s.loadingSlots}</p>
                        ) : selectedDate && timeSlots.length === 0 ? (
                            <p style={{ color: hint, fontSize: 13, marginBottom: 20 }}>{s.noSlotsAvailable}</p>
                        ) : (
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
                                        <div style={{ fontWeight: 600, fontSize: 13 }}>
                                            {formatEthiopianTimeWithPeriod(slot.ethiopianHour, slot.ethiopianMinute, slot.period, lang)}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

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
                                { label: s.timeConfirmLabel, value: (() => { const [h, m] = selectedTime.split(':').map(Number); const et = standardToEthiopianTime(h, m); return formatEthiopianTimeWithPeriod(et.hour, et.minute, et.period, lang); })() },
                                { label: s.bookingFeeLabel, value: selectedService.bookingFee && selectedService.bookingFee > 0 ? `${selectedService.bookingFee} ETB` : s.free },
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

                        {userDebt > 0 && (
                            <div style={{ marginTop: 14, backgroundColor: '#fff8e1', border: '1px solid #f59e0b', borderRadius: 12, padding: '12px 14px' }}>
                                <div style={{ fontSize: 13, fontWeight: 700, color: '#92400e', marginBottom: 4 }}>
                                    ⚠️ {s.debtWarningTitle}
                                </div>
                                <div style={{ fontSize: 13, color: '#78350f', lineHeight: 1.5 }}>
                                    {s.debtWarningMessage(
                                        userDebt,
                                        selectedService?.bookingFee ?? 0,
                                        userDebt + (selectedService?.bookingFee ?? 0)
                                    )}
                                </div>
                            </div>
                        )}

                        <div style={{ marginTop: 14, backgroundColor: secondaryBg, borderRadius: 10, padding: '10px 14px' }}>
                            <div style={{ fontSize: 12, color: hint, lineHeight: 1.5 }}>
                                ℹ️ {s.cancelPolicyNote}
                            </div>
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
