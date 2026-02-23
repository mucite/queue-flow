import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axiosInstance from '../../api/axios';
import axios from 'axios';
import Layout from '../../components/layout/Layout';
import Calendar from '../../components/ui/Calendar';
import { useTranslation } from 'react-i18next';
import { useServices } from '../../hooks/useQueries';
import {
    generateEthiopianTimeSlots,
    formatEthiopianTimeWithPeriod,
    createEthiopianDateTime,
    getCurrentEthiopianTime,
    formatTo12Hour
} from '../../utils/ethiopian';
import { ADDIS_ABABA_SUBCITIES } from '../../data/subcities';
import { Turnstile } from '@marsidev/react-turnstile';

const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
const isTurnstileEnabled = Boolean(turnstileSiteKey);
import OTPVerificationModal from '../../components/modals/OTPVerificationModal';

interface BreakPeriod {
    startTime: string;
    endTime: string;
    type: 'lunch' | 'coffee' | 'meeting' | 'custom';
    label?: string;
    daysOfWeek?: number[]; // 0=Sunday, 1=Monday, ..., 6=Saturday
}

interface Service {
    _id: string;
    name: string;
    subCity?: string;
    subcity?: string;
    woreda?: string;
    providerName?: string;
    branch?: string;
    category?: string;
    slotInterval?: number; // in minutes
    bookingFee?: number;
    deskCount?: number;
    availableDays?: number[];
    startTime?: string;
    endTime?: string;
    breakPeriods?: BreakPeriod[];
}

interface ServiceCategory {
    _id: string;
    services: Service[];
    count: number;
}

// Category metadata for UI display
const CATEGORY_INFO: Record<string, { icon: string; label: string; labelAm: string }> = {
    'PASSPORT_IMMIGRATION': { icon: '📘', label: 'Passport & Immigration', labelAm: 'ፓስፖርት እና ኢሚግሬሽን' },
    'TRANSPORT_VEHICLES': { icon: '🚗', label: 'Transport & Vehicles', labelAm: 'መጓጓዣ እና ተሽከርካሪዎች' },
    'CIVIL_REGISTRATION': { icon: '📋', label: 'Birth & Legal Documents', labelAm: 'የልደት እና ሕጋዊ ሰነዶች' },
    'TAX_REVENUE': { icon: '💼', label: 'Tax & Revenue', labelAm: 'ግብር እና ገቢ' },
    'MAJOR_HOSPITALS': { icon: '🏥', label: 'Major Hospitals', labelAm: 'ዋና ሆስፒታሎች' },
    'BUSINESS_TRADE': { icon: '💰', label: 'Business & Trade', labelAm: 'ንግድ እና ንግድ' },
    'BANKING_FINANCE': { icon: '🏦', label: 'Banking & Finance', labelAm: 'የባንክ እና የፋይናንስ' },
    'EMBASSY_CONSULAR': { icon: '🌍', label: 'Embassy Services', labelAm: 'የኤምባሲ አገልግሎቶች' },
    'LEGAL_NOTARY': { icon: '⚖️', label: 'Legal & Notary', labelAm: 'ሕግ እና ኖታሪ' },
    'LAND_PROPERTY': { icon: '🏘️', label: 'Land & Property', labelAm: 'መሬት እና ንብረት' },
    'BEAUTY_SALON': { icon: '💇', label: 'Hair Salons & Barbers', labelAm: 'የፀጉር ሳሎን እና ፀጉር ስራ' },
    'OTHER': { icon: '📦', label: 'Other Services', labelAm: 'ሌሎች አገልግሎቶች' }
};

