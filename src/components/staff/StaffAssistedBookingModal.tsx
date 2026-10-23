import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import Modal from '../ui/Modal';
import EthiopianDateInput from '../ui/EthiopianDateInput';
import Select from '../ui/Select';
import { Field, FieldShell } from '../ui/Field';
import { generateEthiopianTimeSlots, getCurrentEthiopianTime, formatEthiopianTimeWithPeriod, formatEthiopianDateOnly, standardToEthiopianTime } from '../../utils/ethiopian';
import { formatPhoneInput, isValidEthiopianPhone } from '../../utils/phoneValidation';
import { useTranslation } from 'react-i18next';
import { CircleX, IdCard, TriangleAlert } from 'lucide-react';
import { formatTicket } from '../../utils/ticket';
import { PRIORITIES, type Priority } from '../../data/priorities';

type IdType = 'FAYDA' | 'KEBELE' | 'PASSPORT' | 'DRIVER_LICENSE';

const ID_FORMAT_HINTS: Record<IdType, string> = {
    FAYDA: '12-digit FAN (e.g. 123456789012)',
    KEBELE: '4–20 letters or numbers',
    PASSPORT: '6–12 letters or numbers',
    DRIVER_LICENSE: '4–20 letters or numbers',
};

interface Service {
    _id: string;
    name: string;
    providerName: string;
    subCity: string;
    woreda: string;
    startTime?: string;
    endTime?: string;
    slotInterval?: number; // Changed from timeGapMinutes to match backend field name
    breakPeriods?: Array<{ startTime: string; endTime: string }>;
    deskCount?: number;
    availableDays?: number[]; // 0=Sunday, 1=Monday, ..., 6=Saturday
    requireIdVerification?: boolean;
    acceptedIdTypes?: IdType[];
    walkInBookingEnabled?: boolean;
}

const EMPTY_FORM = {
    citizenPhone: '',
    citizenFirstName: '',
    citizenFatherName: '',
    serviceId: '',
    appointmentDate: '',
    appointmentTime: '',
    patientName: '',
    cardNumber: '',
    priority: '' as '' | Priority,
    noPhone: false,
    idType: '' as '' | IdType,
    idNumber: '',
    idHolderName: ''
};

interface PastPatient { name: string; cardNumber?: string }

// The card on file for whoever is being seen: the phone owner's when no
// patient name is given, else that family member's from an earlier visit
const cardFor = (patientName: string, ownerCard: string, patients: PastPatient[]) => {
    const name = patientName.trim().toLowerCase();
    if (!name) return ownerCard;
    return patients.find(p => p.name.toLowerCase() === name)?.cardNumber ?? '';
};

interface StaffBookingErrorBody {
    error?: string;
    message?: string;
    limit?: number;
    existing?: { date: string; time: string; queueNumber: number; status: string };
}

interface StaffAssistedBookingModalProps {
    open: boolean;
    onClose: () => void;
    onSuccess: () => void;
    assignedServiceIds?: string[];
}

