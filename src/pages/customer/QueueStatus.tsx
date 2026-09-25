import { useEffect, useState, Fragment } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axiosInstance from '../../api/axios';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { ADDIS_ABABA_SUBCITIES } from '../../data/subcities';
import { formatEthiopianDateTime } from '../../utils/ethiopian';
import { Calendar } from 'lucide-react';
import IconBadge from '../../components/ui/IconBadge';

interface Appointment {
    _id: string;
    serviceId: {
        _id?: string;
        name: string;
        providerName?: string;
        subCity?: string;
        woreda?: string;
        buildingName?: string;
        address?: string;
        area?: string;
        landmark?: string;
    };
    userId?: {
        firstName: string;
        fatherName: string;
        grandfatherName?: string;
        phone: string;
    };
    appointmentDate: string;
    queueNumber: number;
    status: 'SCHEDULED' | 'WAITING' | 'SERVING' | 'COMPLETED' | 'MISSED' | 'CANCELLED' | 'MISSED_TIMEOUT' | 'MISSED_EXPIRED';
    providerName: string;
    subCity: string;
    woreda: string;
    assignedDeskNumber?: number;
    cancelledByRole?: 'CUSTOMER' | 'PROVIDER' | 'ADMIN' | 'SYSTEM' | 'STAFF';
    idType?: 'FAYDA' | 'KEBELE' | 'PASSPORT' | 'DRIVER_LICENSE';
    idNumber?: string;
    idHolderName?: string;
}

const ID_TYPE_LABEL: Record<'FAYDA' | 'KEBELE' | 'PASSPORT' | 'DRIVER_LICENSE', { en: string; am: string }> = {
    FAYDA: { en: 'Fayda', am: 'ፋይዳ' },
    KEBELE: { en: 'Kebele ID', am: 'የቀበሌ መታወቂያ' },
    PASSPORT: { en: 'Passport', am: 'ፓስፖርት' },
    DRIVER_LICENSE: { en: "Driver's License", am: 'የመንጃ ፈቃድ' }
};

const maskIdNumber = (raw?: string) => {
    if (!raw) return '';
    const value = raw.trim();
    if (value.length <= 4) return value;
    return `•••• ${value.slice(-4)}`;
};

