import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SearchInput from '../../components/ui/SearchInput';
import { Field } from '../../components/ui/Field';
import { useLocation, useNavigate } from 'react-router-dom';
import axiosInstance from '../../api/axios';
import axios from 'axios';
import Layout from '../../components/layout/Layout';
import Calendar from '../../components/ui/Calendar';
import { useTranslation } from 'react-i18next';
import {
    Banknote,
    BookOpen,
    Briefcase,
    Building,
    Building2,
    Bus,
    Car,
    CarTaxiFront,
    ClipboardList,
    Clock,
    Footprints,
    Globe,
    Hospital,
    IdCard,
    Landmark,
    Lightbulb,
    MapPin,
    Package,
    PersonStanding,
    Scale,
    Scissors,
    Store,
    Truck,
    type LucideIcon,
} from 'lucide-react';
import { useServices } from '../../hooks/useQueries';
import {
    generateEthiopianTimeSlots,
    formatEthiopianTimeWithPeriod,
    createEthiopianDateTime,
    getCurrentEthiopianTime,
} from '../../utils/ethiopian';
import { ADDIS_ABABA_SUBCITIES } from '../../data/subcities';
import { Turnstile } from '@marsidev/react-turnstile';
import { localizedApiMessage } from '../../utils/errorHandler';

// How long an abandoned booking still counts as "in progress". Past this the
// selections are kept but the flow starts from the beginning again.
const DRAFT_RESUME_WINDOW_MS = 60 * 60 * 1000;

const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
const isTurnstileEnabled = Boolean(turnstileSiteKey);
import OTPVerificationModal from '../../components/modals/OTPVerificationModal';
import { safeExternalUrl } from '../../utils/sanitize';

interface BreakPeriod {
    startTime: string;
    endTime: string;
    type: 'lunch' | 'coffee' | 'meeting' | 'custom';
    label?: string;
    daysOfWeek?: number[]; // 0=Sunday, 1=Monday, ..., 6=Saturday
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
    subCity?: string;
    subcity?: string;
    woreda?: string;
    area?: string;
    landmark?: string;
    mapUrl?: string;
    address?: string;
    providerName?: string;
    branch?: string;
    category?: string;
    slotInterval?: number; // in minutes
    deskCount?: number;
    availableDays?: number[];
    startTime?: string;
    endTime?: string;
    breakPeriods?: BreakPeriod[];
    requireIdVerification?: boolean;
    acceptedIdTypes?: IdType[];
}

interface ServiceCategory {
    _id: string;
    services: Service[];
    count: number;
}

// Category metadata for UI display
const CATEGORY_INFO: Record<string, { icon: LucideIcon; label: string; labelAm: string }> = {
    'PASSPORT_IMMIGRATION': { icon: BookOpen, label: 'Passport & Immigration', labelAm: 'ፓስፖርት እና ኢሚግሬሽን' },
    'TRANSPORT_VEHICLES': { icon: Car, label: 'Transport & Vehicles', labelAm: 'መጓጓዣ እና ተሽከርካሪዎች' },
    'CIVIL_REGISTRATION': { icon: ClipboardList, label: 'Birth & Legal Documents', labelAm: 'የልደት እና ሕጋዊ ሰነዶች' },
    'TAX_REVENUE': { icon: Briefcase, label: 'Tax & Revenue', labelAm: 'ግብር እና ገቢ' },
    'MAJOR_HOSPITALS': { icon: Hospital, label: 'Major Hospitals', labelAm: 'ዋና ሆስፒታሎች' },
    'BUSINESS_TRADE': { icon: Banknote, label: 'Business & Trade', labelAm: 'ንግድ እና ንግድ' },
    'BANKING_FINANCE': { icon: Landmark, label: 'Banking & Finance', labelAm: 'የባንክ እና የፋይናንስ' },
    'EMBASSY_CONSULAR': { icon: Globe, label: 'Embassy Services', labelAm: 'የኤምባሲ አገልግሎቶች' },
    'LEGAL_NOTARY': { icon: Scale, label: 'Legal & Notary', labelAm: 'ሕግ እና ኖታሪ' },
    'LAND_PROPERTY': { icon: Building, label: 'Land & Property', labelAm: 'መሬት እና ንብረት' },
    'BEAUTY_SALON': { icon: Scissors, label: 'Hair Salons & Barbers', labelAm: 'የፀጉር ሳሎን እና ፀጉር ስራ' },
    'OTHER': { icon: Package, label: 'Other Services', labelAm: 'ሌሎች አገልግሎቶች' }
};

