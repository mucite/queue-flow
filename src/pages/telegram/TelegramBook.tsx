import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, IdCard, MapPin, PartyPopper } from 'lucide-react';
import { getHolidaysInMonth } from 'kenat';
import axios from 'axios';
import api from '../../api/axios';
import { ADDIS_ABABA_SUBCITIES } from '../../data/subcities';
import TelegramField, { TelegramSearch } from '../../components/telegram/TelegramField';
import { useTgLang } from '../../hooks/useTgLang';
import * as tg from './tgTheme';
import { safeExternalUrl } from '../../utils/sanitize';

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

type Step = 'subcity' | 'area' | 'service' | 'datetime' | 'confirm';

const STEPS: Step[] = ['subcity', 'area', 'service', 'datetime', 'confirm'];

interface BreakPeriod {
    startTime: string;
    endTime: string;
    type: 'lunch' | 'coffee' | 'meeting' | 'custom';
    label?: string;
    daysOfWeek?: number[]; // 0=Sun … 6=Sat
}

type IdType = 'FAYDA' | 'KEBELE' | 'PASSPORT' | 'DRIVER_LICENSE';

const ID_TYPE_LABELS: Record<IdType, { en: string; am: string; hint: string }> = {
    FAYDA: { en: 'Fayda (National Digital ID)', am: 'ፋይዳ (ብሔራዊ ዲጂታል መታወቂያ)', hint: '12-digit FAN (e.g. 123456789012)' },
    KEBELE: { en: 'Kebele ID', am: 'የቀበሌ መታወቂያ', hint: '4–20 letters or numbers' },
    PASSPORT: { en: 'Passport', am: 'ፓስፖርት', hint: '6–12 letters or numbers' },
    DRIVER_LICENSE: { en: "Driver's License", am: 'የመንጃ ፈቃድ', hint: '4–20 letters or numbers' },
};

interface Service {
    _id: string;
    name: string;
    subCity: string;
    woreda?: string;
    area?: string;
    landmark?: string;
    mapUrl?: string;
    address?: string;
    branch?: string;
    providerName?: string;
    startTime?: string;
    endTime?: string;
    slotDuration?: number;
    slotInterval?: number;
    deskCount?: number;
    availableDays?: number[]; // 0=Sun, 1=Mon … 6=Sat; default [1,2,3,4,5,6]
    breakPeriods?: BreakPeriod[];
    requireIdVerification?: boolean;
    acceptedIdTypes?: IdType[];
}

/** Subset of a kenat holiday entry (the library types it as any). */
interface KenatHoliday {
    key: string;
    ethiopian?: { year: number; month: number; day: number };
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
    useEffect(() => { sRef.current = s; }, [s]);

    const [step, setStep] = useState<Step>('subcity');
    const [selectedSubcity, setSelectedSubcity] = useState('');
    const [selectedArea, setSelectedArea] = useState('');
    const [showAllServices, setShowAllServices] = useState(false);
    const [areaSearchQuery, setAreaSearchQuery] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [services, setServices] = useState<Service[]>([]);
    const [loadingServices, setLoadingServices] = useState(false);
    const [selectedService, setSelectedService] = useState<Service | null>(null);
    const [selectedDate, setSelectedDate] = useState<EthiopianDate | null>(null);
    const [selectedTime, setSelectedTime] = useState('');
    const [booking, setBooking] = useState(false);
    const [error, setError] = useState('');
    const [idType, setIdType] = useState<IdType | ''>('');
    const [idNumber, setIdNumber] = useState('');
    const [idHolderName, setIdHolderName] = useState('');
    const [bookedSlotsByDate, setBookedSlotsByDate] = useState<Record<string, Record<string, number>>>({});
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [, setClockTick] = useState(0); // ticks every minute to re-render and expire past slots

    const submitRef = useRef<(() => void) | null>(null);
    const handleBookRef = useRef<(() => Promise<void>) | null>(null);