export default function QueueStatus() {
    const { t, i18n } = useTranslation();

    const translateSubcity = (subcityEnglish: string): string => {
        if (i18n.language !== 'am') return subcityEnglish;
        const subcity = ADDIS_ABABA_SUBCITIES.find(
            sc => sc.nameEn.toLowerCase() === subcityEnglish.toLowerCase()
        );
        return subcity ? subcity.nameAm : subcityEnglish;
    };

    // Full address of the service: building, street, area, landmark, woreda, subcity
    const formatAddress = (a: Appointment): string => [
        a.serviceId?.buildingName,
        a.serviceId?.address,
        a.serviceId?.area,
        a.serviceId?.landmark,
        a.woreda && `${t('profile.woreda')} ${a.woreda}`,
        a.subCity && translateSubcity(a.subCity),
    ].filter(Boolean).join(', ');

    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const navigate = useNavigate();
    const [view, setView] = useState<'ACTIVE' | 'ARCHIVE' | 'COMPLETED'>('ACTIVE');
    const [archiveFilter, setArchiveFilter] = useState<'ALL' | 'CANCELLED' | 'MISSED'>('ALL');
    const [pagesByView, setPagesByView] = useState<Record<string, number>>({});
    const pageSize = Number(import.meta.env.VITE_PAGE_SIZE || 10);
    const [totalCount, setTotalCount] = useState(0);

    const pageKey = `${view}-${archiveFilter}`;
    const page = pagesByView[pageKey] || 1;
    const [expandedAppointmentId, setExpandedAppointmentId] = useState<string | null>(null);
    const [cancelModal, setCancelModal] = useState<{ open: boolean; appointment: Appointment | null }>({
        open: false,
        appointment: null
    });

    // Re-book a past service without walking the whole flow again. The booking
    // page picks this up and jumps straight to date & time.
    const rebook = (a: Appointment) => {
        if (!a.serviceId?._id) return;
        navigate('/book', { state: { rebook: { serviceId: a.serviceId._id, subcity: a.subCity || '' } } });
    };

    useEffect(() => {
        let status = '';
        if (view === 'ACTIVE') {
            status = 'SCHEDULED,WAITING,SERVING';
        } else if (view === 'COMPLETED') {
            status = 'COMPLETED';
        } else {
            if (archiveFilter === 'CANCELLED') {
                status = 'CANCELLED';
            } else if (archiveFilter === 'MISSED') {
                status = 'MISSED,MISSED_TIMEOUT,MISSED_EXPIRED';
            } else {
                status = 'CANCELLED,MISSED,MISSED_TIMEOUT,MISSED_EXPIRED';
            }
        }

        let queryUrl = `/appointments?status=${encodeURIComponent(status)}&page=${page}&limit=${pageSize}`;
        if (view === 'ARCHIVE') {
            const threeMonthsAgo = new Date();
            threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
            const fromDate = threeMonthsAgo.toISOString();
            queryUrl += `&fromDate=${encodeURIComponent(fromDate)}`;
        }

        axiosInstance.get(queryUrl)
            .then(res => {
                // The service is the source of truth for provider and location;
                // older appointments stored the subcity the customer filtered by.
                const items: Appointment[] = (res.data.items || []).map((a: Appointment) => ({
                    ...a,
                    providerName: a.serviceId?.providerName || a.providerName || '',
                    subCity: a.serviceId?.subCity || a.subCity || '',
                    woreda: a.serviceId?.woreda || a.woreda || '',
                }));
                setAppointments(items);
                setTotalCount(res.data.total || 0);
            })
            .catch(err => {
                console.error(err);
                setError(t('queueStatus.loadError'));
            });
    }, [view, page, archiveFilter, t, pageSize]);

    const confirmCancel = async () => {
        if (!cancelModal.appointment) return;

        const id = cancelModal.appointment._id;
        setError('');
        setSuccess('');
        setCancelModal({ open: false, appointment: null });

        const previous = appointments;
        setAppointments(current => current.map(app => (
            app._id === id ? { ...app, status: 'CANCELLED' } : app
        )));
        try {
            await axiosInstance.patch(`/appointments/${id}/cancel`);
            if (view === 'ACTIVE') {
                setAppointments(current => current.filter(app => app._id !== id));
                setTotalCount(count => Math.max(0, count - 1));
            }
            setSuccess(t('queueStatus.cancelSuccess'));
        } catch (err: any) {
            const message = err.response?.data?.message || t('queueStatus.cancelError');
            setError(message);
            setAppointments(previous);
        }
    };

    const formatDateTime = (isoString: string) => {
        return formatEthiopianDateTime(isoString, i18n.language as 'en' | 'am');
    };

    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const pagedAppointments = appointments;
    const statusLabel = (status: Appointment['status']) => t(`queueStatus.status.${status.toLowerCase()}`);

    return (
        <Layout>
            <div className="max-w-4xl mx-auto mt-6 sm:mt-8">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-6 border-b border-gray-100 bg-gray-50/50">
                        <h2 className="text-2xl font-bold text-gray-800">{t('queueStatus.pageTitle')}</h2>
                        <p className="text-sm text-gray-500 mt-1">{t('queueStatus.pageSubtitle')}</p>
                    </div>

                    <div className="p-6">
                        <div className="flex flex-wrap gap-2 mb-6">
                            <button
                                onClick={() => setView('ACTIVE')}
                                className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wide ${
                                    view === 'ACTIVE' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                            >
                                {t('queueStatus.activeTab')}
                            </button>
                            <button
                                onClick={() => setView('ARCHIVE')}
                                className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wide ${
                                    view === 'ARCHIVE' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                            >
                                {t('queueStatus.archiveTab')}
                            </button>
                            <button
                                onClick={() => setView('COMPLETED')}
                                className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wide ${
                                    view === 'COMPLETED' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                            >
                                {t('queueStatus.completed')}
                            </button>
                        </div>

                        {view === 'ARCHIVE' && (
                            <div className="mb-6 flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-xl p-4">
                                <span className="text-sm font-semibold text-gray-700">Filter:</span>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => setArchiveFilter('ALL')}
                                        className={`px-3 py-1 rounded-lg text-xs font-bold ${
                                            archiveFilter === 'ALL' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 border border-gray-300 hover:bg-gray-50'
                                        }`}
                                    >
                                        All
                                    </button>
                                    <button
                                        onClick={() => setArchiveFilter('MISSED')}
                                        className={`px-3 py-1 rounded-lg text-xs font-bold ${
                                            archiveFilter === 'MISSED' ? 'bg-red-600 text-white' : 'bg-white text-gray-600 border border-gray-300 hover:bg-gray-50'
                                        }`}
                                    >
                                        Missed
                                    </button>
                                    <button
                                        onClick={() => setArchiveFilter('CANCELLED')}
                                        className={`px-3 py-1 rounded-lg text-xs font-bold ${
                                            archiveFilter === 'CANCELLED' ? 'bg-gray-600 text-white' : 'bg-white text-gray-600 border border-gray-300 hover:bg-gray-50'
                                        }`}
                                    >
                                        Cancelled
                                    </button>
                                </div>
                            </div>
                        )}
                        {error && (
                            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-6 flex items-center" role="alert">
                                <span className="text-sm font-medium">{error}</span>
                            </div>
                        )}
                        {success && (
                            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl mb-6 flex items-center" role="alert">
                                <span className="text-sm font-medium">{success}</span>
                            </div>
                        )}

                        {pagedAppointments.length === 0 ? (
                            <div className="text-center py-12">
                                <IconBadge icon={Calendar} tone="gray" size="lg" className="mb-4" />
                                {view === 'ACTIVE' ? (
                                    <>
                                        <p className="text-gray-500 font-medium">{t('queueStatus.noActive')}</p>
                                        <Link to="/book" className="text-blue-600 hover:text-blue-700 text-sm font-bold mt-4 inline-block">{t('queueStatus.bookNew')}</Link>
                                    </>
                                ) : view === 'ARCHIVE' ? (
                                    <p className="text-gray-500 font-medium">{t('queueStatus.noArchive')}</p>
                                ) : (
                                    <p className="text-gray-500 font-medium">{t('queueStatus.noCompleted')}</p>
                                )}
                            </div>
                        ) : (
                            <>
                                {view === 'ACTIVE' && pagedAppointments.some(a => a.status === 'SCHEDULED' || a.status === 'WAITING' || a.status === 'SERVING') && (
                                    <div className="mb-6 bg-gray-50 border border-gray-200 rounded-xl p-4 text-xs text-gray-600">
                                        <div className="flex items-start gap-2">
                                            <span className="text-base">ℹ️</span>
                                            <div>
                                                <strong>{t('queueStatus.infoBox.important')}</strong> {t('queueStatus.infoBox.instruction')}
                                                <span className="block mt-1">{t('queueStatus.infoBox.offlineNote')}</span>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-8 md:hidden">
                                    {view === 'ACTIVE' ? (
                                        ['THIS_WEEK', 'NEXT_WEEK', 'LATER'].map(section => {
                                            const now = new Date();
                                            const day = now.getDay();
                                            const mondayOffset = (day + 6) % 7;
                                            const monday = new Date(now);
                                            monday.setDate(now.getDate() - mondayOffset);
                                            monday.setHours(0, 0, 0, 0);
                                            const sunday = new Date(monday);
                                            sunday.setDate(monday.getDate() + 6);
                                            sunday.setHours(23, 59, 59, 999);
                                            const nextMonday = new Date(monday);
                                            nextMonday.setDate(monday.getDate() + 7);
                                            const nextSunday = new Date(sunday);
                                            nextSunday.setDate(sunday.getDate() + 7);
                                            const laterStart = new Date(nextSunday);
                                            laterStart.setDate(nextSunday.getDate() + 1);
                                            laterStart.setHours(0, 0, 0, 0);

                                            const sectionItems = pagedAppointments.filter(app => {
                                                const time = new Date(app.appointmentDate).getTime();
                                                if (section === 'THIS_WEEK') return time <= sunday.getTime();
                                                if (section === 'NEXT_WEEK') return time >= nextMonday.getTime() && time <= nextSunday.getTime();
                                                return time >= laterStart.getTime();
                                            });
                                            const title = section === 'THIS_WEEK' ? t('queueStatus.thisWeek') : section === 'NEXT_WEEK' ? t('queueStatus.nextWeek') : t('queueStatus.later');
                                            return (
                                                <div key={section}>
                                                    <div className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">{title}</div>
                                                    {sectionItems.length === 0 ? (
                                                        <div className="text-sm text-gray-400">{t('queueStatus.noAppointments')}</div>
                                                    ) : sectionItems.map(a => (
                                        <div key={a._id} className="border border-gray-100 rounded-2xl p-4 shadow-sm">
                                            <div className="flex items-start justify-between gap-4">
                                                <div>
                                                    <div className="text-sm font-bold text-gray-900">{a.serviceId?.name || t('common.notAvailable')}</div>
                                                    <div className="text-xs text-gray-500 mt-1">{a.providerName || t('common.notAvailable')}{formatAddress(a) ? ` • ${formatAddress(a)}` : ''}</div>
                                                    <div className="text-xs text-gray-500 mt-2">{formatDateTime(a.appointmentDate)}</div>
                                                    {a.assignedDeskNumber ? (
                                                        <div className="text-xs text-gray-500 mt-1">{t('queueStatus.counterLabel')}: {a.assignedDeskNumber}</div>
                                                    ) : null}
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-xs text-gray-400 uppercase tracking-wide">{t('queueStatus.queueLabel')}</div>
                                                    <div className="mt-1 inline-flex items-center justify-center w-9 h-9 rounded-full bg-blue-50 text-blue-700 font-bold text-sm">
                                                        {a.queueNumber}
                                                    </div>
                                                </div>
                                            </div>

                                            {expandedAppointmentId === a._id && (a.status === 'SCHEDULED' || a.status === 'WAITING' || a.status === 'SERVING') && (
                                                <div className="mt-4 bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
                                                    <div className="text-xs uppercase tracking-wider text-blue-600 font-bold mb-3 text-center">
                                                        {t('queueStatus.verificationCard.title')}
                                                    </div>
                                                    <div className="bg-white rounded-xl p-4 mb-3">
                                                        <div className="text-5xl font-black text-blue-600 mb-2 text-center">
                                                            #{a.queueNumber}
                                                        </div>
                                                        <div className="text-xs text-gray-500 uppercase tracking-wider text-center">{t('queueStatus.verificationCard.queueNumber')}</div>

                                                        {a.userId && (
                                                            <div className="mt-4 pt-4 border-t border-gray-100">
                                                                <div className="text-xs text-gray-500 uppercase tracking-wider text-center mb-2">
                                                                    {t('queueStatus.verificationCard.customerName')}
                                                                </div>
                                                                <div className="text-xl font-bold text-gray-900 text-center">
                                                                    {a.userId.firstName} {a.userId.fatherName} {a.userId.grandfatherName || ''}
                                                                </div>
                                                            </div>
                                                        )}

                                                        <div className="text-xs text-gray-400 text-center mt-3">
                                                            {t('queueStatus.verificationCard.bookingId')} {a._id.slice(-8).toUpperCase()}
                                                        </div>
                                                    </div>
                                                    <div className="space-y-2 text-xs bg-white rounded-lg p-3 mb-2">
                                                        <div className="flex justify-between items-start">
                                                            <span className="text-gray-600">{t('queueStatus.verificationCard.service')}</span>
                                                            <span className="font-bold text-gray-900 text-right">{a.serviceId?.name || t('common.notAvailable')}</span>
                                                        </div>
                                                        <div className="flex justify-between items-start">
                                                            <span className="text-gray-600">{t('queueStatus.verificationCard.provider')}</span>
                                                            <span className="font-bold text-gray-900 text-right">{a.providerName || t('common.notAvailable')}</span>
                                                        </div>
                                                        <div className="flex justify-between items-start">
                                                            <span className="text-gray-600">{t('queueStatus.verificationCard.dateTime')}</span>
                                                            <span className="font-bold text-gray-900 text-right">
                                                                {formatEthiopianDateTime(a.appointmentDate, i18n.language as 'en' | 'am')}
                                                            </span>
                                                        </div>
                                                        <div className="flex justify-between items-start">
                                                            <span className="text-gray-600">{t('queueStatus.verificationCard.location')}</span>
                                                            <span className="font-bold text-gray-900 text-right">
                                                                {translateSubcity(a.subCity)}{a.woreda ? `, ${a.woreda}` : ''}
                                                            </span>
                                                        </div>
                                                        {a.assignedDeskNumber && (
                                                            <div className="flex justify-between items-start">
                                                                <span className="text-gray-600">{t('queueStatus.counterLabel')}:</span>
                                                                <span className="font-bold text-gray-900 text-right">
                                                                    {a.assignedDeskNumber}
                                                                </span>
                                                            </div>
                                                        )}
                                                        <div className="flex justify-between items-start">
                                                            <span className="text-gray-600">{t('queueStatus.verificationCard.status')}</span>
                                                            <span className={`font-bold text-right ${
                                                                a.status === 'SERVING' ? 'text-amber-600' : 'text-blue-600'
                                                            }`}>
                                                                {statusLabel(a.status)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    {a.idType && a.idNumber && (
                                                        <div className="bg-purple-50 border-2 border-purple-200 rounded-lg p-3 mb-2 text-xs">
                                                            <div className="text-[10px] uppercase tracking-wider text-purple-700 font-bold mb-1.5">
                                                                {t('queueStatus.verificationCard.idPresented', 'ID Presented')}
                                                            </div>
                                                            <div className="space-y-1">
                                                                <div className="flex justify-between items-start">
                                                                    <span className="text-gray-600">{t('queueStatus.verificationCard.idTypeLabel', 'Type')}</span>
                                                                    <span className="font-bold text-gray-900">
                                                                        {ID_TYPE_LABEL[a.idType][i18n.language === 'am' ? 'am' : 'en']}
                                                                    </span>
                                                                </div>
                                                                {a.idHolderName && (
                                                                    <div className="flex justify-between items-start">
                                                                        <span className="text-gray-600">{t('queueStatus.verificationCard.idHolder', 'Holder')}</span>
                                                                        <span className="font-bold text-gray-900 text-right">{a.idHolderName}</span>
                                                                    </div>
                                                                )}
                                                                <div className="flex justify-between items-start">
                                                                    <span className="text-gray-600">{t('queueStatus.verificationCard.idNumber', 'ID No.')}</span>
                                                                    <span className="font-mono font-bold text-gray-900">{maskIdNumber(a.idNumber)}</span>
                                                                </div>
                                                            </div>
                                                            <div className="mt-2 text-[10px] text-purple-700 italic">
                                                                {t('queueStatus.verificationCard.idStaffNote', 'Staff must verify the physical ID matches this record before serving.')}
                                                            </div>
                                                        </div>
                                                    )}
                                                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 text-xs text-amber-800">
                                                        <strong>{t('queueStatus.verificationCard.forStaff')}</strong> {t('queueStatus.verificationCard.staffNote')}
                                                    </div>
                                                </div>
                                            )}

                                            <div className="mt-3 flex items-center justify-between gap-2">
                                                <span className={`inline-flex px-3 py-1 rounded-full text-xs font-bold ${
                                                    a.status === 'SERVING' ? 'bg-amber-100 text-amber-700' :
                                                    a.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' :
                                                    (a.status === 'MISSED' || a.status === 'MISSED_TIMEOUT' || a.status === 'MISSED_EXPIRED') ? 'bg-red-100 text-red-700' :
                                                    a.status === 'CANCELLED' ? 'bg-gray-200 text-gray-700' :
                                                    'bg-blue-100 text-blue-700'
                                                }`}>
                                                    {a.status === 'MISSED_TIMEOUT' || a.status === 'MISSED_EXPIRED' ? 'Missed' : statusLabel(a.status)}
                                                </span>
                                                <div className="flex gap-2">
                                                    {(a.status === 'SCHEDULED' || a.status === 'WAITING' || a.status === 'SERVING') && (
                                                        <button
                                                            onClick={() => setExpandedAppointmentId(expandedAppointmentId === a._id ? null : a._id)}
                                                            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-lg text-xs font-bold transition"
                                                        >
                                                            {expandedAppointmentId === a._id ? t('queueStatus.hide') : t('queueStatus.showToStaff')}
                                                        </button>
                                                    )}
                                                    {(a.status === 'SCHEDULED' || a.status === 'WAITING') && (
                                                        <button onClick={()=>setCancelModal({ open: true, appointment: a })} className="bg-gray-700 hover:bg-gray-800 text-white px-3 py-1 rounded-lg text-xs font-bold transition">
                                                            {t('common.cancel')}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                                    ))}
                                                </div>
                                            );
                                        })
                                    ) : (
                                        pagedAppointments.map(a => (
                                            <div key={a._id} className="border border-gray-100 rounded-2xl p-4 shadow-sm">
                                                <div className="flex items-start justify-between gap-4">
                                                    <div>
                                                        <div className="text-sm font-bold text-gray-900">{a.serviceId?.name || t('common.notAvailable')}</div>
                                                        <div className="text-xs text-gray-500 mt-1">{a.providerName || t('common.notAvailable')}{formatAddress(a) ? ` • ${formatAddress(a)}` : ''}</div>
                                                        <div className="text-xs text-gray-500 mt-2">{formatDateTime(a.appointmentDate)}</div>
                                                        {a.assignedDeskNumber ? (
                                                            <div className="text-xs text-gray-500 mt-1">{t('queueStatus.counterLabel')}: {a.assignedDeskNumber}</div>
                                                        ) : null}
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="text-xs text-gray-400 uppercase tracking-wide">{t('queueStatus.queueLabel')}</div>
                                                        <div className="mt-1 inline-flex items-center justify-center w-9 h-9 rounded-full bg-blue-50 text-blue-700 font-bold text-sm">
                                                            {a.queueNumber}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="mt-3 flex items-center justify-between">
                                                    <span className={`inline-flex px-3 py-1 rounded-full text-xs font-bold ${
                                                        a.status === 'SERVING' ? 'bg-amber-100 text-amber-700' :
                                                        a.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' :
                                                        (a.status === 'MISSED' || a.status === 'MISSED_TIMEOUT' || a.status === 'MISSED_EXPIRED') ? 'bg-red-100 text-red-700' :
                                                        a.status === 'CANCELLED' ? 'bg-gray-200 text-gray-700' :
                                                        'bg-blue-100 text-blue-700'
                                                    }`}>
                                                        {a.status === 'MISSED_TIMEOUT' || a.status === 'MISSED_EXPIRED' ? 'Missed' : statusLabel(a.status)}
                                                    </span>
                                                    {a.serviceId?._id ? (
                                                        <button
                                                            onClick={() => rebook(a)}
                                                            className="text-blue-600 hover:text-blue-800 text-xs font-bold transition-colors"
                                                        >
                                                            {t('queueStatus.bookAgain')} &rarr;
                                                        </button>
                                                    ) : (
                                                        <span className="text-gray-400 text-xs">{t('common.dash')}</span>
                                                    )}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                                <div className="hidden md:block space-y-8">
                                    {view === 'ACTIVE' ? (
                                        ['THIS_WEEK', 'NEXT_WEEK', 'LATER'].map(section => {
                                            const now = new Date();
                                            const day = now.getDay();
                                            const mondayOffset = (day + 6) % 7;
                                            const monday = new Date(now);
                                            monday.setDate(now.getDate() - mondayOffset);
                                            monday.setHours(0, 0, 0, 0);
                                            const sunday = new Date(monday);
                                            sunday.setDate(monday.getDate() + 6);
                                            sunday.setHours(23, 59, 59, 999);
                                            const nextMonday = new Date(monday);
                                            nextMonday.setDate(monday.getDate() + 7);
                                            const nextSunday = new Date(sunday);
                                            nextSunday.setDate(sunday.getDate() + 7);
                                            const laterStart = new Date(nextSunday);
                                            laterStart.setDate(nextSunday.getDate() + 1);
                                            laterStart.setHours(0, 0, 0, 0);

                                            const sectionItems = pagedAppointments.filter(app => {
                                                const time = new Date(app.appointmentDate).getTime();
                                                if (section === 'THIS_WEEK') return time <= sunday.getTime();
                                                if (section === 'NEXT_WEEK') return time >= nextMonday.getTime() && time <= nextSunday.getTime();
                                                return time >= laterStart.getTime();
                                            });
                                            const title = section === 'THIS_WEEK' ? t('queueStatus.thisWeek') : section === 'NEXT_WEEK' ? t('queueStatus.nextWeek') : t('queueStatus.later');
                                            return (
                                                <div key={section}>
                                                    <div className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">{title}</div>
                                                    {sectionItems.length === 0 ? (
                                                        <div className="text-sm text-gray-400">{t('queueStatus.noAppointments')}</div>
                                                    ) : (
                                                        <div className="overflow-x-auto">
                                                            <table className="w-full">
                                                                <thead>
                                                                    <tr className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider">
                                                                        <th className="pb-4 px-2">{t('queueStatus.headers.serviceLocation')}</th>
                                                                        <th className="pb-4 px-2">{t('queueStatus.headers.time')}</th>
                                                                        <th className="pb-4 px-2 text-center">{t('queueStatus.headers.queue')}</th>
                                                                        <th className="pb-4 px-2 text-center">{t('queueStatus.headers.status')}</th>
                                                                        <th className="pb-4 px-2 text-center">{t('queueStatus.headers.action')}</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody className="divide-y divide-gray-100">
                                                                    {sectionItems.map(a => (
                                                <Fragment key={a._id}>
                                                <tr className="hover:bg-gray-50/50 transition-colors">
                                                    <td className="py-4 px-2">
                                                        <div className="font-bold text-gray-900">{a.serviceId?.name || t('common.notAvailable')}</div>
                                                        <div className="text-xs text-gray-500 mt-0.5">{a.providerName || t('common.notAvailable')}{formatAddress(a) ? ` • ${formatAddress(a)}` : ''}</div>
                                                        {a.assignedDeskNumber ? (
                                                            <div className="text-xs text-gray-500 mt-1">{t('queueStatus.counterLabel')}: {a.assignedDeskNumber}</div>
                                                        ) : null}
                                                    </td>
                                                    <td className="py-4 px-2 text-sm text-gray-600 font-medium">
                                                        {formatDateTime(a.appointmentDate)}
                                                    </td>
                                                    <td className="py-4 px-2 text-center">
                                                        <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-blue-50 text-blue-700 font-bold">
                                                            {a.queueNumber}
                                                        </span>
                                                    </td>
                                                    <td className="py-4 px-2 text-center">
                                                        <span className={`inline-flex px-3 py-1 rounded-full text-xs font-bold ${
                                                            a.status === 'SERVING' ? 'bg-amber-100 text-amber-700' :
                                                            a.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' :
                                                            (a.status === 'MISSED' || a.status === 'MISSED_TIMEOUT' || a.status === 'MISSED_EXPIRED') ? 'bg-red-100 text-red-700' :
                                                            a.status === 'CANCELLED' ? 'bg-gray-200 text-gray-700' :
                                                            'bg-blue-100 text-blue-700'
                                                        }`}>
                                                            {a.status === 'MISSED_TIMEOUT' || a.status === 'MISSED_EXPIRED' ? 'Missed' : statusLabel(a.status)}
                                                        </span>
                                                    </td>
                                                    <td className="py-4 px-2 text-center">
                                                        <div className="flex gap-2 justify-center">
                                                            {(a.status === 'SCHEDULED' || a.status === 'WAITING' || a.status === 'SERVING') && (
                                                                <button
                                                                    onClick={() => setExpandedAppointmentId(expandedAppointmentId === a._id ? null : a._id)}
                                                                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-xs font-bold transition"
                                                                >
                                                                    {expandedAppointmentId === a._id ? t('queueStatus.hide') : t('queueStatus.showToStaff')}
                                                                </button>
                                                            )}
                                                            {(a.status === 'SCHEDULED' || a.status === 'WAITING') && (
                                                                <button onClick={()=>setCancelModal({ open: true, appointment: a })} className="bg-gray-700 hover:bg-gray-800 text-white px-3 py-1 rounded text-xs font-bold transition">
                                                                    {t('common.cancel')}
                                                                </button>
                                                            )}
                                                            {a.status !== 'SCHEDULED' && a.status !== 'WAITING' && a.status !== 'SERVING' && (
                                                                a.serviceId?._id ? (
                                                                    <button
                                                                        onClick={() => rebook(a)}
                                                                        className="border-2 border-blue-100 text-blue-700 hover:bg-blue-50 hover:border-blue-200 px-3 py-1 rounded text-xs font-bold transition"
                                                                    >
                                                                        {t('queueStatus.bookAgain')}
                                                                    </button>
                                                                ) : (
                                                                    <span className="text-gray-400 text-xs">{t('common.dash')}</span>
                                                                )
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                                {expandedAppointmentId === a._id && (a.status === 'SCHEDULED' || a.status === 'WAITING' || a.status === 'SERVING') && (
                                                    <tr key={`expanded-${a._id}`}>
                                                        <td colSpan={5} className="py-0 px-2">
                                                            <div className="pb-4">
                                                                <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-6 max-w-md mx-auto">
                                                                    <div className="text-xs uppercase tracking-wider text-blue-600 font-bold mb-3 text-center">
                                                                        {t('queueStatus.verificationCard.title')}
                                                                    </div>
                                                                    <div className="bg-white rounded-xl p-4 mb-4">
                                                                        <div className="text-6xl font-black text-blue-600 mb-2 text-center">
                                                                            #{a.queueNumber}
                                                                        </div>
                                                                        <div className="text-xs text-gray-500 uppercase tracking-wider text-center">{t('queueStatus.verificationCard.queueNumber')}</div>

                                                                        {a.userId && (
                                                                            <div className="mt-4 pt-4 border-t border-gray-100">
                                                                                <div className="text-xs text-gray-500 uppercase tracking-wider text-center mb-2">
                                                                                    {t('queueStatus.verificationCard.customerName')}
                                                                                </div>
                                                                                <div className="text-2xl font-bold text-gray-900 text-center">
                                                                                    {a.userId.firstName} {a.userId.fatherName} {a.userId.grandfatherName || ''}
                                                                                </div>
                                                                            </div>
                                                                        )}

                                                                        <div className="text-xs text-gray-400 text-center mt-3">
                                                                            {t('queueStatus.verificationCard.bookingId')} {a._id.slice(-8).toUpperCase()}
                                                                        </div>
                                                                    </div>
                                                                    <div className="space-y-3 text-sm bg-white rounded-lg p-4 mb-3">
                                                                        <div className="flex justify-between items-start">
                                                                            <span className="text-gray-600">{t('queueStatus.verificationCard.service')}</span>
                                                                            <span className="font-bold text-gray-900 text-right">{a.serviceId?.name || t('common.notAvailable')}</span>
                                                                        </div>
                                                                        <div className="flex justify-between items-start">
                                                                            <span className="text-gray-600">{t('queueStatus.verificationCard.provider')}</span>
                                                                            <span className="font-bold text-gray-900 text-right">{a.providerName || t('common.notAvailable')}</span>
                                                                        </div>
                                                                        <div className="flex justify-between items-start">
                                                                            <span className="text-gray-600">{t('queueStatus.verificationCard.dateTime')}</span>
                                                                            <span className="font-bold text-gray-900 text-right">
                                                                                {formatEthiopianDateTime(a.appointmentDate, i18n.language as 'en' | 'am')}
                                                                            </span>
                                                                        </div>
                                                                        <div className="flex justify-between items-start">
                                                                            <span className="text-gray-600">{t('queueStatus.verificationCard.location')}</span>
                                                                            <span className="font-bold text-gray-900 text-right">
                                                                                {translateSubcity(a.subCity)}{a.woreda ? `, ${a.woreda}` : ''}
                                                                            </span>
                                                                        </div>
                                                                        {a.assignedDeskNumber && (
                                                                            <div className="flex justify-between items-start">
                                                                                <span className="text-gray-600">{t('queueStatus.counterLabel')}:</span>
                                                                                <span className="font-bold text-gray-900 text-right">
                                                                                    {a.assignedDeskNumber}
                                                                                </span>
                                                                            </div>
                                                                        )}
                                                                        <div className="flex justify-between items-start">
                                                                            <span className="text-gray-600">{t('queueStatus.verificationCard.status')}</span>
                                                                            <span className={`font-bold text-right ${
                                                                                a.status === 'SERVING' ? 'text-amber-600' : 'text-blue-600'
                                                                            }`}>
                                                                                {statusLabel(a.status)}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                    {a.idType && a.idNumber && (
                                                                        <div className="bg-purple-50 border-2 border-purple-200 rounded-lg p-3 mb-3 text-xs">
                                                                            <div className="text-[10px] uppercase tracking-wider text-purple-700 font-bold mb-1.5">
                                                                                {t('queueStatus.verificationCard.idPresented', 'ID Presented')}
                                                                            </div>
                                                                            <div className="space-y-1">
                                                                                <div className="flex justify-between items-start">
                                                                                    <span className="text-gray-600">{t('queueStatus.verificationCard.idTypeLabel', 'Type')}</span>
                                                                                    <span className="font-bold text-gray-900">
                                                                                        {ID_TYPE_LABEL[a.idType][i18n.language === 'am' ? 'am' : 'en']}
                                                                                    </span>
                                                                                </div>
                                                                                {a.idHolderName && (
                                                                                    <div className="flex justify-between items-start">
                                                                                        <span className="text-gray-600">{t('queueStatus.verificationCard.idHolder', 'Holder')}</span>
                                                                                        <span className="font-bold text-gray-900 text-right">{a.idHolderName}</span>
                                                                                    </div>
                                                                                )}
                                                                                <div className="flex justify-between items-start">
                                                                                    <span className="text-gray-600">{t('queueStatus.verificationCard.idNumber', 'ID No.')}</span>
                                                                                    <span className="font-mono font-bold text-gray-900">{maskIdNumber(a.idNumber)}</span>
                                                                                </div>
                                                                            </div>
                                                                            <div className="mt-2 text-[10px] text-purple-700 italic">
                                                                                {t('queueStatus.verificationCard.idStaffNote', 'Staff must verify the physical ID matches this record before serving.')}
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
                                                                        <strong>{t('queueStatus.verificationCard.forStaff')}</strong> {t('queueStatus.verificationCard.staffNote')}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                                </Fragment>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="overflow-x-auto">
                                            <table className="w-full">
                                                <thead>
                                                    <tr className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider">
                                                        <th className="pb-4 px-2">{t('queueStatus.headers.serviceLocation')}</th>
                                                        <th className="pb-4 px-2">{t('queueStatus.headers.time')}</th>
                                                        <th className="pb-4 px-2 text-center">{t('queueStatus.headers.queue')}</th>
                                                        <th className="pb-4 px-2 text-center">{t('queueStatus.headers.status')}</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100">
                                                    {pagedAppointments.map(a => (
                                                        <tr key={a._id} className="hover:bg-gray-50/50 transition-colors">
                                                            <td className="py-4 px-2">
                                                                <div className="font-bold text-gray-900">{a.serviceId?.name || t('common.notAvailable')}</div>
                                                                <div className="text-xs text-gray-500 mt-0.5">{a.providerName || t('common.notAvailable')}{formatAddress(a) ? ` • ${formatAddress(a)}` : ''}</div>
                                                                {a.assignedDeskNumber ? (
                                                                    <div className="text-xs text-gray-500 mt-1">{t('queueStatus.counterLabel')}: {a.assignedDeskNumber}</div>
                                                                ) : null}
                                                            </td>
                                                            <td className="py-4 px-2 text-sm text-gray-600 font-medium">
                                                                {formatDateTime(a.appointmentDate)}
                                                            </td>
                                                            <td className="py-4 px-2 text-center">
                                                                <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-blue-50 text-blue-700 font-bold">
                                                                    {a.queueNumber}
                                                                </span>
                                                            </td>
                                                            <td className="py-4 px-2 text-center">
                                                                <span className={`inline-flex px-3 py-1 rounded-full text-xs font-bold ${
                                                                    a.status === 'SERVING' ? 'bg-amber-100 text-amber-700' :
                                                                    a.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' :
                                                                    (a.status === 'MISSED' || a.status === 'MISSED_TIMEOUT' || a.status === 'MISSED_EXPIRED') ? 'bg-red-100 text-red-700' :
                                                                    a.status === 'CANCELLED' ? 'bg-gray-200 text-gray-700' :
                                                                    'bg-blue-100 text-blue-700'
                                                                }`}>
                                                                    {a.status === 'MISSED_TIMEOUT' || a.status === 'MISSED_EXPIRED' ? 'Missed' : statusLabel(a.status)}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                        {totalCount > pageSize && (
                            <div className="flex items-center justify-between mt-6">
                                <button
                                    onClick={() => setPagesByView(prev => ({ ...prev, [pageKey]: Math.max(1, page - 1) }))}
                                    disabled={page === 1}
                                    className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                                        page === 1 ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                                    }`}
                                >
                                    {t('queueStatus.pagination.previous')}
                                </button>
                                <span className="text-sm text-gray-500 font-medium">
                                    {t('queueStatus.pagination.page', { page, total: totalPages })}
                                </span>
                                <button
                                    onClick={() => setPagesByView(prev => ({ ...prev, [pageKey]: Math.min(totalPages, page + 1) }))}
                                    disabled={page === totalPages}
                                    className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                                        page === totalPages ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                                    }`}
                                >
                                    {t('queueStatus.pagination.next')}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <Modal
                open={cancelModal.open}
                onClose={() => setCancelModal({ open: false, appointment: null })}
                title={t('queueStatus.cancelModal.title')}
                hideActions={true}
            >
                {cancelModal.appointment && (
                    <div className="space-y-4">
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                            <div className="text-sm space-y-2">
                                <div>
                                    <span className="font-semibold text-gray-700">{t('queueStatus.cancelModal.service')}</span>{' '}
                                    <span className="text-gray-900">{cancelModal.appointment.serviceId.name}</span>
                                </div>
                                <div>
                                    <span className="font-semibold text-gray-700">{t('queueStatus.cancelModal.queueNumber')}</span>{' '}
                                    <span className="text-gray-900">#{cancelModal.appointment.queueNumber}</span>
                                </div>
                                <div>
                                    <span className="font-semibold text-gray-700">{t('queueStatus.cancelModal.dateTime')}</span>{' '}
                                    <span className="text-gray-900">
                                        {formatEthiopianDateTime(cancelModal.appointment.appointmentDate, i18n.language as 'en' | 'am')}
                                    </span>
                                </div>
                                <div>
                                    <span className="font-semibold text-gray-700">{t('queueStatus.cancelModal.provider')}</span>{' '}
                                    <span className="text-gray-900">{cancelModal.appointment.providerName}</span>
                                </div>
                            </div>
                        </div>

                        <div className="border-2 border-blue-300 bg-blue-50 rounded-lg p-4 text-xs text-blue-800">
                            <p>{t('queueStatus.cancelModal.confirmText', 'Your appointment will be removed from the queue. You can rebook anytime.')}</p>
                        </div>

                        <div className="flex gap-3 justify-end">
                            <button
                                onClick={() => setCancelModal({ open: false, appointment: null })}
                                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-semibold text-gray-700 hover:bg-gray-50"
                            >
                                {t('queueStatus.cancelModal.keepAppointment')}
                            </button>
                            <button
                                onClick={confirmCancel}
                                className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-600 hover:bg-red-700 text-white"
                            >
                                {t('queueStatus.cancelModal.confirmCancel')}
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </Layout>
    );
}