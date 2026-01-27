import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../api/axios';
import axios from 'axios';
import Layout from '../components/Layout';
import { useTranslation } from 'react-i18next';
import { openInvoicePrintWindow } from '../utils/printInvoice';
import Modal from '../components/Modal';

interface Service {
    _id: string;
    name: string;
    providerName?: string;
    subCity?: string;
    woreda?: string;
    deskCount?: number;
    slotInterval?: number;
    address?: string;
    status: 'PENDING' | 'ACTIVE';
    publicSlug?: string;
    availableDays?: number[];
    startTime?: string;
    endTime?: string;
}
interface Subscription {
    _id: string;
    period: string;
    amount: number;
    status: 'PENDING' | 'PAID' | 'DECLINED';
    freeTrial?: boolean;
    txId?: string;
    paymentMethod?: string;
    paymentSubmittedAt?: string;
    createdAt?: string;
    declineReason?: string;
    serviceId?: {
        name?: string;
        providerName?: string;
        subCity?: string;
        woreda?: string;
    };
}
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
    payoutMethod?: 'BANK' | 'MOBILE';
    payoutAccountName?: string;
    payoutAccountNumber?: string;
    payoutMobileName?: string;
    payoutMobilePhone?: string;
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
        fin?: string;
    };
    queueNumber: number;
    status: 'WAITING' | 'SERVING' | 'COMPLETED' | 'MISSED' | 'CANCELLED';
    providerName: string;
    subCity: string;
    woreda: string;
    assignedDeskNumber?: number;
}

