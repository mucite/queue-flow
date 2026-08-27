import { useState, useEffect, useMemo } from 'react';
import axiosInstance from '../../api/axios';
import Modal from '../ui/Modal';
import EthiopianDateInput from '../ui/EthiopianDateInput';
import Select from '../ui/Select';
import { generateEthiopianTimeSlots, getCurrentEthiopianTime, formatEthiopianTimeWithPeriod, formatEthiopianDateOnly, standardToEthiopianTime } from '../../utils/ethiopian';
import { formatPhoneInput, isValidEthiopianPhone } from '../../utils/phoneValidation';
import { useTranslation } from 'react-i18next';
import { CircleX, IdCard, TriangleAlert } from 'lucide-react';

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
    const [existingUser, setExistingUser] = useState<{ firstName: string; fatherName: string; isOnlineUser: boolean } | null>(null);
    const [checkingUser, setCheckingUser] = useState(false);

    const [formData, setFormData] = useState({
        citizenPhone: '',
        citizenFirstName: '',
        citizenFatherName: '',
        serviceId: '',
        appointmentDate: '',
        appointmentTime: '',
        notes: '',
        needsAssistance: false,
        idType: '' as '' | IdType,
        idNumber: '',
        idHolderName: ''
    });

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
        if (!formData.serviceId) {
            setBookedSlotsByDate({});
            return;
        }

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

    // Check if user exists when phone is entered (debounced)
    useEffect(() => {
        if (!formData.citizenPhone || formData.citizenPhone.length < 10) {
            // Only clear fields if there was a previously auto-filled user
            setExistingUser(prev => {
                if (prev) {
                    // Clear name fields since they were auto-filled
                    setFormData(prevForm => ({
                        ...prevForm,
                        citizenFirstName: '',
                        citizenFatherName: ''
                    }));
                }
                return null;
            });
            return;
        }

        const timeoutId = setTimeout(async () => {
            setCheckingUser(true);
            try {
                const res = await axiosInstance.get(`/users/check-phone?phone=${formData.citizenPhone}`);
                if (res.data.exists) {
                    setExistingUser({
                        firstName: res.data.user.firstName,
                        fatherName: res.data.user.fatherName,
                        isOnlineUser: res.data.user.isOnlineUser
                    });
                    // Auto-fill name fields
                    setFormData(prev => ({
                        ...prev,
                        citizenFirstName: res.data.user.firstName,
                        citizenFatherName: res.data.user.fatherName
                    }));
                } else {
                    setExistingUser(null);
                    // Don't clear name fields here - user might be manually entering
                }
            } catch (err) {
                console.error('Error checking user:', err);
                setExistingUser(null);
            } finally {
                setCheckingUser(false);
            }
        }, 500); // 500ms debounce

        return () => clearTimeout(timeoutId);
    }, [formData.citizenPhone]);

    // Reset form when modal closes
    useEffect(() => {
        if (!open) {
            setFormData({
                citizenPhone: '',
                citizenFirstName: '',
                citizenFatherName: '',
                serviceId: services.length === 1 ? services[0]._id : '',
                appointmentDate: '',
                appointmentTime: '',
                notes: '',
                needsAssistance: false,
                idType: '',
                idNumber: '',
                idHolderName: ''
            });
            setError('');
            setSuccess('');
            setBookedSlotsByDate({});
            setExistingUser(null);
            setAvailabilityRefreshTick(0);
        }
    }, [open, services]);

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
        } catch (e) {
            return false;
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setDuplicateBooking(null);

        // Validate phone number
        if (!isValidEthiopianPhone(formData.citizenPhone)) {
            setError('Invalid phone number. Must be 10 digits starting with 09 or 07 (e.g., 0912345678)');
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
            if (!formData.idHolderName.trim() && !formData.citizenFirstName.trim()) {
                setError(t('staffBooking.idHolderLabel') + ': ' + t('staffBooking.idHolderPlaceholder'));
                return;
            }
        }

        setLoading(true);

        try {
            const response = await axiosInstance.post('/appointments/staff-assisted', {
                citizenPhone: formData.citizenPhone,
                citizenFirstName: formData.citizenFirstName || undefined,
                citizenFatherName: formData.citizenFatherName || undefined,
                serviceId: formData.serviceId,
                appointmentDate: formData.appointmentDate,
                appointmentTime: formData.appointmentTime,
                notes: formData.notes || undefined,
                needsAssistance: formData.needsAssistance,
                ...(selectedService?.requireIdVerification && {
                    idType: formData.idType,
                    idNumber: formData.idNumber.trim(),
                    idHolderName: formData.idHolderName.trim() || undefined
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
                    `✅ ${appointment.citizen.name}\n` +
                    `🎫 Queue #${String(appointment.queueNumber).padStart(3, '0')}\n` +
                    `📅 ${ethDate}\n` +
                    `🕐 ${ethTimeStr}\n` +
                    `📍 ${selectedService?.name || ''}`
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
        } catch (err: any) {
            if (err.response?.data?.error === 'WALK_IN_CAP_REACHED') {
                setError(t('staffBooking.walkInCapReached', { limit: err.response.data.limit }));
                return;
            }
            if (err.response?.data?.error === 'WALK_IN_DISABLED') {
                setError(t('staffBooking.walkInDisabled'));
                return;
            }
            // Check for duplicate booking error
            if (err.response?.data?.error === 'DUPLICATE_BOOKING' && err.response?.data?.existing) {
                const existing = err.response.data.existing;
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
                const errorMessage = err.response?.data?.message || err.response?.data?.error || err.message || 'Failed to book appointment';
                setError(errorMessage);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (field: string, value: string) => {
        if (field === 'citizenPhone') {
            const formatted = formatPhoneInput(value);
            setFormData(prev => ({ ...prev, [field]: formatted }));
            return;
        }

        if (field === 'serviceId') {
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
    useEffect(() => {
        if (success) return;
        if (formData.appointmentTime && availableTimeSlots.length > 0) {
            const isStillAvailable = availableTimeSlots.some(
                slot => slot.standardTime === formData.appointmentTime
            );
            if (!isStillAvailable) {
                setFormData(prev => ({ ...prev, appointmentTime: '' }));
                setError('Selected time is no longer available. Please select another.');
            }
        }
    }, [availableTimeSlots, formData.appointmentTime, success]);

    return (
        <Modal
            open={open}
            title={t('staffBooking.title')}
            description={t('staffBooking.subtitle')}
            onClose={onClose}
            hideActions
        >
            <div className="mb-3 bg-blue-50 border border-blue-200 rounded-lg p-2.5">
                <p className="text-sm text-blue-800">{t('staffBooking.freeBanner')}</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
                {/* Phone Number */}
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                        {t('staffBooking.fields.phone')} <span className="text-red-500">*</span>
                    </label>
                    <input
                        type="tel"
                        value={formData.citizenPhone}
                        onChange={(e) => handleInputChange('citizenPhone', e.target.value)}
                        placeholder={t('staffBooking.fields.phonePlaceholder')}
                        required
                        maxLength={10}
                        className={`w-full border-2 rounded-lg px-3 py-2 text-sm focus:ring-2 ${
                            formData.citizenPhone && !isValidEthiopianPhone(formData.citizenPhone)
                                ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                                : 'border-gray-300 focus:border-blue-500 focus:ring-blue-200'
                        }`}
                    />
                    {checkingUser && (
                        <div className="mt-1 text-xs text-gray-500">{t('staffBooking.checkingUser')}</div>
                    )}
                    {formData.citizenPhone && !isValidEthiopianPhone(formData.citizenPhone) && (
                        <div className="mt-1 text-xs text-red-600">
                            {t('staffBooking.phoneValidation')}
                        </div>
                    )}
                    {existingUser && (
                        <div className={`mt-2 inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                            existingUser.isOnlineUser
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-green-100 text-green-700'
                        }`}>
                            {t('staffBooking.existingUser', { type: existingUser.isOnlineUser ? t('staffBooking.online') : t('staffBooking.assisted') })}
                        </div>
                    )}
                </div>

                {/* Name Fields */}
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                            {t('staffBooking.fields.firstName')} {existingUser && <span className="text-xs text-gray-500">({t('staffBooking.autoFilled')})</span>}
                        </label>
                        <input
                            type="text"
                            value={formData.citizenFirstName}
                            onChange={(e) => handleInputChange('citizenFirstName', e.target.value)}
                            placeholder={t('staffBooking.fields.firstNamePlaceholder')}
                            disabled={!!existingUser}
                            className={`w-full border-2 rounded-lg px-3 py-2 text-sm ${
                                existingUser
                                    ? 'border-gray-200 bg-gray-50 text-gray-600 cursor-not-allowed'
                                    : 'border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                            }`}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                            {t('staffBooking.fields.fatherName')} {existingUser && <span className="text-xs text-gray-500">({t('staffBooking.autoFilled')})</span>}
                        </label>
                        <input
                            type="text"
                            value={formData.citizenFatherName}
                            onChange={(e) => handleInputChange('citizenFatherName', e.target.value)}
                            placeholder={t('staffBooking.fields.fatherNamePlaceholder')}
                            disabled={!!existingUser}
                            className={`w-full border-2 rounded-lg px-3 py-2 text-sm ${
                                existingUser
                                    ? 'border-gray-200 bg-gray-50 text-gray-600 cursor-not-allowed'
                                    : 'border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
                            }`}
                        />
                    </div>
                </div>

                {/* Service Selection */}
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                        {t('staffBooking.fields.service')} <span className="text-red-500">*</span>
                    </label>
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
                        <div className="mt-2 text-xs text-gray-500">
                            {selectedService.woreda || selectedService.subCity}
                            {selectedService.startTime && selectedService.endTime &&
                                ` • Hours: ${selectedService.startTime} - ${selectedService.endTime}`
                            }
                        </div>
                    )}
                </div>

                {/* ID Verification (service-controlled) */}
                {selectedService?.requireIdVerification && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-3">
                        <p className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                            <IdCard className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                            {t('staffBooking.idRequiredBanner')}
                        </p>
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">
                                {t('staffBooking.idTypeLabel')} <span className="text-red-500">*</span>
                            </label>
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
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1">
                                    {t('staffBooking.idNumberLabel')} <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={formData.idNumber}
                                    onChange={(e) => setFormData(prev => ({ ...prev, idNumber: e.target.value }))}
                                    placeholder={formData.idType ? ID_FORMAT_HINTS[formData.idType] : t('staffBooking.idNumberPlaceholder')}
                                    autoCapitalize="characters"
                                    autoCorrect="off"
                                    spellCheck={false}
                                    className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1">
                                    {t('staffBooking.idHolderLabel')}
                                </label>
                                <input
                                    type="text"
                                    value={formData.idHolderName}
                                    onChange={(e) => setFormData(prev => ({ ...prev, idHolderName: e.target.value }))}
                                    placeholder={t('staffBooking.idHolderPlaceholder')}
                                    className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                                />
                            </div>
                        </div>
                    </div>
                )}

                {/* Walk-in disabled warning */}
                {selectedService?.walkInBookingEnabled === false && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-800">
                        {t('staffBooking.walkInDisabled')}
                    </div>
                )}

                {/* Date & Time */}
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                            {t('staffBooking.fields.date')} <span className="text-red-500">*</span>
                        </label>
                        <EthiopianDateInput
                            value={formData.appointmentDate}
                            onChange={(date) => handleInputChange('appointmentDate', date)}
                            placeholder={t('staffBooking.selectDate')}
                            shouldDisableDate={shouldDisableDate}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                            {t('staffBooking.fields.time')} <span className="text-red-500">*</span>
                        </label>
                        {!formData.appointmentDate ? (
                            <div className="text-xs text-gray-500 italic py-2">
                                {t('staffBooking.selectDateFirst')}
                            </div>
                        ) : availableTimeSlots.length === 0 ? (
                            <div className="text-xs text-red-600 py-2">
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
                                <div className="mt-2 text-xs text-gray-500">
                                    {t('staffBooking.slotsAvailable', { count: availableTimeSlots.length })}
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Notes */}
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                        {t('staffBooking.fields.notes')}
                    </label>
                    <textarea
                        value={formData.notes}
                        onChange={(e) => handleInputChange('notes', e.target.value)}
                        placeholder={t('staffBooking.fields.notesPlaceholder')}
                        rows={2}
                        className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    />
                </div>

                {/* Needs Assistance checkbox */}
                <div className="flex items-start gap-2">
                    <input
                        id="needsAssistance"
                        type="checkbox"
                        checked={formData.needsAssistance}
                        onChange={(e) => setFormData(prev => ({ ...prev, needsAssistance: e.target.checked }))}
                        className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <label htmlFor="needsAssistance" className="text-sm text-gray-700">
                        <span className="font-medium">{t('staffBooking.needsAssistanceLabel')}</span>
                        <span className="block text-xs text-gray-500">{t('staffBooking.needsAssistanceHelp')}</span>
                    </label>
                </div>

                {/* Duplicate Booking Warning */}
                {duplicateBooking && (
                    <div className="bg-yellow-50 border border-yellow-400 rounded-lg p-3">
                        <div className="flex items-start gap-2">
                            <TriangleAlert className="w-5 h-5 flex-shrink-0 text-yellow-600" aria-hidden="true" />
                            <div className="flex-1">
                                <p className="text-sm font-semibold text-yellow-900 mb-1">{t('staffBooking.duplicateBooking')}</p>
                                <p className="text-xs text-yellow-800 mb-2">{t('staffBooking.duplicateMessage')}</p>
                                <div className="text-xs text-yellow-800 space-y-0.5">
                                    <p><strong>{duplicateBooking.serviceName}</strong> • {duplicateBooking.date} • {duplicateBooking.time}</p>
                                    {duplicateBooking.queueNumber && <p>Queue #{String(duplicateBooking.queueNumber).padStart(3, '0')}</p>}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Error Message */}
                {error && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                        <p className="text-sm text-red-700 flex items-start gap-2">
                            <CircleX className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{error}</span>
                        </p>
                    </div>
                )}

                {/* Success Message */}
                {success && (
                    <div className="bg-green-50 border-2 border-green-400 rounded-lg p-4">
                        <div className="text-center mb-2">
                            <p className="text-sm font-bold text-green-800 mb-3">{t('staffBooking.writeOnPaper')}</p>
                        </div>
                        <pre className="text-base text-green-900 whitespace-pre-wrap font-mono font-semibold leading-relaxed">{success}</pre>
                    </div>
                )}

                {/* Action Buttons */}
                <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        {t('common.cancel')}
                    </button>
                    <button
                        type="submit"
                        disabled={loading || !!success || !formData.citizenPhone || !formData.serviceId || !formData.appointmentDate || !formData.appointmentTime || selectedService?.walkInBookingEnabled === false}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {loading ? t('staffBooking.booking') : t('staffBooking.bookButton')}
                    </button>
                </div>

                {/* Info Box */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-2.5 text-xs text-blue-700">
                    {t('staffBooking.noSms')}
                </div>
            </form>
        </Modal>
    );
}