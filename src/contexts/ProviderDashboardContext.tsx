import { useState, useEffect, useRef, type ReactNode, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../api/axios';
import { getErrorMessage } from '../utils/errorHandler';
import axios from 'axios';
import { useAutoClearing } from '../hooks/useAutoClearing';
import { ProviderDashboardContext, type IdType } from './providerDashboardShared';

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
    providerName?: string;
    subCity?: string;
    woreda?: string;
    deskCount?: number;
    slotInterval?: number;
    address?: string;
    buildingName?: string;
    area?: string;
    landmark?: string;
    mapUrl?: string;
    branch?: string;
    status: 'PENDING' | 'ACTIVE';
    publicSlug?: string;
    embedAllowedOrigins?: string[];
    availableDays?: number[];
    startTime?: string;
    endTime?: string;
    breakPeriods?: BreakPeriod[];
    walkInBookingEnabled?: boolean;
    maxWalkInsPerDay?: number;
    requireIdVerification?: boolean;
    acceptedIdTypes?: IdType[];
}

const ALL_ID_TYPES: IdType[] = ['FAYDA', 'KEBELE', 'PASSPORT', 'DRIVER_LICENSE'];

interface StaffMember {
    _id: string;
    firstName: string;
    fatherName: string;
    grandfatherName: string;
    phone: string;
    assignedDeskNumber?: number;
    staffRoleTitle?: string;
    assignedServiceIds?: Array<{
        _id: string;
        name: string;
        subCity?: string;
        woreda?: string;
    }>;
    assignedServiceId?: {
        _id: string;
        name: string;
        subCity?: string;
        woreda?: string;
    };
}

interface ProviderProfile {
    businessName?: string;
    providerSubCity?: string;
    providerWoreda?: string;
}

interface Appointment {
    _id: string;
    serviceId: {
        _id: string;
        name: string;
    };
    appointmentDate: string;
    userId: {
        firstName: string;
        fatherName: string;
        grandfatherName: string;
        phone: string;
    };
    queueNumber: number;
    status: 'SCHEDULED' | 'WAITING' | 'SERVING' | 'COMPLETED' | 'MISSED' | 'MISSED_TIMEOUT' | 'MISSED_EXPIRED' | 'CANCELLED';
    providerName: string;
    subCity: string;
    woreda: string;
    assignedDeskNumber?: number;
    assistedByStaff?: string;
    needsAssistance?: boolean;
    createdAt?: string;
}

interface ProfileForm {
    subCity: string;
    woreda: string;
}

interface ServiceForm {
    name: string;
    subCity: string;
    woreda: string;
    branch: string;
    deskCount: string;
    slotInterval: string;
    walkInBookingEnabled: boolean;
    maxWalkInsPerDay: string;
    address: string;
    area: string;
    landmark: string;
    mapUrl: string;
    availableDays: number[];
    startTime: string;
    endTime: string;
    breakPeriods: BreakPeriod[];
    requireIdVerification: boolean;
    acceptedIdTypes: IdType[];
}

interface StaffForm {
    firstName: string;
    fatherName: string;
    grandfatherName: string;
    phone: string;
    password: string;
    roleTitle: string;
    serviceIds: string[];
    deskNumber: string;
}

interface ConfirmState {
    open: boolean;
    title: string;
    message: string;
    action: 'DELETE_ACCOUNT' | 'DELETE_SERVICE' | 'DELETE_STAFF' | '';
    payloadId: string;
}

export interface ProviderDashboardContextType {
    // Data
    services: Service[];
    staff: StaffMember[];
    appointments: Appointment[];
    profile: ProviderProfile | null;
    activeTab: 'OVERVIEW' | 'SERVICES' | 'APPOINTMENTS' | 'STAFF' | 'SUBSCRIPTION' | 'NO_SHOW_POLICY' | 'NO_SHOW_RECORDS' | 'PROFILE';

    // Forms
    profileForm: ProfileForm;
    addServiceForm: ServiceForm;
    editingServiceId: string | null;
    editForm: ServiceForm;
    staffForm: StaffForm;
    editingStaffId: string | null;
    staffEditForm: StaffForm;

    // Filters
    appointmentStatusFilter: string;
    appointmentServiceFilter: string;
    appointmentDateFilter: string;
    appointmentSearch: string;
    appointmentPage: number;
    appointmentLimit: number;
    appointmentTotal: number;

    // Messages
    error: string;
    profileError: string;
    profileSuccess: string;
    serviceError: string;
    serviceSuccess: string;
    staffError: string;
    staffSuccess: string;

    // Utility
    copiedServiceId: string | null;
    copiedUnifiedLink: 'PUBLIC' | 'KIOSK' | null;
    confirmState: ConfirmState;
    displayBaseUrl: string;
    unifiedDisplayUrl: string;