export default function ProviderDashboard() {
    const { t } = useTranslation();
    const [now, setNow] = useState(0);
    const telebirrName = import.meta.env.VITE_TELEBIRR_NAME || 'Musie Kebede';
    const telebirrPhone = import.meta.env.VITE_TELEBIRR_PHONE || '09...';
    const currencyLabel = import.meta.env.VITE_CURRENCY_LABEL || 'Br';
    const [services, setServices] = useState<Service[]>([]);
    const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
    const [staff, setStaff] = useState<StaffMember[]>([]);
    const [error, setError] = useState('');
    const [staffError, setStaffError] = useState('');
    const [staffSuccess, setStaffSuccess] = useState('');
    const subscriptionFee = Number(import.meta.env.VITE_PROVIDER_SUBSCRIPTION_FLAT || 1200);
    const [profile, setProfile] = useState<ProviderProfile | null>(null);
    const [profileForm, setProfileForm] = useState({
        subCity: '',
        woreda: '',
        payoutMethod: '',
        payoutAccountName: '',
        payoutAccountNumber: '',
        payoutMobileName: '',
        payoutMobilePhone: ''
    });
    const [profileError, setProfileError] = useState('');
    const [profileSuccess, setProfileSuccess] = useState('');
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
    const [serviceError, setServiceError] = useState('');
    const [serviceSuccess, setServiceSuccess] = useState('');
    const [copiedServiceId, setCopiedServiceId] = useState<string | null>(null);
    const [copiedUnifiedLink, setCopiedUnifiedLink] = useState<'PUBLIC' | 'KIOSK' | null>(null);
    const [confirmState, setConfirmState] = useState<{
        open: boolean;
        title: string;
        message: string;
        action: 'DELETE_ACCOUNT' | 'DELETE_SERVICE' | 'DELETE_STAFF' | null;
        payloadId?: string;
        payloadName?: string;
    }>({ open: false, title: '', message: '', action: null });
    const [addServiceForm, setAddServiceForm] = useState({
        name: '',
        subCity: '',
        woreda: '',
        deskCount: '',
        slotInterval: '',
        address: '',
        availableDays: [1, 2, 3, 4, 5, 6] as number[],
        startTime: '08:00',
        endTime: '17:00'
    });
    const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState({
        name: '',
        subCity: '',
        woreda: '',
        deskCount: '',
        slotInterval: '',
        address: '',
        availableDays: [1, 2, 3, 4, 5, 6] as number[],
        startTime: '08:00',
        endTime: '17:00'
    });
    const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'SERVICES' | 'APPOINTMENTS' | 'STAFF' | 'SUBSCRIPTIONS' | 'PROFILE'>('OVERVIEW');
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [appointmentFilter, setAppointmentFilter] = useState({
        date: new Date().toISOString().split('T')[0],
        serviceId: '',
        status: ''
    });
    const [offlineSearch, setOfflineSearch] = useState('');
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    const subcityOptions = [
        'Addis Ketema',
        'Akaky Kaliti',
        'Arada',
        'Bole',
        'Gullele',
        'Kirkos',
        'Kolfe Keranio',
        'Lideta',
        'Nifas Silk-Lafto',
        'Yeka',
        'Lemi Kura'
    ];
    const woredaOptions = Array.from({ length: 20 }, (_, i) => String(i + 1).padStart(2, '0'));
    const timeGapOptions = Array.from({ length: 12 }, (_, i) => String((i + 1) * 5));
    const displayBaseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const unifiedSlugs = services.map(service => service.publicSlug).filter(Boolean) as string[];
    const unifiedSlug = unifiedSlugs.join(',');
    const unifiedDisplayUrl = unifiedSlug ? `${displayBaseUrl}/display/${unifiedSlug}` : '';
    const unifiedKioskUrl = unifiedSlug ? `${unifiedDisplayUrl}?kiosk=1` : '';
    const missingUnifiedSlugs = services.filter(service => !service.publicSlug).length;
    const dayOptions = [
        { label: 'Sun', value: 0 },
        { label: 'Mon', value: 1 },
        { label: 'Tue', value: 2 },
        { label: 'Wed', value: 3 },
        { label: 'Thu', value: 4 },
        { label: 'Fri', value: 5 },
        { label: 'Sat', value: 6 }
    ];

    useEffect(() => {
        axiosInstance.get('/providers/me/services')
            .then(res => setServices(res.data))
            .catch(err => {
                console.error(err);
                setError(t('providerDashboard.loadError'));
            });
        axiosInstance.get('/providers/me/subscriptions')
            .then(res => setSubscriptions(res.data))
            .catch(err => console.error(err));
        axiosInstance.get('/providers/me/staff')
            .then(res => setStaff(res.data))
            .catch(err => console.error(err));
        axiosInstance.get('/providers/me/profile')
            .then(res => {
                setProfile(res.data);
                setProfileForm({
                    subCity: res.data?.providerSubCity || '',
                    woreda: res.data?.providerWoreda || '',
                    payoutMethod: res.data?.payoutMethod || '',
                    payoutAccountName: res.data?.payoutAccountName || '',
                    payoutAccountNumber: res.data?.payoutAccountNumber || '',
                    payoutMobileName: res.data?.payoutMobileName || '',
                    payoutMobilePhone: res.data?.payoutMobilePhone || ''
                });
            })
            .catch(err => console.error(err));
    }, [t]);

    useEffect(() => {
        const params = new URLSearchParams();
        if (appointmentFilter.date) params.append('date', appointmentFilter.date);
        if (appointmentFilter.serviceId) params.append('serviceId', appointmentFilter.serviceId);
        if (appointmentFilter.status) params.append('status', appointmentFilter.status);

        // Generate storage key based on filter
        const storageKey = `provider_appointments_${appointmentFilter.date}_${appointmentFilter.serviceId}_${appointmentFilter.status}`;

        // Clean up old localStorage entries (keep only last 3 days to prevent memory issues)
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
                        if (daysDiff > 3) {
                            keysToRemove.push(key);
                        }
                    }
                }
            }
            keysToRemove.forEach(key => localStorage.removeItem(key));
        } catch (err) {
            console.error('Failed to clean localStorage', err);
        }

        // Load from localStorage immediately
        const stored = localStorage.getItem(storageKey);
        if (stored) {
            try {
                const { data, timestamp } = JSON.parse(stored);
                setAppointments(data);
                setLastUpdated(new Date(timestamp));
            } catch (err) {
                console.error('Failed to parse stored data', err);
            }
        }

        // Fetch fresh data
        axiosInstance.get(`/appointments?${params.toString()}`)
            .then(res => {
                const data = Array.isArray(res.data)
                    ? res.data
                    : (Array.isArray(res.data?.items) ? res.data.items : []);
                setAppointments(data);

                // Store in localStorage
                const now = new Date();
                localStorage.setItem(storageKey, JSON.stringify({ data, timestamp: now.toISOString() }));
                setLastUpdated(now);
            })
            .catch(err => {
                console.error(err);
                // If fetch fails and we have stored data, show error but keep the stored data
                if (stored) {
                    console.log('Using offline data (network unavailable)');
                }
            });
    }, [appointmentFilter]);

    useEffect(() => {
        const timerId = window.setTimeout(() => {
            setNow(Date.now());
        }, 0);
        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const events = new EventSource(`${baseUrl}/events`, { withCredentials: true });

        const refreshSubscriptions = () => {
            axiosInstance.get('/providers/me/subscriptions')
                .then(res => setSubscriptions(res.data))
                .catch(err => console.error(err));
        };

        events.addEventListener('subscription-invoice-created', refreshSubscriptions);
        return () => {
            window.clearTimeout(timerId);
            events.close();
        };
    }, []);

    const subscriptionNotice = useMemo(() => {
        if (!now) return '';
        const overdueThreshold = now - 14 * 24 * 60 * 60 * 1000;
        const pending = subscriptions.filter(sub => (sub.status === 'PENDING' || sub.status === 'DECLINED') && !sub.freeTrial);
        const overdue = pending.filter(sub => {
            const created = sub.createdAt ? new Date(sub.createdAt).getTime() : 0;
            return created > 0 && created <= overdueThreshold;
        });
        if (overdue.length > 0) {
            return 'Your account is frozen due to unpaid subscription invoices. Please pay to continue.';
        }
        if (pending.length > 0) {
            return 'You have unpaid or declined subscription invoices. Please submit payment.';
        }
        return '';
    }, [subscriptions, now]);

    const filteredAppointments = useMemo(() => {
        if (!offlineSearch.trim()) return appointments;

        const searchTerm = offlineSearch.toLowerCase().trim();
        return appointments.filter(appointment => {
            // Search by queue number
            if (appointment.queueNumber.toString().includes(searchTerm)) return true;

            // Search by customer name
            const fullName = `${appointment.userId?.firstName || ''} ${appointment.userId?.fatherName || ''} ${appointment.userId?.grandfatherName || ''}`.toLowerCase();
            if (fullName.includes(searchTerm)) return true;

            // Search by phone
            if (appointment.userId?.phone?.includes(searchTerm)) return true;

            // Search by FIN
            if (appointment.userId?.fin?.toLowerCase().includes(searchTerm)) return true;

            return false;
        });
    }, [appointments, offlineSearch]);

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

    const formatPhone = (value: string) => {
        const digits = value.replace(/\D/g, '');
        if (digits.length > 0 && digits[0] !== '0') return '';
        if (digits.length > 1 && !['7', '9'].includes(digits[1])) return digits[0];
        return digits.slice(0, 10);
    };

    const handleStaffPhoneChange = (value: string) => {
        setStaffForm(prev => ({ ...prev, phone: formatPhone(value) }));
    };

    const handleStaffEditPhoneChange = (value: string) => {
        setStaffEditForm(prev => ({ ...prev, phone: formatPhone(value) }));
    };

    const handleAddServiceChange = (key: string, value: string | number[]) => {
        setAddServiceForm(prev => ({ ...prev, [key]: value }));
    };

    const handleEditChange = (key: string, value: string | number[]) => {
        setEditForm(prev => ({ ...prev, [key]: value }));
    };

    const toggleDaySelection = (current: number[], value: number) => {
        return current.includes(value)
            ? current.filter(day => day !== value)
            : [...current, value].sort((a, b) => a - b);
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
                password: staffForm.password,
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
            await axiosInstance.post('/providers/me/staff', payload);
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

    const selectedServices = services.filter(s => staffForm.serviceIds.includes(s._id));
    const maxDeskCount = selectedServices.reduce((max, service) => Math.max(max, service.deskCount || 0), 0);
    const deskOptions = Array.from({ length: maxDeskCount }, (_, i) => String(i + 1));
    const editServices = services.filter(s => staffEditForm.serviceIds.includes(s._id));
    const editMaxDeskCount = editServices.reduce((max, service) => Math.max(max, service.deskCount || 0), 0);
    const editDeskOptions = Array.from({ length: editMaxDeskCount }, (_, i) => String(i + 1));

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
                woreda: profileForm.woreda,
                payoutMethod: profileForm.payoutMethod || undefined,
                payoutAccountName: profileForm.payoutAccountName || undefined,
                payoutAccountNumber: profileForm.payoutAccountNumber || undefined,
                payoutMobileName: profileForm.payoutMobileName || undefined,
                payoutMobilePhone: profileForm.payoutMobilePhone || undefined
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

    const handleAddService = async (e: React.FormEvent) => {
        e.preventDefault();
        setServiceError('');
        setServiceSuccess('');
        if (addServiceForm.availableDays.length === 0) {
            setServiceError('Please select at least one available day.');
            return;
        }
        if (isInvalidTimeRange(addServiceForm.startTime, addServiceForm.endTime)) {
            setServiceError('End time must be after start time.');
            return;
        }
        try {
            const res = await axiosInstance.post('/providers/me/services', {
                name: addServiceForm.name,
                subCity: profile?.providerSubCity || '',
                woreda: profile?.providerWoreda || '',
                deskCount: Number(addServiceForm.deskCount),
                slotInterval: Number(addServiceForm.slotInterval),
                address: addServiceForm.address,
                availableDays: addServiceForm.availableDays,
                startTime: addServiceForm.startTime,
                endTime: addServiceForm.endTime
            });
            const createdService = res.data as Service;
            setServices(current => [createdService, ...current]);
            setServiceSuccess(t('providerDashboard.addServiceSuccess'));
            setAddServiceForm({
                name: '',
                subCity: profile?.providerSubCity || '',
                woreda: profile?.providerWoreda || '',
                deskCount: '',
                slotInterval: '',
                address: '',
                availableDays: [1, 2, 3, 4, 5, 6],
                startTime: '08:00',
                endTime: '17:00'
            });
        } catch (err: unknown) {
            let message = t('providerDashboard.addServiceError');
            if (axios.isAxiosError(err) && err.response?.data?.message) {
                message = err.response.data.message;
            }
            setServiceError(message);
        }
    };

    const handlePaySubscription = async (subscriptionId: string) => {
        try {
            const response = await axiosInstance.post('/subscriptions/pay', { subscriptionId });
            const data = response.data;

            // Save payment ID to localStorage
            localStorage.setItem('pendingSubscriptionPaymentId', data.paymentId);

            // Redirect to Chapa checkout
            window.location.href = data.chapaCheckoutUrl;
        } catch (err: any) {
            console.error('Subscription payment error:', err);
            alert(err.response?.data?.message || 'Failed to initialize payment');
        }
    };

    const openEditService = (service: Service) => {
        setEditingServiceId(service._id);
        setEditForm({
            name: service.name || '',
            subCity: service.subCity || '',
            woreda: service.woreda || '',
            deskCount: String(service.deskCount || 1),
            slotInterval: String(service.slotInterval || 30),
            address: service.address || '',
            availableDays: service.availableDays || [1, 2, 3, 4, 5, 6],
            startTime: service.startTime || '08:00',
            endTime: service.endTime || '17:00'
        });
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
            setServiceError('End time must be after start time.');
            return;
        }
        try {
            const payload: Record<string, string | number | number[]> = {
                name: editForm.name,
                address: editForm.address
            };
            payload.deskCount = Number(editForm.deskCount);
            payload.slotInterval = Number(editForm.slotInterval);
            payload.availableDays = editForm.availableDays;
            payload.startTime = editForm.startTime;
            payload.endTime = editForm.endTime;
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

            // 2. Fallback to the translation if the server didn't provide a specific message
            setStaffError(message || t('providerDashboard.deleteStaffError'));
        }
    };

    const openConfirm = (action: 'DELETE_ACCOUNT' | 'DELETE_SERVICE' | 'DELETE_STAFF', payload?: { id?: string; name?: string }) => {
        if (action === 'DELETE_ACCOUNT') {
            setConfirmState({
                open: true,
                title: 'Delete account',
                message: 'This will permanently delete your account and staff. Continue?',
                action
            });
            return;
        }
        if (action === 'DELETE_SERVICE') {
            setConfirmState({
                open: true,
                title: 'Delete service',
                message: t('providerDashboard.deleteServiceConfirm', { name: payload?.name || '' }),
                action,
                payloadId: payload?.id
            });
            return;
        }
        setConfirmState({
            open: true,
            title: 'Delete staff',
            message: t('providerDashboard.deleteStaffConfirm', { name: payload?.name || '' }),
            action,
            payloadId: payload?.id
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
                // Safe access to the response data
                message = err.response?.data?.message || err.message;
            } else if (err instanceof Error) {
                // Fallback for standard JavaScript errors
                message = err.message;
            }

            setStaffError(message);
        }
    };

    return (
        <Layout>
            <div className="max-w-6xl mx-auto mt-6 space-y-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <h2 className="text-2xl font-bold">{t('providerDashboard.title')}</h2>
                    <Link to="/provider/audit/staff" className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition font-semibold text-sm">
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        Audit Logs
                    </Link>
                </div>

                <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
                    {[
                        { key: 'OVERVIEW', label: 'Overview', icon: '📊' },
                        { key: 'SERVICES', label: 'Services', icon: '🏢' },
                        { key: 'APPOINTMENTS', label: 'Appointments', icon: '📅' },
                        { key: 'STAFF', label: 'Staff', icon: '👥' },
                        { key: 'SUBSCRIPTIONS', label: 'Subscriptions', icon: '💳' },
                        { key: 'PROFILE', label: 'Profile', icon: '⚙️' }
                    ].map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key as any)}
                            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                                activeTab === tab.key
                                    ? 'bg-blue-600 text-white shadow-md'
                                    : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
                            }`}
                        >
                            <span className="mr-1.5">{tab.icon}</span>
                            {tab.label}
                        </button>
                    ))}
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                        {error}
                    </div>
                )}

                {/* OVERVIEW TAB */}
                {activeTab === 'OVERVIEW' && (
                    <div className="space-y-6">
                        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase">Services</p>
                                        <p className="text-3xl font-bold text-gray-900 mt-1">{services.length}</p>
                                    </div>
                                    <div className="bg-blue-100 rounded-full p-3">
                                        <span className="text-2xl">🏢</span>
                                    </div>
                                </div>
                            </div>
                            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase">Appointments</p>
                                        <p className="text-3xl font-bold text-gray-900 mt-1">{appointments.length}</p>
                                    </div>
                                    <div className="bg-green-100 rounded-full p-3">
                                        <span className="text-2xl">📅</span>
                                    </div>
                                </div>
                            </div>
                            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase">Staff</p>
                                        <p className="text-3xl font-bold text-gray-900 mt-1">{staff.length}</p>
                                    </div>
                                    <div className="bg-purple-100 rounded-full p-3">
                                        <span className="text-2xl">👥</span>
                                    </div>
                                </div>
                            </div>
                            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-semibold text-gray-500 uppercase">Pending Invoices</p>
                                        <p className="text-3xl font-bold text-gray-900 mt-1">
                                            {subscriptions.filter(s => s.status === 'PENDING' || s.status === 'DECLINED').length}
                                        </p>
                                    </div>
                                    <div className="bg-amber-100 rounded-full p-3">
                                        <span className="text-2xl">💳</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {subscriptionNotice && (
                            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                                <div className="flex items-start gap-3">
                                    <span className="text-2xl">⚠️</span>
                                    <div className="flex-1">
                                        <h4 className="font-semibold text-amber-900 mb-1">Subscription Notice</h4>
                                        <p className="text-sm text-amber-700">{subscriptionNotice}</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="bg-white border border-gray-100 rounded-xl p-6 shadow-sm">
                            <h3 className="text-lg font-semibold mb-4">Quick Actions</h3>
                            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                <button
                                    onClick={() => setActiveTab('SERVICES')}
                                    className="flex items-center gap-3 p-4 border-2 border-blue-200 rounded-lg hover:bg-blue-50 transition text-left"
                                >
                                    <span className="text-2xl">➕</span>
                                    <div>
                                        <div className="font-semibold text-gray-900">Add Service</div>
                                        <div className="text-xs text-gray-500">Create new service</div>
                                    </div>
                                </button>
                                <button
                                    onClick={() => setActiveTab('STAFF')}
                                    className="flex items-center gap-3 p-4 border-2 border-purple-200 rounded-lg hover:bg-purple-50 transition text-left"
                                >
                                    <span className="text-2xl">👤</span>
                                    <div>
                                        <div className="font-semibold text-gray-900">Add Staff</div>
                                        <div className="text-xs text-gray-500">Register staff member</div>
                                    </div>
                                </button>
                                <button
                                    onClick={() => setActiveTab('APPOINTMENTS')}
                                    className="flex items-center gap-3 p-4 border-2 border-green-200 rounded-lg hover:bg-green-50 transition text-left"
                                >
                                    <span className="text-2xl">📋</span>
                                    <div>
                                        <div className="font-semibold text-gray-900">View Appointments</div>
                                        <div className="text-xs text-gray-500">Check bookings</div>
                                    </div>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* PROFILE TAB */}
                {activeTab === 'PROFILE' && (
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                    <h3 className="text-lg font-semibold">{t('providerDashboard.profileTitle')}</h3>
                    {profileError && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                            {profileError}
                        </div>
                    )}
                    {profileSuccess && (
                        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium">
                            {profileSuccess}
                        </div>
                    )}
                    <form onSubmit={handleSaveProfile} className="grid sm:grid-cols-2 gap-4">
                        <div className="relative">
                            <select className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 pr-10 text-sm font-semibold text-gray-800 shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" value={profileForm.subCity} onChange={e=>handleProfileChange('subCity', e.target.value)} required>
                                <option value="">{t('providerDashboard.subCity')}</option>
                                {subcityOptions.map(option => (
                                    <option key={option} value={option}>{option}</option>
                                ))}
                            </select>
                            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                </svg>
                            </span>
                        </div>
                        <div className="relative">
                            <select className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 pr-10 text-sm font-semibold text-gray-800 shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" value={profileForm.woreda} onChange={e=>handleProfileChange('woreda', e.target.value)} required>
                                <option value="">{t('providerDashboard.woreda')}</option>
                                {woredaOptions.map(option => (
                                    <option key={option} value={option}>{option}</option>
                                ))}
                            </select>
                            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                </svg>
                            </span>
                        </div>
                        <div className="relative sm:col-span-2">
                            <select
                                className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 pr-10 text-sm font-semibold text-gray-800 shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                value={profileForm.payoutMethod}
                                onChange={e=>handleProfileChange('payoutMethod', e.target.value)}
                            >
                                <option value="">{t('providerDashboard.payoutMethod')}</option>
                                <option value="BANK">{t('providerDashboard.payoutBank')}</option>
                                <option value="MOBILE">{t('providerDashboard.payoutMobile')}</option>
                            </select>
                            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                </svg>
                            </span>
                        </div>
                        {profileForm.payoutMethod === 'BANK' && (
                            <>
                                <input
                                    className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                    placeholder={t('providerDashboard.bankAccountName')}
                                    value={profileForm.payoutAccountName}
                                    onChange={e=>handleProfileChange('payoutAccountName', e.target.value)}
                                    required
                                />
                                <input
                                    className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                    placeholder={t('providerDashboard.bankAccountNumber')}
                                    value={profileForm.payoutAccountNumber}
                                    onChange={e=>handleProfileChange('payoutAccountNumber', e.target.value)}
                                    required
                                />
                            </>
                        )}
                        {profileForm.payoutMethod === 'MOBILE' && (
                            <>
                                <input
                                    className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                    placeholder={t('providerDashboard.mobileFullName')}
                                    value={profileForm.payoutMobileName}
                                    onChange={e=>handleProfileChange('payoutMobileName', e.target.value)}
                                    required
                                />
                                <input
                                    className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                    placeholder={t('providerDashboard.mobilePhone')}
                                    value={profileForm.payoutMobilePhone}
                                    onChange={e=>handleProfileChange('payoutMobilePhone', e.target.value)}
                                    required
                                />
                            </>
                        )}
                        <button type="submit" className="sm:col-span-2 bg-blue-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-blue-700 transition">
                            {t('providerDashboard.saveProfile')}
                        </button>
                        <button
                            type="button"
                            onClick={() => openConfirm('DELETE_ACCOUNT')}
                            className="sm:col-span-2 bg-red-50 text-red-700 px-4 py-3 rounded-xl font-bold border border-red-200 hover:bg-red-100 transition"
                        >
                            Delete Account
                        </button>
                    </form>
                    {!profile?.providerSubCity || !profile?.providerWoreda ? (
                        <div className="text-xs text-amber-600 font-semibold">{t('providerDashboard.profileRequired')}</div>
                    ) : null}
                </div>
                )}

                {/* SERVICES TAB */}
                {activeTab === 'SERVICES' && (
                    <div className="space-y-6">
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                    <h3 className="text-lg font-semibold">{t('providerDashboard.addServiceTitle')}</h3>
                    {serviceError && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                            {serviceError}
                        </div>
                    )}
                    {serviceSuccess && (
                        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium">
                            {serviceSuccess}
                        </div>
                    )}
                    <form onSubmit={handleAddService} className="grid sm:grid-cols-2 gap-4">
                        <input className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.serviceName')} value={addServiceForm.name} onChange={e=>handleAddServiceChange('name', e.target.value)} required />
                        <input className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.areaName')} value={addServiceForm.address} onChange={e=>handleAddServiceChange('address', e.target.value)} required />
                        <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-700">
                            {t('providerDashboard.subCity')}: {profile?.providerSubCity || t('common.dash')}
                        </div>
                        <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-700">
                            {t('providerDashboard.woreda')}: {profile?.providerWoreda || t('common.dash')}
                        </div>
                        <input className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.deskCount')} type="number" min="1" value={addServiceForm.deskCount} onChange={e=>handleAddServiceChange('deskCount', e.target.value)} required />
                        <div className="relative">
                            <select className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 pr-10 text-sm font-semibold text-gray-800 shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" value={addServiceForm.slotInterval} onChange={e=>handleAddServiceChange('slotInterval', e.target.value)} required>
                                <option value="">{t('providerDashboard.timeGapSelect')}</option>
                                {timeGapOptions.map(option => (
                                    <option key={option} value={option}>{option} {t('providerDashboard.minutes')}</option>
                                ))}
                            </select>
                            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                </svg>
                            </span>
                        </div>
                        <input
                            className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                            type="time"
                            value={addServiceForm.startTime}
                            onChange={e => handleAddServiceChange('startTime', e.target.value)}
                            required
                        />
                        <input
                            className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                            type="time"
                            value={addServiceForm.endTime}
                            onChange={e => handleAddServiceChange('endTime', e.target.value)}
                            required
                        />
                        <div className="sm:col-span-2">
                            <div className="text-xs font-semibold text-gray-500 mb-2">Available days *</div>
                            <div className="flex flex-wrap gap-2">
                                {dayOptions.map(day => (
                                    <button
                                        key={day.value}
                                        type="button"
                                        onClick={() => handleAddServiceChange('availableDays', toggleDaySelection(addServiceForm.availableDays, day.value))}
                                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                                            addServiceForm.availableDays.includes(day.value)
                                                ? 'bg-blue-600 text-white border-blue-600'
                                                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                                        }`}
                                    >
                                        {day.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <button type="submit" className="sm:col-span-2 bg-blue-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-blue-700 transition">
                            {t('providerDashboard.addService')}
                        </button>
                    </form>
                </div>
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                    <h3 className="text-lg font-semibold mb-4">{t('providerDashboard.servicesTitle')}</h3>
                    <div className="mb-4 border border-gray-100 rounded-xl p-3 bg-gray-50">
                        <div className="text-xs uppercase tracking-wider text-gray-500 font-bold">Unified Kiosk</div>
                        {unifiedSlug ? (
                            <div className="mt-3 space-y-2 text-xs text-gray-700">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold">Public URL:</span>
                                    <span className="text-gray-600">{unifiedDisplayUrl}</span>
                                    <button
                                        type="button"
                                        onClick={() => copyUnifiedUrl('PUBLIC')}
                                        className="text-xs font-semibold rounded-full border border-blue-100 px-2.5 py-1 text-blue-700 hover:border-blue-200"
                                    >
                                        {copiedUnifiedLink === 'PUBLIC' ? 'Copied' : 'Copy URL'}
                                    </button>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold">Kiosk URL:</span>
                                    <span className="text-gray-600">{unifiedKioskUrl}</span>
                                    <button
                                        type="button"
                                        onClick={() => copyUnifiedUrl('KIOSK')}
                                        className="text-xs font-semibold rounded-full border border-blue-100 px-2.5 py-1 text-blue-700 hover:border-blue-200"
                                    >
                                        {copiedUnifiedLink === 'KIOSK' ? 'Copied' : 'Copy URL'}
                                    </button>
                                </div>
                                {missingUnifiedSlugs > 0 && (
                                    <div className="text-xs text-amber-600">
                                        {missingUnifiedSlugs} service{missingUnifiedSlugs > 1 ? 's' : ''} missing public display links.
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="mt-3 text-xs text-gray-500">
                                Add a service first to generate unified kiosk links.
                            </div>
                        )}
                    </div>
                    {services.length === 0 ? (
                        <p className="text-sm text-gray-500">{t('providerDashboard.noServices')}</p>
                    ) : (
                        <div className="space-y-3">
                            {services.map(s => (
                                <div key={s._id} className="border border-gray-100 rounded-xl p-3">
                                    <div className="font-semibold">{s.name}</div>
                                    <div className="text-sm text-gray-500">{s.providerName} • {s.subCity}, {s.woreda}</div>
                                    {s.address && <div className="text-xs text-gray-500 mt-1">{t('providerDashboard.areaName')}: {s.address}</div>}
                                    <div className="text-xs text-gray-500 mt-1">{t('providerDashboard.timeGap')}: {s.slotInterval || 30} {t('providerDashboard.minutes')}</div>
                                    <div className="text-xs text-gray-500 mt-1">{t('providerDashboard.desks')}: {s.deskCount || 1}</div>
                                    <div className="text-xs text-gray-500 mt-1">{t('providerDashboard.monthlyDue')}: {subscriptionFee} birr</div>
                                    {s.publicSlug && (
                                        <div className="text-xs text-gray-500 mt-1 flex flex-wrap items-center gap-2">
                                            <span>Public display: {displayBaseUrl}/display/{s.publicSlug}</span>
                                            <button
                                                type="button"
                                                onClick={() => copyDisplayUrl(s)}
                                                className="text-xs font-semibold rounded-full border border-blue-100 px-2.5 py-1 text-blue-700 hover:border-blue-200"
                                            >
                                                {copiedServiceId === s._id ? 'Copied' : 'Copy URL'}
                                            </button>
                                        </div>
                                    )}
                                    <div className={`text-xs font-bold mt-2 inline-flex px-2 py-1 rounded-full ${
                                        s.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                                    }`}>
                                        {s.status}
                                    </div>
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        <button type="button" onClick={() => openEditService(s)} className="px-3 py-1.5 text-xs font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700">
                                            {t('providerDashboard.editService')}
                                        </button>
                                        <button type="button" onClick={() => openConfirm('DELETE_SERVICE', { id: s._id, name: s.name })} className="px-3 py-1.5 text-xs font-bold rounded-lg border border-red-200 text-red-600 hover:bg-red-50">
                                            {t('providerDashboard.deleteService')}
                                        </button>
                                    </div>
                                    {editingServiceId === s._id && (
                                        <form onSubmit={handleUpdateService} className="mt-4 grid sm:grid-cols-2 gap-3">
                                            <input className="border border-gray-200 bg-white p-2.5 rounded-lg text-xs font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.serviceName')} value={editForm.name} onChange={e=>handleEditChange('name', e.target.value)} required />
                                            <input className="border border-gray-200 bg-white p-2.5 rounded-lg text-xs font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.areaName')} value={editForm.address} onChange={e=>handleEditChange('address', e.target.value)} />
                                            <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs font-semibold text-gray-600">
                                                {t('providerDashboard.subCity')}: {profile?.providerSubCity || t('common.dash')}
                                            </div>
                                            <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs font-semibold text-gray-600">
                                                {t('providerDashboard.woreda')}: {profile?.providerWoreda || t('common.dash')}
                                            </div>
                                            <input className="border border-gray-200 bg-white p-2.5 rounded-lg text-xs font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.deskCount')} type="number" min="1" value={editForm.deskCount} onChange={e=>handleEditChange('deskCount', e.target.value)} required />
                                            <div className="relative">
                                                <select className="w-full appearance-none rounded-lg border border-gray-200 bg-white px-3 py-2.5 pr-8 text-xs font-semibold text-gray-800 shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" value={editForm.slotInterval} onChange={e=>handleEditChange('slotInterval', e.target.value)} required>
                                                    <option value="">{t('providerDashboard.timeGapSelect')}</option>
                                                    {timeGapOptions.map(option => (
                                                        <option key={option} value={option}>{option} {t('providerDashboard.minutes')}</option>
                                                    ))}
                                                </select>
                                                <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-gray-400">
                                                    <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                                                        <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                                    </svg>
                                                </span>
                                            </div>
                                            <input
                                                className="border border-gray-200 bg-white p-2.5 rounded-lg text-xs font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                                type="time"
                                                value={editForm.startTime}
                                                onChange={e=>handleEditChange('startTime', e.target.value)}
                                                required
                                            />
                                            <input
                                                className="border border-gray-200 bg-white p-2.5 rounded-lg text-xs font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                                type="time"
                                                value={editForm.endTime}
                                                onChange={e=>handleEditChange('endTime', e.target.value)}
                                                required
                                            />
                                            <div className="sm:col-span-2">
                                                <div className="text-xs font-semibold text-gray-500 mb-2">Available days *</div>
                                                <div className="flex flex-wrap gap-2">
                                                    {dayOptions.map(day => (
                                                        <button
                                                            key={day.value}
                                                            type="button"
                                                            onClick={() => handleEditChange('availableDays', toggleDaySelection(editForm.availableDays, day.value))}
                                                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                                                                editForm.availableDays.includes(day.value)
                                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                                    : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                                                            }`}
                                                        >
                                                            {day.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="sm:col-span-2 flex flex-wrap gap-2">
                                                <button type="submit" className="px-3 py-2 text-xs font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700">
                                                    {t('providerDashboard.saveChanges')}
                                                </button>
                                                <button type="button" onClick={() => { setEditingServiceId(null); }} className="px-3 py-2 text-xs font-bold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50">
                                                    {t('common.cancel')}
                                                </button>
                                            </div>
                                        </form>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                    </div>
                )}

                {/* APPOINTMENTS TAB */}
                {activeTab === 'APPOINTMENTS' && (
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                    <h3 className="text-lg font-semibold mb-4">Appointments</h3>

                    <div className="grid sm:grid-cols-4 gap-4 mb-6">
                        <div className="p-4 rounded-xl border border-gray-100 bg-gray-50 text-center">
                            <div className="text-xs uppercase tracking-wider text-gray-400 font-bold">Total</div>
                            <div className="mt-2 text-2xl font-extrabold text-gray-900">{appointments.length}</div>
                        </div>
                        <div className="p-4 rounded-xl border border-gray-100 bg-blue-50 text-center">
                            <div className="text-xs uppercase tracking-wider text-blue-600 font-bold">Waiting</div>
                            <div className="mt-2 text-2xl font-extrabold text-blue-800">
                                {appointments.filter(a => a.status === 'WAITING').length}
                            </div>
                        </div>
                        <div className="p-4 rounded-xl border border-gray-100 bg-yellow-50 text-center">
                            <div className="text-xs uppercase tracking-wider text-yellow-700 font-bold">Serving</div>
                            <div className="mt-2 text-2xl font-extrabold text-yellow-800">
                                {appointments.filter(a => a.status === 'SERVING').length}
                            </div>
                        </div>
                        <div className="p-4 rounded-xl border border-gray-100 bg-emerald-50 text-center">
                            <div className="text-xs uppercase tracking-wider text-emerald-600 font-bold">Completed</div>
                            <div className="mt-2 text-2xl font-extrabold text-emerald-800">
                                {appointments.filter(a => a.status === 'COMPLETED').length}
                            </div>
                        </div>
                    </div>

                    <div className="mb-4 bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm">
                        <div className="flex items-start gap-2">
                            <span className="text-base">ℹ️</span>
                            <div className="text-blue-700">
                                <strong>Offline Verification:</strong> Appointments loaded at {lastUpdated ? lastUpdated.toLocaleTimeString() : 'startup'} are saved locally.
                                <ul className="mt-2 text-xs space-y-1 list-disc ml-4">
                                    <li><strong>For customers in this list:</strong> Use search box below (works offline)</li>
                                    <li><strong>For customers NOT in list:</strong> Ask them to show full booking confirmation on their phone. Manually verify all details (queue#, name, date, service, "PAID" status). When internet returns, confirm in system.</li>
                                    <li><strong>Data age:</strong> {lastUpdated && `${Math.floor((Date.now() - lastUpdated.getTime()) / 60000)} minutes old`}</li>
                                </ul>
                            </div>
                        </div>
                    </div>

                    <div className="mb-4">
                        <label className="block text-xs font-semibold text-gray-600 mb-1">
                            🔍 Quick Search (works offline)
                        </label>
                        <input
                            type="text"
                            value={offlineSearch}
                            onChange={e => setOfflineSearch(e.target.value)}
                            placeholder="Search by queue number, name, phone, or FIN..."
                            className="w-full border-2 border-blue-300 bg-white p-3 rounded-lg text-sm font-medium focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                        />
                        {offlineSearch && (
                            <div className="mt-1 text-xs text-gray-600">
                                Found {filteredAppointments.length} of {appointments.length} appointments
                            </div>
                        )}
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3 mb-4">
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Date</label>
                            <input
                                type="date"
                                value={appointmentFilter.date}
                                onChange={e => setAppointmentFilter({ ...appointmentFilter, date: e.target.value })}
                                className="w-full border border-gray-200 bg-white p-2 rounded-lg text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Service</label>
                            <select
                                value={appointmentFilter.serviceId}
                                onChange={e => setAppointmentFilter({ ...appointmentFilter, serviceId: e.target.value })}
                                className="w-full border border-gray-200 bg-white p-2 rounded-lg text-sm"
                            >
                                <option value="">All Services</option>
                                {services.map(s => (
                                    <option key={s._id} value={s._id}>{s.name}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Status</label>
                            <select
                                value={appointmentFilter.status}
                                onChange={e => setAppointmentFilter({ ...appointmentFilter, status: e.target.value })}
                                className="w-full border border-gray-200 bg-white p-2 rounded-lg text-sm"
                            >
                                <option value="">All Statuses</option>
                                <option value="WAITING">Waiting</option>
                                <option value="SERVING">Serving</option>
                                <option value="COMPLETED">Completed</option>
                                <option value="MISSED">Missed</option>
                                <option value="CANCELLED">Cancelled</option>
                            </select>
                        </div>
                    </div>

                    {filteredAppointments.length === 0 ? (
                        <p className="text-sm text-gray-500 text-center py-8">
                            {offlineSearch ? `No appointments match "${offlineSearch}"` : 'No appointments found for the selected filters.'}
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 border-y border-gray-200">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-600 uppercase">Queue #</th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-600 uppercase">Customer</th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-600 uppercase">Service</th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-600 uppercase">Date & Time</th>
                                        <th className="px-4 py-3 text-center text-xs font-bold text-gray-600 uppercase">Desk</th>
                                        <th className="px-4 py-3 text-center text-xs font-bold text-gray-600 uppercase">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {filteredAppointments.map(appointment => (
                                        <tr key={appointment._id} className={`hover:bg-gray-50 ${offlineSearch ? 'bg-yellow-50' : ''}`}>
                                            <td className="px-4 py-3 font-bold text-blue-600 text-lg">#{appointment.queueNumber}</td>
                                            <td className="px-4 py-3">
                                                <div className="font-semibold text-gray-900">
                                                    {appointment.userId?.firstName} {appointment.userId?.fatherName} {appointment.userId?.grandfatherName}
                                                </div>
                                                <div className="text-xs text-gray-500">
                                                    {appointment.userId?.phone}
                                                    {appointment.userId?.fin && (
                                                        <span className="ml-2 text-blue-600">• FIN: {appointment.userId.fin}</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="font-medium text-gray-900">{appointment.serviceId?.name}</div>
                                                <div className="text-xs text-gray-500">{appointment.subCity}, {appointment.woreda}</div>
                                            </td>
                                            <td className="px-4 py-3 text-gray-700">
                                                {new Date(appointment.appointmentDate).toLocaleString([], {
                                                    month: 'short',
                                                    day: 'numeric',
                                                    hour: '2-digit',
                                                    minute: '2-digit'
                                                })}
                                            </td>
                                            <td className="px-4 py-3 text-center text-gray-600">
                                                {appointment.assignedDeskNumber || '—'}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${
                                                    appointment.status === 'SERVING' ? 'bg-yellow-100 text-yellow-800' :
                                                    appointment.status === 'COMPLETED' ? 'bg-green-100 text-green-800' :
                                                    appointment.status === 'MISSED' ? 'bg-red-100 text-red-800' :
                                                    appointment.status === 'CANCELLED' ? 'bg-gray-200 text-gray-700' :
                                                    'bg-blue-100 text-blue-800'
                                                }`}>
                                                    {appointment.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
                )}

                {/* SUBSCRIPTIONS TAB */}
                {activeTab === 'SUBSCRIPTIONS' && (
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                    <h3 className="text-lg font-semibold mb-4">{t('providerDashboard.subscriptionsTitle')}</h3>
                    {subscriptionNotice && (
                        <div className="mb-4 bg-amber-50 border border-amber-200 text-amber-700 px-4 py-3 rounded-xl text-sm font-semibold">
                            {subscriptionNotice}
                        </div>
                    )}
                    {subscriptions.length === 0 ? (
                        <p className="text-sm text-gray-500">{t('providerDashboard.noSubscriptions')}</p>
                    ) : (
                        <div className="space-y-3">
                            {subscriptions.filter(sub => (sub.status === 'PENDING' || sub.status === 'DECLINED') && !sub.freeTrial).map(sub => (
                                <div key={sub._id} className="border border-gray-100 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                    <div>
                                        <div className="font-semibold">{sub.period}</div>
                                        {sub.serviceId?.name && (
                                            <div className="text-xs text-gray-500 mt-1">{sub.serviceId.name}</div>
                                        )}
                                        <div className="text-xs text-gray-500">
                                            {sub.freeTrial ? t('providerDashboard.freeTrial') : `${t('providerDashboard.amount')}: ${sub.amount}`}
                                        </div>
                                        {sub.declineReason && (
                                            <div className="text-xs text-red-600 mt-1">Declined: {sub.declineReason}</div>
                                        )}
                                        {sub.txId && (
                                            <div className="text-xs text-gray-500 mt-1">Chapa Tx: {sub.txId}</div>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <div className={`text-xs font-bold px-2 py-1 rounded-full ${
                                            sub.status === 'PAID'
                                                ? 'bg-emerald-100 text-emerald-700'
                                                : sub.status === 'DECLINED'
                                                    ? 'bg-red-100 text-red-700'
                                                    : 'bg-amber-100 text-amber-700'
                                        }`}>
                                            {sub.status}
                                        </div>
                                        {(sub.status === 'PENDING' || sub.status === 'DECLINED') && !sub.freeTrial && (
                                            <button
                                                type="button"
                                                onClick={() => handlePaySubscription(sub._id)}
                                                className="px-4 py-2 text-sm font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700 shadow-md transition"
                                            >
                                                Pay Now via Chapa
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => openInvoicePrintWindow({
                                                invoiceNo: sub._id,
                                                issuedAt: sub.createdAt ? new Date(sub.createdAt).toLocaleDateString() : new Date().toLocaleDateString(),
                                                period: sub.period,
                                                amount: sub.amount,
                                                status: sub.status,
                                                serviceName: sub.serviceId?.name,
                                                providerName: sub.serviceId?.providerName,
                                                subCity: sub.serviceId?.subCity,
                                                woreda: sub.serviceId?.woreda,
                                                txId: sub.txId,
                                                paymentMethod: sub.paymentMethod || 'TELEBIRR',
                                                payToName: telebirrName,
                                                payToPhone: telebirrPhone,
                                                currencyLabel
                                            })}
                                            className="px-3 py-1.5 text-xs font-bold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
                                        >
                                            Download Invoice
                                        </button>
                                    </div>
                                </div>
                            ))}
                            {subscriptions.some(sub => sub.status === 'PAID' || sub.freeTrial) && (
                                <div className="pt-4">
                                    <div className="text-xs uppercase tracking-wider text-gray-400 mb-2">Archive</div>
                                    <div className="space-y-3">
                                        {subscriptions.filter(sub => sub.status === 'PAID' || sub.freeTrial).map(sub => (
                                            <div key={sub._id} className="border border-gray-100 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-gray-50">
                                                <div>
                                                    <div className="font-semibold">{sub.period}</div>
                                                    {sub.serviceId?.name && (
                                                        <div className="text-xs text-gray-500 mt-1">{sub.serviceId.name}</div>
                                                    )}
                                                    <div className="text-xs text-gray-500">
                                                        {sub.freeTrial ? t('providerDashboard.freeTrial') : `${t('providerDashboard.amount')}: ${sub.amount}`}
                                                    </div>
                                                    {sub.txId && (
                                                        <div className="text-xs text-gray-500 mt-1">Chapa Tx: {sub.txId}</div>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => openInvoicePrintWindow({
                                                        invoiceNo: sub._id,
                                                        issuedAt: sub.createdAt ? new Date(sub.createdAt).toLocaleDateString() : new Date().toLocaleDateString(),
                                                        period: sub.period,
                                                        amount: sub.amount,
                                                        status: sub.status,
                                                        serviceName: sub.serviceId?.name,
                                                        providerName: sub.serviceId?.providerName,
                                                        subCity: sub.serviceId?.subCity,
                                                        woreda: sub.serviceId?.woreda,
                                                        txId: sub.txId,
                                                        paymentMethod: sub.paymentMethod || 'TELEBIRR',
                                                        payToName: telebirrName,
                                                        payToPhone: telebirrPhone,
                                                        currencyLabel
                                                    })}
                                                    className="px-3 py-1.5 text-xs font-bold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
                                                >
                                                    Download Invoice
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
                )}

                {/* STAFF TAB */}
                {activeTab === 'STAFF' && (
                    <div className="space-y-6">
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                    <h3 className="text-lg font-semibold">{t('providerDashboard.staffTitle')}</h3>
                    {staff.length === 0 ? (
                        <p className="text-sm text-gray-500">{t('providerDashboard.noStaff')}</p>
                    ) : (
                        <div className="space-y-2">
                            {staff.map(member => (
                                <div key={member._id} className="border border-gray-100 rounded-xl p-3 text-sm">
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                        <div>
                                            <div className="font-semibold">{member.firstName} {member.fatherName} {member.grandfatherName}</div>
                                            <div className="text-gray-500">{member.phone}</div>
                                            {member.staffRoleTitle && (
                                                <div className="text-gray-500">{t('providerDashboard.staffRole')}: {member.staffRoleTitle}</div>
                                            )}
                                            <div className="text-gray-500">
                                                {(member.assignedServiceIds?.length
                                                    ? member.assignedServiceIds
                                                    : member.assignedServiceId ? [member.assignedServiceId] : []
                                                ).map(service => service.name).filter(Boolean).join(', ') || t('common.dash')}
                                            </div>
                                        </div>
                                        <div className="text-xs font-semibold text-gray-600">
                                            {t('providerDashboard.counter')}: {member.assignedDeskNumber || t('common.dash')}
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <button type="button" onClick={() => openEditStaff(member)} className="px-3 py-1.5 text-xs font-bold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50">
                                                {t('providerDashboard.editStaff')}
                                            </button>
                                            <button type="button" onClick={() => openConfirm('DELETE_STAFF', { id: member._id, name: `${member.firstName} ${member.fatherName}` })} className="px-3 py-1.5 text-xs font-bold rounded-lg border border-red-200 text-red-600 hover:bg-red-50">
                                                {t('providerDashboard.deleteStaff')}
                                            </button>
                                        </div>
                                    </div>
                                    {editingStaffId === member._id && (
                                        <form onSubmit={handleUpdateStaff} className="mt-3 grid sm:grid-cols-2 gap-3 border border-gray-100 rounded-xl p-3 text-xs">
                                            <input className="border border-gray-200 bg-white p-2.5 rounded-lg text-xs font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.staffFirstName')} value={staffEditForm.firstName} onChange={e=>handleStaffEditChange('firstName', e.target.value)} required />
                                            <input className="border border-gray-200 bg-white p-2.5 rounded-lg text-xs font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.staffFatherName')} value={staffEditForm.fatherName} onChange={e=>handleStaffEditChange('fatherName', e.target.value)} required />
                                            <input className="border border-gray-200 bg-white p-2.5 rounded-lg text-xs font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.staffGrandfatherName')} value={staffEditForm.grandfatherName} onChange={e=>handleStaffEditChange('grandfatherName', e.target.value)} required />
                                            <input
                                                className="border border-gray-200 bg-white p-2.5 rounded-lg text-xs font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                                placeholder={t('providerDashboard.staffPhone')}
                                                value={staffEditForm.phone}
                                                onChange={e=>handleStaffEditPhoneChange(e.target.value)}
                                                inputMode="numeric"
                                                maxLength={10}
                                                required
                                            />
                                            <input className="border border-gray-200 bg-white p-2.5 rounded-lg text-xs font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.staffPassword')} type="password" value={staffEditForm.password} onChange={e=>handleStaffEditChange('password', e.target.value)} />
                                            <input className="border border-gray-200 bg-white p-2.5 rounded-lg text-xs font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.staffRolePlaceholder')} value={staffEditForm.roleTitle} onChange={e=>handleStaffEditChange('roleTitle', e.target.value)} />
                                            <div className="sm:col-span-2">
                                                <div className="text-xs font-semibold text-gray-500 mb-2">{t('providerDashboard.staffService')}</div>
                                                <div className="flex flex-wrap gap-2">
                                                    {services.map(service => (
                                                        <button
                                                            key={service._id}
                                                            type="button"
                                                            onClick={() => handleStaffEditChange(
                                                                'serviceIds',
                                                                staffEditForm.serviceIds.includes(service._id)
                                                                    ? staffEditForm.serviceIds.filter(id => id !== service._id)
                                                                    : [...staffEditForm.serviceIds, service._id]
                                                            )}
                                                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                                                                staffEditForm.serviceIds.includes(service._id)
                                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                                    : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                                                            }`}
                                                        >
                                                            {service.name}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="relative">
                                                <select
                                                    className="w-full appearance-none rounded-lg border border-gray-200 bg-white px-3 py-2.5 pr-8 text-xs font-semibold text-gray-800 shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                                    value={staffEditForm.deskNumber}
                                                    onChange={e=>handleStaffEditChange('deskNumber', e.target.value)}
                                                    disabled={editServices.length === 0}
                                                >
                                                    <option value="">{t('providerDashboard.staffDesk')}</option>
                                                    {editDeskOptions.map(option => (
                                                        <option key={option} value={option}>{option}</option>
                                                    ))}
                                                </select>
                                                <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-gray-400">
                                                    <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                                                        <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                                    </svg>
                                                </span>
                                            </div>
                                            <div className="sm:col-span-2 flex flex-wrap gap-2">
                                                <button type="submit" className="px-3 py-2 text-xs font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700">
                                                    {t('providerDashboard.saveChanges')}
                                                </button>
                                                <button type="button" onClick={() => setEditingStaffId(null)} className="px-3 py-2 text-xs font-bold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50">
                                                    {t('common.cancel')}
                                                </button>
                                            </div>
                                        </form>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="border-t border-gray-100 pt-4 space-y-3">
                        <h4 className="text-sm font-semibold text-gray-700">{t('providerDashboard.addStaffTitle')}</h4>
                        {staffError && (
                            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                                {staffError}
                            </div>
                        )}
                        {staffSuccess && (
                            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium">
                                {staffSuccess}
                            </div>
                        )}
                        <form onSubmit={handleCreateStaff} className="grid sm:grid-cols-2 gap-4">
                            <input className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.staffFirstName')} value={staffForm.firstName} onChange={e=>handleStaffChange('firstName', e.target.value)} required />
                            <input className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.staffFatherName')} value={staffForm.fatherName} onChange={e=>handleStaffChange('fatherName', e.target.value)} required />
                            <input className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.staffGrandfatherName')} value={staffForm.grandfatherName} onChange={e=>handleStaffChange('grandfatherName', e.target.value)} required />
                            <input
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                placeholder={t('providerDashboard.staffPhone')}
                                value={staffForm.phone}
                                onChange={e=>handleStaffPhoneChange(e.target.value)}
                                inputMode="numeric"
                                maxLength={10}
                                required
                            />
                            <input className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.staffPassword')} type="password" value={staffForm.password} onChange={e=>handleStaffChange('password', e.target.value)} required />
                            <input className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerDashboard.staffRolePlaceholder')} value={staffForm.roleTitle} onChange={e=>handleStaffChange('roleTitle', e.target.value)} />
                            <div className="sm:col-span-2">
                                <div className="text-xs font-semibold text-gray-500 mb-2">{t('providerDashboard.staffService')}</div>
                                <div className="flex flex-wrap gap-2">
                                    {services.map(service => (
                                        <button
                                            key={service._id}
                                            type="button"
                                            onClick={() => handleStaffChange(
                                                'serviceIds',
                                                staffForm.serviceIds.includes(service._id)
                                                    ? staffForm.serviceIds.filter(id => id !== service._id)
                                                    : [...staffForm.serviceIds, service._id]
                                            )}
                                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                                                staffForm.serviceIds.includes(service._id)
                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                    : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                                            }`}
                                        >
                                            {service.name}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="relative">
                                <select
                                    className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 pr-10 text-sm font-semibold text-gray-800 shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                    value={staffForm.deskNumber}
                                    onChange={e=>handleStaffChange('deskNumber', e.target.value)}
                                    disabled={selectedServices.length === 0}
                                >
                                    <option value="">{t('providerDashboard.staffDesk')}</option>
                                    {deskOptions.map(option => (
                                        <option key={option} value={option}>{option}</option>
                                    ))}
                                </select>
                                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                    <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                    </svg>
                                </span>
                            </div>
                            <button type="submit" className="sm:col-span-2 bg-blue-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-blue-700 transition">
                                {t('providerDashboard.addStaff')}
                            </button>
                        </form>
                    </div>
                </div>
                    </div>
                )}
            </div>
            <Modal
                open={confirmState.open}
                title={confirmState.title}
                description={confirmState.message}
                primaryLabel="Confirm"
                secondaryLabel={t('common.cancel')}
                onClose={() => setConfirmState(prev => ({ ...prev, open: false }))}
                onPrimary={handleConfirm}
            />
        </Layout>
    );
}
