import { useEffect, useState, Fragment } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../../api/axios';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { ADDIS_ABABA_SUBCITIES } from '../../data/subcities';
import { formatEthiopianDateTime } from '../../utils/ethiopian';

interface Appointment {
    _id: string;
    serviceId: {
        name: string;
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
    disputeStatus?: 'PENDING' | 'APPROVED_REFUND' | 'REJECTED';
}

interface Dispute {
    _id: string;
    appointmentId: {
        _id: string;
        queueNumber: number;
        appointmentDate: string;
        serviceId?: {
            name: string;
        };
        providerName?: string;
    };
    type: 'NOT_SERVED' | 'TECHNICAL_ISSUE' | 'OTHER';
    reason: string;
    status: 'PENDING' | 'APPROVED_REFUND' | 'REJECTED';
    resolution?: string;
    createdAt: string;
    resolvedAt?: string;
}

export default function QueueStatus() {
    const { t, i18n } = useTranslation();

    // Helper function to translate subcity names based on current language
    const translateSubcity = (subcityEnglish: string): string => {
        if (i18n.language !== 'am') return subcityEnglish;
        const subcity = ADDIS_ABABA_SUBCITIES.find(
            sc => sc.nameEn.toLowerCase() === subcityEnglish.toLowerCase()
        );
        return subcity ? subcity.nameAm : subcityEnglish;
    };

    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [disputes, setDisputes] = useState<Dispute[]>([]);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [view, setView] = useState<'ACTIVE' | 'ARCHIVE' | 'COMPLETED' | 'DISPUTES'>('ACTIVE');
    const [archiveFilter, setArchiveFilter] = useState<'ALL' | 'CANCELLED' | 'MISSED'>('ALL');
    const [pagesByView, setPagesByView] = useState<Record<string, number>>({});
    const pageSize = Number(import.meta.env.VITE_PAGE_SIZE || 10);
    const [totalCount, setTotalCount] = useState(0);

    // Compute the current page key and page number
    const pageKey = `${view}-${archiveFilter}`;
    const page = pagesByView[pageKey] || 1;
    const [expandedAppointmentId, setExpandedAppointmentId] = useState<string | null>(null);
    const [disputeModal, setDisputeModal] = useState<{ open: boolean; appointmentId: string | null }>({
        open: false,
        appointmentId: null
    });
    const [disputeReason, setDisputeReason] = useState('');
    const [cancelModal, setCancelModal] = useState<{ open: boolean; appointment: Appointment | null }>({
        open: false,
        appointment: null
    });

    // Load data whenever view, page, or archive filter changes
    useEffect(() => {
        if (view === 'DISPUTES') {
            // Load disputes
            axiosInstance.get('/disputes/me')
                .then(res => {
                    setDisputes(res.data || []);
                })
                .catch(err => {
                    console.error('Failed to load disputes:', err);
                    setError('Failed to load disputes');
                });
        } else {
            let status = '';
            if (view === 'ACTIVE') {
                status = 'SCHEDULED,WAITING,SERVING';
            } else if (view === 'COMPLETED') {
                status = 'COMPLETED';
            } else {
                // ARCHIVE view with filtering
                if (archiveFilter === 'CANCELLED') {
                    status = 'CANCELLED';
                } else if (archiveFilter === 'MISSED') {
                    status = 'MISSED,MISSED_TIMEOUT,MISSED_EXPIRED';
                } else {
                    status = 'CANCELLED,MISSED,MISSED_TIMEOUT,MISSED_EXPIRED';
                }
            }

            // For archive view, only show appointments from past 3 months
            let queryUrl = `/appointments?status=${encodeURIComponent(status)}&page=${page}&limit=${pageSize}`;
            if (view === 'ARCHIVE') {
                const threeMonthsAgo = new Date();
                threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
                const fromDate = threeMonthsAgo.toISOString();
                queryUrl += `&fromDate=${encodeURIComponent(fromDate)}`;
            }

            axiosInstance.get(queryUrl)
                .then(res => {
                    setAppointments(res.data.items || []);
                    setTotalCount(res.data.total || 0);
                })
                .catch(err => {
                    console.error(err);
                    setError(t('queueStatus.loadError'));
                });
        }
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

    const getTimeUntilAppointment = (appointmentDate: string): number => {
        const now = new Date();
        const apptDate = new Date(appointmentDate);
        const diffMs = apptDate.getTime() - now.getTime();
        return Math.floor(diffMs / (1000 * 60 * 60)); // hours
    };

    const submitDispute = async () => {
        if (!disputeModal.appointmentId || !disputeReason.trim()) {
            setError('Please provide a reason for the dispute');
            return;
        }

        setError('');
        setSuccess('');

        try {
            await axiosInstance.post('/disputes', {
                appointmentId: disputeModal.appointmentId,
                type: 'NOT_SERVED',
                reason: disputeReason
            });

            setSuccess('Dispute submitted successfully. An admin will review your case and issue a full refund if approved.');
            setDisputeModal({ open: false, appointmentId: null });
            setDisputeReason('');

            // Refresh disputes list
            axiosInstance.get('/disputes/me')
                .then(res => setDisputes(res.data || []))
                .catch(err => console.error('Failed to refresh disputes:', err));

            // Refresh appointments
            const statusParam = view === 'ACTIVE'
                ? 'SCHEDULED,WAITING,SERVING'
                : view === 'COMPLETED'
                    ? 'COMPLETED'
                    : 'CANCELLED,MISSED';
            const res = await axiosInstance.get(`/appointments?status=${encodeURIComponent(statusParam)}&page=${page}&limit=${pageSize}`);
            setAppointments(res.data.items || []);
            setTotalCount(res.data.total || 0);
        } catch (err: any) {
            const message = err.response?.data?.message || 'Failed to submit dispute';
            setError(message);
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
                            <button
                                onClick={() => setView('DISPUTES')}
                                className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wide ${
                                    view === 'DISPUTES' ? 'bg-orange-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                            >
                                {t('queueStatus.disputesTab')}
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

                        {view === 'DISPUTES' ? (
                            <div className="space-y-4">
                                {disputes.length === 0 ? (
                                    <div className="text-center py-12">
                                        <div className="text-4xl mb-4">⚖️</div>
                                        <p className="text-gray-500 font-medium">{t('queueStatus.disputes.noDisputes')}</p>
                                        <p className="text-xs text-gray-400 mt-2">{t('queueStatus.disputes.noDisputesHint')}</p>
                                    </div>
                                ) : (
                                    disputes.map(dispute => (
                                        <div
                                            key={dispute._id}
                                            className={`border-2 rounded-xl p-4 ${
                                                dispute.status === 'PENDING' ? 'border-orange-300 bg-orange-50' :
                                                dispute.status === 'APPROVED_REFUND' ? 'border-green-300 bg-green-50' :
                                                'border-red-300 bg-red-50'
                                            }`}
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-bold text-gray-500">QUEUE #{dispute.appointmentId.queueNumber}</span>
                                                    <span className="text-xs text-gray-400">•</span>
                                                    <span className="text-xs text-gray-600">{dispute.appointmentId.serviceId?.name || 'Service'}</span>
                                                </div>
                                                <div className={`inline-flex px-2 py-1 rounded-full text-xs font-bold ${
                                                    dispute.status === 'PENDING' ? 'bg-orange-100 text-orange-700' :
                                                    dispute.status === 'APPROVED_REFUND' ? 'bg-green-100 text-green-700' :
                                                    'bg-red-100 text-red-700'
                                                }`}>
                                                    {dispute.status === 'PENDING' ? t('queueStatus.disputes.pending') :
                                                     dispute.status === 'APPROVED_REFUND' ? t('queueStatus.disputes.approved') :
                                                     t('queueStatus.disputes.rejected')}
                                                </div>
                                            </div>

                                            <div className="space-y-2 text-sm">
                                                <div>
                                                    <div className="text-xs font-semibold text-gray-500 uppercase mb-1">{t('queueStatus.disputes.yourReport')}</div>
                                                    <div className="text-gray-700 bg-white rounded-lg p-2 text-xs">{dispute.reason}</div>
                                                </div>

                                                {dispute.resolution && (
                                                    <div>
                                                        <div className="text-xs font-semibold text-gray-500 uppercase mb-1">{t('queueStatus.disputes.adminResponse')}</div>
                                                        <div className={`rounded-lg p-2 text-xs ${
                                                            dispute.status === 'APPROVED_REFUND' ? 'bg-green-100 text-green-800' :
                                                            'bg-red-100 text-red-800'
                                                        }`}>
                                                            {dispute.resolution}
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="flex gap-4 text-xs text-gray-500 pt-2 border-t border-gray-200">
                                                    <div>
                                                        <strong>{t('queueStatus.disputes.submitted')}:</strong> {formatEthiopianDateTime(dispute.createdAt, i18n.language as 'en' | 'am')}
                                                    </div>
                                                    {dispute.resolvedAt && (
                                                        <div>
                                                            <strong>{t('queueStatus.disputes.resolved')}:</strong> {formatEthiopianDateTime(dispute.resolvedAt, i18n.language as 'en' | 'am')}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        ) : pagedAppointments.length === 0 ? (
                            <div className="text-center py-12">
                                <div className="text-4xl mb-4">📅</div>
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
                                                if (section === 'THIS_WEEK') return time >= monday.getTime() && time <= sunday.getTime();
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
                                                    <div className="text-xs text-gray-500 mt-1">{a.providerName || t('common.notAvailable')} • {translateSubcity(a.subCity)}{a.woreda ? `, ${a.woreda}` : ''}</div>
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

                                                        {/* Customer Name */}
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
                                                        <div className="flex justify-between items-start border-t border-gray-200 pt-2 mt-2">
                                                            <span className="text-gray-600">{t('queueStatus.verificationCard.bookingFee')}</span>
                                                            <span className="font-bold text-green-600 text-right">
                                                                {t('queueStatus.verificationCard.paid')}
                                                            </span>
                                                        </div>
                                                    </div>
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
                                                    {/* Only allow disputes for system-missed appointments, not staff-marked, and only if no dispute exists */}
                                                    {(a.status === 'MISSED_TIMEOUT' || a.status === 'MISSED_EXPIRED') && !a.disputeStatus && (
                                                        <button
                                                            onClick={() => setDisputeModal({ open: true, appointmentId: a._id })}
                                                            className="bg-orange-600 hover:bg-orange-700 text-white px-3 py-1 rounded-lg text-xs font-bold transition"
                                                        >
                                                            {t('queueStatus.reportIssue')}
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
                                                        <div className="text-xs text-gray-500 mt-1">{a.providerName || t('common.notAvailable')} • {translateSubcity(a.subCity)}{a.woreda ? `, ${a.woreda}` : ''}</div>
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
                                                    <span className="text-gray-400 text-xs">{t('common.dash')}</span>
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
                                                if (section === 'THIS_WEEK') return time >= monday.getTime() && time <= sunday.getTime();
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
                                                        <div className="text-xs text-gray-500 mt-0.5">{a.providerName || t('common.notAvailable')} • {translateSubcity(a.subCity)}{a.woreda ? `, ${a.woreda}` : ''}</div>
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
                                                            {/* Only allow disputes for system-missed appointments, not staff-marked */}
                                                            {(a.status === 'MISSED_TIMEOUT' || a.status === 'MISSED_EXPIRED') && (
                                                                <button
                                                                    onClick={() => setDisputeModal({ open: true, appointmentId: a._id })}
                                                                    className="bg-orange-600 hover:bg-orange-700 text-white px-3 py-1 rounded text-xs font-bold transition"
                                                                >
                                                                    {t('queueStatus.reportIssue')}
                                                                </button>
                                                            )}
                                                            {a.status !== 'SCHEDULED' && a.status !== 'WAITING' && a.status !== 'SERVING' && a.status !== 'MISSED_TIMEOUT' && a.status !== 'MISSED_EXPIRED' && (
                                                                <span className="text-gray-400 text-xs">{t('common.dash')}</span>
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

                                                                        {/* Customer Name */}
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
                                                                        <div className="flex justify-between items-start border-t border-gray-200 pt-3 mt-3">
                                                                            <span className="text-gray-600">{t('queueStatus.verificationCard.bookingFee')}</span>
                                                                            <span className="font-bold text-green-600 text-right">
                                                                                {t('queueStatus.verificationCard.paid')}
                                                                            </span>
                                                                        </div>
                                                                    </div>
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
                                                        <th className="pb-4 px-2 text-center">{t('queueStatus.headers.action')}</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100">
                                                    {pagedAppointments.map(a => (
                                                        <tr key={a._id} className="hover:bg-gray-50/50 transition-colors">
                                                            <td className="py-4 px-2">
                                                                <div className="font-bold text-gray-900">{a.serviceId?.name || t('common.notAvailable')}</div>
                                                                <div className="text-xs text-gray-500 mt-0.5">{a.providerName || t('common.notAvailable')} • {translateSubcity(a.subCity)}{a.woreda ? `, ${a.woreda}` : ''}</div>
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
                                                                {/* Only allow disputes for system-missed appointments */}
                                                                {(a.status === 'MISSED_TIMEOUT' || a.status === 'MISSED_EXPIRED') ? (
                                                                    <button
                                                                        onClick={() => setDisputeModal({ open: true, appointmentId: a._id })}
                                                                        className="bg-orange-600 hover:bg-orange-700 text-white px-3 py-1 rounded text-xs font-bold transition"
                                                                    >
                                                                        {t('queueStatus.reportIssue')}
                                                                    </button>
                                                                ) : (
                                                                    <span className="text-gray-400 text-xs">{t('common.dash')}</span>
                                                                )}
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
                open={disputeModal.open}
                onClose={() => {
                    setDisputeModal({ open: false, appointmentId: null });
                    setDisputeReason('');
                }}
                title={t('queueStatus.disputeModal.title')}
                hideActions={true}
            >
                <div className="space-y-4">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
                        {t('queueStatus.disputeModal.explanation')}
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
                        <strong>Note:</strong> This dispute is for appointments marked as missed by the system (timeout). If a staff member marked you as missed, please contact the provider directly.
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                            {t('queueStatus.disputeModal.whatHappened')}
                        </label>
                        <textarea
                            value={disputeReason}
                            onChange={(e) => setDisputeReason(e.target.value)}
                            placeholder={t('queueStatus.disputeModal.placeholder')}
                            className="w-full border border-gray-300 rounded-lg p-3 text-sm h-32 focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                            maxLength={500}
                        />
                        <div className="text-xs text-gray-500 mt-1">
                            {t('queueStatus.disputeModal.charactersRemaining', { count: disputeReason.length })}
                        </div>
                    </div>

                    <div className="flex gap-3 justify-end">
                        <button
                            onClick={() => {
                                setDisputeModal({ open: false, appointmentId: null });
                                setDisputeReason('');
                            }}
                            className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-semibold text-gray-700 hover:bg-gray-50"
                        >
                            {t('common.cancel')}
                        </button>
                        <button
                            onClick={submitDispute}
                            disabled={!disputeReason.trim()}
                            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                                disputeReason.trim()
                                    ? 'bg-orange-600 hover:bg-orange-700 text-white'
                                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                            }`}
                        >
                            {t('queueStatus.disputeModal.submitReport')}
                        </button>
                    </div>
                </div>
            </Modal>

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

                        {(() => {
                            const hoursUntil = getTimeUntilAppointment(cancelModal.appointment.appointmentDate);
                            const isLastMinute = hoursUntil <= 12;

                            return (
                                <div className={`border-2 rounded-lg p-4 ${
                                    isLastMinute ? 'border-red-300 bg-red-50' : 'border-blue-300 bg-blue-50'
                                }`}>
                                    <div className={`text-sm font-semibold mb-2 ${
                                        isLastMinute ? 'text-red-900' : 'text-blue-900'
                                    }`}>
                                        {isLastMinute ? t('queueStatus.cancelModal.lateCancelTitle') : t('queueStatus.cancelModal.policyTitle')}
                                    </div>
                                    <div className={`text-xs space-y-1 ${
                                        isLastMinute ? 'text-red-800' : 'text-blue-800'
                                    }`}>
                                        {isLastMinute ? (
                                            <>
                                                <p>
                                                    <strong>{hoursUntil === 1
                                                        ? t('queueStatus.cancelModal.appointmentIn', { hours: hoursUntil })
                                                        : t('queueStatus.cancelModal.appointmentInPlural', { hours: hoursUntil })
                                                    }</strong>
                                                </p>
                                                <p>{t('queueStatus.cancelModal.lateCancel.warning')}</p>
                                                <ul className="list-disc ml-5 mt-1 space-y-1">
                                                    <li>{t('queueStatus.cancelModal.lateCancel.fee')}</li>
                                                    <li>{t('queueStatus.cancelModal.lateCancel.noRefund')}</li>
                                                    <li>{t('queueStatus.cancelModal.lateCancel.totalCost')}</li>
                                                </ul>
                                            </>
                                        ) : (
                                            <>
                                                <p>
                                                    <strong>{hoursUntil === 1
                                                        ? t('queueStatus.cancelModal.appointmentIn', { hours: hoursUntil })
                                                        : t('queueStatus.cancelModal.appointmentInPlural', { hours: hoursUntil })
                                                    }</strong>
                                                </p>
                                                <p>{t('queueStatus.cancelModal.earlyCancel.willHappen')}</p>
                                                <ul className="list-disc ml-5 mt-1 space-y-1">
                                                    <li>{t('queueStatus.cancelModal.earlyCancel.refund')}</li>
                                                    <li>{t('queueStatus.cancelModal.earlyCancel.noPenalty')}</li>
                                                    <li>{t('queueStatus.cancelModal.earlyCancel.canRebook')}</li>
                                                </ul>
                                            </>
                                        )}
                                    </div>
                                </div>
                            );
                        })()}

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