    // Tick every minute so past time slots auto-disappear without waiting for a poll
    useEffect(() => {
        const id = setInterval(() => setClockTick(t => t + 1), 60_000);
        return () => clearInterval(id);
    }, []);

    // Only offer sub-cities with something bookable. Rendering all eleven and
    // then reporting "no services here" makes the user commit to a dead end.
    //
    // Loading, answered and failed have to be three separate states. When one
    // null stood for both "not asked yet" and "ask failed", and both fell back
    // to the full list, the step painted all eleven sub-cities on first frame
    // and then collapsed to the two that exist — or to an empty panel — the
    // moment the lookup landed. Nothing was wrong with the filtering; the list
    // was simply being shown before there was anything to filter it with.
    type AreaLookup =
        | { status: 'loading' }
        | { status: 'ready'; subcities: Set<string> }
        | { status: 'failed' };
    const [areaLookup, setAreaLookup] = useState<AreaLookup>({ status: 'loading' });

    useEffect(() => {
        let cancelled = false;
        api.get('/services/areas', { params: { telegramOnly: true } })
            .then(({ data }) => {
                if (cancelled) return;
                const names = (data?.items || []).map((a: { subCity: string }) => a.subCity);
                setAreaLookup({ status: 'ready', subcities: new Set<string>(names) });
            })
            // A failed lookup should not hide the whole list: fall back to
            // showing everything, which is how this behaved before.
            .catch(() => { if (!cancelled) setAreaLookup({ status: 'failed' }); });
        return () => { cancelled = true; };
    }, []);

    const subcitiesToShow = areaLookup.status === 'ready'
        ? ADDIS_ABABA_SUBCITIES.filter(sc => areaLookup.subcities.has(sc.nameEn))
        : ADDIS_ABABA_SUBCITIES;

