import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../api/axios';
import axios from 'axios';
import Layout from '../components/Layout';
import Calendar from '../components/Calendar';
import { useTranslation } from 'react-i18next';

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
    const { t } = useTranslation();
    const noShowFee = Number(import.meta.env.VITE_NO_SHOW_FEE || 25);
    const defaultBookingFee = Number(import.meta.env.VITE_BOOKING_FEE || 15);
    const [services, setServices] = useState<Service[]>([]);
    const [providers, setProviders] = useState<string[]>([]);
    const [subcities, setSubcities] = useState<string[]>([]);
    const [woredas, setWoredas] = useState<string[]>([]);
    const [selectedProvider, setSelectedProvider] = useState('');
    const [selectedSubcity, setSelectedSubcity] = useState('');
    const [selectedWoreda, setSelectedWoreda] = useState('');
    const [filteredServices, setFilteredServices] = useState<Service[]>([]);
    const [serviceId, setServiceId] = useState('');
    const [date, setDate] = useState('');
    const [selectedTime, setSelectedTime] = useState('');
    const [bookedSlotsByDate, setBookedSlotsByDate] = useState<Record<string, Record<string, number>>>({});
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [needsTopUp, setNeedsTopUp] = useState(false);
    const [confirmedTime, setConfirmedTime] = useState<string | null>(null);
    const [confirmedDate, setConfirmedDate] = useState<string | null>(null);

    const [step, setStep] = useState(1);
    const [selectedService, setSelectedService] = useState<Service | null>(null);
    const alertRef = useRef<HTMLDivElement | null>(null);
    const getSubcity = (service: Service) => service.subCity || service.subcity || '';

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
        setSelectedService(null);
        setSelectedTime('');
    };

    const handleWoredaChange = (value: string) => {
        setSelectedWoreda(value);
        setSelectedProvider('');
        setServiceId('');
        setSelectedService(null);
        setSelectedTime('');
    };

    const handleProviderChange = (value: string) => {
        setSelectedProvider(value);
        setServiceId('');
        setSelectedService(null);
        setSelectedTime('');
    };

    const handleServiceChange = (id: string) => {
        setServiceId(id);
        setSelectedService(services.find(s => s._id === id) || null);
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
    }, [t]);

    useEffect(() => {
        const draftRaw = localStorage.getItem('bookingDraft');
        if (!draftRaw) return;
        try {
            const draft = JSON.parse(draftRaw);
            setSelectedSubcity(draft.selectedSubcity || '');
            setSelectedWoreda(draft.selectedWoreda || '');
            setSelectedProvider(draft.selectedProvider || '');
            setServiceId(draft.serviceId || '');
            setDate(draft.date || '');
            setSelectedTime(draft.selectedTime || '');
            const restoredStep = draft.date ? 3 : draft.serviceId ? 2 : 1;
            setStep(restoredStep);
        } catch (err) {
            console.error('Failed to restore booking draft', err);
        }
    }, []);

    useEffect(() => {
        const uniqueSubcities = Array.from(new Set(services.map(getSubcity).filter(Boolean))) as string[];
        setSubcities(uniqueSubcities.sort());
    }, [services]);

    useEffect(() => {
        let filteredWoredas = services;
        if (selectedSubcity) {
            filteredWoredas = filteredWoredas.filter(s => getSubcity(s) === selectedSubcity);
        }
        const uniqueWoredas = Array.from(new Set(filteredWoredas.map(s => s.woreda).filter(Boolean))) as string[];
        setWoredas(uniqueWoredas.sort());
    }, [services, selectedSubcity]);

    useEffect(() => {
        let filteredProviders = services;
        if (selectedSubcity) {
            filteredProviders = filteredProviders.filter(s => getSubcity(s) === selectedSubcity);
        }
        if (selectedWoreda) {
            filteredProviders = filteredProviders.filter(s => s.woreda === selectedWoreda);
        }
        const uniqueProviders = Array.from(new Set(filteredProviders.map(s => s.providerName).filter(Boolean))) as string[];
        setProviders(uniqueProviders.sort());
    }, [services, selectedSubcity, selectedWoreda]);

    useEffect(() => {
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

        setFilteredServices(filtered);
    }, [selectedProvider, selectedSubcity, selectedWoreda, services]);

    useEffect(() => {
        if (serviceId) { 
            axiosInstance.get(`/appointments/availability?serviceId=${serviceId}`)
                .then(res => {
                    const appointments = res.data;
                    const booked: Record<string, Record<string, number>> = {};
                    appointments.forEach((app: { appointmentDate: string }) => {
                        // Support both ISO string and date-only formats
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
        } else {
            setBookedSlotsByDate({});
        }
    }, [serviceId]);

    useEffect(() => {
        if (serviceId && services.length > 0) {
            const s = services.find(serv => serv._id === serviceId) || null;
            setSelectedService(s);
        }
    }, [serviceId, services]);

    const generateTimeSlots = () => {
        const interval = selectedService?.slotInterval || 30; // default 30 mins
        const bookedForDate = bookedSlotsByDate[date] || {};
        const capacity = selectedService?.deskCount || 1;
        const slots: string[] = [];
        const startTime = selectedService?.startTime || '08:00';
        const endTime = selectedService?.endTime || '17:00';
        const [startHour, startMinute] = startTime.split(':').map(Number);
        const [endHour, endMinute] = endTime.split(':').map(Number);
        if (!Number.isFinite(startHour) || !Number.isFinite(startMinute) || !Number.isFinite(endHour) || !Number.isFinite(endMinute)) {
            return slots;
        }
        const startMinutes = startHour * 60 + startMinute;
        const endMinutes = endHour * 60 + endMinute;
        if (endMinutes <= startMinutes) {
            return slots;
        }

        const now = new Date();
        const dateObj = new Date(date);
        const [todayY, todayM, todayD] = [now.getFullYear(), now.getMonth(), now.getDate()];
        const isToday = dateObj.getFullYear() === todayY && 
                        dateObj.getMonth() === todayM && 
                        dateObj.getDate() === todayD;

        let currentMinutes = startMinutes;
        while (currentMinutes <= endMinutes) {
            const hours = String(Math.floor(currentMinutes / 60)).padStart(2, '0');
            const minutes = String(currentMinutes % 60).padStart(2, '0');
            const time = `${hours}:${minutes}`;
            
            let isPastSlot = false;
            if (isToday) {
                const nowMinutes = now.getHours() * 60 + now.getMinutes();
                isPastSlot = currentMinutes < nowMinutes;
            }

            const bookedCount = bookedForDate[time] || 0;
            if (bookedCount < capacity && !isPastSlot) {
                slots.push(time);
            }
            currentMinutes += interval;
        }
        return slots;
    };

    useEffect(() => {
        if (!date) return;
        if (step !== 3) return;
        const available = generateTimeSlots();
        if (selectedTime && !available.includes(selectedTime)) {
            setSelectedTime('');
            setError(t('bookAppointment.selectedTimeUnavailable'));
        } else if (!selectedTime && error === t('bookAppointment.selectedTimeUnavailable')) {
            setError('');
        }
    }, [date, bookedSlotsByDate, selectedService, selectedTime, step, t, error]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setNeedsTopUp(false);
        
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
            const appointmentDate = `${date}T${selectedTime}:00`;
            await axiosInstance.post('/appointments', { 
                serviceId, 
                appointmentDate,
                providerName: selectedProvider,
                subCity: selectedSubcity,
                woreda: selectedWoreda,
                slotInterval: selectedService?.slotInterval || 30
            });
            setSuccess('Appointment booked successfully!');
            setConfirmedTime(selectedTime);
            setConfirmedDate(date);
            setStep(4); // Success step
            localStorage.removeItem('bookingDraft');
            
            // Refresh booked slots after successful booking
            if (serviceId) {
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
        } catch (err: unknown) {
            console.error(err);
            let message = t('bookAppointment.bookError');
            if (axios.isAxiosError(err) && err.response?.data?.message) {
                message = err.response.data.message;
            }
            setError(message);
            alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            const lower = message.toLowerCase();
            if (lower.includes('insufficient wallet balance') || lower.includes('minimum wallet balance')) {
                setNeedsTopUp(true);
                const draft = {
                    selectedSubcity,
                    selectedWoreda,
                    selectedProvider,
                    serviceId,
                    date,
                    selectedTime,
                    step
                };
                localStorage.setItem('bookingDraft', JSON.stringify(draft));
            }
            if (message.toLowerCase().includes('slot is already booked') && serviceId) {
                axiosInstance.get(`/appointments/availability?serviceId=${serviceId}`)
                    .then(res => {
                        const appointments = res.data;
                        const booked: Record<string, Record<string, number>> = {};
                        appointments.forEach((app: any) => {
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
                        {needsTopUp && (
                            <div className="mt-3 flex flex-wrap gap-3">
                                <Link to="/wallet?return=booking" className="text-blue-700 underline font-semibold">{t('bookAppointment.topUpWallet')}</Link>
                                <button
                                    type="button"
                                    onClick={() => {
                                        localStorage.removeItem('bookingDraft');
                                        setStep(1);
                                        setSelectedSubcity('');
                                        setSelectedWoreda('');
                                        setSelectedProvider('');
                                        setServiceId('');
                                        setSelectedService(null);
                                        setDate('');
                                        setSelectedTime('');
                                        setNeedsTopUp(false);
                                        setError('');
                                    }}
                                    className="text-gray-600 underline font-semibold"
                                >
                                    {t('bookAppointment.cancelBooking')}
                                </button>
                            </div>
                        )}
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
                        <div className="space-y-4">
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('bookAppointment.appointmentDate')}</label>
                            <div className="bg-gray-50/50 p-4 rounded-2xl border-2 border-gray-50">
                                <Calendar 
                                    selectedDate={date} 
                                    onDateSelect={setDate} 
                                    serviceId={serviceId}
                                    slotInterval={selectedService?.slotInterval || 30}
                                    bookedSlotsByDate={bookedSlotsByDate}
                                    availableDays={selectedService?.availableDays}
                                    startTime={selectedService?.startTime}
                                    endTime={selectedService?.endTime}
                                />
                            </div>
                        </div>
                        {date && (
                            <div className="space-y-4 animate-in fade-in slide-in-from-top-4 duration-500">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    {t('bookAppointment.availableTimesFor', { date: (() => {
                                        const [y, m, d] = date.split('-').map(Number);
                                        return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
                                    })() })}
                                </label>
                                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                                    {generateTimeSlots().map(slot => (
                                        <button
                                            key={slot}
                                            type="button"
                                            onClick={() => setSelectedTime(slot)}
                                            className={`p-3 rounded-xl text-sm font-bold transition-all ${
                                                selectedTime === slot 
                                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-200 scale-105' 
                                                    : 'bg-white border-2 border-gray-50 text-gray-600 hover:border-blue-200'
                                            }`}
                                        >
                                            {slot}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 pt-6 border-t border-gray-50 mt-10">
                            <div className="text-xs text-gray-500 max-w-xs">
                                {t('bookAppointment.policyNote', {
                                    bookingFee: selectedService?.bookingFee ?? defaultBookingFee,
                                    noShowFee,
                                    currency: t('common.birr')
                                })}
                            </div>
                            <button type="button" onClick={prevStep} className="text-gray-400 hover:text-gray-600 font-bold px-6 py-2 transition-colors">
                                &larr; {t('common.back')}
                            </button>
                            <button 
                                type="submit" 
                                disabled={!date || !selectedTime} 
                                className={`px-10 py-4 rounded-xl font-bold shadow-lg transition-all active:scale-95 ${date && selectedTime ? 'bg-green-600 text-white hover:bg-green-700 shadow-green-100' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
                            >
                                {t('bookAppointment.confirmBooking')}
                            </button>
                        </div>
                    </form>
                )}

                {step === 4 && (
                    <div className="text-center py-10">
                        <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                        <h3 className="text-2xl font-bold text-gray-800 mb-2">{t('bookAppointment.successTitle')}</h3>
                        <p className="text-gray-600 mb-8">{success}</p>
                        <div className="bg-gray-50 p-6 rounded-lg mb-8 text-left">
                            <div className="grid grid-cols-2 gap-y-2">
                                <div className="text-gray-500">{t('bookAppointment.summary.service')}</div>
                                <div className="font-semibold">{selectedService?.name}</div>
                                <div className="text-gray-500">{t('bookAppointment.summary.provider')}</div>
                                <div className="font-semibold">{selectedService?.providerName}</div>
                                <div className="text-gray-500">{t('bookAppointment.summary.location')}</div>
                                <div className="font-semibold">{selectedService ? getSubcity(selectedService) : ''}, {selectedService?.woreda}</div>
                                <div className="text-gray-500">{t('bookAppointment.summary.date')}</div>
                                <div className="font-semibold">{confirmedDate ? (() => {
                                    const [y, m, d] = confirmedDate.split('-').map(Number);
                                    return new Date(y, m - 1, d).toLocaleDateString();
                                })() : t('common.dash')}</div>
                                <div className="text-gray-500">{t('bookAppointment.summary.time')}</div>
                                <div className="font-semibold">{confirmedTime || t('common.dash')}</div>
                            </div>
                        </div>
                        <button 
                            onClick={() => {
                                setStep(1);
                                setServiceId('');
                                setSelectedService(null);
                                setDate('');
                                setSuccess('');
                                setSelectedTime('');
                                setConfirmedTime(null);
                                setConfirmedDate(null);
                            }}
                            className="bg-blue-600 text-white px-8 py-3 rounded-lg hover:bg-blue-700 font-bold shadow-md transition"
                        >
                            {t('bookAppointment.bookAnother')}
                        </button>
                    </div>
                )}
            </div>
        </Layout>
    );
}