    // Handlers
    setActiveTab: (tab: 'OVERVIEW' | 'SERVICES' | 'APPOINTMENTS' | 'STAFF' | 'SUBSCRIPTION' | 'NO_SHOW_POLICY' | 'NO_SHOW_RECORDS' | 'PROFILE') => void;
    handleProfileChange: (key: string, value: string) => void;
    handleSaveProfile: (e: React.FormEvent) => Promise<void>;
    handleAddService: (e: React.FormEvent) => Promise<void>;
    handleAddServiceChange: (key: string, value: string | number[] | boolean | IdType[]) => void;
    openEditService: (service: Service) => void;
    handleUpdateService: (e: React.FormEvent) => Promise<void>;
    handleEditChange: (key: string, value: string | number[] | boolean | IdType[]) => void;
    toggleAcceptedIdType: (current: IdType[], value: IdType) => IdType[];
    allIdTypes: IdType[];
    copyDisplayUrl: (service: Service) => Promise<void>;
    setServiceEmbedOrigins: (serviceId: string, origins: string[]) => void;
    copyUnifiedUrl: (type: 'PUBLIC' | 'KIOSK') => Promise<void>;
    handleCreateStaff: (e: React.FormEvent) => Promise<void>;
    resetStaffPassword: (member: StaffMember) => Promise<void>;
    issuedCredential: { name: string; password: string } | null;
    dismissIssuedCredential: () => void;
    handleStaffChange: (key: string, value: string | string[]) => void;
    openEditStaff: (member: StaffMember) => void;
    handleUpdateStaff: (e: React.FormEvent) => Promise<void>;
    handleStaffEditChange: (key: string, value: string | string[]) => void;
    openConfirm: (action: 'DELETE_ACCOUNT' | 'DELETE_SERVICE' | 'DELETE_STAFF', payload?: { id?: string; name?: string }) => void;
    closeConfirm: () => void;
    handleConfirm: () => Promise<void>;
    toggleDaySelection: (current: number[], value: number) => number[];
    toggleServiceSelection: (current: string[], serviceId: string) => string[];
    setEditingServiceId: (id: string | null) => void;
    setEditingStaffId: (id: string | null) => void;
    setAppointmentStatusFilter: (status: string) => void;
    setAppointmentServiceFilter: (serviceId: string) => void;
    setAppointmentDateFilter: (date: string) => void;
    setAppointmentSearch: (search: string) => void;
    setAppointmentPage: (page: number) => void;
    addBreakPeriod: (isEdit?: boolean) => void;
    removeBreakPeriod: (index: number, isEdit?: boolean) => void;
    updateBreakPeriod: (index: number, field: keyof BreakPeriod, value: string | number[], isEdit?: boolean) => void;
}

