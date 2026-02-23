import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { ADDIS_ABABA_SUBCITIES } from '../../data/subcities';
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
    bookingFee?: number;
}

/**
 * TelegramBook — /tg/book
 *
 * Uses native Telegram BackButton for step navigation and
 * MainButton for the primary action on datetime and confirm steps.
 * Card taps advance through subcity and service steps directly.
 */
export default function TelegramBook() {
    const navigate = useNavigate();
    const twa = window.Telegram?.WebApp;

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
            const list: Service[] = Array.isArray(data?.services) ? data.services
                : Array.isArray(data) ? data : [];
            setServices(list);
        } catch {
            setError('Failed to load services. Please try again.');
        } finally {
            setLoadingServices(false);
        }
    }, []);

    // Load services when subcity chosen
    useEffect(() => {
        if (selectedSubcity) loadServices(selectedSubcity);
    }, [selectedSubcity, loadServices]);

    // ── BackButton ──
    useEffect(() => {
        const btn = twa?.BackButton;
        if (!btn) return;

        if (step === 'subcity') {
            btn.hide();
            return;
        }

        const goBack = () => {
            twa?.HapticFeedback.impactOccurred('light');
            setError('');
            if (step === 'service') setStep('subcity');
            else if (step === 'datetime') setStep('service');
            else if (step === 'confirm') setStep('datetime');
        };

        btn.show();
        btn.onClick(goBack);
        return () => { btn.offClick(goBack); };
    }, [step, twa]);

    // ── MainButton ──
    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;

        // Only show MainButton on datetime and confirm steps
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
            label = 'Continue';
            enabled = !!(selectedDate && selectedTime);
            action = () => {
                if (!selectedDate || !selectedTime) return;
                twa?.HapticFeedback.impactOccurred('medium');
                setStep('confirm');
            };
        } else if (step === 'confirm') {
            label = booking ? 'Booking...' : 'Confirm Booking';
            action = handleBook;
        }

        if (!action) return;

        if (submitRef.current) btn.offClick(submitRef.current);
        submitRef.current = action;

        btn.setText(label);
        btn.show();
        if (enabled) btn.enable(); else btn.disable();
        btn.onClick(action);

        return () => {
            if (submitRef.current) btn.offClick(submitRef.current);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step, selectedDate, selectedTime, booking, twa]);

    // Show/hide progress on booking
    useEffect(() => {
        const btn = twa?.MainButton;
        if (!btn) return;
        if (booking) { btn.showProgress(false); btn.disable(); }
        else { btn.hideProgress(); if (step === 'confirm') btn.enable(); }
    }, [booking, step, twa]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            twa?.MainButton.hide();
            twa?.BackButton.hide();
        };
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

            // Open Chapa checkout in an external browser; the status page will pick up the appointment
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
        if (day > daysInMonth) {
            day -= daysInMonth;
            month += 1;
            if (month > 13) { month = 1; year += 1; }
        }
        availableDates.push({ year, month, day });
    }

    const timeSlots = selectedService ? (() => {
        const [startH, startM] = (selectedService.startTime || '08:00').split(':').map(Number);
        const [endH, endM] = (selectedService.endTime || '17:00').split(':').map(Number);
        const interval = selectedService.slotDuration || 30;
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
        padding: '14px 16px',
        borderRadius: 12,
        backgroundColor: selected ? btnColor : secondaryBg,
        color: selected ? btnText : text,
        cursor: 'pointer',
        marginBottom: 8,
        transition: 'background-color 0.15s',
    });

    const showFallbackButton = !twa;

    const fallbackBtnStyle = (disabled = false): React.CSSProperties => ({
        width: '100%', padding: '14px', borderRadius: 12, border: 'none',
        backgroundColor: btnColor, color: btnText, fontSize: 16, fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1, marginTop: 12,
    });

    return (
        <div style={{ minHeight: '100vh', backgroundColor: bg, color: text, fontFamily: 'system-ui, sans-serif', padding: '24px 20px 120px' }}>
            <div style={{ maxWidth: 420, margin: '0 auto' }}>

                {/* ── Step: Subcity ── */}
                {step === 'subcity' && (
                    <>
                        <h2 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700 }}>Select Area</h2>
                        <p style={{ margin: '0 0 20px', color: hint, fontSize: 14 }}>Choose your subcity in Addis Ababa</p>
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
                                <div style={{ fontWeight: 600 }}>{sc.nameEn}</div>
                                <div style={{ fontSize: 13, opacity: 0.75, marginTop: 2 }}>{sc.nameAm}</div>
                            </div>
                        ))}
                    </>
                )}

                {/* ── Step: Service ── */}
                {step === 'service' && (
                    <>
                        <h2 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700 }}>Select Service</h2>
                        <p style={{ margin: '0 0 20px', color: hint, fontSize: 14 }}>{selectedSubcity}</p>
                        {loadingServices && <p style={{ color: hint }}>Loading services...</p>}
                        {error && <p style={{ color: '#e53935', fontSize: 13 }}>{error}</p>}
                        {!loadingServices && services.length === 0 && !error && (
                            <p style={{ color: hint, textAlign: 'center', paddingTop: 24 }}>No services available in this area.</p>
                        )}
                        {services.map(svc => (
                            <div
                                key={svc._id}
                                style={card()}
                                onClick={() => {
                                    twa?.HapticFeedback.selectionChanged();
                                    setSelectedService(svc);
                                    setStep('datetime');
                                }}
                            >
                                <div style={{ fontWeight: 600 }}>{svc.name}</div>
                                {svc.woreda && <div style={{ fontSize: 13, color: hint, marginTop: 2 }}>Woreda {svc.woreda}</div>}
                            </div>
                        ))}
                        {!twa && (
                            <button
                                style={{ background: 'none', border: 'none', color: btnColor, cursor: 'pointer', fontSize: 14, padding: '12px 0' }}
                                onClick={() => setStep('subcity')}
                            >
                                ← Change area
                            </button>
                        )}
                    </>
                )}

                {/* ── Step: Date & Time ── */}
                {step === 'datetime' && (
                    <>
                        <h2 style={{ margin: '0 0 20px', fontSize: 20, fontWeight: 700 }}>Choose Date & Time</h2>

                        {/* Date strip */}
                        <p style={{ margin: '0 0 10px', fontWeight: 600, fontSize: 14 }}>Date</p>
                        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8, marginBottom: 20, scrollbarWidth: 'none' }}>
                            {availableDates.map((d, i) => {
                                const isSelected = selectedDate?.day === d.day && selectedDate?.month === d.month;
                                const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][ethiopianToGregorian(d).getDay()];
                                return (
                                    <div
                                        key={i}
                                        onClick={() => {
                                            twa?.HapticFeedback.selectionChanged();
                                            setSelectedDate(d);
                                        }}
                                        style={{
                                            flexShrink: 0, width: 60, padding: '10px 0',
                                            borderRadius: 12, textAlign: 'center', cursor: 'pointer',
                                            backgroundColor: isSelected ? btnColor : secondaryBg,
                                            color: isSelected ? btnText : text,
                                            transition: 'background-color 0.15s',
                                        }}
                                    >
                                        <div style={{ fontSize: 11, opacity: 0.75 }}>{dayName}</div>
                                        <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.2, marginTop: 2 }}>{d.day}</div>
                                        <div style={{ fontSize: 10, opacity: 0.75, marginTop: 2 }}>{getEthiopianMonthName(d.month, 'en').slice(0, 3)}</div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Time grid */}
                        <p style={{ margin: '0 0 10px', fontWeight: 600, fontSize: 14 }}>Time</p>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 20 }}>
                            {timeSlots.map(slot => (
                                <div
                                    key={slot.standardTime}
                                    onClick={() => {
                                        twa?.HapticFeedback.selectionChanged();
                                        setSelectedTime(slot.standardTime);
                                    }}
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
                                Continue
                            </button>
                        )}
                    </>
                )}

                {/* ── Step: Confirm ── */}
                {step === 'confirm' && selectedService && selectedDate && selectedTime && (
                    <>
                        <h2 style={{ margin: '0 0 20px', fontSize: 20, fontWeight: 700 }}>Confirm Booking</h2>

                        <div style={{ ...card(), cursor: 'default', padding: '20px', marginBottom: 0 }}>
                            {[
                                { label: 'Service',  value: selectedService.name },
                                { label: 'Location', value: [selectedSubcity, selectedService.woreda && `Woreda ${selectedService.woreda}`].filter(Boolean).join(', ') },
                                { label: 'Date',     value: `${getEthiopianMonthName(selectedDate.month, 'en')} ${selectedDate.day}, ${selectedDate.year}` },
                                { label: 'Time',     value: selectedTime },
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
                            <button
                                style={fallbackBtnStyle(booking)}
                                disabled={booking}
                                onClick={handleBook}
                            >
                                {booking ? 'Booking...' : 'Confirm Booking'}
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