    const loadServices = useCallback(async (subCity: string) => {
        setShowAllServices(false);
        setLoadingServices(true);
        setError('');
        try {
            const { data } = await api.get('/services', { params: { subCity, limit: 50, telegramOnly: true } });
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

    // Unique areas (neighborhoods) extracted from loaded services
    const areas = useMemo(() =>
        [...new Set(services.map(s => s.area).filter(Boolean))].sort() as string[],
        [services]
    );

    // When no business in the sub-city named its neighborhood, the step would
    // offer only "All neighborhoods": skip it, and Back skips it too.
    const skipAreas = !loadingServices && services.length > 0 && areas.length === 0;
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- moves past a step that turned out to have nothing to choose
        if (step === 'area' && skipAreas) setStep('service');
    }, [step, skipAreas]);

    // Areas filtered by the area search query (case-insensitive substring, works for en + am)
    const filteredAreas = useMemo(() => {
        const q = areaSearchQuery.trim().toLowerCase();
        if (!q) return areas;
        return areas.filter(a => a.toLowerCase().includes(q));
    }, [areas, areaSearchQuery]);

    // Services filtered by selected area and search query (name/area/landmark)
    const filteredServices = useMemo(() => {
        const q = searchQuery.toLowerCase().trim();
        return services.filter(s => {
            const matchesArea = !selectedArea || (s.area || '') === selectedArea;
            const matchesSearch = !q
                || [s.name, s.providerName, s.branch, s.area, s.landmark, s.address]
                    .some(v => (v || '').toLowerCase().includes(q));
            return matchesArea && matchesSearch;
        });
    }, [services, selectedArea, searchQuery]);

    // Long lists stay short until asked; searching always shows every match
    const TG_PREVIEW = 10;
    const listIsCapped = !showAllServices && !searchQuery.trim() && filteredServices.length > TG_PREVIEW + 2;
    const visibleServices = listIsCapped ? filteredServices.slice(0, TG_PREVIEW) : filteredServices;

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
    }, [selectedService, bookedSlotsByDate]);

    // Poll availability every 10 seconds while on the datetime step
    useEffect(() => {
        if (step !== 'datetime' || !selectedService) return;
        const id = setInterval(() => loadAvailability(selectedService._id), 10_000);
        return () => clearInterval(id);
    }, [step, selectedService, loadAvailability]);


    // ── BackButton ──
    useEffect(() => {
        const btn = twa?.BackButton;
        if (!btn) return;
        if (step === 'subcity') { btn.hide(); return; }
        const goBack = () => {
            twa?.HapticFeedback.impactOccurred('light');
            setError('');
            if (step === 'area') { setAreaSearchQuery(''); setStep('subcity'); }
            else if (step === 'service') { setSearchQuery(''); setStep(skipAreas ? 'subcity' : 'area'); }
            else if (step === 'datetime') setStep('service');
            else if (step === 'confirm') setStep('datetime');
        };
        btn.show(); btn.onClick(goBack);
        return () => { btn.offClick(goBack); };
    }, [step, twa, skipAreas]);

    // ── MainButton ──
    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;
        if (step === 'subcity' || step === 'area' || step === 'service') {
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
            action = () => { handleBookRef.current?.(); };
        }

        if (!action) return;

        if (submitRef.current) btn.offClick(submitRef.current);
        submitRef.current = action;
        btn.setText(label); btn.show();
        if (enabled) btn.enable(); else btn.disable();
        btn.onClick(action);

        return () => { if (submitRef.current) btn.offClick(submitRef.current); };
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

        if (selectedService.requireIdVerification) {
            if (!idType) {
                setError(lang === 'am' ? 'የመታወቂያ ዓይነት ይምረጡ።' : 'Please select an ID type.');
                return;
            }
            const faydaDigits = idNumber.replace(/[^0-9]/g, '');
            const cleanId = idNumber.toUpperCase().replace(/[^A-Z0-9]/g, '');
            const idFormatError = (() => {
                if (idType === 'FAYDA') return faydaDigits.length === 12 ? null : (lang === 'am' ? `ፋይዳ መታወቂያ (FAN) 12 አሃዞች መሆን አለበት (አሁን ${faydaDigits.length} አሃዞች አሉ)።` : `Fayda ID (FAN) must be exactly 12 digits (you entered ${faydaDigits.length}).`);
                if (idType === 'PASSPORT') return /^[A-Z0-9]{6,12}$/.test(cleanId) ? null : (lang === 'am' ? 'የፓስፖርት ቁጥር 6–12 ፊደሎች ወይም ቁጥሮች መሆን አለበት።' : 'Passport number must be 6–12 letters or numbers.');
                return /^[A-Z0-9]{4,20}$/.test(cleanId) ? null : (lang === 'am' ? 'የመታወቂያ ቁጥር 4–20 ፊደሎች ወይም ቁጥሮች መሆን አለበት።' : 'ID number must be 4–20 letters or numbers.');
            })();
            if (idFormatError) { setError(idFormatError); return; }
            if (!idHolderName.trim()) {
                setError(lang === 'am' ? 'በመታወቂያው ላይ ያለ ስም ያስገቡ።' : 'Please enter the name exactly as printed on the ID.');
                return;
            }
        }

        setBooking(true);
        setError('');
        try {
            const greg = ethiopianToGregorian(selectedDate);
            const gregStr = `${greg.getFullYear()}-${String(greg.getMonth() + 1).padStart(2, '0')}-${String(greg.getDate()).padStart(2, '0')}`;
            const appointmentDate = createEthiopianDateTime(gregStr, selectedTime);

            await api.post('/telegram/book', {
                serviceId: selectedService._id,
                appointmentDate,
                ...(selectedService.requireIdVerification && {
                    idType,
                    idNumber: idType === 'FAYDA' ? idNumber.replace(/[^0-9]/g, '') : idNumber.trim(),
                    idHolderName: idHolderName.trim(),
                }),
            });

            twa?.HapticFeedback.notificationOccurred('success');
            navigate('/tg/status', { replace: true });
        } catch (e: unknown) {
            twa?.HapticFeedback.notificationOccurred('error');
            const message = axios.isAxiosError<{ message?: string }>(e) ? e.response?.data?.message : undefined;
            setError(translateBookingError(message || ''));
        } finally {
            setBooking(false);
        }
    };
    useEffect(() => { handleBookRef.current = handleBook; });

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
                (getHolidaysInMonth(year, month) as KenatHoliday[]).forEach(h => {
                    if (OFFICIAL_HOLIDAY_KEYS.has(h.key) && h.ethiopian?.day) {
                        set.add(`${h.ethiopian.year}-${h.ethiopian.month}-${h.ethiopian.day}`);
                    }
                });
            } catch { /* ignore */ }
        });
        return set;
    }, [availableDates]);

    const timeSlots = getAvailableTimeSlots(selectedDate);

    // Clear selected time if it's no longer in the available slots (e.g., after
    // availability reloads or a slot expires). Adjusting state during render
    // instead of in an effect avoids an extra commit with a stale selection.
    if (selectedTime && selectedDate && !timeSlots.some(sl => sl.standardTime === selectedTime)) {
        setSelectedTime('');
    }

    // CSS variable aliases
    // Shared with the other Telegram screens — see tgTheme.
    const text = tg.ink;
    const hint = tg.muted;
    const btnColor = tg.ACCENT;
    const btnText = '#ffffff';
    const secondaryBg = tg.card;

    const card = tg.rowStyle;
    const showFallbackButton = !twa;
    const fallbackBtnStyle = tg.primaryButton;
    const langBtnStyle = tg.pill;

    // Day names in both languages
    const dayNames = lang === 'am'
        ? ['እሁድ', 'ሰኞ', 'ማክሰ', 'ረቡዕ', 'ሐሙስ', 'አርብ', 'ቅዳሜ']
        : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return (
        <div style={tg.page}>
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
                        <h1 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700 }}>{s.selectSubcity}</h1>
                        <p style={{ margin: '0 0 20px', color: hint, fontSize: 14 }}>{s.chooseSubcity}</p>
                        {/* Placeholders while the lookup is in flight. They hold
                            the same space the real cards will take, so the step
                            does not jump, and no choice is offered that might be
                            withdrawn a moment later. */}
                        {areaLookup.status === 'loading' && [0, 1, 2].map(i => (
                            <div
                                key={`sk-${i}`}
                                aria-hidden="true"
                                style={{ ...card(false), opacity: 0.55, pointerEvents: 'none' }}
                            >
                                <div style={{ height: 15, width: '55%', borderRadius: 6, backgroundColor: 'rgba(128,128,128,0.22)' }} />
                                <div style={{ height: 12, width: '35%', borderRadius: 6, backgroundColor: 'rgba(128,128,128,0.14)', marginTop: 8 }} />
                            </div>
                        ))}
                        {areaLookup.status === 'ready' && subcitiesToShow.length === 0 && (
                            <p style={{ margin: 0, padding: '18px 16px', borderRadius: 14, backgroundColor: secondaryBg, color: hint, fontSize: 14, lineHeight: 1.55 }}>
                                {s.noServices}
                            </p>
                        )}
                        {areaLookup.status !== 'loading' && subcitiesToShow.map(sc => (
                            <div
                                key={sc.id}
                                style={card(selectedSubcity === sc.nameEn)}
                                onClick={() => {
                                    twa?.HapticFeedback.selectionChanged();
                                    if (sc.nameEn !== selectedSubcity) void loadServices(sc.nameEn);
                                    setSelectedSubcity(sc.nameEn);
                                    setSelectedArea('');
                                    setSearchQuery('');
                                    setAreaSearchQuery('');
                                    setStep('area');
                                }}
                            >
                                <div style={{ fontWeight: 600 }}>{lang === 'am' ? sc.nameAm : sc.nameEn}</div>
                                <div style={{ fontSize: 13, opacity: 0.75, marginTop: 2 }}>{lang === 'am' ? sc.nameEn : sc.nameAm}</div>
                            </div>
                        ))}
                    </>
                )}

                {/* ── Step: Area (neighborhood) ── */}
                {step === 'area' && (
                    <>
                        <h1 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700 }}>{s.selectArea}</h1>
                        <p style={{ margin: '0 0 20px', color: hint, fontSize: 14 }}>{selectedSubcity}</p>
                        {loadingServices && <p style={{ color: hint }}>{s.loadingServices}</p>}
                        {error && <p style={{ color: '#e53935', fontSize: 13 }}>{error}</p>}
                        {!loadingServices && services.length === 0 && !error && (
                            <p style={{ color: hint, textAlign: 'center', paddingTop: 24 }}>{s.noServices}</p>
                        )}
                        {!loadingServices && services.length > 0 && (
                            <>
                                {areas.length > 0 && (
                                    <TelegramSearch
                                        value={areaSearchQuery}
                                        onChange={setAreaSearchQuery}
                                        placeholder={s.searchAreas}
                                        label={s.searchAreas}
                                    />
                                )}
                                <div
                                    style={card()}
                                    onClick={() => {
                                        twa?.HapticFeedback.selectionChanged();
                                        setSelectedArea('');
                                        setSearchQuery('');
                                        setAreaSearchQuery('');
                                        setStep('service');
                                    }}
                                >
                                    <div style={{ fontWeight: 600 }}>{s.allAreas}</div>
                                </div>
                                {filteredAreas.map(a => (
                                    <div
                                        key={a}
                                        style={card()}
                                        onClick={() => {
                                            twa?.HapticFeedback.selectionChanged();
                                            setSelectedArea(a);
                                            setSearchQuery('');
                                            setAreaSearchQuery('');
                                            setStep('service');
                                        }}
                                    >
                                        <div style={{ fontWeight: 600 }}>{a}</div>
                                    </div>
                                ))}
                                {areaSearchQuery && filteredAreas.length === 0 && (
                                    <p style={{ color: hint, textAlign: 'center', paddingTop: 16, fontSize: 13 }}>{s.noAreasMatch}</p>
                                )}
                            </>
                        )}
                    </>
                )}

                {/* ── Step: Service ── */}
                {step === 'service' && (
                    <>
                        <h1 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700 }}>{s.selectService}</h1>
                        <p style={{ margin: '0 0 16px', color: hint, fontSize: 14 }}>{selectedSubcity}{selectedArea ? ` · ${selectedArea}` : ''}</p>

                        {/* Search bar */}
                        <TelegramSearch
                            value={searchQuery}
                            onChange={setSearchQuery}
                            placeholder={s.searchServices}
                            label={s.searchServices}
                            marginBottom={16}
                        />

                        {loadingServices && <p style={{ color: hint }}>{s.loadingServices}</p>}
                        {error && <p style={{ color: '#e53935', fontSize: 13 }}>{error}</p>}
                        {!loadingServices && filteredServices.length === 0 && !error && (
                            <p style={{ color: hint, textAlign: 'center', paddingTop: 24 }}>{s.noServices}</p>
                        )}
                        {visibleServices.map(svc => (
                            <div
                                key={svc._id}
                                style={card()}
                                onClick={() => {
                                    twa?.HapticFeedback.selectionChanged();
                                    setSelectedService(svc);
                                    setSelectedDate(null);
                                    setSelectedTime('');
                                    setBookedSlotsByDate({});
                                    const defaultId = svc.requireIdVerification
                                        ? (svc.acceptedIdTypes?.[0] || 'FAYDA')
                                        : '';
                                    setIdType(defaultId);
                                    setIdNumber('');
                                    setIdHolderName('');
                                    setStep('datetime');
                                    void loadAvailability(svc._id);
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                    <div style={{ fontWeight: 600, flex: 1, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                        <span>{svc.name}</span>
                                        {svc.branch && (
                                            <span style={{
                                                fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999,
                                                backgroundColor: '#3b82f622', color: '#3b82f6',
                                            }}>
                                                <Building2 size={11} style={{ display: 'inline-block', verticalAlign: -1, marginRight: 3 }} aria-hidden="true" />
                                                {svc.branch}
                                            </span>
                                        )}
                                    </div>
                                    <span style={{
                                        fontSize: 11, fontWeight: 700, flexShrink: 0,
                                        padding: '3px 8px', borderRadius: 8,
                                        backgroundColor: '#10b98122',
                                        color: '#10b981',
                                    }}>
                                        {s.free}
                                    </span>
                                </div>
                                {svc.providerName && (
                                    <div style={{ fontSize: 12, color: hint, marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                                        <MapPin size={12} aria-hidden="true" /> {svc.providerName}
                                    </div>
                                )}
                                {(svc.woreda || svc.address || svc.area || svc.landmark) && (
                                    <div style={{ fontSize: 12, color: hint, marginTop: 4 }}>
                                        {svc.woreda && <span style={{ fontWeight: 600, color: text }}>{s.woreda(svc.woreda)}</span>}
                                        {svc.woreda && (svc.address || svc.area || svc.landmark) && <span> · </span>}
                                        {[svc.address, svc.area, svc.landmark].filter(Boolean).join(', ')}
                                    </div>
                                )}
                                {safeExternalUrl(svc.mapUrl) && (
                                    <a
                                        href={safeExternalUrl(svc.mapUrl)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={e => e.stopPropagation()}
                                        style={{
                                            display: 'inline-block', marginTop: 6,
                                            fontSize: 12, fontWeight: 700,
                                            color: btnColor, textDecoration: 'none'
                                        }}
                                    >
                                        <MapPin size={12} style={{ display: 'inline-block', verticalAlign: -2, marginRight: 4 }} aria-hidden="true" />
                                        {s.openInMaps}
                                    </a>
                                )}
                            </div>
                        ))}
                        {listIsCapped && (
                            <button
                                style={{ width: '100%', background: 'none', border: `1px dashed ${hint}`, borderRadius: 12, color: btnColor, cursor: 'pointer', fontSize: 14, fontWeight: 600, padding: '12px 0', marginTop: 4 }}
                                onClick={() => setShowAllServices(true)}
                            >
                                {s.showAllServices(filteredServices.length)}
                            </button>
                        )}
                        {showFallbackButton && (
                            <button
                                style={{ background: 'none', border: 'none', color: btnColor, cursor: 'pointer', fontSize: 14, padding: '12px 0' }}
                                onClick={() => { setSearchQuery(''); setStep(skipAreas ? 'subcity' : 'area'); }}
                            >
                                ← {skipAreas ? s.selectSubcity : s.selectArea}
                            </button>
                        )}
                    </>
                )}

                {/* ── Step: Date & Time ── */}
                {step === 'datetime' && (
                    <>
                        <h1 style={{ margin: '0 0 20px', fontSize: 20, fontWeight: 700 }}>{s.chooseDatetime}</h1>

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
                                            {isHoliday
                                                ? <PartyPopper size={12} aria-hidden="true" />
                                                : getEthiopianMonthName(d.month, lang).slice(0, 3)}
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
                        <h1 style={{ margin: '0 0 20px', fontSize: 20, fontWeight: 700 }}>{s.confirmBooking}</h1>

                        <div style={{ ...card(), cursor: 'default', padding: '20px', marginBottom: 0 }}>
                            {[
                                { label: s.serviceLabel, value: selectedService.name },
                                { label: s.locationLabel, value: [selectedSubcity, selectedService.area, selectedService.landmark].filter(Boolean).join(' · ') },
                                { label: s.dateConfirmLabel, value: `${getEthiopianMonthName(selectedDate.month, lang)} ${selectedDate.day}, ${selectedDate.year}` },
                                { label: s.timeConfirmLabel, value: (() => { const [h, m] = selectedTime.split(':').map(Number); const et = standardToEthiopianTime(h, m); return formatEthiopianTimeWithPeriod(et.hour, et.minute, et.period, lang); })() },
                            ].map((row, i, arr) => (
                                <div
                                    key={row.label}
                                    style={{
                                        display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
                                        paddingBottom: i < arr.length - 1 ? 12 : 0,
                                        marginBottom: i < arr.length - 1 ? 12 : 0,
                                        borderBottom: i < arr.length - 1 ? `1px solid ${hint}25` : 'none',
                                    }}
                                >
                                    <span style={{ fontSize: 13, color: hint }}>{row.label}</span>
                                    <span style={{ fontSize: 14, fontWeight: 600, textAlign: 'right', maxWidth: '60%' }}>{row.value}</span>
                                </div>
                            ))}
                        </div>

                        {selectedService.requireIdVerification && (
                            <div style={{
                                marginTop: 16, padding: 16, borderRadius: 12,
                                border: '2px solid #a855f722', backgroundColor: '#a855f70d',
                            }}>
                                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
                                    <IdCard size={14} style={{ display: 'inline-block', verticalAlign: -2, marginRight: 5 }} aria-hidden="true" />
                                    {lang === 'am' ? 'መታወቂያ ያስፈልጋል' : 'ID verification required'}
                                </div>
                                <div style={{ fontSize: 12, color: hint, marginBottom: 12 }}>
                                    {lang === 'am'
                                        ? 'ቀጠሮውን መያዝ እና በአገልግሎት ቀን ትክክለኛ መታወቂያ ማቅረብ አለብዎት።'
                                        : 'You must present the matching ID when you arrive.'}
                                </div>

                                <div style={{ fontSize: 12, fontWeight: 600, color: hint, marginBottom: 6 }}>
                                    {lang === 'am' ? 'የመታወቂያ ዓይነት' : 'ID type'}
                                </div>
                                <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: 12 }}>
                                    {(selectedService.acceptedIdTypes?.length ? selectedService.acceptedIdTypes : (['FAYDA', 'KEBELE'] as IdType[])).map(opt => (
                                        <button
                                            key={opt}
                                            type="button"
                                            aria-pressed={idType === opt}
                                            onClick={() => { twa?.HapticFeedback.selectionChanged(); setIdType(opt); }}
                                            style={{
                                                padding: '10px 8px', borderRadius: 10, fontSize: 12, fontWeight: 600,
                                                border: `1px solid ${idType === opt ? btnColor : `${hint}40`}`,
                                                backgroundColor: idType === opt ? btnColor : secondaryBg,
                                                color: idType === opt ? btnText : text,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            {ID_TYPE_LABELS[opt][lang]}
                                        </button>
                                    ))}
                                </div>

                                <TelegramField
                                    label={lang === 'am' ? 'የመታወቂያ ቁጥር' : 'ID number'}
                                    labelAside={idType === 'FAYDA' ? (
                                        <span style={{
                                            fontSize: 12,
                                            color: idNumber.replace(/[^0-9]/g, '').length === 12 ? '#22c55e' : hint,
                                        }}>
                                            {idNumber.replace(/[^0-9]/g, '').length}/12
                                        </span>
                                    ) : undefined}
                                    inputMode={idType === 'FAYDA' ? 'numeric' : 'text'}
                                    value={idNumber}
                                    onChange={e => setIdNumber(e.target.value)}
                                    placeholder={idType ? ID_TYPE_LABELS[idType as IdType]?.hint : ''}
                                    autoCapitalize="characters"
                                    autoCorrect="off"
                                    spellCheck={false}
                                />

                                <TelegramField
                                    label={lang === 'am' ? 'በመታወቂያው ላይ ያለ ስም' : 'Name on ID'}
                                    value={idHolderName}
                                    onChange={e => setIdHolderName(e.target.value)}
                                    placeholder={lang === 'am' ? 'እንደመታወቂያው ልክ' : 'Exactly as printed'}
                                />
                            </div>
                        )}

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