export function ProviderDashboardProvider({ children }: { children: ReactNode }) {
    const { t } = useTranslation();

    // State
    const [services, setServices] = useState<Service[]>([]);
    const [staff, setStaff] = useState<StaffMember[]>([]);
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [profile, setProfile] = useState<ProviderProfile | null>(null);
    const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'SERVICES' | 'APPOINTMENTS' | 'STAFF' | 'SUBSCRIPTION' | 'NO_SHOW_POLICY' | 'NO_SHOW_RECORDS' | 'PROFILE'>('OVERVIEW');

    const [appointmentFilter, setAppointmentFilter] = useState({
        date: '',
        serviceId: '',
        status: '',
        search: ''
    });
    const APPOINTMENT_PAGE_LIMIT = 20;
    const [appointmentPage, setAppointmentPageState] = useState(1);
    const [appointmentTotal, setAppointmentTotal] = useState(0);
    const [appointmentsRefreshKey, setAppointmentsRefreshKey] = useState(0);

    const [profileForm, setProfileForm] = useState({
        subCity: '',
        woreda: ''
    });

    const [addServiceForm, setAddServiceForm] = useState({
        name: '',
        subCity: '',
        woreda: '',
        branch: '',
        deskCount: '',
        slotInterval: '',
        walkInBookingEnabled: true,
        maxWalkInsPerDay: '',
        address: '',
        area: '',
        landmark: '',
        mapUrl: '',
        availableDays: [1, 2, 3, 4, 5, 6] as number[],
        startTime: '08:00',
        endTime: '17:00',
        breakPeriods: [] as BreakPeriod[],
        requireIdVerification: false,
        acceptedIdTypes: ['FAYDA', 'KEBELE'] as IdType[]
    });

    const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState({
        name: '',
        subCity: '',
        woreda: '',
        branch: '',
        deskCount: '',
        slotInterval: '',
        walkInBookingEnabled: true,
        maxWalkInsPerDay: '',
        address: '',
        area: '',
        landmark: '',
        mapUrl: '',
        availableDays: [1, 2, 3, 4, 5, 6] as number[],
        startTime: '08:00',
        endTime: '17:00',
        breakPeriods: [] as BreakPeriod[],
        requireIdVerification: false,
        acceptedIdTypes: ['FAYDA', 'KEBELE'] as IdType[]
    });

    const [staffForm, setStaffForm] = useState({
        firstName: '',
        fatherName: '',
        grandfatherName: '',
        phone: '',
        password: '',
        roleTitle: '',
        serviceIds: [] as string[],
        deskNumber: ''
    });

    const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
    const [staffEditForm, setStaffEditForm] = useState({
        firstName: '',
        fatherName: '',
        grandfatherName: '',
        phone: '',
        password: '',
        roleTitle: '',
        serviceIds: [] as string[],
        deskNumber: ''
    });

    const [error, setError] = useState('');
    const [profileError, setProfileError] = useState('');
    const [profileSuccess, setProfileSuccess] = useState('');
    const [serviceError, setServiceError] = useState('');
    const [serviceSuccess, setServiceSuccess] = useState('');
    const [staffError, setStaffError] = useState('');
    const [staffSuccess, setStaffSuccess] = useState('');

    const [copiedServiceId, setCopiedServiceId] = useState<string | null>(null);
    const [copiedUnifiedLink, setCopiedUnifiedLink] = useState<'PUBLIC' | 'KIOSK' | null>(null);

    const [confirmState, setConfirmState] = useState({
        open: false,
        title: '',
        message: '',
        action: '' as 'DELETE_ACCOUNT' | 'DELETE_SERVICE' | 'DELETE_STAFF' | '',
        payloadId: ''
    });

    const displayBaseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const unifiedSlugs = services.map(service => service.publicSlug).filter(Boolean) as string[];
    const unifiedSlug = unifiedSlugs.join(',');
    const unifiedDisplayUrl = unifiedSlug ? `${displayBaseUrl}/display/${unifiedSlug}` : '';
    const unifiedKioskUrl = unifiedSlug ? `${unifiedDisplayUrl}?kiosk=1` : '';

    // Track initial load and current requests to prevent duplicate calls
    const initialLoadRef = useRef(false);
    const appointmentsAbortRef = useRef<AbortController | null>(null);

    // Load initial data - only once on mount (parallel for faster loading)
    useEffect(() => {
        if (initialLoadRef.current) return;
        initialLoadRef.current = true;

        Promise.all([
            axiosInstance.get('/providers/me/services'),
            axiosInstance.get('/providers/me/staff'),
            axiosInstance.get('/providers/me/profile')
        ]).then(([servicesRes, staffRes, profileRes]) => {
            setServices(servicesRes.data);
            setStaff(staffRes.data);
            setProfile(profileRes.data);
            setProfileForm({
                subCity: profileRes.data?.providerSubCity || '',
                woreda: profileRes.data?.providerWoreda || ''
            });
        }).catch(err => {
            console.error('Initial load error:', err);
            setError('Failed to load provider data');
        });
    }, []);

    // Auto-clear messages after 5 seconds using custom hook
    useAutoClearing(serviceSuccess, useCallback(() => setServiceSuccess(''), []));
    useAutoClearing(serviceError, useCallback(() => setServiceError(''), []));
    useAutoClearing(staffSuccess, useCallback(() => setStaffSuccess(''), []));
    useAutoClearing(staffError, useCallback(() => setStaffError(''), []));

    // Load appointments with abort control to prevent duplicate requests
    useEffect(() => {
        // Cancel previous request if still pending
        if (appointmentsAbortRef.current) {
            appointmentsAbortRef.current.abort();
        }

        const params = new URLSearchParams();
        if (appointmentFilter.date) params.append('date', appointmentFilter.date);
        if (appointmentFilter.serviceId) params.append('serviceId', appointmentFilter.serviceId);
        if (appointmentFilter.status) params.append('status', appointmentFilter.status);
        const searching = appointmentFilter.search.trim().length > 0;
        if (searching) params.append('q', appointmentFilter.search.trim());
        params.append('page', String(appointmentPage));
        params.append('limit', String(APPOINTMENT_PAGE_LIMIT));

        const storageKey = `provider_appointments_${appointmentFilter.date}_${appointmentFilter.serviceId}_${appointmentFilter.status}_p${appointmentPage}`;

        // Clean old localStorage
        try {
            const keysToRemove: string[] = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key?.startsWith('provider_appointments_')) {
                    const dateMatch = key.match(/provider_appointments_(\d{4}-\d{2}-\d{2})/);
                    if (dateMatch) {
                        const keyDate = new Date(dateMatch[1]);
                        const today = new Date(appointmentFilter.date);
                        const daysDiff = Math.floor((today.getTime() - keyDate.getTime()) / (1000 * 60 * 60 * 24));
                        if (daysDiff > 3) keysToRemove.push(key);
                    }
                }
            }
            keysToRemove.forEach(key => localStorage.removeItem(key));
        } catch (err) {
            console.error('Failed to clean localStorage', err);
        }

        // Load from localStorage
        // Searches are not cached offline: they would pile up in storage
        const stored = searching ? null : localStorage.getItem(storageKey);
        if (stored) {
            try {
                const { data } = JSON.parse(stored);
                setTimeout(() => setAppointments(data), 0);
            } catch (err) {
                console.error('Failed to parse stored data', err);
            }
        }

        // Create new abort controller for this request
        const abortController = new AbortController();
        appointmentsAbortRef.current = abortController;

        // Fetch fresh data
        axiosInstance.get(`/appointments?${params.toString()}`, { signal: abortController.signal })
            .then(res => {
                const data = Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.items) ? res.data.items : []);
                const total = typeof res.data?.total === 'number' ? res.data.total : data.length;
                setAppointments(data);
                setAppointmentTotal(total);
                const now = new Date();
                if (!searching) localStorage.setItem(storageKey, JSON.stringify({ data, timestamp: now.toISOString() }));
            })
            .catch(err => {
                if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
                    // Request was cancelled, ignore
                    return;
                }
                console.error(err);
            });

        return () => {
            // Cleanup: abort request when component unmounts or filter changes
            abortController.abort();
        };
    }, [appointmentFilter.date, appointmentFilter.serviceId, appointmentFilter.status, appointmentFilter.search, appointmentPage, appointmentsRefreshKey]);

    // SSE connection — refetch appointments when provider-scoped events arrive
    useEffect(() => {
        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const events = new EventSource(`${baseUrl}/events`, { withCredentials: true });

        // Events arrive one per appointment change. Bumping the refresh key on
        // each one fired a full /appointments refetch per event, so a busy queue
        // produced a burst of redundant requests. Coalesce them into one refetch.
        let debounceTimer: number | null = null;
        const bumpRefresh = () => {
            if (debounceTimer !== null) window.clearTimeout(debounceTimer);
            debounceTimer = window.setTimeout(() => {
                debounceTimer = null;
                setAppointmentsRefreshKey(k => k + 1);
            }, 500);
        };

        events.addEventListener('provider-appointment-created', bumpRefresh);
        events.addEventListener('provider-appointment-updated', bumpRefresh);

        events.onerror = (error) => {
            console.error('SSE connection error:', error);
        };

        return () => {
            if (debounceTimer !== null) window.clearTimeout(debounceTimer);
            events.removeEventListener('provider-appointment-created', bumpRefresh);
            events.removeEventListener('provider-appointment-updated', bumpRefresh);
            events.close();
        };
    }, []);

    // Helper functions
    const toggleDaySelection = (current: number[], value: number) => {
        return current.includes(value)
            ? current.filter(day => day !== value)
            : [...current, value].sort((a, b) => a - b);
    };

    const toggleServiceSelection = (current: string[], serviceId: string) => {
        return current.includes(serviceId)
            ? current.filter(id => id !== serviceId)
            : [...current, serviceId];
    };

    const isInvalidTimeRange = (start?: string, end?: string) => {
        if (!start || !end) return true;
        const [startHour, startMinute] = start.split(':').map(Number);
        const [endHour, endMinute] = end.split(':').map(Number);
        if (!Number.isFinite(startHour) || !Number.isFinite(startMinute) || !Number.isFinite(endHour) || !Number.isFinite(endMinute)) {
            return true;
        }
        return (endHour * 60 + endMinute) <= (startHour * 60 + startMinute);
    };

    const copyText = async (value: string) => {
        if (!value) return false;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(value);
            } else {
                const textarea = document.createElement('textarea');
                textarea.value = value;
                textarea.style.position = 'fixed';
                textarea.style.left = '-9999px';
                document.body.appendChild(textarea);
                textarea.focus();
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
            }
            return true;
        } catch (err) {
            console.error(err);
            return false;
        }
    };

    // Handlers
    const handleProfileChange = (key: string, value: string) => {
        setProfileForm(prev => ({ ...prev, [key]: value }));
    };

    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setProfileError('');
        setProfileSuccess('');
        try {
            const res = await axiosInstance.patch('/providers/me/profile', {
                subCity: profileForm.subCity,
                woreda: profileForm.woreda
            });
            setProfile(res.data);
            setProfileSuccess(t('providerDashboard.profileSuccess'));
        } catch (err: unknown) {
            const message = axios.isAxiosError(err)
                ? err.response?.data?.message
                : t('providerDashboard.profileError');
            setProfileError(message || t('providerDashboard.profileError'));
        }
    };

    const handleDeleteAccount = async () => {
        setProfileError('');
        setProfileSuccess('');
        try {
            await axiosInstance.delete('/providers/me');
            localStorage.removeItem('token');
            window.location.href = '/login';
        } catch (err: unknown) {
            const message = axios.isAxiosError(err)
                ? err.response?.data?.message
                : 'Failed to delete account.';
            setProfileError(message || 'Failed to delete account.');
        }
    };

    const handleAddServiceChange = (key: string, value: string | number[] | boolean | IdType[]) => {
        setAddServiceForm(prev => ({ ...prev, [key]: value }));
    };

    const toggleAcceptedIdType = (current: IdType[], value: IdType) => {
        return current.includes(value)
            ? current.filter(type => type !== value)
            : [...current, value];
    };

    const handleAddService = async (e: React.FormEvent) => {
        e.preventDefault();
        setServiceError('');
        setServiceSuccess('');
        if (addServiceForm.availableDays.length === 0) {
            setServiceError('Please select at least one available day.');
            return;
        }
        if (isInvalidTimeRange(addServiceForm.startTime, addServiceForm.endTime)) {
            setServiceError(t('providerDashboard.invalidTimeRangeError'));
            return;
        }
        try {
            const res = await axiosInstance.post('/providers/me/services', {
                name: addServiceForm.name,
                subCity: profile?.providerSubCity || '',
                woreda: profile?.providerWoreda || '',
                ...(addServiceForm.branch.trim() && { branch: addServiceForm.branch.trim() }),
                deskCount: Number(addServiceForm.deskCount),
                slotInterval: Number(addServiceForm.slotInterval),
                walkInBookingEnabled: addServiceForm.walkInBookingEnabled,
                ...(addServiceForm.maxWalkInsPerDay !== '' && { maxWalkInsPerDay: Number(addServiceForm.maxWalkInsPerDay) }),
                address: addServiceForm.address,
                area: addServiceForm.area,
                landmark: addServiceForm.landmark,
                mapUrl: addServiceForm.mapUrl,
                availableDays: addServiceForm.availableDays,
                startTime: addServiceForm.startTime,
                endTime: addServiceForm.endTime,
                breakPeriods: addServiceForm.breakPeriods,
                requireIdVerification: addServiceForm.requireIdVerification,
                acceptedIdTypes: addServiceForm.requireIdVerification ? addServiceForm.acceptedIdTypes : []
            });
            const createdService = res.data as Service;
            setServices(current => [createdService, ...current]);
            setServiceSuccess(t('providerDashboard.addServiceSuccess'));
            setAddServiceForm({
                name: '',
                subCity: profile?.providerSubCity || '',
                woreda: profile?.providerWoreda || '',
                branch: '',
                deskCount: '',
                slotInterval: '',
                walkInBookingEnabled: true,
                maxWalkInsPerDay: '',
                address: '',
                area: '',
                landmark: '',
                mapUrl: '',
                availableDays: [1, 2, 3, 4, 5, 6],
                startTime: '08:00',
                endTime: '17:00',
                breakPeriods: [],
                requireIdVerification: false,
                acceptedIdTypes: ['FAYDA', 'KEBELE']
            });
        } catch (err: unknown) {
            let message = t('providerDashboard.addServiceError');
            if (axios.isAxiosError(err) && err.response?.data?.message) {
                message = err.response.data.message;
            }
            setServiceError(message);
        }
    };

    const openEditService = (service: Service) => {
        setEditingServiceId(service._id);
        setEditForm({
            name: service.name || '',
            subCity: service.subCity || '',
            woreda: service.woreda || '',
            branch: service.branch || '',
            deskCount: String(service.deskCount || 1),
            slotInterval: String(service.slotInterval || 30),
            walkInBookingEnabled: service.walkInBookingEnabled !== false,
            maxWalkInsPerDay: service.maxWalkInsPerDay != null ? String(service.maxWalkInsPerDay) : '',
            address: service.address || '',
            area: service.area || '',
            landmark: service.landmark || '',
            mapUrl: service.mapUrl || '',
            availableDays: service.availableDays || [1, 2, 3, 4, 5, 6],
            startTime: service.startTime || '08:00',
            endTime: service.endTime || '17:00',
            breakPeriods: service.breakPeriods || [],
            requireIdVerification: service.requireIdVerification ?? false,
            acceptedIdTypes: (service.acceptedIdTypes && service.acceptedIdTypes.length > 0)
                ? service.acceptedIdTypes
                : ['FAYDA', 'KEBELE']
        });
    };

    const handleEditChange = (key: string, value: string | number[] | boolean | IdType[]) => {
        setEditForm(prev => ({ ...prev, [key]: value }));
    };

    const handleUpdateService = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingServiceId) return;
        setServiceError('');
        setServiceSuccess('');
        if (editForm.availableDays.length === 0) {
            setServiceError('Please select at least one available day.');
            return;
        }
        if (isInvalidTimeRange(editForm.startTime, editForm.endTime)) {
            setServiceError(t('providerDashboard.invalidTimeRangeError'));
            return;
        }
        try {
            const payload: Record<string, string | number | number[] | BreakPeriod[] | boolean | IdType[]> = {
                name: editForm.name,
                address: editForm.address,
                area: editForm.area,
                landmark: editForm.landmark,
                mapUrl: editForm.mapUrl,
                branch: editForm.branch.trim(),
            };
            payload.deskCount = Number(editForm.deskCount);
            payload.slotInterval = Number(editForm.slotInterval);
            payload.walkInBookingEnabled = editForm.walkInBookingEnabled;
            if (editForm.maxWalkInsPerDay !== '') payload.maxWalkInsPerDay = Number(editForm.maxWalkInsPerDay);
            else payload.maxWalkInsPerDay = '';
            payload.availableDays = editForm.availableDays;
            payload.startTime = editForm.startTime;
            payload.endTime = editForm.endTime;
            payload.breakPeriods = editForm.breakPeriods;
            payload.requireIdVerification = editForm.requireIdVerification;
            payload.acceptedIdTypes = editForm.requireIdVerification ? editForm.acceptedIdTypes : [];
            const res = await axiosInstance.patch(`/providers/me/services/${editingServiceId}`, payload);
            setServices(current => current.map(s => (s._id === editingServiceId ? res.data : s)));
            setServiceSuccess(t('providerDashboard.updateServiceSuccess'));
            setEditingServiceId(null);
        } catch (err: unknown) {
            let message = t('providerDashboard.updateServiceError');
            if (axios.isAxiosError(err) && err.response?.data?.message) {
                message = err.response.data.message;
            }
            setServiceError(message);
        }
    };

    const handleDeleteService = async (service: Service) => {
        setServiceError('');
        setServiceSuccess('');
        try {
            await axiosInstance.delete(`/providers/me/services/${service._id}`);
            setServices(current => current.filter(s => s._id !== service._id));
            setServiceSuccess(t('providerDashboard.deleteServiceSuccess'));
        } catch (err: unknown) {
            let message = t('providerDashboard.deleteServiceError');
            if (axios.isAxiosError(err) && err.response?.data?.message) {
                message = err.response.data.message;
            }
            setServiceError(message);
        }
    };

    // The embed panel has already persisted the change, so this only keeps the
    // loaded list in step. Refetching every service to learn one field would
    // cost three requests for something already known.
    const setServiceEmbedOrigins = (serviceId: string, origins: string[]) => {
        setServices(current => current.map(s =>
            s._id === serviceId ? { ...s, embedAllowedOrigins: origins } : s
        ));
    };

    const copyDisplayUrl = async (service: Service) => {
        if (!service.publicSlug || !displayBaseUrl) return;
        const url = `${displayBaseUrl}/display/${service.publicSlug}`;
        const ok = await copyText(url);
        if (!ok) return;
        setCopiedServiceId(service._id);
        window.setTimeout(() => {
            setCopiedServiceId(current => (current === service._id ? null : current));
        }, 2000);
    };

    const copyUnifiedUrl = async (type: 'PUBLIC' | 'KIOSK') => {
        const url = type === 'PUBLIC' ? unifiedDisplayUrl : unifiedKioskUrl;
        const ok = await copyText(url);
        if (!ok) return;
        setCopiedUnifiedLink(type);
        window.setTimeout(() => {
            setCopiedUnifiedLink(current => (current === type ? null : current));
        }, 2000);
    };

    const handleStaffChange = (key: string, value: string | string[]) => {
        const normalized = ['firstName', 'fatherName', 'grandfatherName'].includes(key) && typeof value === 'string'
            ? value.toUpperCase()
            : value;
        setStaffForm(prev => ({ ...prev, [key]: normalized }));
    };

    const handleStaffEditChange = (key: string, value: string | string[]) => {
        const normalized = ['firstName', 'fatherName', 'grandfatherName'].includes(key) && typeof value === 'string'
            ? value.toUpperCase()
            : value;
        setStaffEditForm(prev => ({ ...prev, [key]: normalized }));
    };

    // Holds the password the API issued, so it can be shown once and copied.
    // It is never stored anywhere and cannot be fetched again.
    const [issuedCredential, setIssuedCredential] = useState<{ name: string; password: string } | null>(null);

    const handleCreateStaff = async (e: React.FormEvent) => {
        e.preventDefault();
        setStaffError('');
        setStaffSuccess('');
        if (staffForm.serviceIds.length === 0) {
            setStaffError('Please select at least one service.');
            return;
        }
        try {
            const payload: Record<string, string | number | string[]> = {
                firstName: staffForm.firstName,
                fatherName: staffForm.fatherName,
                grandfatherName: staffForm.grandfatherName,
                phone: staffForm.phone,
                roleTitle: staffForm.roleTitle,
                serviceIds: staffForm.serviceIds
            };
            if (staffForm.deskNumber) {
                payload.deskNumber = Number(staffForm.deskNumber);
            }
            if (staffForm.serviceIds.length === 1) {
                payload.serviceId = staffForm.serviceIds[0];
                delete payload.serviceIds;
            }
            const created = await axiosInstance.post('/providers/me/staff', payload);
            if (created.data?.tempPassword) {
                setIssuedCredential({
                    name: `${staffForm.firstName} ${staffForm.fatherName}`.trim(),
                    password: created.data.tempPassword,
                });
            }
            setStaffSuccess(t('providerDashboard.staffSuccess'));
            setStaffForm({
                firstName: '',
                fatherName: '',
                grandfatherName: '',
                phone: '',
                password: '',
                roleTitle: '',
                serviceIds: [],
                deskNumber: ''
            });
            const res = await axiosInstance.get('/providers/me/staff');
            setStaff(res.data);
        } catch (err: unknown) {
            let message = t('providerDashboard.staffError');
            if (axios.isAxiosError(err) && err.response?.data?.message) {
                message = err.response.data.message;
            }
            setStaffError(message);
        }
    };

    const resetStaffPassword = async (member: StaffMember) => {
        setStaffError('');
        setStaffSuccess('');
        try {
            const res = await axiosInstance.post(`/providers/me/staff/${member._id}/reset-password`);
            setIssuedCredential({
                name: `${member.firstName} ${member.fatherName}`.trim(),
                password: res.data.tempPassword,
            });
        } catch (err) {
            setStaffError(getErrorMessage(err, t('providerDashboard.staffError')));
        }
    };

    const openEditStaff = (member: StaffMember) => {
        const assignedIds = (member.assignedServiceIds && member.assignedServiceIds.length > 0)
            ? member.assignedServiceIds.map(service => service._id)
            : (member.assignedServiceId?._id ? [member.assignedServiceId._id] : []);
        setEditingStaffId(member._id);
        setStaffEditForm({
            firstName: member.firstName || '',
            fatherName: member.fatherName || '',
            grandfatherName: member.grandfatherName || '',
            phone: member.phone || '',
            password: '',
            roleTitle: member.staffRoleTitle || '',
            serviceIds: assignedIds,
            deskNumber: member.assignedDeskNumber ? String(member.assignedDeskNumber) : ''
        });
    };

    const handleUpdateStaff = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingStaffId) return;
        setStaffError('');
        setStaffSuccess('');
        if (staffEditForm.serviceIds.length === 0) {
            setStaffError('Please select at least one service.');
            return;
        }
        try {
            const payload: Record<string, string | number | string[]> = {
                firstName: staffEditForm.firstName,
                fatherName: staffEditForm.fatherName,
                grandfatherName: staffEditForm.grandfatherName,
                phone: staffEditForm.phone,
                roleTitle: staffEditForm.roleTitle,
                serviceIds: staffEditForm.serviceIds
            };
            if (staffEditForm.password) {
                payload.password = staffEditForm.password;
            }
            if (staffEditForm.deskNumber) {
                payload.deskNumber = Number(staffEditForm.deskNumber);
            }
            if (staffEditForm.serviceIds.length === 1) {
                payload.serviceId = staffEditForm.serviceIds[0];
                delete payload.serviceIds;
            }
            const res = await axiosInstance.patch(`/providers/me/staff/${editingStaffId}`, payload);
            setStaff(current => current.map(item => (item._id === editingStaffId ? res.data : item)));
            setStaffSuccess(t('providerDashboard.updateStaffSuccess'));
            setEditingStaffId(null);
        } catch (err: unknown) {
            let message = t('providerDashboard.updateStaffError');
            if (axios.isAxiosError(err)) {
                message = err.response?.data?.message || err.message;
            } else if (err instanceof Error) {
                message = err.message;
            }
            setStaffError(message);
        }
    };

    const handleDeleteStaff = async (member: StaffMember) => {
        setStaffError('');
        setStaffSuccess('');
        try {
            await axiosInstance.delete(`/providers/me/staff/${member._id}`);
            setStaff(current => current.filter(item => item._id !== member._id));
            setStaffSuccess(t('providerDashboard.deleteStaffSuccess'));
        } catch (err: unknown) {
            const message = axios.isAxiosError(err)
                ? err.response?.data?.message
                : err instanceof Error
                    ? err.message
                    : t('providerDashboard.deleteStaffError');
            setStaffError(message || t('providerDashboard.deleteStaffError'));
        }
    };

    const openConfirm = (action: 'DELETE_ACCOUNT' | 'DELETE_SERVICE' | 'DELETE_STAFF', payload?: { id?: string; name?: string }) => {
        if (action === 'DELETE_ACCOUNT') {
            setConfirmState({
                open: true,
                title: 'Delete account',
                message: 'This will permanently delete your account and staff. Continue?',
                action,
                payloadId: ''
            });
            return;
        }
        if (action === 'DELETE_SERVICE') {
            setConfirmState({
                open: true,
                title: 'Delete service',
                message: t('providerDashboard.deleteServiceConfirm', { name: payload?.name || '' }),
                action,
                payloadId: payload?.id || ''
            });
            return;
        }
        setConfirmState({
            open: true,
            title: 'Delete staff',
            message: t('providerDashboard.deleteStaffConfirm', { name: payload?.name || '' }),
            action,
            payloadId: payload?.id || ''
        });
    };

    const closeConfirm = () => {
        setConfirmState({
            open: false,
            title: '',
            message: '',
            action: '',
            payloadId: ''
        });
    };

    const handleConfirm = async () => {
        if (!confirmState.action) return;
        const action = confirmState.action;
        const payloadId = confirmState.payloadId;
        setConfirmState(prev => ({ ...prev, open: false }));
        if (action === 'DELETE_ACCOUNT') {
            await handleDeleteAccount();
        } else if (action === 'DELETE_SERVICE' && payloadId) {
            const service = services.find(item => item._id === payloadId);
            if (service) await handleDeleteService(service);
        } else if (action === 'DELETE_STAFF' && payloadId) {
            const member = staff.find(item => item._id === payloadId);
            if (member) await handleDeleteStaff(member);
        }
    };

    // Break period helpers for add service form
    const addBreakPeriod = (isEdit: boolean = false) => {
        const newBreak: BreakPeriod = {
            startTime: '12:00',
            endTime: '13:00',
            type: 'lunch',
            label: '',
            daysOfWeek: []
        };
        if (isEdit) {
            setEditForm(prev => ({ ...prev, breakPeriods: [...prev.breakPeriods, newBreak] }));
        } else {
            setAddServiceForm(prev => ({ ...prev, breakPeriods: [...prev.breakPeriods, newBreak] }));
        }
    };

    const removeBreakPeriod = (index: number, isEdit: boolean = false) => {
        if (isEdit) {
            setEditForm(prev => ({
                ...prev,
                breakPeriods: prev.breakPeriods.filter((_, i) => i !== index)
            }));
        } else {
            setAddServiceForm(prev => ({
                ...prev,
                breakPeriods: prev.breakPeriods.filter((_, i) => i !== index)
            }));
        }
    };

    const updateBreakPeriod = (index: number, field: keyof BreakPeriod, value: string | number[], isEdit: boolean = false) => {
        if (isEdit) {
            setEditForm(prev => ({
                ...prev,
                breakPeriods: prev.breakPeriods.map((bp, i) =>
                    i === index ? { ...bp, [field]: value } : bp
                )
            }));
        } else {
            setAddServiceForm(prev => ({
                ...prev,
                breakPeriods: prev.breakPeriods.map((bp, i) =>
                    i === index ? { ...bp, [field]: value } : bp
                )
            }));
        }
    };

    const value = {
        services,
        staff,
        appointments,
        profile,
        activeTab,
        profileForm,
        addServiceForm,
        editingServiceId,
        editForm,
        staffForm,
        editingStaffId,
        staffEditForm,
        appointmentStatusFilter: appointmentFilter.status,
        appointmentServiceFilter: appointmentFilter.serviceId,
        appointmentDateFilter: appointmentFilter.date,
        appointmentSearch: appointmentFilter.search,
        appointmentPage,
        appointmentLimit: APPOINTMENT_PAGE_LIMIT,
        appointmentTotal,
        error,
        profileError,
        profileSuccess,
        serviceError,
        serviceSuccess,
        staffError,
        staffSuccess,
        copiedServiceId,
        copiedUnifiedLink,
        confirmState,
        displayBaseUrl,
        unifiedDisplayUrl,
        setActiveTab,
        handleProfileChange,
        handleSaveProfile,
        handleAddService,
        handleAddServiceChange,
        openEditService,
        handleUpdateService,
        handleEditChange,
        copyDisplayUrl,
        setServiceEmbedOrigins,
        copyUnifiedUrl,
        handleCreateStaff,
        resetStaffPassword,
        issuedCredential,
        dismissIssuedCredential: () => setIssuedCredential(null),
        handleStaffChange,
        openEditStaff,
        handleUpdateStaff,
        handleStaffEditChange,
        openConfirm,
        closeConfirm,
        handleConfirm,
        toggleDaySelection,
        toggleServiceSelection,
        toggleAcceptedIdType,
        allIdTypes: ALL_ID_TYPES,
        setEditingServiceId,
        setEditingStaffId,
        setAppointmentStatusFilter: (status: string) => {
            setAppointmentPageState(1);
            setAppointmentFilter(prev => ({ ...prev, status }));
        },
        setAppointmentServiceFilter: (serviceId: string) => {
            setAppointmentPageState(1);
            setAppointmentFilter(prev => ({ ...prev, serviceId }));
        },
        setAppointmentDateFilter: (date: string) => {
            setAppointmentPageState(1);
            setAppointmentFilter(prev => ({ ...prev, date }));
        },
        setAppointmentSearch: (search: string) => {
            setAppointmentPageState(1);
            setAppointmentFilter(prev => ({ ...prev, search }));
        },
        setAppointmentPage: (page: number) => setAppointmentPageState(Math.max(1, page)),
        addBreakPeriod,
        removeBreakPeriod,
        updateBreakPeriod
    };

    return (
        <ProviderDashboardContext.Provider value={value}>
            {children}
        </ProviderDashboardContext.Provider>
    );
}