export default function BookAppointment() {
    const { t, i18n } = useTranslation();
    const noShowFee = Number(import.meta.env.VITE_NO_SHOW_FEE || 25);
    const defaultBookingFee = Number(import.meta.env.VITE_BOOKING_FEE || 15);

    // Use TanStack Query for services (cached & deduplicated)
    const { data: services = [], error: servicesError } = useServices();

    const [selectedSubcity, setSelectedSubcity] = useState('');
    const [selectedWoreda, setSelectedWoreda] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');
    const [serviceId, setServiceId] = useState('');
    const [date, setDate] = useState('');
    const [selectedTime, setSelectedTime] = useState('');
    const [travelTime, setTravelTime] = useState(60); // Default: 60 minutes (1 hour) - typical for Addis Ababa subcity/woreda travel
    const [bookedSlotsByDate, setBookedSlotsByDate] = useState<Record<string, Record<string, number>>>({});
    const [error, setError] = useState('');
    const [userDebt, setUserDebt] = useState(0);
    const [step, setStep] = useState(1);
    const [groupedServices, setGroupedServices] = useState<ServiceCategory[]>([]);
    const [turnstileToken, setTurnstileToken] = useState<string>('');
    const [showOTPModal, setShowOTPModal] = useState(false);
    const [userPhone, setUserPhone] = useState('');
    const [phoneVerified, setPhoneVerified] = useState(false);
    const [showTurnstile, setShowTurnstile] = useState(false);

    const alertRef = useRef<HTMLDivElement | null>(null);
    const getSubcity = (service: Service) => service.subCity || service.subcity || '';

    // Helper function to translate subcity names based on the current language
    const translateSubcity = (subcityEnglish: string): string => {
        if (i18n.language !== 'am') return subcityEnglish; // Return English if not Amharic

        const subcity = ADDIS_ABABA_SUBCITIES.find(
            sc => sc.nameEn.toLowerCase() === subcityEnglish.toLowerCase()
        );
        return subcity ? subcity.nameAm : subcityEnglish;
    };

    // Derived state using useMemo to avoid cascading renders
    const subcities = useMemo(() => {
        const uniqueSubcities = Array.from(new Set(services.map(getSubcity).filter(Boolean))) as string[];
        return uniqueSubcities.sort();
    }, [services]);

    const woredas = useMemo(() => {
        let filtered = services;
        if (selectedSubcity) {
            filtered = filtered.filter((s: Service) => getSubcity(s) === selectedSubcity);
        }
        const uniqueWoredas = Array.from(new Set(filtered.map((s: Service) => s.woreda).filter(Boolean))) as string[];
        return uniqueWoredas.sort();
    }, [services, selectedSubcity]);

    const selectedService = useMemo(() => {
        if (!serviceId || services.length === 0) return null;
        return services.find((s: Service) => s._id === serviceId) || null;
    }, [serviceId, services]);

    const nextStep = () => {
        setError('');

        // Validate step 1: Location only
        if (step === 1) {
            if (!selectedSubcity) {
                setError(t('bookAppointment.selectSubcityError', 'Please select a subcity'));
                alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            if (!selectedWoreda) {
                setError(t('bookAppointment.selectWoredaError', 'Please select a woreda'));
                alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            // Fetch grouped services when moving to step 2
            fetchGroupedServices();
        }

        // Validate step 2: Service
        if (step === 2) {
            if (!serviceId) {
                setError(t('bookAppointment.selectServiceError', 'Please select a service'));
                alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
        }

        setStep(prev => Math.min(prev + 1, 3));
    };

    const prevStep = () => {
        setError('');
        setStep(prev => Math.max(prev - 1, 1));
        // Reset Turnstile when going back
        setShowTurnstile(false);
        setTurnstileToken('');
    };

    const handleSubcityChange = (value: string) => {
        setSelectedSubcity(value);
        setSelectedWoreda('');
        setSelectedCategory('');
        setServiceId('');
        setSelectedTime('');
        setGroupedServices([]);
    };

    const handleWoredaChange = (value: string) => {
        setSelectedWoreda(value);
        setSelectedCategory('');
        setServiceId('');
        setSelectedTime('');
        setGroupedServices([]);
    };

    const handleCategoryChange = (category: string) => {
        setSelectedCategory(selectedCategory === category ? '' : category);
        setServiceId('');
        setSelectedTime('');
    };

    const handleServiceChange = (id: string) => {
        setServiceId(id);
        setSelectedTime('');
        setShowTurnstile(false);
        setTurnstileToken('');
    };

    // Fetch grouped services by category
    const fetchGroupedServices = useCallback(async () => {
        if (!selectedSubcity || !selectedWoreda) return;

        try {
            const response = await axiosInstance.get('/services', {
                params: {
                    subCity: selectedSubcity,
                    woreda: selectedWoreda,
                    groupByCategory: true,
                    onlyActive: true
                }
            });

            if (response.data.groupedByCategory) {
                setGroupedServices(response.data.categories || []);
            }
        } catch (err) {
            console.error('Failed to fetch grouped services:', err);
            queueMicrotask(() => setError(t('bookAppointment.loadServicesError')));
        }
    }, [selectedSubcity, selectedWoreda, t]);

    // Fetch wallet debt (services now via TanStack Query)
    useEffect(() => {
        axiosInstance.get('/wallet/debt')
            .then(res => setUserDebt(res.data?.walletDebt || 0))
            .catch(err => console.error('Failed to load debt:', err));
    }, []);

    // Fetch user profile to check phone verification status
    useEffect(() => {
        axiosInstance.get('/users/me')
            .then(res => {
                setUserPhone(res.data?.phone || '');
                setPhoneVerified(res.data?.phoneVerified || false);
            })
            .catch(err => console.error('Failed to load user profile:', err));
    }, []);

    // Handle services loading error
    useEffect(() => {
        if (servicesError) {
            queueMicrotask(() => setError(t('bookAppointment.loadServicesError')));
        }
    }, [servicesError, t]);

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
                setSelectedCategory(draft.selectedCategory || '');
                setServiceId(draft.serviceId || '');
                setDate(draft.date || '');
                setSelectedTime(draft.selectedTime || '');
                const restoredStep = draft.date ? 3 : draft.serviceId ? 2 : 1;
                setStep(restoredStep);
                // Re-fetch grouped services if we're on step 2 or 3
                if (restoredStep >= 2 && draft.selectedSubcity && draft.selectedWoreda) {
                    fetchGroupedServices();
                }
            });
        } catch (err) {
            console.error('Failed to restore booking draft', err);
        }
    }, [fetchGroupedServices]);

    // Load booked slots when service changes
    useEffect(() => {
        if (!serviceId) {
            queueMicrotask(() => setBookedSlotsByDate({}));
            return;
        }

        const fetchAvailability = () => {
            axiosInstance.get(`/appointments/availability?serviceId=${serviceId}`)
                .then(res => {
                    const appointments = res.data;
                    const booked: Record<string, Record<string, number>> = {};
                    appointments.forEach((app: { appointmentDate: string }) => {
                        // Parse the UTC datetime and convert to Ethiopian timezone
                        const appointmentDate = new Date(app.appointmentDate);

                        // Format in Ethiopian timezone (Africa/Addis_Ababa = UTC+3)
                        const formatter = new Intl.DateTimeFormat('en-CA', {
                            timeZone: 'Africa/Addis_Ababa',
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false
                        });

                        const parts = formatter.formatToParts(appointmentDate);
                        const year = parts.find(p => p.type === 'year')?.value;
                        const month = parts.find(p => p.type === 'month')?.value;
                        const day = parts.find(p => p.type === 'day')?.value;
                        const hour = parts.find(p => p.type === 'hour')?.value;
                        const minute = parts.find(p => p.type === 'minute')?.value;

                        const datePart = `${year}-${month}-${day}`;
                        const timePart = `${hour}:${minute}`;

                        if (!booked[datePart]) booked[datePart] = {};
                        booked[datePart][timePart] = (booked[datePart][timePart] || 0) + 1;
                    });
                    setBookedSlotsByDate(booked);
                })
                .catch(err => console.error('Failed to fetch booked slots', err));
        };

        // Initial fetch
        fetchAvailability();

        // Refresh availability every 30 seconds when on step 3 (time selection)
        let intervalId: ReturnType<typeof setInterval> | null = null;
        if (step === 3) {
            intervalId = setInterval(fetchAvailability, 30000);
        }

        // Also refresh when window regains focus (e.g., coming back from payment)
        const handleFocus = () => {
            if (step === 3) fetchAvailability();
        };
        window.addEventListener('focus', handleFocus);

        return () => {
            if (intervalId) clearInterval(intervalId);
            window.removeEventListener('focus', handleFocus);
        };
    }, [serviceId, step]);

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
        const breakPeriods = selectedService?.breakPeriods || [];

        const [startHour, startMinute] = startTime.split(':').map(Number);
        const [endHour, endMinute] = endTime.split(':').map(Number);

        if (!Number.isFinite(startHour) || !Number.isFinite(startMinute) || !Number.isFinite(endHour) || !Number.isFinite(endMinute)) {
            return slots;
        }

        // Get current time in Ethiopian timezone (Africa/Addis_Ababa) and day of week
        const ethiopianNow = getCurrentEthiopianTime();
        const dateObj = new Date(date);
        const dayOfWeek = dateObj.getDay(); // 0=Sunday, 1=Monday, ..., 6=Saturday
        const [todayY, todayM, todayD] = [dateObj.getFullYear(), dateObj.getMonth() + 1, dateObj.getDate()];
        const isToday = todayY === ethiopianNow.year && todayM === ethiopianNow.month && todayD === ethiopianNow.day;

        // Helper: Check if a time falls within any break period
        const isInBreakPeriod = (timeStr: string): boolean => {
            const [hour, minute] = timeStr.split(':').map(Number);
            const timeMinutes = hour * 60 + minute;

            return breakPeriods.some((breakPeriod: BreakPeriod) => {
                // Check if break applies to this day of week
                if (breakPeriod.daysOfWeek && breakPeriod.daysOfWeek.length > 0 && !breakPeriod.daysOfWeek.includes(dayOfWeek)) {
                    return false;
                }

                const [breakStartHour, breakStartMin] = breakPeriod.startTime.split(':').map(Number);
                const [breakEndHour, breakEndMin] = breakPeriod.endTime.split(':').map(Number);
                const breakStartMinutes = breakStartHour * 60 + breakStartMin;
                const breakEndMinutes = breakEndHour * 60 + breakEndMin;

                return timeMinutes >= breakStartMinutes && timeMinutes < breakEndMinutes;
            });
        };

        // Generate all time slots with Ethiopian time
        const allSlots = generateEthiopianTimeSlots(startHour, startMinute, endHour, endMinute, interval);

        // Filter available slots based on Ethiopian timezone
        const nowMinutes = isToday ? ethiopianNow.totalMinutes : -1;

        for (const slot of allSlots) {
            const [slotHour, slotMinute] = slot.standardTime.split(':').map(Number);
            const slotMinutes = slotHour * 60 + slotMinute;

            const isPastSlot = isToday && slotMinutes <= nowMinutes;
            const inBreak = isInBreakPeriod(slot.standardTime);
            const bookedCount = bookedForDate[slot.standardTime] || 0;

            // Only add slot if not in break period, not past, and has capacity
            if (bookedCount < capacity && !isPastSlot && !inBreak) {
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

    // Show Turnstile when date and time are first selected, keep it stable
    useEffect(() => {
        if (isTurnstileEnabled && date && selectedTime && step === 3) {
            setShowTurnstile(true);
        }
        // Reset if date or time is cleared
        if ((!date || !selectedTime) && showTurnstile) {
            setShowTurnstile(false);
            setTurnstileToken('');
        }
    }, [date, selectedTime, step, showTurnstile]);

    const handleOTPVerificationSuccess = async () => {
        // Close modal and update verification status
        setShowOTPModal(false);
        setPhoneVerified(true);

        // Proceed to payment after successful verification
        await proceedToPayment();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!selectedSubcity || !selectedWoreda || !serviceId) {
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

        // Check if phone verification is required
        if (!phoneVerified) {
            setShowOTPModal(true);
            return;
        }

        // Proceed with payment
        await proceedToPayment();
    };

    const proceedToPayment = async () => {
        setError('');

        try {
            // Create proper ISO datetime in Ethiopian timezone
            const appointmentDate = createEthiopianDateTime(date, selectedTime);

            // Initialize Chapa payment
            const response = await axiosInstance.post('/payments/initialize-payment', {
                serviceId,
                appointmentDate,
                providerName: selectedService?.providerName || '',
                subCity: selectedSubcity,
                woreda: selectedWoreda,
                slotInterval: selectedService?.slotInterval || 30,
                estimatedTravelMinutes: travelTime,
                turnstileToken // Bot protection token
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
                            // Parse the UTC datetime and convert to Ethiopian timezone
                            const appointmentDate = new Date(app.appointmentDate);

                            // Format in Ethiopian timezone (Africa/Addis_Ababa = UTC+3)
                            const formatter = new Intl.DateTimeFormat('en-CA', {
                                timeZone: 'Africa/Addis_Ababa',
                                year: 'numeric',
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: false
                            });

                            const parts = formatter.formatToParts(appointmentDate);
                            const year = parts.find(p => p.type === 'year')?.value;
                            const month = parts.find(p => p.type === 'month')?.value;
                            const day = parts.find(p => p.type === 'day')?.value;
                            const hour = parts.find(p => p.type === 'hour')?.value;
                            const minute = parts.find(p => p.type === 'minute')?.value;

                            const datePart = `${year}-${month}-${day}`;
                            const timePart = `${hour}:${minute}`;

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
                        {step === 1 && (t('bookAppointment.stepLabels.location') || 'Select Location')}
                        {step === 2 && (t('bookAppointment.stepLabels.selectService') || 'Choose Service')}
                        {step === 3 && (t('bookAppointment.stepLabels.dateTime') || 'Date & Time')}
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
                    <div className="space-y-8">
                        {/* Subcity cards */}
                        <div className="space-y-3">
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('bookAppointment.subcityLabel')}</label>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                {subcities.map(sc => {
                                    const subcityData = ADDIS_ABABA_SUBCITIES.find(
                                        s => s.nameEn.toLowerCase() === sc.toLowerCase()
                                    );
                                    const isAmharic = i18n.language === 'am';
                                    const primaryLabel = isAmharic ? (subcityData?.nameAm || sc) : sc;
                                    const secondaryLabel = isAmharic ? sc : subcityData?.nameAm;
                                    const isSelected = selectedSubcity === sc;
                                    return (
                                        <button
                                            key={sc}
                                            type="button"
                                            onClick={() => handleSubcityChange(sc)}
                                            className={`relative flex flex-col items-center justify-center gap-1 p-4 rounded-2xl border-2 text-center transition-all active:scale-95 ${
                                                isSelected
                                                    ? 'border-blue-500 bg-blue-50 shadow-md shadow-blue-100'
                                                    : 'border-gray-100 bg-white hover:border-blue-200 hover:bg-blue-50/40'
                                            }`}
                                        >
                                            {isSelected && (
                                                <span className="absolute top-2 right-2 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                                                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                                    </svg>
                                                </span>
                                            )}
                                            <span className={`font-bold text-sm leading-tight ${isSelected ? 'text-blue-700' : 'text-gray-800'}`}>{primaryLabel}</span>
                                            {secondaryLabel && (
                                                <span className={`text-xs ${isSelected ? 'text-blue-500' : 'text-gray-400'}`}>{secondaryLabel}</span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Woreda pills — only shown after subcity is picked */}
                        <div className="space-y-3">
                            <label className={`text-xs font-bold uppercase tracking-wider ml-1 transition-colors ${!selectedSubcity ? 'text-gray-300' : 'text-gray-400'}`}>
                                {t('bookAppointment.woredaLabel')}
                            </label>
                            {!selectedSubcity ? (
                                <div className="flex items-center gap-2 px-4 py-5 rounded-2xl border-2 border-dashed border-gray-100 text-gray-300 text-sm font-medium justify-center">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                    {t('bookAppointment.selectSubcityFirst', 'Select a subcity first')}
                                </div>
                            ) : (
                                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                    {woredas.map(w => {
                                        const isSelected = selectedWoreda === w;
                                        return (
                                            <button
                                                key={w}
                                                type="button"
                                                onClick={() => handleWoredaChange(w)}
                                                className={`px-3 py-2.5 rounded-xl border-2 text-sm font-bold text-center transition-all active:scale-95 ${
                                                    isSelected
                                                        ? 'border-blue-500 bg-blue-500 text-white shadow-md shadow-blue-100'
                                                        : 'border-gray-100 bg-white text-gray-700 hover:border-blue-200 hover:bg-blue-50/40'
                                                }`}
                                            >
                                                {w}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end pt-6 border-t border-gray-50 mt-8">
                            <button
                                onClick={nextStep}
                                disabled={!selectedSubcity || !selectedWoreda}
                                className={`px-10 py-4 rounded-xl font-bold shadow-lg transition-all active:scale-95 ${
                                    selectedSubcity && selectedWoreda
                                        ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200'
                                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                }`}
                            >
                                {t('bookAppointment.nextStep')}
                            </button>
                        </div>
                    </div>
                )}

                {step === 2 && (
                    <div className="space-y-6">
                        <div className="space-y-4">
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('bookAppointment.chooseService')}</label>

                            {groupedServices.length > 0 ? (
                                <div className="space-y-3">
                                    {groupedServices.map((category: ServiceCategory) => {
                                        const categoryInfo = CATEGORY_INFO[category._id] || CATEGORY_INFO['OTHER'];
                                        const categoryLabel = i18n.language === 'am' ? categoryInfo.labelAm : categoryInfo.label;
                                        const isExpanded = selectedCategory === category._id;

                                        return (
                                            <div key={category._id} className="border-2 border-gray-100 rounded-2xl overflow-hidden transition-all">
                                                {/* Category Header */}
                                                <button
                                                    type="button"
                                                    onClick={() => handleCategoryChange(category._id)}
                                                    className="w-full p-4 bg-gradient-to-r from-gray-50 to-white hover:from-blue-50 hover:to-blue-50/30 transition-all flex items-center justify-between"
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-2xl">{categoryInfo.icon}</span>
                                                        <div className="text-left">
                                                            <div className="font-bold text-gray-900">{categoryLabel}</div>
                                                            <div className="text-xs text-gray-500 mt-0.5">
                                                                {category.count} {category.count === 1 ? t('bookAppointment.service') : t('bookAppointment.services')}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <svg
                                                        className={`w-5 h-5 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                                                        fill="none"
                                                        stroke="currentColor"
                                                        viewBox="0 0 24 24"
                                                    >
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                    </svg>
                                                </button>

                                                {/* Services List (Expandable) */}
                                                {isExpanded && (
                                                    <div className="p-4 bg-white space-y-3 border-t border-gray-100">
                                                        {category.services.map((s: Service) => (
                                                            <div
                                                                key={s._id}
                                                                onClick={() => handleServiceChange(s._id)}
                                                                className={`p-4 border-2 rounded-xl cursor-pointer transition-all ${
                                                                    serviceId === s._id
                                                                        ? 'border-blue-600 bg-blue-50/50 shadow-sm'
                                                                        : 'border-gray-100 hover:border-blue-200 hover:bg-blue-50/20'
                                                                }`}
                                                            >
                                                                <div className="font-bold text-gray-900">{s.name}</div>
                                                                {s.branch && (
                                                                    <div className="text-sm text-gray-600 mt-1">{s.branch}</div>
                                                                )}
                                                                <div className="text-sm text-gray-500 mt-1 flex items-center">
                                                                    <span className="mr-2">📍</span> {s.providerName}
                                                                </div>
                                                                <div className="flex flex-wrap gap-2 mt-3">
                                                                    {s.slotInterval && (
                                                                        <div className="inline-flex items-center text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg">
                                                                            ⏱ {s.slotInterval} {t('bookAppointment.minutesShort')}
                                                                        </div>
                                                                    )}
                                                                    {s.bookingFee && s.bookingFee > 0 && (
                                                                        <div className="inline-flex items-center text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                                                                            {t('bookAppointment.feeLabel', { fee: s.bookingFee, currency: t('common.birr') })}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="text-center py-12 bg-gray-50/30 rounded-2xl border-2 border-dashed border-gray-100">
                                    <div className="text-gray-400">
                                        <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                        </svg>
                                        <p className="font-medium">{t('bookAppointment.noServices')}</p>
                                        <p className="text-sm mt-1">{t('bookAppointment.tryDifferentLocation')}</p>
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="flex justify-between items-center pt-6 border-t border-gray-50 mt-8">
                            <button onClick={prevStep} className="text-gray-400 hover:text-gray-600 font-bold px-6 py-2 transition-colors">
                                &larr; {t('common.back')}
                            </button>
                            <button
                                onClick={nextStep}
                                disabled={!serviceId}
                                className={`px-10 py-4 rounded-xl font-bold shadow-lg transition-all active:scale-95 ${
                                    serviceId
                                        ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200'
                                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                }`}
                            >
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
                                                                ({formatTo12Hour(slot.standardTime)})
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

                            {/* Travel Time Selection */}
                            <div className="space-y-3">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                    🚗 {t('bookAppointment.travelTime', 'Travel Time to Subcity/Woreda')}
                                </label>
                                <div className="bg-gradient-to-br from-white to-blue-50/30 rounded-2xl p-5 shadow-sm border border-blue-100/50">
                                    <p className="text-sm text-gray-600 mb-4">
                                        {t('bookAppointment.travelTimeHelp', 'How long does it take to reach the subcity/woreda office? This helps us send you a reminder at the right time.')}
                                    </p>
                                    <div className="grid grid-cols-3 gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setTravelTime(20)}
                                            className={`p-3 rounded-xl text-sm font-bold transition-all ${
                                                travelTime === 20
                                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                                                    : 'bg-white border-2 border-gray-100 text-gray-700 hover:border-blue-200 hover:bg-blue-50/50'
                                            }`}
                                        >
                                            <div className="text-2xl mb-1">🏃</div>
                                            <div>{t('bookAppointment.travelVeryNear', 'Very Near')}</div>
                                            <div className="text-xs mt-1 opacity-70">20 {t('common.min', 'min')}</div>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setTravelTime(40)}
                                            className={`p-3 rounded-xl text-sm font-bold transition-all ${
                                                travelTime === 40
                                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                                                    : 'bg-white border-2 border-gray-100 text-gray-700 hover:border-blue-200 hover:bg-blue-50/50'
                                            }`}
                                        >
                                            <div className="text-2xl mb-1">🚶</div>
                                            <div>{t('bookAppointment.travelNear', 'Near')}</div>
                                            <div className="text-xs mt-1 opacity-70">40 {t('common.min', 'min')}</div>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setTravelTime(60)}
                                            className={`p-3 rounded-xl text-sm font-bold transition-all ${
                                                travelTime === 60
                                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                                                    : 'bg-white border-2 border-gray-100 text-gray-700 hover:border-blue-200 hover:bg-blue-50/50'
                                            }`}
                                        >
                                            <div className="text-2xl mb-1">🚌</div>
                                            <div>{t('bookAppointment.travelMedium', 'Medium')}</div>
                                            <div className="text-xs mt-1 opacity-70">1 {t('common.hr', 'hr')}</div>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setTravelTime(90)}
                                            className={`p-3 rounded-xl text-sm font-bold transition-all ${
                                                travelTime === 90
                                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                                                    : 'bg-white border-2 border-gray-100 text-gray-700 hover:border-blue-200 hover:bg-blue-50/50'
                                            }`}
                                        >
                                            <div className="text-2xl mb-1">🚕</div>
                                            <div>{t('bookAppointment.travelFar', 'Far')}</div>
                                            <div className="text-xs mt-1 opacity-70">1.5 {t('common.hr', 'hr')}</div>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setTravelTime(120)}
                                            className={`p-3 rounded-xl text-sm font-bold transition-all ${
                                                travelTime === 120
                                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                                                    : 'bg-white border-2 border-gray-100 text-gray-700 hover:border-blue-200 hover:bg-blue-50/50'
                                            }`}
                                        >
                                            <div className="text-2xl mb-1">🚗</div>
                                            <div>{t('bookAppointment.travelVeryFar', 'Very Far')}</div>
                                            <div className="text-xs mt-1 opacity-70">2 {t('common.hr', 'hr')}</div>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setTravelTime(150)}
                                            className={`p-3 rounded-xl text-sm font-bold transition-all ${
                                                travelTime === 150
                                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                                                    : 'bg-white border-2 border-gray-100 text-gray-700 hover:border-blue-200 hover:bg-blue-50/50'
                                            }`}
                                        >
                                            <div className="text-2xl mb-1">🚙</div>
                                            <div>{t('bookAppointment.travelExtremelyFar', 'Extremely Far')}</div>
                                            <div className="text-xs mt-1 opacity-70">2.5 {t('common.hr', 'hr')}</div>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Bot Protection - Cloudflare Turnstile */}
                        {showTurnstile && (
                            <div className="flex justify-center py-4">
                                <Turnstile
                                    siteKey={turnstileSiteKey!}
                                    onSuccess={(token) => setTurnstileToken(token)}
                                    onError={() => setTurnstileToken('')}
                                    onExpire={() => setTurnstileToken('')}
                                    options={{
                                        theme: 'light',
                                        size: 'normal',
                                        language: i18n.language === 'am' ? 'auto' : 'en'
                                    }}
                                />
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
                            <div className="flex items-center gap-3">
                                <button type="button" onClick={prevStep} className="text-gray-400 hover:text-gray-600 font-bold px-6 py-2 transition-colors">
                                    &larr; {t('common.back')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={!date || !selectedTime || (isTurnstileEnabled && !turnstileToken)}
                                    className={`px-10 py-4 rounded-xl font-bold shadow-lg transition-all active:scale-95 ${date && selectedTime && (!isTurnstileEnabled || turnstileToken) ? 'bg-green-600 text-white hover:bg-green-700 shadow-green-100' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
                                >
                                    {t('bookAppointment.proceedToPayment')}
                                </button>
                            </div>
                        </div>
                    </form>
                )}

            </div>

            {/* OTP Verification Modal */}
            {showOTPModal && (
                <OTPVerificationModal
                    phone={userPhone}
                    onVerificationSuccess={handleOTPVerificationSuccess}
                    onClose={() => setShowOTPModal(false)}
                />
            )}
        </Layout>
    );
}
