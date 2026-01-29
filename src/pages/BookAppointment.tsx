import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axiosInstance from '../api/axios';
import axios from 'axios';
import Layout from '../components/Layout';
import Calendar from '../components/Calendar';
import { useTranslation } from 'react-i18next';
import {
    generateEthiopianTimeSlots,
    formatEthiopianTimeWithPeriod
} from '../utils/ethiopianTime';

interface Service { 
    _id: string; 
    name: string; 
    subCity?: string; 
    subcity?: string;
    woreda?: string; 
    providerName?: string; 
    slotInterval?: number; // in minutes
    bookingFee?: number;
    deskCount?: number;
    availableDays?: number[];
    startTime?: string;
    endTime?: string;
}

export default function BookAppointment() {
    const { t, i18n } = useTranslation();
    const noShowFee = Number(import.meta.env.VITE_NO_SHOW_FEE || 25);
    const defaultBookingFee = Number(import.meta.env.VITE_BOOKING_FEE || 15);
    const [services, setServices] = useState<Service[]>([]);
    const [selectedProvider, setSelectedProvider] = useState('');
    const [selectedSubcity, setSelectedSubcity] = useState('');
    const [selectedWoreda, setSelectedWoreda] = useState('');
    const [serviceId, setServiceId] = useState('');
    const [date, setDate] = useState('');
    const [selectedTime, setSelectedTime] = useState('');
    const [bookedSlotsByDate, setBookedSlotsByDate] = useState<Record<string, Record<string, number>>>({});
    const [error, setError] = useState('');
    const [userDebt, setUserDebt] = useState(0);
    const [step, setStep] = useState(1);

    const alertRef = useRef<HTMLDivElement | null>(null);
    const getSubcity = (service: Service) => service.subCity || service.subcity || '';

    // Derived state using useMemo to avoid cascading renders
    const subcities = useMemo(() => {
        const uniqueSubcities = Array.from(new Set(services.map(getSubcity).filter(Boolean))) as string[];
        return uniqueSubcities.sort();
    }, [services]);

    const woredas = useMemo(() => {
        let filtered = services;
        if (selectedSubcity) {
            filtered = filtered.filter(s => getSubcity(s) === selectedSubcity);
        }
        const uniqueWoredas = Array.from(new Set(filtered.map(s => s.woreda).filter(Boolean))) as string[];
        return uniqueWoredas.sort();
    }, [services, selectedSubcity]);

    const providers = useMemo(() => {
        let filtered = services;
        if (selectedSubcity) {
            filtered = filtered.filter(s => getSubcity(s) === selectedSubcity);
        }
        if (selectedWoreda) {
            filtered = filtered.filter(s => s.woreda === selectedWoreda);
        }
        const uniqueProviders = Array.from(new Set(filtered.map(s => s.providerName).filter(Boolean))) as string[];
        return uniqueProviders.sort();
    }, [services, selectedSubcity, selectedWoreda]);

    const filteredServices = useMemo(() => {
        let filtered = services;
        if (selectedProvider) {
            filtered = filtered.filter(s => s.providerName === selectedProvider);
        }
        if (selectedSubcity) {
            filtered = filtered.filter(s => getSubcity(s) === selectedSubcity);
        }
        if (selectedWoreda) {
            filtered = filtered.filter(s => s.woreda === selectedWoreda);
        }
        return filtered;
    }, [selectedProvider, selectedSubcity, selectedWoreda, services]);

    const selectedService = useMemo(() => {
        if (!serviceId || services.length === 0) return null;
        return services.find(s => s._id === serviceId) || null;
    }, [serviceId, services]);

    const nextStep = () => {
        setError('');
        setStep(prev => Math.min(prev + 1, 3));
    };

    const prevStep = () => {
        setError('');
        setStep(prev => Math.max(prev - 1, 1));
    };

    const handleSubcityChange = (value: string) => {
        setSelectedSubcity(value);
        setSelectedWoreda('');
        setSelectedProvider('');
        setServiceId('');
        setSelectedTime('');
    };

    const handleWoredaChange = (value: string) => {
        setSelectedWoreda(value);
        setSelectedProvider('');
        setServiceId('');
        setSelectedTime('');
    };

    const handleProviderChange = (value: string) => {
        setSelectedProvider(value);
        setServiceId('');
        setSelectedTime('');
    };

    const handleServiceChange = (id: string) => {
        setServiceId(id);
        setSelectedTime('');
    };

    useEffect(() => {
        axiosInstance.get('/services')
            .then(res => {
                const data: Service[] = Array.isArray(res.data)
                    ? res.data
                    : (Array.isArray(res.data?.items) ? res.data.items : []);
                setServices(data);
            })
            .catch(err => {
                console.error(err);
                setError(t('bookAppointment.loadServicesError'));
            });

        // Load user debt
        axiosInstance.get('/wallet/debt')
            .then(res => {
                setUserDebt(res.data?.walletDebt || 0);
            })
            .catch(err => {
                console.error('Failed to load debt:', err);
            });
    }, [t]);

    // Restore draft from localStorage once on mount
    useEffect(() => {
        const draftRaw = localStorage.getItem('bookingDraft');
        if (!draftRaw) return;
        try {
            const draft = JSON.parse(draftRaw);
            // Batch state updates together to avoid cascading renders
            queueMicrotask(() => {
                setSelectedSubcity(draft.selectedSubcity || '');
                setSelectedWoreda(draft.selectedWoreda || '');
                setSelectedProvider(draft.selectedProvider || '');
                setServiceId(draft.serviceId || '');
                setDate(draft.date || '');
                setSelectedTime(draft.selectedTime || '');
                const restoredStep = draft.date ? 3 : draft.serviceId ? 2 : 1;
                setStep(restoredStep);
            });
        } catch (err) {
            console.error('Failed to restore booking draft', err);
        }
    }, []); // Empty deps - only run once on mount

    // Load booked slots when service changes
    useEffect(() => {
        if (!serviceId) {
            queueMicrotask(() => setBookedSlotsByDate({}));
            return;
        }

        axiosInstance.get(`/appointments/availability?serviceId=${serviceId}`)
            .then(res => {
                const appointments = res.data;
                const booked: Record<string, Record<string, number>> = {};
                appointments.forEach((app: { appointmentDate: string }) => {
                    const datePart = app.appointmentDate.split('T')[0];
                    const timePart = app.appointmentDate.includes('T')
                        ? app.appointmentDate.split('T')[1].substring(0, 5)
                        : new Date(app.appointmentDate).toTimeString().substring(0, 5);

                    if (!booked[datePart]) booked[datePart] = {};
                    booked[datePart][timePart] = (booked[datePart][timePart] || 0) + 1;
                });
                setBookedSlotsByDate(booked);
            })
            .catch(err => console.error('Failed to fetch booked slots', err));
    }, [serviceId]);

    const generateTimeSlots = useCallback(() => {
        const interval = selectedService?.slotInterval || 30; // default 30 mins
        const bookedForDate = bookedSlotsByDate[date] || {};
        const capacity = selectedService?.deskCount || 1;
        const slots: Array<{
            standardTime: string;
            ethiopianTime: string;
            ethiopianHour: number;
            ethiopianMinute: number;
            period: 'day' | 'night';
        }> = [];

        const startTime = selectedService?.startTime || '08:00';
        const endTime = selectedService?.endTime || '17:00';
        const [startHour, startMinute] = startTime.split(':').map(Number);
        const [endHour, endMinute] = endTime.split(':').map(Number);

        if (!Number.isFinite(startHour) || !Number.isFinite(startMinute) || !Number.isFinite(endHour) || !Number.isFinite(endMinute)) {
            return slots;
        }

        const now = new Date();
        const dateObj = new Date(date);
        const [todayY, todayM, todayD] = [now.getFullYear(), now.getMonth(), now.getDate()];
        const isToday = dateObj.getFullYear() === todayY &&
                        dateObj.getMonth() === todayM &&
                        dateObj.getDate() === todayD;

        // Generate all time slots with Ethiopian time
        const allSlots = generateEthiopianTimeSlots(startHour, startMinute, endHour, endMinute, interval);

        // Filter available slots
        const nowMinutes = isToday ? (now.getHours() * 60 + now.getMinutes()) : -1;

        for (const slot of allSlots) {
            const [slotHour, slotMinute] = slot.standardTime.split(':').map(Number);
            const slotMinutes = slotHour * 60 + slotMinute;

            const isPastSlot = isToday && slotMinutes < nowMinutes;
            const bookedCount = bookedForDate[slot.standardTime] || 0;

            if (bookedCount < capacity && !isPastSlot) {
                slots.push(slot);
            }
        }

        return slots;
    }, [selectedService, bookedSlotsByDate, date]);

    // Validate the selected time when date/bookings/service changes
    useEffect(() => {
        if (!date || step !== 3) return;

        const available = generateTimeSlots();
        const unavailableMsg = t('bookAppointment.selectedTimeUnavailable');

        if (selectedTime && !available.some(slot => slot.standardTime === selectedTime)) {
            if (error !== unavailableMsg) {
                queueMicrotask(() => {
                    setSelectedTime('');
                    setError(unavailableMsg);
                });
            }
        } else if (!selectedTime && error === unavailableMsg) {
            queueMicrotask(() => setError(''));
        }
    }, [date, bookedSlotsByDate, selectedService, selectedTime, step, t, error, generateTimeSlots]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!selectedProvider || !selectedSubcity || !selectedWoreda || !serviceId) {
            setError(t('bookAppointment.requiredFields'));
            alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }

        if (!date) {
            setError(t('bookAppointment.selectDateError'));
            alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }
        if (!selectedTime) {
            setError(t('bookAppointment.selectTimeError'));
            alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }

        try {
            const appointmentDate = `${date}T${selectedTime}:00.000Z`;

            // Initialize Chapa payment
            const response = await axiosInstance.post('/payments/initialize-payment', {
                serviceId,
                appointmentDate,
                providerName: selectedProvider,
                subCity: selectedSubcity,
                woreda: selectedWoreda,
                slotInterval: selectedService?.slotInterval || 30
            });

            const data = response.data;

            // Save payment ID to check status later
            localStorage.setItem('pendingPaymentId', data.paymentId);
            localStorage.removeItem('bookingDraft');

            // Redirect to Chapa checkout
            window.location.href = data.chapaCheckoutUrl;

        } catch (err: unknown) {
            console.error('Booking error:', err);
            let message = t('bookAppointment.bookError');

            if (axios.isAxiosError(err)) {
                // Extract error message from response
                if (err.response?.data?.message) {
                    message = err.response.data.message;
                } else if (err.response?.data?.error) {
                    message = err.response.data.error;
                } else if (err.message) {
                    message = err.message;
                }
            } else if (err instanceof Error) {
                message = err.message;
            } else if (typeof err === 'string') {
                message = err;
            }

            setError(message);
            alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });

            // Check if slot is already booked - refresh availability
            if (message.toLowerCase().includes('slot is already booked') && serviceId) {
                axiosInstance.get(`/appointments/availability?serviceId=${serviceId}`)
                    .then(res => {
                        const appointments = res.data;
                        const booked: Record<string, Record<string, number>> = {};
                        appointments.forEach((app: { appointmentDate: string }) => {
                            const datePart = app.appointmentDate.split('T')[0];
                            const timePart = app.appointmentDate.includes('T')
                                ? app.appointmentDate.split('T')[1].substring(0, 5)
                                : new Date(app.appointmentDate).toTimeString().substring(0, 5);
                            if (!booked[datePart]) booked[datePart] = {};
                            booked[datePart][timePart] = (booked[datePart][timePart] || 0) + 1;
                        });
                        setBookedSlotsByDate(booked);
                    });
            }
        }
    };


    return (
        <Layout>
            <div className="max-w-3xl mx-auto bg-white p-10 rounded-2xl shadow-xl border border-gray-100 mt-10 mb-10 transition-all">
                <div className="text-center mb-10">
                    <h2 className="text-3xl font-extrabold text-gray-900">{t('bookAppointment.title')}</h2>
                    <p className="text-gray-500 mt-2">{t('bookAppointment.subtitle')}</p>
                </div>
                
                {/* Stepper Header */}
                <div className="flex items-center justify-between mb-8 md:mb-10 max-w-md mx-auto px-2">
                    {[1, 2, 3].map((s) => (
                        <div key={s} className="flex items-center flex-1 last:flex-none">
                            <div className={`w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center font-bold text-base md:text-lg shadow-sm transition-all ${step >= s ? 'bg-blue-600 text-white shadow-blue-200' : 'bg-gray-100 text-gray-400'}`}>
                                {s}
                            </div>
                            {s < 3 && <div className={`flex-1 h-1 mx-2 md:mx-4 rounded-full transition-all ${step > s ? 'bg-blue-600' : 'bg-gray-100'}`}></div>}
                        </div>
                    ))}
                </div>

                <div className="mb-8 text-center">
                    <span className="bg-blue-50 text-blue-700 px-4 py-1.5 rounded-full text-sm font-bold tracking-wide uppercase">
                        {step === 1 && t('bookAppointment.stepLabels.locationProvider')}
                        {step === 2 && t('bookAppointment.stepLabels.selectService')}
                        {step === 3 && t('bookAppointment.stepLabels.dateTime')}
                    </span>
                </div>

                {error && (
                    <div ref={alertRef} className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl relative mb-6 text-sm font-medium" role="alert">
                        {error}
                    </div>
                )}

                {userDebt > 0 && step === 3 && (
                    <div className="bg-amber-50 border border-amber-200 text-amber-700 px-4 py-3 rounded-xl mb-6 text-sm font-medium">
                        <div className="flex items-start gap-2">
                            <span className="text-lg">⚠️</span>
                            <div>
                                <div className="font-bold mb-1">{t('bookAppointment.debtWarning.title')}</div>
                                <div>
                                    {t('bookAppointment.debtWarning.message', {
                                        debt: userDebt,
                                        bookingFee: selectedService?.bookingFee ?? defaultBookingFee,
                                        total: userDebt + (selectedService?.bookingFee ?? defaultBookingFee),
                                        currency: t('common.birr')
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {step === 1 && (
                    <div className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('bookAppointment.subcityLabel')}</label>
                            <div className="relative">
                                <select value={selectedSubcity} onChange={e => handleSubcityChange(e.target.value)} className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 pr-10 text-sm font-semibold text-gray-800 shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100">
                                    <option value="">{t('bookAppointment.subcityPlaceholder')}</option>
                                    {subcities.map(sc => (
                                        <option key={sc} value={sc}>{sc}</option>
                                    ))}
                                </select>
                                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                    <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                    </svg>
                                </span>
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className={`text-xs font-bold uppercase tracking-wider ml-1 ${!selectedSubcity ? 'text-gray-300' : 'text-gray-400'}`}>{t('bookAppointment.woredaLabel')}</label>
                            <div className="relative">
                                <select 
                                    value={selectedWoreda} 
                                    onChange={e => handleWoredaChange(e.target.value)} 
                                    disabled={!selectedSubcity}
                                    className={`w-full appearance-none rounded-xl border px-4 py-3 pr-10 text-sm font-semibold shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 ${
                                        !selectedSubcity ? 'border-gray-100 bg-gray-50 text-gray-400 cursor-not-allowed' : 'border-gray-200 bg-white text-gray-800'
                                    }`}
                                >
                                    <option value="">{t('bookAppointment.woredaPlaceholder')}</option>
                                    {woredas.map(w => (
                                        <option key={w} value={w}>{w}</option>
                                    ))}
                                </select>
                                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                    <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                    </svg>
                                </span>
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className={`text-xs font-bold uppercase tracking-wider ml-1 ${!selectedWoreda ? 'text-gray-300' : 'text-gray-400'}`}>{t('bookAppointment.providerLabel')}</label>
                            <div className="relative">
                                <select 
                                    value={selectedProvider} 
                                    onChange={e => handleProviderChange(e.target.value)} 
                                    disabled={!selectedWoreda}
                                    className={`w-full appearance-none rounded-xl border px-4 py-3 pr-10 text-sm font-semibold shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 ${
                                        !selectedWoreda ? 'border-gray-100 bg-gray-50 text-gray-400 cursor-not-allowed' : 'border-gray-200 bg-white text-gray-800'
                                    }`}
                                >
                                    <option value="">{t('bookAppointment.providerPlaceholder')}</option>
                                    {providers.map(p => (
                                        <option key={p} value={p}>{p}</option>
                                    ))}
                                </select>
                                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                    <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                    </svg>
                                </span>
                            </div>
                        </div>
                        <div className="flex justify-end pt-6 border-t border-gray-50 mt-8">
                            <button onClick={nextStep} className="bg-blue-600 text-white px-10 py-4 rounded-xl hover:bg-blue-700 font-bold shadow-lg shadow-blue-200 transition-all active:scale-95">
                                {t('bookAppointment.nextStep')}
                            </button>
                        </div>
                    </div>
                )}

                {step === 2 && (
                    <div className="space-y-6">
                        <div className="space-y-4">
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('bookAppointment.chooseService')}</label>
                            <div className="grid grid-cols-1 gap-4">
                                {filteredServices.length > 0 ? filteredServices.map(s => (
                                    <div 
                                        key={s._id} 
                                        onClick={() => handleServiceChange(s._id)}
                                        className={`p-5 border-2 rounded-2xl cursor-pointer transition-all ${serviceId === s._id ? 'border-blue-600 bg-blue-50/50 shadow-sm' : 'border-gray-50 bg-gray-50/30 hover:border-gray-200'}`}
                                    >
                                        <div className="font-bold text-gray-900 text-lg">{s.name}</div>
                                        <div className="text-sm text-gray-500 mt-1 flex items-center">
                                            <span className="mr-2">📍</span> {s.providerName}
                                        </div>
                                        {s.slotInterval && (
                                            <div className="mt-3 inline-flex items-center text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg">
                                                ⏱ {s.slotInterval} {t('bookAppointment.minutesShort')}
                                            </div>
                                        )}
                                        {s.bookingFee && s.bookingFee > 0 && (
                                            <div className="mt-2 inline-flex items-center text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                                                {t('bookAppointment.feeLabel', { fee: s.bookingFee, currency: t('common.birr') })}
                                            </div>
                                        )}
                                    </div>
                                )) : (
                                    <div className="text-center py-12 bg-gray-50/30 rounded-2xl border-2 border-dashed border-gray-100">
                                        <p className="text-gray-400 font-medium">{t('bookAppointment.noServices')}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="flex justify-between items-center pt-6 border-t border-gray-50 mt-8">
                            <button onClick={prevStep} className="text-gray-400 hover:text-gray-600 font-bold px-6 py-2 transition-colors">
                                &larr; {t('common.back')}
                            </button>
                            <button onClick={nextStep} disabled={!serviceId} className={`px-10 py-4 rounded-xl font-bold shadow-lg transition-all active:scale-95 ${serviceId ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}>
                                {t('bookAppointment.nextStep')}
                            </button>
                        </div>
                    </div>
                )}

                        {step === 3 && (
                    <form onSubmit={handleSubmit} className="space-y-8">
                        {/* Responsive 2-column layout: calendar on left, time slots on right */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Calendar Section */}
                            <div className="space-y-3">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {t('bookAppointment.appointmentDate', 'Select Date')}
                                </label>
                                <Calendar
                                    selectedDate={date}
                                    onDateSelect={setDate}
                                    serviceId={serviceId}
                                    slotInterval={selectedService?.slotInterval || 30}
                                    bookedSlotsByDate={bookedSlotsByDate}
                                    availableDays={selectedService?.availableDays}
                                    startTime={selectedService?.startTime}
                                    endTime={selectedService?.endTime}
                                    deskCount={selectedService?.deskCount}
                                />
                            </div>

                            {/* Time Slots Section */}
                            <div className="space-y-3">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {date ? t('bookAppointment.selectTime', 'Select Time') : t('bookAppointment.selectDateFirst', 'Select a date first')}
                                </label>
                                {date ? (
                                    <div className="bg-gradient-to-br from-white to-emerald-50/30 rounded-2xl p-6 shadow-sm border border-emerald-100/50 min-h-[400px]">
                                        <div className="grid grid-cols-2 gap-3 max-h-[500px] overflow-y-auto pr-2">
                                            {generateTimeSlots().length > 0 ? (
                                                generateTimeSlots().map(slot => (
                                                    <button
                                                        key={slot.standardTime}
                                                        type="button"
                                                        onClick={() => setSelectedTime(slot.standardTime)}
                                                        className={`p-3 rounded-xl text-sm font-bold transition-all ${
                                                            selectedTime === slot.standardTime
                                                                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-200 scale-[1.02]'
                                                                : 'bg-white border-2 border-gray-100 text-gray-700 hover:border-emerald-200 hover:bg-emerald-50/50'
                                                        }`}
                                                    >
                                                        <div className="flex flex-col items-center">
                                                            <span className="text-base">
                                                                {formatEthiopianTimeWithPeriod(
                                                                    slot.ethiopianHour,
                                                                    slot.ethiopianMinute,
                                                                    slot.period,
                                                                    i18n.language
                                                                )}
                                                            </span>
                                                            <span className={`text-xs mt-0.5 ${selectedTime === slot.standardTime ? 'text-emerald-100' : 'text-gray-400'}`}>
                                                                ({slot.standardTime})
                                                            </span>
                                                        </div>
                                                    </button>
                                                ))
                                            ) : (
                                                <div className="col-span-2 flex items-center justify-center py-12 text-gray-400">
                                                    <div className="text-center">
                                                        <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                        <p className="font-medium">{t('bookAppointment.noTimeSlotsAvailable', 'No time slots available')}</p>
                                                        <p className="text-sm mt-1">{t('bookAppointment.tryAnotherDate', 'Please try another date')}</p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="bg-gradient-to-br from-white to-gray-50/30 rounded-2xl p-6 shadow-sm border border-gray-100/50 min-h-[400px] flex items-center justify-center">
                                        <div className="text-center text-gray-400">
                                            <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                            </svg>
                                            <p className="font-medium text-lg">{t('bookAppointment.selectDateToViewTimes', 'Select a date to view available times')}</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 pt-6 border-t border-gray-50 mt-10">
                            <div className="text-xs text-gray-500 max-w-xs">
                                {t('bookAppointment.policyNote', {
                                    bookingFee: selectedService?.bookingFee ?? defaultBookingFee,
                                    noShowFee,
                                    currency: t('common.birr')
                                })}
                            </div>
                            <div className="flex items-center gap-3">
                                <button type="button" onClick={prevStep} className="text-gray-400 hover:text-gray-600 font-bold px-6 py-2 transition-colors">
                                    &larr; {t('common.back')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={!date || !selectedTime}
                                    className={`px-10 py-4 rounded-xl font-bold shadow-lg transition-all active:scale-95 ${date && selectedTime ? 'bg-green-600 text-white hover:bg-green-700 shadow-green-100' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
                                >
                                    {t('bookAppointment.proceedToPayment')}
                                </button>
                            </div>
                        </div>
                    </form>
                )}

            </div>
        </Layout>
    );
}