function parseAvailabilityData(appointments: { appointmentDate: string }[]): Record<string, Record<string, number>> {
    const booked: Record<string, Record<string, number>> = {};
    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Addis_Ababa',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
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

export default function BookAppointment() {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();

    // Use TanStack Query for services (cached & deduplicated)
    const { data: services = [], error: servicesError } = useServices();

    const [selectedSubcity, setSelectedSubcity] = useState('');
    const [selectedArea, setSelectedArea] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');
    const [serviceSearch, setServiceSearch] = useState('');
    const [serviceId, setServiceId] = useState('');
    const [date, setDate] = useState('');
    const [selectedTime, setSelectedTime] = useState('');
    const [travelTime, setTravelTime] = useState(60); // Default: 60 minutes (1 hour) - typical for Addis Ababa subcity/woreda travel
    const [bookedSlotsByDate, setBookedSlotsByDate] = useState<Record<string, Record<string, number>>>({});
    const [error, setError] = useState('');
    const [step, setStep] = useState(1);
    const [groupedServices, setGroupedServices] = useState<ServiceCategory[]>([]);
    const [turnstileToken, setTurnstileToken] = useState<string>('');
    const [showOTPModal, setShowOTPModal] = useState(false);
    const [userPhone, setUserPhone] = useState('');
    const [phoneVerified, setPhoneVerified] = useState(false);
    const [showTurnstile, setShowTurnstile] = useState(false);
    const [loadingServices, setLoadingServices] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [clockTick, setClockTick] = useState(0); // ticks every minute to expire past slots
    const [idType, setIdType] = useState<IdType | ''>('');
    const [idNumber, setIdNumber] = useState('');
    const [idHolderName, setIdHolderName] = useState('');
    // Set once a booking succeeds; drives the confirmation screen. Holding the
    // details here avoids re-fetching what we already know at the exact moment
    // the customer most wants to see it.
    const [confirmation, setConfirmation] = useState<{
        appointmentId?: string;
        queueNumber?: number;
        serviceName: string;
        providerName?: string;
        location: string;
        date: string;
        time: string;
    } | null>(null);

    // Tick every minute so past time slots auto-disappear without waiting for a poll
    useEffect(() => {
        const id = setInterval(() => setClockTick(t => t + 1), 60_000);
        return () => clearInterval(id);
    }, []);

    const alertRef = useRef<HTMLDivElement | null>(null);
    const getSubcity = (service: Service) => service.subCity || service.subcity || '';

    // Only the sub-cities that actually have something bookable.
    //
    // This was once derived from the loaded services and reverted, because an
    // empty or filtered service list left the step with nothing to pick and no
    // explanation. The answer to that is an explanation, not eleven choices of
    // which ten are dead ends: /services/areas is asked directly, an empty
    // answer is stated in words below, and a failed request falls back to the
    // full list so a lookup problem can never hide the step.
    //
    // Loading, answered and failed are three states, not two. One null standing
    // for both "not asked yet" and "ask failed", with both falling back to the
    // full list, painted all eleven sub-cities on the first frame and then
    // collapsed them the moment the lookup landed.
    const [areaLookup, setAreaLookup] = useState<
        { status: 'loading' } | { status: 'ready'; subcities: Set<string> } | { status: 'failed' }
    >({ status: 'loading' });

    useEffect(() => {
        let cancelled = false;
        axiosInstance.get('/services/areas')
            .then(({ data }) => {
                if (cancelled) return;
                const names: string[] = (data?.items || []).map((a: { subCity: string }) => a.subCity);
                setAreaLookup({ status: 'ready', subcities: new Set(names) });
            })
            .catch(() => { if (!cancelled) setAreaLookup({ status: 'failed' }); });
        return () => { cancelled = true; };
    }, []);

    const subcities = useMemo(
        () => ADDIS_ABABA_SUBCITIES
            .map(sc => sc.nameEn)
            .filter(name => areaLookup.status !== 'ready' || areaLookup.subcities.has(name))
            .sort(),
        [areaLookup]
    );

    const areas = useMemo(() => {
        let filtered = services;
        if (selectedSubcity) {
            filtered = filtered.filter((s: Service) => getSubcity(s) === selectedSubcity);
        }
        const unique = Array.from(new Set(filtered.map((s: Service) => s.area).filter(Boolean))) as string[];
        return unique.sort();
    }, [services, selectedSubcity]);

    // Search across every subcity, not only the one picked in step 1. Results
    // are keyed by query so a slow response for an old query is never shown.
    const [globalSearch, setGlobalSearch] = useState<{ q: string; items: Service[] }>({ q: '', items: [] });
    const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
    const trimmedSearch = serviceSearch.trim();
    useEffect(() => {
        if (step !== 2 || trimmedSearch.length < 2) return;
        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            try {
                const res = await axiosInstance.get('/services', {
                    params: { q: trimmedSearch, limit: 20, onlyActive: true },
                    signal: controller.signal,
                });
                const items: Service[] = Array.isArray(res.data) ? res.data : res.data?.items || [];
                setGlobalSearch({ q: trimmedSearch, items });
            } catch {
                // Local results still show; the wider search is a bonus
            }
        }, 300);
        return () => { window.clearTimeout(timer); controller.abort(); };
    }, [trimmedSearch, step]);

    const totalServicesInSubcity = useMemo(
        () => groupedServices.reduce((n, c) => n + c.count, 0),
        [groupedServices]
    );

    const otherSubcityResults = useMemo(() => {
        if (trimmedSearch.length < 2 || globalSearch.q !== trimmedSearch) return [];
        return globalSearch.items.filter(s => getSubcity(s) !== selectedSubcity).slice(0, 8);
    }, [globalSearch, trimmedSearch, selectedSubcity]);

    const selectedService = useMemo(() => {
        if (!serviceId) return null;
        const pools: Service[][] = [services, groupedServices.flatMap(c => c.services), globalSearch.items];
        for (const pool of pools) {
            const found = pool.find((s: Service) => s._id === serviceId);
            if (found) return found;
        }
        return null;
    }, [serviceId, services, groupedServices, globalSearch]);

    const filteredGroupedServices = useMemo(() => {
        const q = serviceSearch.trim().toLowerCase();
        const matchesSearch = (s: Service) => {
            if (!q) return true;
            const hay = [s.name, s.area, s.landmark, s.branch, s.providerName, s.address]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return hay.includes(q);
        };
        const matchesArea = (s: Service) => !selectedArea || (s.area || '') === selectedArea;
        return groupedServices
            .map(cat => {
                const filtered = cat.services.filter(s => matchesArea(s) && matchesSearch(s));
                return { ...cat, services: filtered, count: filtered.length };
            })
            .filter(cat => cat.services.length > 0);
    }, [groupedServices, selectedArea, serviceSearch]);

    // A category chip only narrows the list while it still has matches
    const activeCategory = !trimmedSearch && groupedServices.some(c => c._id === selectedCategory) ? selectedCategory : '';
    const visibleCategories = activeCategory
        ? filteredGroupedServices.filter(c => c._id === activeCategory)
        : filteredGroupedServices;

    const nextStep = () => {
        setError('');

        // Validate step 1: Location only — fetch services then advance
        if (step === 1) {
            if (!selectedSubcity) {
                setError(t('bookAppointment.selectSubcityError', 'Please select a subcity'));
                alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            fetchGroupedServices(true); // advance step after data loads
            return;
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

    // Reset back to a fresh booking, keeping the remembered location so the
    // "book another" path starts where the customer already is.
    const startNewBooking = () => {
        setConfirmation(null);
        setServiceId('');
        setDate('');
        setSelectedTime('');
        setIdType('');
        setIdNumber('');
        setIdHolderName('');
        setTurnstileToken('');
        setError('');
        setStep(selectedSubcity ? 2 : 1);
        if (selectedSubcity) fetchGroupedServices();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // Return to the first step in one action. Stepping back through each screen
    // to change location was the only route before this.
    const cancelBooking = () => {
        setServiceId('');
        setDate('');
        setSelectedTime('');
        setSelectedArea('');
        setSelectedCategory('');
        setServiceSearch('');
        setIdType('');
        setIdNumber('');
        setIdHolderName('');
        setTurnstileToken('');
        setError('');
        setStep(1);
        try {
            localStorage.removeItem('bookingDraft');
        } catch { /* nothing to clear */ }
        window.scrollTo({ top: 0, behavior: 'smooth' });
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
        setSelectedArea('');
        setSelectedCategory('');
        setServiceId('');
        setSelectedTime('');
        setGroupedServices([]);
    };

    const handleAreaChange = (value: string) => {
        setSelectedArea(value);
        setSelectedCategory('');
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
    const fetchGroupedServices = useCallback(async (advanceStep = false) => {
        if (!selectedSubcity) return;

        setLoadingServices(true);
        try {
            const response = await axiosInstance.get('/services', {
                params: {
                    subCity: selectedSubcity,
                    groupByCategory: true,
                    onlyActive: true
                }
            });

            if (response.data.groupedByCategory) {
                setGroupedServices(response.data.categories || []);
            }
            if (advanceStep) setStep(prev => Math.min(prev + 1, 3));
        } catch (err) {
            console.error('Failed to fetch grouped services:', err);
            queueMicrotask(() => setError(t('bookAppointment.loadServicesError')));
        } finally {
            setLoadingServices(false);
        }
    }, [selectedSubcity, t]);

    useEffect(() => {
        axiosInstance.get('/users/me')
            .then(userRes => {
                setUserPhone(userRes.data?.phone || '');
                setPhoneVerified(userRes.data?.phoneVerified || false);
            })
            .catch(err => console.error('Failed to load profile:', err));
    }, []);

    // Handle services loading error
    useEffect(() => {
        if (servicesError) {
            queueMicrotask(() => setError(t('bookAppointment.loadServicesError')));
        }
    }, [servicesError, t]);

    // Persist the in-progress booking so an interrupted customer can resume.
    // The restore effect below has always existed, but nothing ever wrote the
    // draft, so resuming never actually worked.
    useEffect(() => {
        if (confirmation) return;
        if (!selectedSubcity && !serviceId && !date) return;
        try {
            localStorage.setItem('bookingDraft', JSON.stringify({
                selectedSubcity, selectedArea, selectedCategory, serviceId, date, selectedTime,
                savedAt: Date.now(),
            }));
        } catch { /* storage unavailable, resuming is a convenience, not required */ }
    }, [confirmation, selectedSubcity, selectedArea, selectedCategory, serviceId, date, selectedTime]);

    // A "book again" hand-off from the appointment history: the service is
    // already chosen, so skip straight to date & time. Takes precedence over
    // any saved draft, since it is an explicit request made just now.
    const rebookState = (location.state as { rebook?: { serviceId: string; subcity: string } } | null)?.rebook;
    useEffect(() => {
        if (!rebookState?.serviceId) return;
        queueMicrotask(() => {
            if (rebookState.subcity) setSelectedSubcity(rebookState.subcity);
            setServiceId(rebookState.serviceId);
            setStep(3);
            fetchGroupedServices();
        });
        // Clear it so a refresh or back-navigation does not re-trigger the jump.
        navigate('.', { replace: true, state: null });
    }, [rebookState, fetchGroupedServices, navigate]);

    // Restore draft from localStorage once on mount
    useEffect(() => {
        if (rebookState?.serviceId) return;
        const draftRaw = localStorage.getItem('bookingDraft');
        if (!draftRaw) {
            // No draft in progress: fall back to where this customer booked
            // last, so a returning customer opens on their usual location.
            try {
                const last = JSON.parse(localStorage.getItem('lastBooking') || 'null');
                if (last?.subcity) {
                    queueMicrotask(() => {
                        setSelectedSubcity(last.subcity);
                        setSelectedArea(last.area || '');
                    });
                }
            } catch { /* ignore malformed value */ }
            return;
        }
        try {
            const draft = JSON.parse(draftRaw);
            // Batch state updates together to avoid cascading renders
            queueMicrotask(() => {
                setSelectedSubcity(draft.selectedSubcity || '');
                setSelectedArea(draft.selectedArea || '');
                setSelectedCategory(draft.selectedCategory || '');
                setServiceId(draft.serviceId || '');
                setDate(draft.date || '');
                setSelectedTime(draft.selectedTime || '');
                // Only resume mid-flow while the draft is still fresh. Without
                // this, a service picked days ago dropped the customer straight
                // into "Choose Service" on their next visit — including right
                // after logging in, where it reads as the app losing its place
                // rather than restoring theirs.
                const isFresh = typeof draft.savedAt === 'number'
                    && Date.now() - draft.savedAt < DRAFT_RESUME_WINDOW_MS;
                const restoredStep = !isFresh ? 1 : draft.date ? 3 : draft.serviceId ? 2 : 1;
                setStep(restoredStep);
                // Re-fetch grouped services if we're on step 2 or 3
                if (restoredStep >= 2 && draft.selectedSubcity) {
                    fetchGroupedServices();
                }
            });
        } catch (err) {
            console.error('Failed to restore booking draft', err);
        }
    }, [fetchGroupedServices, rebookState]);

    // Load booked slots when service changes
    useEffect(() => {
        if (!serviceId) {
            queueMicrotask(() => setBookedSlotsByDate({}));
            return;
        }

        const fetchAvailability = () => {
            axiosInstance.get(`/appointments/availability?serviceId=${serviceId}`)
                .then(res => {
                    const newData = parseAvailabilityData(res.data);
                    // Only update state when data actually changed to avoid unnecessary re-renders
                    setBookedSlotsByDate(prev =>
                        JSON.stringify(prev) === JSON.stringify(newData) ? prev : newData
                    );
                })
                .catch(err => console.error('Failed to fetch booked slots', err));
        };

        // Initial fetch
        fetchAvailability();

        // Refresh availability every 10 seconds when on step 3 (time selection)
        let intervalId: ReturnType<typeof setInterval> | null = null;
        if (step === 3) {
            intervalId = setInterval(fetchAvailability, 10000);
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

    const timeSlots = useMemo(() => {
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
    }, [selectedService, bookedSlotsByDate, date, clockTick]);

    // Validate the selected time when date/bookings/service changes
    useEffect(() => {
        if (!date || step !== 3) return;

        const unavailableMsg = t('bookAppointment.selectedTimeUnavailable');

        if (selectedTime && !timeSlots.some(slot => slot.standardTime === selectedTime)) {
            if (error !== unavailableMsg) {
                queueMicrotask(() => {
                    setSelectedTime('');
                    setError(unavailableMsg);
                });
            }
        } else if (!selectedTime && error === unavailableMsg) {
            queueMicrotask(() => setError(''));
        }
    }, [date, timeSlots, selectedTime, step, t, error]);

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
        setShowOTPModal(false);
        setPhoneVerified(true);
        await submitBooking();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!selectedSubcity || !serviceId) {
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

        if (selectedService?.requireIdVerification) {
            if (!idType) {
                setError(t('bookAppointment.idTypeRequired', 'Please choose which ID you will present.'));
                alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            const cleanId = idNumber.toUpperCase().replace(/[^A-Z0-9]/g, '');
            const idFormatError = (() => {
                if (idType === 'FAYDA') return /^\d{12}$/.test(cleanId) ? null : t('bookAppointment.faydaIdInvalid', 'Fayda ID (FAN) must be exactly 12 digits.');
                if (idType === 'PASSPORT') return /^[A-Z0-9]{6,12}$/.test(cleanId) ? null : t('bookAppointment.passportInvalid', 'Passport number must be 6–12 letters or numbers.');
                return /^[A-Z0-9]{4,20}$/.test(cleanId) ? null : t('bookAppointment.idNumberInvalid', 'ID number must be 4–20 letters or numbers.');
            })();
            if (idFormatError) {
                setError(idFormatError);
                alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            if (idHolderName.trim().length < 2) {
                setError(t('bookAppointment.idHolderRequired', 'Please enter the name exactly as it appears on the ID.'));
                alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
        }

        if (!phoneVerified) {
            setShowOTPModal(true);
            return;
        }

        await submitBooking();
    };

    const submitBooking = async () => {
        setError('');
        setSubmitting(true);

        try {
            const appointmentDate = createEthiopianDateTime(date, selectedTime);

            const response = await axiosInstance.post('/appointments', {
                serviceId,
                appointmentDate,
                estimatedTravelMinutes: travelTime,
                turnstileToken,
                ...(selectedService?.requireIdVerification ? {
                    idType,
                    idNumber: idNumber.trim(),
                    idHolderName: idHolderName.trim(),
                } : {}),
            });

            localStorage.removeItem('bookingDraft');
            // Remember the choice so a returning customer starts further along.
            try {
                localStorage.setItem('lastBooking', JSON.stringify({
                    subcity: selectedSubcity,
                    area: selectedArea,
                    serviceId,
                }));
            } catch { /* storage unavailable, smart defaults are optional */ }

            setConfirmation({
                appointmentId: response.data?._id,
                queueNumber: response.data?.queueNumber,
                serviceName: selectedService?.name || '',
                providerName: selectedService?.providerName,
                location: [selectedService?.subCity, selectedService?.woreda && `Woreda ${selectedService.woreda}`]
                    .filter(Boolean).join(', '),
                date,
                time: selectedTime,
            });
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err: unknown) {
            console.error('Booking error:', err);
            let message = t('bookAppointment.bookError');

            if (axios.isAxiosError(err)) {
                const code = err.response?.data?.error;
                if (code === 'CUSTOMER_BLOCKED') {
                    message = t('bookAppointment.customerBlocked', 'You are temporarily blocked from booking with this business due to repeated no-shows. Please contact the business to resolve.');
                } else if (code === 'TIER_LIMIT_REACHED') {
                    message = t('bookAppointment.tierLimitReached', 'This business has reached its monthly appointment limit. Please try again next month or pick another provider.');
                } else if (err.response?.data?.message) {
                    message = localizedApiMessage(err.response.data);
                } else if (code) {
                    message = code;
                } else if (err.message) {
                    message = err.message;
                }
            } else if (err instanceof Error) {
                message = err.message;
            } else if (typeof err === 'string') {
                message = err;
            }

            if (message.toLowerCase().includes('already have an') && message.toLowerCase().includes('appointment')) {
                message = t('bookAppointment.duplicateAppointmentError');
            }

            setError(message);
            alertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });

            if (message.toLowerCase().includes('slot is already booked') && serviceId) {
                axiosInstance.get(`/appointments/availability?serviceId=${serviceId}`)
                    .then(res => setBookedSlotsByDate(parseAvailabilityData(res.data)));
            }
        } finally {
            setSubmitting(false);
        }
    };


    return (
        <Layout>
            <div className="max-w-3xl mx-auto bg-white p-10 rounded-2xl shadow-xl border border-gray-100 mt-10 mb-10 transition-all">
                {confirmation ? (
                    <div className="text-center">
                        <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-green-50 flex items-center justify-center">
                            <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                        <h2 className="text-3xl font-extrabold text-gray-900">{t('bookAppointment.confirmed.title')}</h2>
                        <p className="text-gray-500 mt-2">{t('bookAppointment.confirmed.subtitle')}</p>

                        {typeof confirmation.queueNumber === 'number' && (
                            <div className="mt-8 inline-flex flex-col items-center bg-blue-50 border-2 border-blue-100 rounded-2xl px-10 py-6">
                                <span className="text-xs font-bold uppercase tracking-wider text-blue-500">
                                    {t('bookAppointment.confirmed.queueNumber')}
                                </span>
                                <span className="text-5xl font-extrabold text-blue-700 leading-tight mt-1">
                                    {confirmation.queueNumber}
                                </span>
                            </div>
                        )}

                        <div className="mt-8 text-left bg-gray-50/60 rounded-2xl border border-gray-100 divide-y divide-gray-100">
                            {[
                                [t('bookAppointment.serviceLabel', 'Service'), confirmation.serviceName],
                                [t('bookAppointment.confirmed.provider'), confirmation.providerName],
                                [t('bookAppointment.confirmed.location'), confirmation.location],
                                [t('bookAppointment.dateLabel', 'Date'), confirmation.date],
                                [t('bookAppointment.timeLabel', 'Time'), confirmation.time],
                            ].filter(([, value]) => Boolean(value)).map(([label, value]) => (
                                <div key={label} className="flex justify-between items-start gap-4 px-5 py-3.5">
                                    <span className="text-sm text-gray-500">{label}</span>
                                    <span className="text-sm font-bold text-gray-900 text-right">{value}</span>
                                </div>
                            ))}
                        </div>

                        <div className="mt-6 flex items-start gap-3 text-left bg-amber-50/70 border border-amber-100 rounded-xl px-4 py-3">
                            <Lightbulb className="w-5 h-5 flex-shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
                            <p className="text-sm text-amber-900">{t('bookAppointment.confirmed.nextSteps')}</p>
                        </div>

                        <div className="mt-8 flex flex-col sm:flex-row gap-3">
                            <button
                                onClick={() => navigate(confirmation.appointmentId ? `/queue?highlight=${confirmation.appointmentId}` : '/queue')}
                                className="flex-1 px-8 py-4 rounded-xl bg-blue-600 text-white font-bold shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all active:scale-95"
                            >
                                {t('bookAppointment.confirmed.viewQueue')}
                            </button>
                            <button
                                onClick={startNewBooking}
                                className="flex-1 px-8 py-3.5 rounded-xl border-2 border-gray-200 font-bold text-gray-700 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-900 transition-all active:scale-95"
                            >
                                {t('bookAppointment.confirmed.bookAnother')}
                            </button>
                        </div>
                    </div>
                ) : (
                <>
                <div className="text-center mb-10">
                    <h2 className="text-3xl font-extrabold text-gray-900">{t('bookAppointment.title')}</h2>
                    <p className="text-gray-500 mt-2">{t('bookAppointment.subtitle')}</p>
                </div>
                
                {/* Stepper Header */}
                <div className="flex items-start justify-between mb-8 md:mb-10 max-w-md mx-auto px-2">
                    {([
                        [1, t('bookAppointment.stepLabels.location')],
                        [2, t('bookAppointment.stepLabels.selectService')],
                        [3, t('bookAppointment.stepLabels.dateTime')],
                    ] as [number, string][]).map(([s, label]) => (
                        <div key={s} className="flex items-start flex-1 last:flex-none">
                            <div className="flex flex-col items-center gap-1.5 w-16 md:w-20 shrink-0">
                                <div className={`w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center font-bold text-base md:text-lg shadow-sm transition-all ${step > s ? 'bg-blue-600 text-white shadow-blue-200' : step === s ? 'bg-blue-600 text-white shadow-blue-200 ring-4 ring-blue-100' : 'bg-gray-100 text-gray-400'}`}>
                                    {step > s ? (
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                        </svg>
                                    ) : s}
                                </div>
                                {/* Naming each step means the number is no longer the only cue
                                    for what this stage of the flow actually is. */}
                                <span className={`text-[10px] md:text-xs font-bold text-center leading-tight ${step >= s ? 'text-blue-700' : 'text-gray-400'}`}>
                                    {label}
                                </span>
                            </div>
                            {s < 3 && <div className={`flex-1 h-1 mt-5 md:mt-6 rounded-full transition-all ${step > s ? 'bg-blue-600' : 'bg-gray-100'}`}></div>}
                        </div>
                    ))}
                </div>

                {/* Kept out of the footer deliberately. Beside Confirm it was a
                    third competing action, and one misclick discarded a booking the
                    customer had just finished filling in. */}
                {step > 1 && (
                    <div className="text-center -mt-4 mb-6">
                        <button
                            type="button"
                            onClick={cancelBooking}
                            className="text-xs font-bold text-gray-400 hover:text-gray-700 underline transition-colors"
                        >
                            {t('bookAppointment.startOver', 'Restart')}
                        </button>
                    </div>
                )}

                {error && (
                    <div ref={alertRef} className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl relative mb-6 text-sm font-medium" role="alert">
                        {error}
                    </div>
                )}

                {step === 1 && (
                    <div className="space-y-8">
                        {/* Subcity cards */}
                        <div className="space-y-3">
                            <div className="text-sm font-medium text-gray-700">{t('bookAppointment.subcityLabel')}</div>
                            {areaLookup.status === 'ready' && subcities.length === 0 && (
                                <p className="text-sm text-gray-600 bg-gray-50 border border-gray-100 rounded-xl px-4 py-4 leading-relaxed">
                                    {t('bookAppointment.noAreasYet', 'No businesses are taking online bookings yet. Please check back soon.')}
                                </p>
                            )}
                            {/* Placeholders hold the grid's shape while the lookup
                                is in flight, so nothing is offered that could be
                                withdrawn a moment later. */}
                            {areaLookup.status === 'loading' && (
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" aria-hidden="true">
                                    {[0, 1, 2, 3].map(i => (
                                        <div key={i} className="rounded-xl border border-gray-100 bg-gray-50 px-4 py-5 animate-pulse">
                                            <div className="h-3.5 w-3/5 rounded bg-gray-200" />
                                            <div className="mt-2 h-3 w-2/5 rounded bg-gray-200/80" />
                                        </div>
                                    ))}
                                </div>
                            )}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                {areaLookup.status !== 'loading' && subcities.map(sc => {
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

                        {/* Area pills — only shown after subcity is picked, optional narrow-down */}
                        {selectedSubcity && areas.length > 0 && (
                            <div className="space-y-3">
                                <label className="text-xs font-bold uppercase tracking-wider ml-1 text-gray-400">
                                    {t('bookAppointment.areaLabel', 'Neighborhood')} <span className="font-normal text-gray-300">({t('bookAppointment.optional', 'optional')})</span>
                                </label>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleAreaChange('')}
                                        className={`px-3 py-2.5 rounded-xl border-2 text-sm font-bold text-center transition-all active:scale-95 ${
                                            selectedArea === ''
                                                ? 'border-blue-500 bg-blue-500 text-white shadow-md shadow-blue-100'
                                                : 'border-gray-100 bg-white text-gray-700 hover:border-blue-200 hover:bg-blue-50/40'
                                        }`}
                                    >
                                        {t('bookAppointment.allAreas', 'All areas')}
                                    </button>
                                    {areas.map(a => {
                                        const isSelected = selectedArea === a;
                                        return (
                                            <button
                                                key={a}
                                                type="button"
                                                onClick={() => handleAreaChange(a)}
                                                className={`px-3 py-2.5 rounded-xl border-2 text-sm font-bold text-center transition-all active:scale-95 ${
                                                    isSelected
                                                        ? 'border-blue-500 bg-blue-500 text-white shadow-md shadow-blue-100'
                                                        : 'border-gray-100 bg-white text-gray-700 hover:border-blue-200 hover:bg-blue-50/40'
                                                }`}
                                            >
                                                {a}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <div className="flex justify-end pt-6 border-t border-gray-50 mt-8">
                            <button
                                onClick={nextStep}
                                disabled={!selectedSubcity || loadingServices}
                                className={`px-7 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 flex items-center gap-2 ${
                                    selectedSubcity && !loadingServices
                                        ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200'
                                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                }`}
                            >
                                {loadingServices && (
                                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                                    </svg>
                                )}
                                {loadingServices ? t('common.loading', 'Loading...') : t('bookAppointment.nextStep')}
                            </button>
                        </div>
                    </div>
                )}

                {step === 2 && (
                    <div className="space-y-6">
                        <div className="space-y-4">
                            <div className="flex items-center justify-between gap-3 px-1">
                                <div className="text-sm text-gray-600">
                                    {t('bookAppointment.servicesIn', {
                                        count: totalServicesInSubcity,
                                        subcity: i18n.language === 'am'
                                            ? (ADDIS_ABABA_SUBCITIES.find(sc => sc.nameEn.toLowerCase() === selectedSubcity.toLowerCase())?.nameAm || selectedSubcity)
                                            : selectedSubcity,
                                        defaultValue: '{{count}} services in {{subcity}}',
                                    })}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => { setError(''); setStep(1); }}
                                    className="text-sm font-semibold text-blue-600 hover:text-blue-700 shrink-0"
                                >
                                    {t('bookAppointment.changeSubcity', 'Change')}
                                </button>
                            </div>

                            <div className="relative">
                                <SearchInput
                                    value={serviceSearch}
                                    onChange={setServiceSearch}
                                    placeholder={t('bookAppointment.searchServicesPlaceholder', 'Search services, branches, landmarks...')}
                                    label={t('bookAppointment.searchServicesLabel', 'Search services')}
                                />
                                {serviceSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setServiceSearch('')}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                        aria-label={t('common.clear', 'Clear')}
                                    >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                )}
                            </div>

                            {!trimmedSearch && groupedServices.length > 1 && (
                                <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1" role="tablist" aria-label={t('bookAppointment.categories', 'Categories')}>
                                    {[{ _id: '', count: groupedServices.reduce((n, c) => n + c.count, 0) }, ...groupedServices].map(cat => {
                                        const info = cat._id ? (CATEGORY_INFO[cat._id] || CATEGORY_INFO['OTHER']) : null;
                                        const label = info ? (i18n.language === 'am' ? info.labelAm : info.label) : t('bookAppointment.allCategories', 'All');
                                        const active = activeCategory === cat._id;
                                        return (
                                            <button
                                                key={cat._id || 'all'}
                                                type="button"
                                                role="tab"
                                                aria-selected={active}
                                                onClick={() => setSelectedCategory(cat._id)}
                                                className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold border transition ${
                                                    active ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-gray-200 text-gray-700 hover:border-blue-300'
                                                }`}
                                            >
                                                {info && <info.icon className="w-4 h-4" aria-hidden="true" />}
                                                {label}
                                                <span className={active ? 'text-blue-100' : 'text-gray-400'}>{cat.count}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {visibleCategories.length > 0 ? (
                                <div className="space-y-6">
                                    {visibleCategories.map((category: ServiceCategory) => {
                                        const categoryInfo = CATEGORY_INFO[category._id] || CATEGORY_INFO['OTHER'];
                                        const categoryLabel = i18n.language === 'am' ? categoryInfo.labelAm : categoryInfo.label;

                                        return (
                                            <section key={category._id} className="space-y-3">
                                                {visibleCategories.length > 1 && (
                                                    <h3 className="flex items-center gap-2 px-1 text-sm font-bold text-gray-700">
                                                        <categoryInfo.icon className="w-4 h-4 text-gray-500" aria-hidden="true" />
                                                        {categoryLabel}
                                                        <span className="font-semibold text-gray-400">{category.count}</span>
                                                    </h3>
                                                )}
                                                    <div className="space-y-3">
                                                        {(() => {
                                                            const svcs: Service[] = category.services;
                                                            const branches = Array.from(new Set(svcs.map(s => (s.branch || '').trim()).filter(Boolean)));
                                                            const multiBranch = branches.length >= 2;
                                                            const sorted = multiBranch
                                                                ? [...svcs].sort((a, b) => (a.branch || '\uFFFF').localeCompare(b.branch || '\uFFFF'))
                                                                : svcs;
                                                            const CATEGORY_PREVIEW = 5;
                                                            // Previews only in the mixed "All" view; a picked category or a search shows everything
                                                            const showAll = !!trimmedSearch || !!activeCategory || expandedCategories[category._id] || sorted.length <= CATEGORY_PREVIEW + 1;
                                                            const visible = showAll ? sorted : sorted.slice(0, CATEGORY_PREVIEW);
                                                            let prevBranch: string | null = null;
                                                            return (<>{visible.map((s: Service) => {
                                                                const b = (s.branch || '').trim();
                                                                const showHeader = multiBranch && b !== (prevBranch ?? '\uFFFE');
                                                                prevBranch = b;
                                                                return (
                                                                    <Fragment key={s._id}>
                                                                        {showHeader && (
                                                                            <div className="px-1 pt-2 pb-0.5 text-xs font-bold text-gray-500 uppercase tracking-wide">
                                                                                <Building2 className="w-3.5 h-3.5 inline-block -mt-0.5 mr-1" aria-hidden="true" />
                                                                                {b || t('bookAppointment.otherBranch', 'Other')}
                                                                            </div>
                                                                        )}
                                                            <div
                                                                role="button"
                                                                tabIndex={0}
                                                                aria-pressed={serviceId === s._id}
                                                                onClick={() => handleServiceChange(s._id)}
                                                                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleServiceChange(s._id); } }}
                                                                className={`p-4 border-2 rounded-xl cursor-pointer transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                                                                    serviceId === s._id
                                                                        ? 'border-blue-600 bg-blue-50/50 shadow-sm'
                                                                        : 'border-gray-100 hover:border-blue-200 hover:bg-blue-50/20'
                                                                }`}
                                                            >
                                                                <div className="flex items-start justify-between gap-2">
                                                                    <div className="font-bold text-gray-900">{s.name}</div>
                                                                    {s.branch && (
                                                                        <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                                                                            <Building2 className="w-3 h-3" aria-hidden="true" />
                                                                            {s.branch}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                {s.providerName && (
                                                                    <div className="text-sm font-semibold text-gray-800 mt-1 flex items-center">
                                                                        <Store className="w-4 h-4 mr-2 flex-shrink-0 text-gray-500" aria-hidden="true" /> {s.providerName}
                                                                    </div>
                                                                )}
                                                                {/* Subcity was picked in the first step; show where in it the service is */}
                                                                {(s.woreda || s.address || s.area || s.landmark) && (
                                                                    <div className="text-sm text-gray-700 mt-1">
                                                                        {s.woreda && <span className="font-semibold">{t('profile.woreda')} {s.woreda}</span>}
                                                                        {s.woreda && (s.address || s.area || s.landmark) && <span className="text-gray-400"> · </span>}
                                                                        {[s.address, s.area, s.landmark].filter(Boolean).join(', ')}
                                                                    </div>
                                                                )}
                                                                {safeExternalUrl(s.mapUrl) && (
                                                                    <a
                                                                        href={safeExternalUrl(s.mapUrl)}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        onClick={e => e.stopPropagation()}
                                                                        className="inline-flex items-center gap-1 mt-2 text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline"
                                                                    >
                                                                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                                                                        {t('bookAppointment.openInMaps', 'Open in Maps')}
                                                                    </a>
                                                                )}
                                                                <div className="flex flex-wrap gap-2 mt-3">
                                                                    {s.slotInterval && (
                                                                        <div className="inline-flex items-center text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg">
                                                                            <Clock className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                                                                            {s.slotInterval} {t('bookAppointment.minutesShort')}
                                                                        </div>
                                                                    )}
                                                                    <div className="inline-flex items-center text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                                                                        {t('bookAppointment.freeLabel', 'Free to book')}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                                    </Fragment>
                                                                );
                                                            })}
                                                            {!showAll && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setExpandedCategories(prev => ({ ...prev, [category._id]: true }))}
                                                                    className="w-full py-2.5 rounded-xl border-2 border-dashed border-gray-200 text-sm font-semibold text-blue-600 hover:bg-blue-50 hover:border-blue-200 transition"
                                                                >
                                                                    {t('bookAppointment.showAllServices', { count: sorted.length, defaultValue: 'Show all {{count}}' })}
                                                                </button>
                                                            )}
                                                            </>);
                                                        })()}
                                                    </div>
                                            </section>
                                        );
                                    })}
                                </div>
                            ) : otherSubcityResults.length > 0 ? null : (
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

                            {otherSubcityResults.length > 0 && (
                                <div className="space-y-2">
                                    <div className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                                        {t('bookAppointment.otherSubcities', 'In other subcities')}
                                    </div>
                                    {otherSubcityResults.map(s => (
                                        <button
                                            key={s._id}
                                            type="button"
                                            onClick={() => handleServiceChange(s._id)}
                                            className={`w-full text-left p-3 border-2 rounded-xl transition-all ${
                                                serviceId === s._id
                                                    ? 'border-blue-600 bg-blue-50/50'
                                                    : 'border-gray-100 hover:border-blue-200 hover:bg-blue-50/20'
                                            }`}
                                        >
                                            <div className="font-bold text-gray-900">{s.name}</div>
                                            <div className="text-sm text-gray-500 mt-0.5">
                                                {[s.providerName, getSubcity(s), s.woreda && `${t('profile.woreda')} ${s.woreda}`, s.area].filter(Boolean).join(' · ')}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div className="sticky bottom-0 z-10 -mx-4 px-4 sm:mx-0 sm:px-0 bg-white/95 backdrop-blur flex justify-between items-center py-4 border-t border-gray-100 mt-8">
                            <button onClick={prevStep} className="px-6 py-3 rounded-xl border-2 border-gray-200 font-bold text-gray-700 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-900 transition-all active:scale-95">
                                    &larr; {t('common.back')}
                                </button>
                            <button
                                onClick={nextStep}
                                disabled={!serviceId}
                                className={`px-7 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 ${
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
                                            {timeSlots.length > 0 ? (
                                                timeSlots.map(slot => (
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
                                    <Car className="w-4 h-4 inline-block -mt-0.5 mr-1" aria-hidden="true" />
                                    {t('bookAppointment.travelTime', 'Travel Time to Subcity/Woreda')}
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
                                            <PersonStanding className="w-6 h-6 mx-auto mb-1" aria-hidden="true" />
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
                                            <Footprints className="w-6 h-6 mx-auto mb-1" aria-hidden="true" />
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
                                            <Bus className="w-6 h-6 mx-auto mb-1" aria-hidden="true" />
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
                                            <CarTaxiFront className="w-6 h-6 mx-auto mb-1" aria-hidden="true" />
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
                                            <Car className="w-6 h-6 mx-auto mb-1" aria-hidden="true" />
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
                                            <Truck className="w-6 h-6 mx-auto mb-1" aria-hidden="true" />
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

                        {selectedService?.requireIdVerification && (
                            <div className="bg-gradient-to-br from-white to-purple-50/30 rounded-2xl p-5 shadow-sm border border-purple-100/50 space-y-4">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <IdCard className="w-5 h-5 text-purple-600" aria-hidden="true" />
                                        <h3 className="font-bold text-gray-900 text-sm">
                                            {t('bookAppointment.idRequiredTitle', 'ID verification required')}
                                        </h3>
                                    </div>
                                    <p className="text-xs text-gray-600 leading-relaxed">
                                        {t('bookAppointment.idRequiredHelp', 'This business requires a valid ID at check-in. The appointment will be bound to the ID holder, it cannot be transferred or sold.')}
                                    </p>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                                        {t('bookAppointment.idTypeLabel', 'Which ID will you bring?')}
                                    </label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {(selectedService.acceptedIdTypes && selectedService.acceptedIdTypes.length > 0
                                            ? selectedService.acceptedIdTypes
                                            : (['FAYDA', 'KEBELE'] as IdType[])
                                        ).map((type: IdType) => {
                                            const label = ID_TYPE_LABELS[type];
                                            const isSelected = idType === type;
                                            return (
                                                <button
                                                    key={type}
                                                    type="button"
                                                    onClick={() => setIdType(type)}
                                                    className={`p-3 rounded-xl text-left text-sm font-semibold border-2 transition-all ${
                                                        isSelected
                                                            ? 'border-purple-500 bg-purple-50 text-purple-900 shadow-sm'
                                                            : 'border-gray-100 bg-white text-gray-700 hover:border-purple-200'
                                                    }`}
                                                >
                                                    <div>{i18n.language === 'am' ? label.am : label.en}</div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {idType && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <Field
                                            label={t('bookAppointment.idNumberLabel', 'ID number')}
                                            value={idNumber}
                                            onChange={(e) => setIdNumber(e.target.value)}
                                            placeholder={ID_TYPE_LABELS[idType].hint}
                                            autoCapitalize="characters"
                                            autoCorrect="off"
                                            spellCheck={false}
                                            autoComplete="off"
                                        />
                                        <Field
                                            label={t('bookAppointment.idHolderLabel', 'Name as on ID')}
                                            value={idHolderName}
                                            onChange={(e) => setIdHolderName(e.target.value)}
                                            placeholder={t('bookAppointment.idHolderPlaceholder', 'Full name exactly as printed')}
                                            autoComplete="off"
                                        />
                                    </div>
                                )}
                            </div>
                        )}

                        <div className={`flex items-center gap-2 text-xs font-semibold px-3 py-2 rounded-lg w-fit ${phoneVerified ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-amber-50 text-amber-700 border border-amber-100'}`}>
                            {phoneVerified ? (
                                <>
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                    {t('bookAppointment.phoneVerifiedBadge', 'Phone verified')}
                                </>
                            ) : (
                                <>
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                    {t('bookAppointment.phoneNotVerifiedBadge', "We'll verify your phone before confirming")}
                                </>
                            )}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 pt-6 border-t border-gray-50 mt-10">
                            <div className="text-xs text-gray-500 max-w-xs">
                                {t('bookAppointment.freePolicyNote', 'Booking is free. Please arrive on time, repeated no-shows may lead the business to temporarily block your bookings.')}
                            </div>
                            <div className="flex items-center gap-3">
                                <button type="button" onClick={prevStep} className="px-6 py-3 rounded-xl border-2 border-gray-200 font-bold text-gray-700 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-900 transition-all active:scale-95">
                                        &larr; {t('common.back')}
                                    </button>
                                <button
                                    type="submit"
                                    disabled={!date || !selectedTime || submitting || (isTurnstileEnabled && !turnstileToken)}
                                    className={`px-7 py-3 rounded-xl font-bold shadow-lg transition-all active:scale-95 ${date && selectedTime && !submitting && (!isTurnstileEnabled || turnstileToken) ? 'bg-green-600 text-white hover:bg-green-700 shadow-green-100' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
                                >
                                    {submitting ? t('common.loading', 'Loading...') : t('bookAppointment.confirmBooking', 'Confirm Booking')}
                                </button>
                            </div>
                        </div>
                    </form>
                )}
                </>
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
