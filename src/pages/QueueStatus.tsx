import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import axiosInstance from '../api/axios';
import Layout from '../components/Layout';
import { useTranslation } from 'react-i18next';

interface Appointment {
    _id: string;
    serviceId: { 
        name: string; 
    };
    appointmentDate: string;
    queueNumber: number;
    status: 'WAITING' | 'SERVING' | 'COMPLETED' | 'MISSED' | 'CANCELLED';
    providerName: string;
    subCity: string;
    woreda: string;
    assignedDeskNumber?: number;
}

export default function QueueStatus() {
    const { t } = useTranslation();
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [view, setView] = useState<'ACTIVE' | 'ARCHIVE' | 'COMPLETED'>('ACTIVE');
    const [page, setPage] = useState(1);
    const pageSize = Number(import.meta.env.VITE_PAGE_SIZE || 10);
    const [totalCount, setTotalCount] = useState(0);
    useEffect(() => {
        const status = view === 'ACTIVE'
            ? 'WAITING,SERVING'
            : view === 'COMPLETED'
                ? 'COMPLETED'
                : 'CANCELLED,MISSED';
        axiosInstance.get(`/appointments?status=${encodeURIComponent(status)}&page=${page}&limit=${pageSize}`)
            .then(res => {
                setAppointments(res.data.items || []);
                setTotalCount(res.data.total || 0);
            })
            .catch(err => {
                console.error(err);
                setError(t('queueStatus.loadError'));
            });
    }, [view, page]);

    const cancelAppointment = async (id: string) => {
        setError('');
        setSuccess('');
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
        const d = new Date(isoString);
        return d.toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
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
                                onClick={() => { setView('ACTIVE'); setPage(1); }}
                                className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wide ${
                                    view === 'ACTIVE' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                            >
                                {t('queueStatus.activeTab')}
                            </button>
                            <button
                                onClick={() => { setView('ARCHIVE'); setPage(1); }}
                                className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wide ${
                                    view === 'ARCHIVE' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                            >
                                {t('queueStatus.archiveTab')}
                            </button>
                            <button
                                onClick={() => { setView('COMPLETED'); setPage(1); }}
                                className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wide ${
                                    view === 'COMPLETED' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                            >
                                Completed
                            </button>
                        </div>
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
                                <div className="text-4xl mb-4">📅</div>
                                {view === 'ACTIVE' ? (
                                    <>
                                        <p className="text-gray-500 font-medium">{t('queueStatus.noActive')}</p>
                                        <Link to="/book" className="text-blue-600 hover:text-blue-700 text-sm font-bold mt-4 inline-block">{t('queueStatus.bookNew')}</Link>
                                    </>
                                ) : view === 'ARCHIVE' ? (
                                    <p className="text-gray-500 font-medium">{t('queueStatus.noArchive')}</p>
                                ) : (
                                    <p className="text-gray-500 font-medium">No completed appointments yet.</p>
                                )}
                            </div>
                        ) : (
                            <>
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
                                                    <div className="text-xs text-gray-500 mt-1">{a.providerName || t('common.notAvailable')} • {a.subCity}{a.woreda ? `, ${a.woreda}` : ''}</div>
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
                                                    a.status === 'MISSED' ? 'bg-red-100 text-red-700' :
                                                    a.status === 'CANCELLED' ? 'bg-gray-200 text-gray-700' :
                                                    'bg-blue-100 text-blue-700'
                                                }`}>
                                                    {statusLabel(a.status)}
                                                </span>
                                                {a.status === 'WAITING' ? (
                                                    <button onClick={()=>cancelAppointment(a._id)} className="bg-gray-700 hover:bg-gray-800 text-white px-3 py-1 rounded-lg text-xs font-bold transition">
                                                        {t('common.cancel')}
                                                    </button>
                                                ) : (
                                                    <span className="text-gray-400 text-xs">{t('common.dash')}</span>
                                                )}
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
                                                        <div className="text-xs text-gray-500 mt-1">{a.providerName || t('common.notAvailable')} • {a.subCity}{a.woreda ? `, ${a.woreda}` : ''}</div>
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
                                                        a.status === 'MISSED' ? 'bg-red-100 text-red-700' :
                                                        a.status === 'CANCELLED' ? 'bg-gray-200 text-gray-700' :
                                                        'bg-blue-100 text-blue-700'
                                                    }`}>
                                                        {statusLabel(a.status)}
                                                    </span>
                                                    {a.status === 'WAITING' ? (
                                                        <button onClick={()=>cancelAppointment(a._id)} className="bg-gray-700 hover:bg-gray-800 text-white px-3 py-1 rounded-lg text-xs font-bold transition">
                                                            {t('common.cancel')}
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
                                                <tr key={a._id} className="hover:bg-gray-50/50 transition-colors">
                                                    <td className="py-4 px-2">
                                                        <div className="font-bold text-gray-900">{a.serviceId?.name || t('common.notAvailable')}</div>
                                                        <div className="text-xs text-gray-500 mt-0.5">{a.providerName || t('common.notAvailable')} • {a.subCity}{a.woreda ? `, ${a.woreda}` : ''}</div>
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
                                                            a.status === 'MISSED' ? 'bg-red-100 text-red-700' :
                                                            a.status === 'CANCELLED' ? 'bg-gray-200 text-gray-700' :
                                                            'bg-blue-100 text-blue-700'
                                                        }`}>
                                                            {statusLabel(a.status)}
                                                        </span>
                                                    </td>
                                                    <td className="py-4 px-2 text-center">
                                                        {a.status === 'WAITING' ? (
                                                            <button onClick={()=>cancelAppointment(a._id)} className="bg-gray-700 hover:bg-gray-800 text-white px-3 py-1 rounded text-xs font-bold transition">
                                                                {t('common.cancel')}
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
                                                                <div className="text-xs text-gray-500 mt-0.5">{a.providerName || t('common.notAvailable')} • {a.subCity}{a.woreda ? `, ${a.woreda}` : ''}</div>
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
                                                                    a.status === 'MISSED' ? 'bg-red-100 text-red-700' :
                                                                    a.status === 'CANCELLED' ? 'bg-gray-200 text-gray-700' :
                                                                    'bg-blue-100 text-blue-700'
                                                                }`}>
                                                                    {statusLabel(a.status)}
                                                                </span>
                                                            </td>
                                                            <td className="py-4 px-2 text-center">
                                                                {a.status === 'WAITING' ? (
                                                                    <button onClick={()=>cancelAppointment(a._id)} className="bg-gray-700 hover:bg-gray-800 text-white px-3 py-1 rounded text-xs font-bold transition">
                                                                        {t('common.cancel')}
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
                                    onClick={() => setPage(p => Math.max(1, p - 1))}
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
                                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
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
        </Layout>
    );
}