export default function StaffAssistedBookingModal({
    open,
    onClose,
    onSuccess,
    assignedServiceIds = []
}: StaffAssistedBookingModalProps) {
    const { t, i18n } = useTranslation();
    const [loading, setLoading] = useState(false);
    const [services, setServices] = useState<Service[]>([]);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [duplicateBooking, setDuplicateBooking] = useState<{
        serviceName: string;
        date: string;
        time: string;
        queueNumber: number;
        status: string;
    } | null>(null);
    const [bookedSlotsByDate, setBookedSlotsByDate] = useState<Record<string, Record<string, number>>>({});
    const [clockTick, setClockTick] = useState(0); // ticks every minute to expire past slots
    const [availabilityRefreshTick, setAvailabilityRefreshTick] = useState(0); // force-refresh after booking
    const [existingUser, setExistingUser] = useState<{ firstName: string; fatherName: string } | null>(null);
    const [checkingUser, setCheckingUser] = useState(false);
    // What this clinic has on file for the phone: the owner's card and the
    // family members booked on it, so reception picks instead of typing
    const [cardOnFile, setCardOnFile] = useState('');
    const [pastPatients, setPastPatients] = useState<PastPatient[]>([]);

    const [formData, setFormData] = useState(EMPTY_FORM);

    // Fetch services on mount
    useEffect(() => {
        const fetchServices = async () => {
            try {
                const res = await axiosInstance.get('/services');
                const allServices = res.data?.items || res.data || [];

                // Filter to assigned services if staff has specific assignments
                const filteredServices = assignedServiceIds.length > 0
                    ? allServices.filter((s: Service) => assignedServiceIds.includes(s._id))
                    : allServices;

                setServices(filteredServices);

                // Auto-select first service if only one, and default to today
                if (filteredServices.length === 1) {
                    setFormData(prev => ({
                        ...prev,
                        serviceId: filteredServices[0]._id,
                        appointmentDate: prev.appointmentDate || getTodayGregorian()
                    }));
                }
            } catch (err) {
                console.error('Failed to fetch services:', err);
                setError('Failed to load services');
            }
        };

        if (open) {
            fetchServices();
        }
    }, [open, assignedServiceIds]);

    // Tick every minute so past time slots auto-disappear without waiting for a poll
    useEffect(() => {
        const id = setInterval(() => setClockTick(t => t + 1), 60_000);
        return () => clearInterval(id);
    }, []);

    // Fetch booked slots when service changes
    useEffect(() => {
        // Clearing the slots when the service is unset happens in handleInputChange
        if (!formData.serviceId) return;

        const fetchAvailability = () => {
            axiosInstance.get(`/appointments/availability?serviceId=${formData.serviceId}`)
                .then(res => {
                    const appointments = res.data;
                    const booked: Record<string, Record<string, number>> = {};
                    appointments.forEach((app: { appointmentDate: string }) => {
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

        fetchAvailability();

        // Refresh every 10 seconds if date is selected
        let intervalId: ReturnType<typeof setInterval> | null = null;
        if (formData.appointmentDate) {
            intervalId = setInterval(fetchAvailability, 10000);
        }

        return () => {
            if (intervalId) clearInterval(intervalId);
        };
    }, [formData.serviceId, formData.appointmentDate, availabilityRefreshTick]);

    // Look the phone up (debounced): a known patient brings their name, the
    // card number from their last visit and the family booked on that phone
    useEffect(() => {
        // Clearing a previously auto-filled user happens in handleInputChange
        if (formData.noPhone || formData.citizenPhone.length < 10) return;

        const timeoutId = setTimeout(async () => {
            setCheckingUser(true);
            try {
                const res = await axiosInstance.get('/users/check-phone', {
                    params: { phone: formData.citizenPhone, serviceId: formData.serviceId || undefined },
                });
                if (res.data.exists) {
                    const { firstName, fatherName } = res.data.user;
                    const ownerCard: string = res.data.cardNumber || '';
                    const patients: PastPatient[] = res.data.patients || [];
                    setExistingUser({ firstName, fatherName });
                    setCardOnFile(ownerCard);
                    setPastPatients(patients);
                    setFormData(prev => ({
                        ...prev,
                        citizenFirstName: firstName,
                        citizenFatherName: fatherName,
                        // Never overwrite a card reception typed
                        cardNumber: prev.cardNumber && prev.cardNumber !== cardFor(prev.patientName, cardOnFile, pastPatients)
                            ? prev.cardNumber
                            : cardFor(prev.patientName, ownerCard, patients),
                    }));
                } else {
                    setExistingUser(null);
                    setCardOnFile('');
                    setPastPatients([]);
                }
            } catch (err) {
                console.error('Error checking user:', err);
                setExistingUser(null);
            } finally {
                setCheckingUser(false);
            }
        }, 500);

        return () => clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cardOnFile and pastPatients are read only to tell a typed card from a filled one
    }, [formData.citizenPhone, formData.serviceId, formData.noPhone]);

    // Reset form when modal closes (and again if services arrive while closed)
    const [resetDeps, setResetDeps] = useState({ open, services });
    if (resetDeps.open !== open || resetDeps.services !== services) {
        setResetDeps({ open, services });
        if (!open) {
            setFormData({ ...EMPTY_FORM, serviceId: services.length === 1 ? services[0]._id : '' });
            setError('');
            setSuccess('');
            setBookedSlotsByDate({});
            setExistingUser(null);
            setCardOnFile('');
            setPastPatients([]);
            setAvailabilityRefreshTick(0);
        }
    }

    // Get selected service details
    const selectedService = services.find(s => s._id === formData.serviceId);

    // Generate available time slots for selected date
    const availableTimeSlots = useMemo(() => {
        if (!selectedService || !formData.appointmentDate) return [];

        const date = formData.appointmentDate;
        const bookedForDate = bookedSlotsByDate[date] || {};

        const startTime = selectedService.startTime || '08:00';
        const endTime = selectedService.endTime || '17:00';
        const interval = selectedService.slotInterval || 30;
        const capacity = selectedService.deskCount || 1;
        const breakPeriods = selectedService.breakPeriods || [];

        const [startHour, startMinute] = startTime.split(':').map(Number);
        const [endHour, endMinute] = endTime.split(':').map(Number);

        // Check if selected date is today
        const ethiopianNow = getCurrentEthiopianTime();

        // Parse the selected date to compare with today
        const [selectedYear, selectedMonth, selectedDay] = date.split('-').map(Number);
        const isToday = selectedYear === ethiopianNow.year && selectedMonth === ethiopianNow.month && selectedDay === ethiopianNow.day;

        const slots: Array<{ standardTime: string; ethiopianTime: string; ethiopianHour: number; ethiopianMinute: number; period: 'day' | 'night' }> = [];

        const isInBreakPeriod = (time: string) => {
            if (!breakPeriods || breakPeriods.length === 0) return false;

            const [timeHour, timeMinute] = time.split(':').map(Number);
            const timeMinutes = timeHour * 60 + timeMinute;

            return breakPeriods.some(breakPeriod => {
                const [breakStartHour, breakStartMin] = breakPeriod.startTime.split(':').map(Number);
                const [breakEndHour, breakEndMin] = breakPeriod.endTime.split(':').map(Number);
                const breakStartMinutes = breakStartHour * 60 + breakStartMin;
                const breakEndMinutes = breakEndHour * 60 + breakEndMin;

                return timeMinutes >= breakStartMinutes && timeMinutes < breakEndMinutes;
            });
        };

        // Generate all time slots
        const allSlots = generateEthiopianTimeSlots(startHour, startMinute, endHour, endMinute, interval);

        // Filter available slots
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clockTick forces a recompute every minute since getCurrentEthiopianTime() above reads the clock
    }, [selectedService, bookedSlotsByDate, formData.appointmentDate, clockTick]);

    // Today's date in Ethiopian timezone as a Gregorian string (YYYY-MM-DD)
    const getTodayGregorian = () => {
        const now = getCurrentEthiopianTime();
        return `${now.year}-${String(now.month).padStart(2, '0')}-${String(now.day).padStart(2, '0')}`;
    };

    // Function to check if a date should be disabled
    const shouldDisableDate = (gregorianDateStr: string): boolean => {
        // Always disable past dates
        if (gregorianDateStr < getTodayGregorian()) return true;

        if (!selectedService || !selectedService.availableDays || selectedService.availableDays.length === 0) {
            return false;
        }

        try {
            const [year, month, day] = gregorianDateStr.split('-').map(Number);
            const date = new Date(year, month - 1, day);
            const dayOfWeek = date.getDay();
            return !selectedService.availableDays.includes(dayOfWeek);
        } catch {
            return false;
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setDuplicateBooking(null);

        // No phone: the patient is known by name alone
        if (formData.noPhone && formData.patientName.trim().length < 2) {
            setError(t('staffBooking.noPhoneNameRequired', "Enter the patient's full name."));
            return;
        }

        // Validate phone number
        if (!formData.noPhone && !isValidEthiopianPhone(formData.citizenPhone)) {
            setError('Invalid phone number. Must be 10 digits starting with 09 or 07 (e.g., 0912345678)');
            return;
        }

        // A new customer's account needs their name; a found one has it already
        if (!formData.noPhone && !existingUser && (!formData.citizenFirstName.trim() || !formData.citizenFatherName.trim())) {
            setError(t('staffBooking.nameRequired'));
            return;
        }

        if (selectedService?.requireIdVerification) {
            if (!formData.idType) {
                setError(t('staffBooking.idTypeLabel') + ': ' + t('staffBooking.idTypePlaceholder'));
                return;
            }
            const cleanId = formData.idNumber.toUpperCase().replace(/[^A-Z0-9]/g, '');
            const idFormatError = (() => {
                if (formData.idType === 'FAYDA') return /^\d{12}$/.test(cleanId) ? null : 'Fayda ID (FAN) must be exactly 12 digits.';
                if (formData.idType === 'PASSPORT') return /^[A-Z0-9]{6,12}$/.test(cleanId) ? null : 'Passport number must be 6–12 letters or numbers.';
                return /^[A-Z0-9]{4,20}$/.test(cleanId) ? null : 'ID number must be 4–20 letters or numbers.';
            })();
            if (idFormatError) { setError(idFormatError); return; }
            if (!formData.idHolderName.trim() && !formData.citizenFirstName.trim() && !(formData.noPhone && formData.patientName.trim())) {
                setError(t('staffBooking.idHolderLabel') + ': ' + t('staffBooking.idHolderPlaceholder'));
                return;
            }
        }

        setLoading(true);

        try {
            const response = await axiosInstance.post('/appointments/staff-assisted', {
                ...(formData.noPhone ? { noPhone: true } : { citizenPhone: formData.citizenPhone }),
                citizenFirstName: formData.citizenFirstName || undefined,
                citizenFatherName: formData.citizenFatherName || undefined,
                serviceId: formData.serviceId,
                appointmentDate: formData.appointmentDate,
                appointmentTime: formData.appointmentTime,
                patientName: formData.patientName.trim() || undefined,
                cardNumber: formData.cardNumber.trim() || undefined,
                priority: formData.priority || undefined,
                ...(selectedService?.requireIdVerification && {
                    idType: formData.idType,
                    idNumber: formData.idNumber.trim(),
                    idHolderName: formData.idHolderName.trim() || (formData.noPhone ? formData.patientName.trim() : undefined)
                })
            });

            if (response.data.success) {
                const appointment = response.data.appointment;
                const selectedService = services.find(s => s._id === formData.serviceId);

                // Format date and time in Ethiopian calendar/clock
                // appointmentDate is "YYYY-MM-DD" (Gregorian), appointmentTime is "HH:MM" (standard 24h)
                const isoForDate = `${formData.appointmentDate}T${formData.appointmentTime}:00.000+03:00`;
                const ethDate = formatEthiopianDateOnly(isoForDate, i18n.language as 'en' | 'am');
                const [h, m] = formData.appointmentTime.split(':').map(Number);
                const ethTime = standardToEthiopianTime(h, m);
                const ethTimeStr = formatEthiopianTimeWithPeriod(ethTime.hour, ethTime.minute, ethTime.period, i18n.language);

                // Simple, minimal success message with key info to write on paper
                setSuccess(
                    `${formData.patientName.trim() || appointment.citizen.name}\n` +
                    `Queue ${formatTicket(appointment.queueNumber)}\n` +
                    `${ethDate}\n` +
                    `${ethTimeStr}\n` +
                    `${selectedService?.name || ''}`
                );

                // Force-refresh slot availability so the booked slot disappears immediately
                setAvailabilityRefreshTick(t => t + 1);

                // Notify parent (refreshes queue list) — modal stays open for success window
                onSuccess();

                // Keep message visible for 15 seconds so staff can write on paper
                setTimeout(() => {
                    onClose();
                    setSuccess('');
                }, 15000);
            }
        } catch (err) {
            const data = axios.isAxiosError<StaffBookingErrorBody>(err) ? err.response?.data : undefined;
            if (data?.error === 'NAME_REQUIRED') {
                setError(t('staffBooking.nameRequired'));
                return;
            }
            if (data?.error === 'WALK_IN_CAP_REACHED') {
                setError(t('staffBooking.walkInCapReached', { limit: data.limit }));
                return;
            }
            if (data?.error === 'WALK_IN_DISABLED') {
                setError(t('staffBooking.walkInDisabled'));
                return;
            }
            // Check for duplicate booking error
            if (data?.error === 'DUPLICATE_BOOKING' && data?.existing) {
                const existing = data.existing;
                const selectedService = services.find(s => s._id === formData.serviceId);

                setDuplicateBooking({
                    serviceName: selectedService?.name || 'Unknown Service',
                    date: existing.date,
                    time: existing.time,
                    queueNumber: existing.queueNumber,
                    status: existing.status
                });
            } else {
                // Handle other errors
                const errorMessage = data?.message || data?.error || (err instanceof Error ? err.message : undefined) || 'Failed to book appointment';
                setError(errorMessage);
            }
        } finally {
            setLoading(false);
        }
    };

    // Who is being seen: their card follows them, unless reception typed one
    const pickPatient = (name: string) => setFormData(prev => ({
        ...prev,
        patientName: name,
        cardNumber: prev.cardNumber && prev.cardNumber !== cardFor(prev.patientName, cardOnFile, pastPatients)
            ? prev.cardNumber
            : cardFor(name, cardOnFile, pastPatients),
    }));

    const handleInputChange = (field: string, value: string) => {
        if (field === 'citizenPhone') {
            const formatted = formatPhoneInput(value);
            // Too short to look up: drop a previously found user and the names it auto-filled
            if ((!formatted || formatted.length < 10) && existingUser) {
                setExistingUser(null);
                setCardOnFile('');
                setPastPatients([]);
                setFormData(prev => ({
                    ...prev,
                    [field]: formatted,
                    citizenFirstName: '',
                    citizenFatherName: '',
                    cardNumber: prev.cardNumber === cardFor(prev.patientName, cardOnFile, pastPatients) ? '' : prev.cardNumber,
                }));
                return;
            }
            setFormData(prev => ({ ...prev, [field]: formatted }));
            return;
        }

        if (field === 'serviceId') {
            if (!value) setBookedSlotsByDate({});
            const nextService = services.find(s => s._id === value);
            const accepted = nextService?.acceptedIdTypes || [];
            const autoIdType: '' | IdType = (nextService?.requireIdVerification && accepted.length === 1)
                ? accepted[0]
                : '';
            setFormData(prev => ({
                ...prev,
                serviceId: value,
                appointmentDate: prev.appointmentDate || getTodayGregorian(),
                appointmentTime: '',
                idType: autoIdType,
                idNumber: '',
                idHolderName: ''
            }));
            return;
        }

        // Clear selected time when date changes
        if (field === 'appointmentDate') {
            setFormData(prev => ({ ...prev, [field]: value, appointmentTime: '' }));
        } else {
            setFormData(prev => ({ ...prev, [field]: value }));
        }
    };

    // Validate selected time when availability changes
    // Skip during success window — the booked slot disappearing would otherwise trigger
    // "no longer available" error on top of the success message
    if (!success && formData.appointmentTime && availableTimeSlots.length > 0) {
        const isStillAvailable = availableTimeSlots.some(
            slot => slot.standardTime === formData.appointmentTime
        );
        if (!isStillAvailable) {
            setFormData(prev => ({ ...prev, appointmentTime: '' }));
            setError('Selected time is no longer available. Please select another.');
        }
    }

    return (
        <Modal
            open={open}
            title={t('staffBooking.title')}
            description={t('staffBooking.subtitle')}
            onClose={onClose}
            hideActions
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                {/* Phone Number — the whole form hangs off this one answer, so it
                    is asked first and on its own. A match fills the name in and
                    the two name boxes stop being questions at all. */}
                <label className="flex items-center gap-2 min-h-[44px] text-sm font-medium text-body cursor-pointer">
                    <input
                        type="checkbox"
                        checked={formData.noPhone}
                        onChange={(e) => setFormData(prev => ({ ...prev, noPhone: e.target.checked }))}
                        className="h-5 w-5 shrink-0 rounded-sm border-gray-400 accent-brand"
                    />
                    {t('staffBooking.noPhone', 'Patient has no phone (book by name, give the paper ticket)')}
                </label>

                {!formData.noPhone && (<>
                <div>
                    <Field
                        label={t('staffBooking.fields.phone')}
                        type="tel"
                        value={formData.citizenPhone}
                        onChange={(e) => handleInputChange('citizenPhone', e.target.value)}
                        placeholder={t('staffBooking.fields.phonePlaceholder')}
                        inputMode="tel"
                        maxLength={10}
                        required
                        error={formData.citizenPhone && !isValidEthiopianPhone(formData.citizenPhone)
                            ? t('staffBooking.phoneValidation')
                            : undefined}
                    />
                    {checkingUser && (
                        <div className="mt-1 text-xs text-muted">{t('staffBooking.checkingUser')}</div>
                    )}
                    {existingUser && (
                        <div className="mt-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                            {t('staffBooking.knownPatient', 'Been here before')}
                        </div>
                    )}
                </div>

                {/* Name Fields */}
                <div className="grid grid-cols-2 gap-3">
                    <Field
                        label={t('staffBooking.fields.firstName')}
                        hint={existingUser ? t('staffBooking.autoFilled') : undefined}
                        value={formData.citizenFirstName}
                        onChange={(e) => handleInputChange('citizenFirstName', e.target.value)}
                        required={!existingUser}
                        placeholder={t('staffBooking.fields.firstNamePlaceholder')}
                        autoComplete="off"
                        disabled={!!existingUser}
                    />
                    <Field
                        label={t('staffBooking.fields.fatherName')}
                        hint={existingUser ? t('staffBooking.autoFilled') : undefined}
                        value={formData.citizenFatherName}
                        onChange={(e) => handleInputChange('citizenFatherName', e.target.value)}
                        required={!existingUser}
                        placeholder={t('staffBooking.fields.fatherNamePlaceholder')}
                        autoComplete="off"
                        disabled={!!existingUser}
                    />
                </div>
                </>)}

                {/* Clinic details: who is being seen, their card, priority */}
                <div className="grid grid-cols-2 gap-3">
                    <Field
                        label={formData.noPhone
                            ? t('bookAppointment.patientNameLabel', "Patient's full name")
                            : t('staffBooking.fields.patientName', 'Patient (if not the phone owner)')}
                        required={formData.noPhone}
                        value={formData.patientName}
                        onChange={(e) => pickPatient(e.target.value)}
                        placeholder={t('staffBooking.fields.patientNamePlaceholder', 'e.g. child or parent')}
                        maxLength={80}
                        autoComplete="off"
                    />
                    <Field
                        label={t('staffQueue.clinic.cardNumber', 'Card / record no.')}
                        hint={formData.cardNumber && formData.cardNumber === cardFor(formData.patientName, cardOnFile, pastPatients)
                            ? t('staffBooking.cardFromLastVisit', 'from last visit')
                            : undefined}
                        value={formData.cardNumber}
                        onChange={(e) => setFormData(prev => ({ ...prev, cardNumber: e.target.value }))}
                        placeholder={t('staffBooking.fields.cardPlaceholder', 'Filled from last visit if blank')}
                        maxLength={40}
                        autoComplete="off"
                    />
                </div>
                {existingUser && pastPatients.length > 0 && (
                    <div>
                        <p className="text-sm font-medium text-body mb-2">{t('staffBooking.bookedBefore', 'Seen before on this phone')}</p>
                        <div className="flex flex-wrap gap-2">
                            {[{ name: '', label: `${existingUser.firstName} ${existingUser.fatherName}` },
                              ...pastPatients.map(p => ({ name: p.name, label: p.name }))].map(p => {
                                const active = formData.patientName.trim().toLowerCase() === p.name.toLowerCase();
                                return (
                                    <button
                                        key={p.name || 'owner'}
                                        type="button"
                                        onClick={() => pickPatient(p.name)}
                                        aria-pressed={active}
                                        className={`min-h-[36px] rounded-full border px-3 text-sm transition-colors ${
                                            active ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink hover:bg-subtle'
                                        }`}
                                    >
                                        {p.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                <FieldShell label={t('staffQueue.clinic.priority', 'Priority (seen first)')}>
                    <Select
                        value={formData.priority}
                        onChange={(value) => setFormData(prev => ({ ...prev, priority: value as '' | Priority }))}
                        options={[
                            { value: '', label: t('staffQueue.clinic.priorityNone', 'None') },
                            ...PRIORITIES.map(p => ({ value: p, label: t(`staffQueue.clinic.priorities.${p}`) })),
                        ]}
                        placeholder={t('staffQueue.clinic.priorityNone', 'None')}
                    />
                </FieldShell>

                {/* Service Selection */}
                <FieldShell label={t('staffBooking.fields.service')}>
                    <Select
                        value={formData.serviceId}
                        onChange={(value) => handleInputChange('serviceId', value)}
                        options={services.map(service => ({
                            value: service._id,
                            label: service.name
                        }))}
                        placeholder={t('staffBooking.selectServicePlaceholder')}
                    />
                    {selectedService && (
                        <div className="mt-2 text-xs text-muted">
                            {selectedService.woreda || selectedService.subCity}
                            {selectedService.startTime && selectedService.endTime &&
                                ` • Hours: ${selectedService.startTime} - ${selectedService.endTime}`
                            }
                        </div>
                    )}
                </FieldShell>

                {/* ID Verification (service-controlled) */}
                {selectedService?.requireIdVerification && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-3">
                        <p className="text-sm font-medium text-amber-900 flex items-center gap-1.5">
                            <IdCard className="w-4 h-4 shrink-0" aria-hidden="true" />
                            {t('staffBooking.idRequiredBanner')}
                        </p>
                        <FieldShell label={t('staffBooking.idTypeLabel')}>
                            <Select
                                value={formData.idType}
                                onChange={(value) => setFormData(prev => ({ ...prev, idType: value as IdType }))}
                                options={(selectedService.acceptedIdTypes && selectedService.acceptedIdTypes.length > 0
                                    ? selectedService.acceptedIdTypes
                                    : (['FAYDA', 'KEBELE', 'PASSPORT', 'DRIVER_LICENSE'] as IdType[])
                                ).map(type => ({
                                    value: type,
                                    label: t(`staffBooking.idTypes.${type}`)
                                }))}
                                placeholder={t('staffBooking.idTypePlaceholder')}
                            />
                        </FieldShell>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <Field
                                label={t('staffBooking.idNumberLabel')}
                                value={formData.idNumber}
                                onChange={(e) => setFormData(prev => ({ ...prev, idNumber: e.target.value }))}
                                placeholder={formData.idType ? ID_FORMAT_HINTS[formData.idType] : t('staffBooking.idNumberPlaceholder')}
                                autoCapitalize="characters"
                                autoCorrect="off"
                                spellCheck={false}
                            />
                            <Field
                                label={t('staffBooking.idHolderLabel')}
                                value={formData.idHolderName}
                                onChange={(e) => setFormData(prev => ({ ...prev, idHolderName: e.target.value }))}
                                placeholder={t('staffBooking.idHolderPlaceholder')}
                            />
                        </div>
                    </div>
                )}

                {/* Walk-in disabled warning */}
                {selectedService?.walkInBookingEnabled === false && (
                    <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-800">
                        {t('staffBooking.walkInDisabled')}
                    </div>
                )}

                {/* Date & Time */}
                <div className="grid grid-cols-2 gap-3">
                    <FieldShell label={t('staffBooking.fields.date')}>
                        <EthiopianDateInput
                            value={formData.appointmentDate}
                            onChange={(date) => handleInputChange('appointmentDate', date)}
                            placeholder={t('staffBooking.selectDate')}
                            shouldDisableDate={shouldDisableDate}
                        />
                    </FieldShell>
                    <FieldShell label={t('staffBooking.fields.time')}>
                        {!formData.appointmentDate ? (
                            <div className="text-sm text-muted py-2">
                                {t('staffBooking.selectDateFirst')}
                            </div>
                        ) : availableTimeSlots.length === 0 ? (
                            <div className="text-sm text-red-700 py-2">
                                {t('staffBooking.noSlots')}
                            </div>
                        ) : (
                            <>
                                <Select
                                    value={formData.appointmentTime}
                                    onChange={(value) => handleInputChange('appointmentTime', value)}
                                    options={availableTimeSlots.map(slot => ({
                                        value: slot.standardTime,
                                        label: formatEthiopianTimeWithPeriod(slot.ethiopianHour, slot.ethiopianMinute, slot.period, i18n.language)
                                    }))}
                                    placeholder={t('staffBooking.selectTime')}
                                />
                                <div className="mt-2 text-xs text-muted">
                                    {t('staffBooking.slotsAvailable', { count: availableTimeSlots.length })}
                                </div>
                            </>
                        )}
                    </FieldShell>
                </div>

                {/* Duplicate Booking Warning */}
                {duplicateBooking && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
                        <div className="flex items-start gap-2">
                            <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
                            <div className="flex-1">
                                <p className="text-sm font-semibold text-amber-900 mb-1">{t('staffBooking.duplicateBooking')}</p>
                                <p className="text-sm text-amber-900 mb-2">{t('staffBooking.duplicateMessage')}</p>
                                <div className="text-sm text-amber-900 space-y-0.5">
                                    <p><strong>{duplicateBooking.serviceName}</strong> • {duplicateBooking.date} • {duplicateBooking.time}</p>
                                    {duplicateBooking.queueNumber && <p>Queue {formatTicket(duplicateBooking.queueNumber)}</p>}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Error Message */}
                {error && (
                    <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                        <p className="text-sm text-red-800 flex items-start gap-2">
                            <CircleX className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{error}</span>
                        </p>
                    </div>
                )}

                {/* Success Message */}
                {success && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                        <div className="text-center mb-2">
                            <p className="text-sm font-semibold text-green-800 mb-3">{t('staffBooking.writeOnPaper')}</p>
                        </div>
                        <pre className="text-base text-green-900 whitespace-pre-wrap font-sans font-semibold tabular-nums leading-relaxed">{success}</pre>
                    </div>
                )}

                {/* Action Buttons */}
                <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-5 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        {t('common.cancel')}
                    </button>
                    <button
                        type="submit"
                        disabled={loading || !!success || (!formData.noPhone && !formData.citizenPhone) || !formData.serviceId || !formData.appointmentDate || !formData.appointmentTime || selectedService?.walkInBookingEnabled === false}
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        {loading ? t('staffBooking.booking') : t('staffBooking.bookButton')}
                    </button>
                </div>
            </form>
        </Modal>
    );
}