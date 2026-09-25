import { memo, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Building2, ListOrdered } from 'lucide-react';
import axiosInstance from '../../api/axios';
import { useProviderDashboard } from '../../contexts/ProviderDashboardContext';
import IconBadge from '../ui/IconBadge';
import { formatEthiopianDateOnly, formatEthiopianTimeWithPeriod, standardToEthiopianTime } from '../../utils/ethiopian';

interface TodayAppointment {
    _id: string;
    serviceId?: { _id?: string; name?: string };
    userId?: { firstName?: string; fatherName?: string };
    appointmentDate: string;
    queueNumber: number;
    status: 'SCHEDULED' | 'WAITING' | 'SERVING' | 'COMPLETED' | 'MISSED' | 'MISSED_TIMEOUT' | 'MISSED_EXPIRED' | 'CANCELLED';
    assistedByStaff?: string;
}

// The overview is about today in Addis Ababa, whatever the device clock says
const addisToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa' }).format(new Date());

const ProviderOverview = memo(function ProviderOverview() {
    const { t, i18n } = useTranslation();
    const lang: 'en' | 'am' = i18n.language === 'am' ? 'am' : 'en';
    const { services, staff, setActiveTab } = useProviderDashboard();

    // Loaded on its own so filters on the Appointments tab never change these numbers
    const [today, setToday] = useState<TodayAppointment[] | null>(null);
    useEffect(() => {
        const controller = new AbortController();
        axiosInstance.get(`/appointments/today?date=${addisToday()}`, { signal: controller.signal })
            .then(res => setToday(Array.isArray(res.data) ? res.data : []))
            .catch(() => setToday(prev => prev ?? []));
        return () => controller.abort();
    }, []);

    const timeOnly = (iso: string) => {
        const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Addis_Ababa', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(iso));
        const eth = standardToEthiopianTime(Number(parts.find(p => p.type === 'hour')?.value) % 24, Number(parts.find(p => p.type === 'minute')?.value));
        return formatEthiopianTimeWithPeriod(eth.hour, eth.minute, eth.period, lang);
    };

    const counts = useMemo(() => {
        const list = (today || []).filter(a => a.status !== 'CANCELLED');
        return {
            waiting: list.filter(a => a.status === 'WAITING' || a.status === 'SCHEDULED').length,
            serving: list.filter(a => a.status === 'SERVING').length,
            done: list.filter(a => a.status === 'COMPLETED').length,
            walkIns: list.filter(a => !!a.assistedByStaff).length,
        };
    }, [today]);

    // Serving first, then the waiting line in queue order
    const nextUp = useMemo(() => (today || [])
        .filter(a => a.status === 'SERVING' || a.status === 'WAITING' || a.status === 'SCHEDULED')
        .sort((a, b) => (a.status === 'SERVING' ? -1 : 0) - (b.status === 'SERVING' ? -1 : 0) || a.queueNumber - b.queueNumber),
    [today]);

    const pendingServices = services.filter(s => s.status === 'PENDING');
    const attention: Array<{ key: string; text: string; tab: 'SERVICES' | 'STAFF' }> = [];
    if (pendingServices.length > 0) {
        attention.push({ key: 'pending', tab: 'SERVICES', text: t('providerDashboard.attentionPending', { count: pendingServices.length, defaultValue: '{{count}} service(s) waiting for admin approval' }) });
    }
    if (services.length > 0 && staff.length === 0) {
        attention.push({ key: 'staff', tab: 'STAFF', text: t('providerDashboard.attentionNoStaff', 'No staff yet. Add staff so they can run the queue on their own device.') });
    }

    if (services.length === 0) {
        return (
            <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-6 text-center">
                <IconBadge icon={Building2} tone="yellow" size="lg" className="mb-3" />
                <h3 className="text-lg font-semibold text-yellow-900 mb-2">{t('providerDashboard.noServicesYet')}</h3>
                <p className="text-sm text-yellow-700 mb-4">{t('providerDashboard.getStartedByAdding')}</p>
                <button
                    onClick={() => setActiveTab('SERVICES')}
                    className="px-6 py-2 bg-yellow-600 text-white rounded-lg font-semibold hover:bg-yellow-700 transition"
                >
                    {t('providerDashboard.addFirstService')}
                </button>
            </div>
        );
    }

    const stats = [
        { key: 'waiting', label: t('providerDashboard.statusWaiting'), value: counts.waiting, tone: 'text-amber-700' },
        { key: 'serving', label: t('providerDashboard.statusServing'), value: counts.serving, tone: 'text-blue-700' },
        { key: 'done', label: t('providerDashboard.statusCompleted'), value: counts.done, tone: 'text-emerald-700' },
        { key: 'walk', label: t('providerDashboard.walkIns', 'Walk-ins'), value: counts.walkIns, tone: 'text-gray-800' },
    ];

    return (
        <div className="space-y-5">
            {attention.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
                    {attention.map(item => (
                        <div key={item.key} className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-2 text-sm text-amber-900">
                                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                                {item.text}
                            </div>
                            <button onClick={() => setActiveTab(item.tab)} className="shrink-0 text-sm font-semibold text-amber-900 underline">
                                {t('providerDashboard.open', 'Open')}
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {/* Today */}
            <section className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">{t('queueStatus.today', 'Today')}</h3>
                        <div className="text-sm text-gray-500">{formatEthiopianDateOnly(`${addisToday()}T12:00:00+03:00`, lang)}</div>
                    </div>
                    <Link
                        to="/provider/queue"
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 transition"
                    >
                        <ListOrdered className="w-4 h-4" aria-hidden="true" />
                        {t('providerDashboard.openQueue')}
                    </Link>
                </div>

                <div className="grid grid-cols-4 divide-x divide-gray-100 rounded-xl border border-gray-100">
                    {stats.map(stat => (
                        <div key={stat.key} className="py-3 text-center">
                            <div className={`text-2xl font-extrabold ${stat.tone}`}>{today === null ? '–' : stat.value}</div>
                            <div className="text-xs text-gray-500 mt-0.5">{stat.label}</div>
                        </div>
                    ))}
                </div>

                {today !== null && (nextUp.length === 0 ? (
                    <p className="text-sm text-gray-500">{t('providerDashboard.nobodyWaiting', 'Nobody is waiting right now.')}</p>
                ) : (
                    <div>
                        <div className="text-sm font-bold text-gray-700 mb-2">{t('providerDashboard.nextUp', 'Next up')}</div>
                        <ul className="divide-y divide-gray-100">
                            {nextUp.slice(0, 5).map(a => (
                                <li key={a._id} className="flex items-center gap-3 py-2.5">
                                    <span className={`w-10 text-center text-sm font-extrabold ${a.status === 'SERVING' ? 'text-blue-700' : 'text-gray-700'}`}>#{a.queueNumber}</span>
                                    <div className="min-w-0 flex-1">
                                        <div className="text-sm font-semibold text-gray-900 truncate">
                                            {[a.userId?.firstName, a.userId?.fatherName].filter(Boolean).join(' ') || t('common.notAvailable')}
                                        </div>
                                        <div className="text-xs text-gray-500 truncate">{a.serviceId?.name} · {timeOnly(a.appointmentDate)}</div>
                                    </div>
                                    {a.status === 'SERVING' && (
                                        <span className="shrink-0 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700">{t('providerDashboard.statusServing')}</span>
                                    )}
                                </li>
                            ))}
                        </ul>
                        {nextUp.length > 5 && (
                            <Link to="/provider/queue" className="block mt-2 text-sm font-semibold text-blue-600 hover:text-blue-700">
                                {t('providerDashboard.moreWaiting', { count: nextUp.length - 5, defaultValue: '+{{count}} more in the queue' })}
                            </Link>
                        )}
                    </div>
                ))}
            </section>

            {/* Services at a glance */}
            <section className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-bold text-gray-900">{t('providerDashboard.tabServices')}</h3>
                    <button onClick={() => setActiveTab('SERVICES')} className="text-sm font-semibold text-blue-600 hover:text-blue-700">
                        {t('providerDashboard.manage', 'Manage')}
                    </button>
                </div>
                <ul className="divide-y divide-gray-100">
                    {services.slice(0, 5).map(service => (
                        <li key={service._id} className="flex items-center justify-between gap-3 py-2.5">
                            <div className="min-w-0">
                                <div className="text-sm font-semibold text-gray-900 truncate">{service.name}</div>
                                <div className="text-xs text-gray-500">
                                    {service.deskCount || 1} {t('providerDashboard.desks')} · {service.slotInterval || 30} {t('providerDashboard.minutes')}
                                </div>
                            </div>
                            <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                service.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' :
                                service.status === 'PENDING' ? 'bg-amber-50 text-amber-800' :
                                'bg-gray-100 text-gray-600'
                            }`}>
                                {service.status === 'ACTIVE' ? t('providerDashboard.serviceActive', 'Active')
                                    : service.status === 'PENDING' ? t('providerDashboard.servicePending', 'Awaiting approval')
                                    : t('providerDashboard.serviceDeclined', 'Declined')}
                            </span>
                        </li>
                    ))}
                </ul>
                {services.length > 5 && (
                    <button onClick={() => setActiveTab('SERVICES')} className="mt-2 text-sm font-semibold text-blue-600 hover:text-blue-700">
                        {t('providerDashboard.viewAllServices')} ({services.length})
                    </button>
                )}
            </section>
        </div>
    );
});

export default ProviderOverview;
