import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { ADDIS_ABABA_SUBCITIES } from '../../data/subcities';
import { formatEthiopianDateTime, formatEthiopianTimeWithPeriod, standardToEthiopianTime } from '../../utils/ethiopian';
import { Calendar, Store } from 'lucide-react';
import IconBadge from '../../components/ui/IconBadge';
import { formatTicket } from '../../utils/ticket';
import { callPoint, deskName, placeLabel } from '../../data/categories';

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
        category?: string;
        deskLabels?: string[];
    };
    userId?: {
        firstName: string;
        fatherName: string;
        grandfatherName?: string;
        phone: string;
    };
    appointmentDate: string;
    queueNumber: number;
    patientName?: string;   // booked for a relative
    status: 'SCHEDULED' | 'WAITING' | 'SERVING' | 'COMPLETED' | 'MISSED' | 'CANCELLED' | 'MISSED_TIMEOUT' | 'MISSED_EXPIRED';
    providerName: string;
    subCity: string;
    woreda: string;
    assignedDeskNumber?: number;
    // Presence only; the API sends these as { iso, ethiopian } objects
    arrivedAt?: unknown;
    onHoldSince?: unknown;
    /** Today's bookings still in the line: people ahead and numbers being served */
    queueInfo?: { ahead: number; nowServing: number[] };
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
    const [view, setView] = useState<'ACTIVE' | 'PAST'>('ACTIVE');
    const [archiveFilter, setArchiveFilter] = useState<'ALL' | 'COMPLETED' | 'CANCELLED' | 'MISSED'>('ALL');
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

    // While a booking is live today, keep the position fresh: every 15s, and
    // straight away when the phone comes back to this page
    const [refreshTick, setRefreshTick] = useState(0);
    const hasLiveBooking = appointments.some(a => a.queueInfo);
    useEffect(() => {
        if (view !== 'ACTIVE' || !hasLiveBooking) return;
        const bump = () => setRefreshTick(n => n + 1);
        const timer = window.setInterval(bump, 15_000);
        const onVisible = () => { if (document.visibilityState === 'visible') bump(); };
        document.addEventListener('visibilitychange', onVisible);
        return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
    }, [view, hasLiveBooking]);

    // A short buzz the moment a number is called, on phones that can
    const calledRef = useRef(new Set<string>());
    useEffect(() => {
        for (const a of appointments) {
            if (a.status === 'SERVING' && !a.arrivedAt && !calledRef.current.has(a._id)) {
                if (calledRef.current.size || refreshTick) navigator.vibrate?.([300, 150, 300]);
                calledRef.current.add(a._id);
            }
        }
    }, [appointments, refreshTick]);

    useEffect(() => {
        let status = '';
        if (view === 'ACTIVE') {
            status = 'SCHEDULED,WAITING,SERVING';
        } else {
            if (archiveFilter === 'COMPLETED') {
                status = 'COMPLETED';
            } else if (archiveFilter === 'CANCELLED') {
                status = 'CANCELLED';
            } else if (archiveFilter === 'MISSED') {
                status = 'MISSED,MISSED_TIMEOUT,MISSED_EXPIRED';
            } else {
                status = 'COMPLETED,CANCELLED,MISSED,MISSED_TIMEOUT,MISSED_EXPIRED';
            }
        }

        let queryUrl = `/appointments?status=${encodeURIComponent(status)}&page=${page}&limit=${pageSize}`;
        // Cancelled and missed history is kept to the last three months, as before
        if (view === 'PAST' && (archiveFilter === 'CANCELLED' || archiveFilter === 'MISSED')) {
            const threeMonthsAgo = new Date();
            threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
            const fromDate = threeMonthsAgo.toISOString();
            queryUrl += `&fromDate=${encodeURIComponent(fromDate)}`;
        }

        // A newer load (next refresh, tab change) makes this one's answer stale
        let stale = false;
        axiosInstance.get(queryUrl, { silent: refreshTick > 0 })
            .then(res => {
                if (stale) return;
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
                if (stale) return;
                console.error(err);
                // A missed background refresh isn't worth an error; the next one retries
                if (refreshTick === 0) setError(t('queueStatus.loadError'));
            });
        return () => { stale = true; };
    }, [view, page, archiveFilter, t, pageSize, refreshTick]);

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
        } catch (err: unknown) {
            const message = (axios.isAxiosError(err) ? err.response?.data?.message : undefined) || t('queueStatus.cancelError');
            setError(message);
            setAppointments(previous);
        }
    };

    const formatDateTime = (isoString: string) => {
        return formatEthiopianDateTime(isoString, i18n.language as 'en' | 'am');
    };

    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const lang: 'en' | 'am' = i18n.language === 'am' ? 'am' : 'en';
    const isActiveStatus = (st: Appointment['status']) => st === 'SCHEDULED' || st === 'WAITING' || st === 'SERVING';
    const isMissed = (st: Appointment['status']) => st === 'MISSED' || st === 'MISSED_TIMEOUT' || st === 'MISSED_EXPIRED';
    const statusLabel = (st: Appointment['status']) => t(`queueStatus.status.${isMissed(st) ? 'missed' : st.toLowerCase()}`);
    const statusTone = (st: Appointment['status']) =>
        st === 'SERVING' ? 'bg-amber-100 text-amber-800' :
        st === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' :
        isMissed(st) ? 'bg-red-100 text-red-700' :
        st === 'CANCELLED' ? 'bg-gray-100 text-gray-600' :
        'bg-blue-50 text-blue-700';

    // Calendar day of an appointment in Addis Ababa, whatever the device clock says
    const addisDay = (iso: string | Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa' }).format(new Date(iso));
    const dayDiff = (iso: string) => {
        const a = new Date(`${addisDay(iso)}T00:00:00Z`).getTime();
        const b = new Date(`${addisDay(new Date())}T00:00:00Z`).getTime();
        return Math.round((a - b) / 864e5);
    };
    const timeOnly = (iso: string) => {
        const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Addis_Ababa', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(iso));
        const h = Number(parts.find(p => p.type === 'hour')?.value);
        const m = Number(parts.find(p => p.type === 'minute')?.value);
        const eth = standardToEthiopianTime(h % 24, m);
        return formatEthiopianTimeWithPeriod(eth.hour, eth.minute, eth.period, lang);
    };
    const whenLabel = (iso: string) => {
        const diff = dayDiff(iso);
        if (diff === 0) return `${t('queueStatus.today', 'Today')} · ${timeOnly(iso)}`;
        if (diff === 1) return `${t('queueStatus.tomorrow', 'Tomorrow')} · ${timeOnly(iso)}`;
        return formatDateTime(iso);
    };

    // Upcoming: soonest first, grouped, empty groups left out
    const upcomingGroups = (() => {
        if (view !== 'ACTIVE') return [];
        const addisDow = new Date(`${addisDay(new Date())}T12:00:00Z`).getUTCDay();
        const daysToSunday = (7 - addisDow) % 7;
        const sorted = [...appointments].sort((a, b) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime());
        const groups: Array<{ key: string; title: string; items: Appointment[] }> = [
            { key: 'today', title: t('queueStatus.today', 'Today'), items: [] },
            { key: 'tomorrow', title: t('queueStatus.tomorrow', 'Tomorrow'), items: [] },
            { key: 'week', title: t('queueStatus.thisWeek'), items: [] },
            { key: 'next', title: t('queueStatus.nextWeek'), items: [] },
            { key: 'later', title: t('queueStatus.later'), items: [] },
        ];
        for (const a of sorted) {
            const d = dayDiff(a.appointmentDate);
            const idx = d <= 0 ? 0 : d === 1 ? 1 : d <= daysToSunday ? 2 : d <= daysToSunday + 7 ? 3 : 4;
            groups[idx].items.push(a);
        }
        return groups.filter(g => g.items.length > 0);
    })();

    const tabs: Array<{ key: typeof view; label: string }> = [
        { key: 'ACTIVE', label: t('queueStatus.upcomingTab', 'Upcoming') },
        { key: 'PAST', label: t('queueStatus.pastTab', 'Past') },
    ];

    const renderStaffCard = (a: Appointment) => (
        <div className="mt-4 bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
            <div className="text-xs uppercase tracking-wider text-blue-600 font-bold mb-3 text-center">
                {t('queueStatus.verificationCard.title')}
            </div>
            <div className="bg-white rounded-xl p-4 mb-3 text-center">
                <div className="text-5xl font-black text-blue-600 mb-1">{formatTicket(a.queueNumber)}</div>
                <div className="text-xs text-gray-500 uppercase tracking-wider">{t('queueStatus.verificationCard.queueNumber')}</div>
                {a.userId && (
                    <div className="mt-4 pt-4 border-t border-gray-100">
                        <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">{t('queueStatus.verificationCard.customerName')}</div>
                        <div className="text-xl font-bold text-gray-900">
                            {a.userId.firstName} {a.userId.fatherName} {a.userId.grandfatherName || ''}
                        </div>
                    </div>
                )}
                <div className="text-xs text-gray-400 mt-3">
                    {t('queueStatus.verificationCard.bookingId')} {a._id.slice(-8).toUpperCase()}
                </div>
            </div>
            <dl className="space-y-2 text-sm bg-white rounded-lg p-3 mb-2">
                {([
                    [t('queueStatus.verificationCard.service'), a.serviceId?.name],
                    [t('queueStatus.verificationCard.provider'), a.providerName],
                    [t('queueStatus.verificationCard.dateTime'), formatDateTime(a.appointmentDate)],
                    [t('queueStatus.verificationCard.location'), formatAddress(a)],
                    a.assignedDeskNumber ? [placeLabel(a.serviceId?.category, lang), deskName(a.serviceId?.deskLabels, a.assignedDeskNumber)] : null,
                    [t('queueStatus.verificationCard.status'), statusLabel(a.status)],
                ].filter(Boolean) as Array<[string, string | undefined]>).map(([label, value]) => (
                    <div key={label} className="flex justify-between items-start gap-4">
                        <dt className="text-gray-600">{label}</dt>
                        <dd className="font-bold text-gray-900 text-right">{value || t('common.notAvailable')}</dd>
                    </div>
                ))}
            </dl>
            {a.idType && a.idNumber && (
                <div className="bg-purple-50 border-2 border-purple-200 rounded-lg p-3 mb-2 text-xs">
                    <div className="text-[10px] uppercase tracking-wider text-purple-700 font-bold mb-1.5">
                        {t('queueStatus.verificationCard.idPresented', 'ID Presented')}
                    </div>
                    <div className="space-y-1">
                        <div className="flex justify-between items-start">
                            <span className="text-gray-600">{t('queueStatus.verificationCard.idTypeLabel', 'Type')}</span>
                            <span className="font-bold text-gray-900">{ID_TYPE_LABEL[a.idType][lang]}</span>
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
    );

    // The sector's word for where to go: a clinic's room, a salon's chair, a bank's window
    const placeOf = (a: Appointment) => (a.assignedDeskNumber ? placeLabel(a.serviceId?.category, lang, a.assignedDeskNumber, a.serviceId?.deskLabels) : '');

    // Where they stand today: your turn (and where to go), stepped away, or
    // how many are ahead and who is being served now
    const renderLive = (a: Appointment) => {
        const info = a.queueInfo;
        if (!info) return null;
        const point = callPoint(a.serviceId?.category);
        const place = placeOf(a);
        if (a.status === 'SERVING') {
            if (a.arrivedAt) {
                return <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-bold text-emerald-800">{t('queueStatus.live.beingServed')}</div>;
            }
            return (
                <div role="status" className="mt-4 rounded-2xl bg-emerald-600 text-white px-4 py-4 text-center shadow-xs animate-[pulse_1.5s_ease-in-out_3]">
                    <div className="text-2xl font-black">{t('queueStatus.live.yourTurn')}</div>
                    <div className="mt-1 text-lg font-bold">
                        {place ? t('queueStatus.live.goTo', { place, verb: point.amVerb }) : t('queueStatus.live.comeForward')}
                    </div>
                </div>
            );
        }
        if (a.onHoldSince) {
            return <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm font-semibold text-amber-800">{t('queueStatus.live.steppedAway')}</div>;
        }
        return (
            <div className="mt-4 rounded-xl bg-blue-50 border border-blue-100 px-4 py-3">
                <div className="text-base font-black text-blue-800">
                    {info.ahead === 0 ? t('queueStatus.live.youreNext') : t('queueStatus.live.ahead', { count: info.ahead })}
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-3 text-xs text-blue-700">
                    <span>{info.nowServing.length > 0 ? t('queueStatus.live.nowServing', { numbers: info.nowServing.map(formatTicket).join(', ') }) : t('queueStatus.live.notStarted')}</span>
                    <span className="shrink-0 text-blue-500">{t('queueStatus.live.updatesItself')}</span>
                </div>
            </div>
        );
    };

    const renderCard = (a: Appointment) => {
        const active = isActiveStatus(a.status);
        const expanded = expandedAppointmentId === a._id && active;
        const address = formatAddress(a);
        return (
            <article
                key={a._id}
                className={`rounded-2xl border p-4 sm:p-5 ${a.status === 'SERVING' ? 'border-amber-300 bg-amber-50/40' : 'border-gray-100 bg-white'} shadow-xs`}
            >
                <div className="flex items-start gap-4">
                    <div className={`shrink-0 w-14 h-14 rounded-xl flex flex-col items-center justify-center ${active ? 'bg-blue-50 text-blue-700' : 'bg-gray-50 text-gray-500'}`}>
                        <span className="text-[10px] font-semibold uppercase tracking-wide opacity-70">{t('queueStatus.queueLabel')}</span>
                        <span className="text-xl font-extrabold leading-none">{a.queueNumber}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                            <h3 className="font-bold text-gray-900">{a.serviceId?.name || t('common.notAvailable')}</h3>
                            <span className={`shrink-0 inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${statusTone(a.status)}`}>
                                {statusLabel(a.status)}
                            </span>
                        </div>
                        {a.patientName && (
                            <div className="mt-0.5 text-sm font-semibold text-emerald-700">
                                {t('queueStatus.forPatient', { name: a.patientName, defaultValue: 'For {{name}}' })}
                            </div>
                        )}
                        {a.providerName && (
                            <div className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-gray-800">
                                <Store className="w-3.5 h-3.5 text-gray-500 shrink-0" aria-hidden="true" />
                                {a.providerName}
                            </div>
                        )}
                        {address && <div className="mt-0.5 text-sm text-gray-500">{address}</div>}
                        <div className="mt-2 flex items-center justify-between gap-3">
                            <div className={`text-sm font-semibold ${active ? 'text-gray-900' : 'text-gray-500'}`}>
                                {active ? whenLabel(a.appointmentDate) : formatDateTime(a.appointmentDate)}
                                {a.assignedDeskNumber ? <span className="font-normal text-gray-500"> · {placeOf(a)}</span> : null}
                            </div>
                            {!active && a.serviceId?._id && (
                                <button
                                    onClick={() => rebook(a)}
                                    className="shrink-0 text-sm font-bold text-blue-600 hover:text-blue-800 transition"
                                >
                                    {t('queueStatus.bookAgain')} &rarr;
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {renderLive(a)}

                {expanded && renderStaffCard(a)}

                {active ? (
                <div className="mt-4 flex items-center justify-end gap-2">
                    {(
                        <>
                            {(a.status === 'SCHEDULED' || a.status === 'WAITING') && (
                                <button
                                    onClick={() => setCancelModal({ open: true, appointment: a })}
                                    className="px-3 py-2 rounded-lg text-sm font-semibold text-gray-500 hover:text-red-600 hover:bg-red-50 transition"
                                >
                                    {t('common.cancel')}
                                </button>
                            )}
                            <button
                                onClick={() => setExpandedAppointmentId(expanded ? null : a._id)}
                                aria-expanded={expanded}
                                className="px-4 py-2 rounded-lg text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white transition"
                            >
                                {expanded ? t('queueStatus.hide') : t('queueStatus.showToStaff')}
                            </button>
                        </>
                    )}
                </div>
                ) : null}
            </article>
        );
    };

    return (
        <Layout>
            <div className="max-w-3xl mx-auto mt-6 sm:mt-8">
                <div className="bg-white rounded-2xl shadow-xs border border-gray-100 overflow-hidden">
                    <div className="p-5 sm:p-6 border-b border-gray-100">
                        <h2 className="text-2xl font-bold text-gray-800">{t('queueStatus.pageTitle')}</h2>
                        <p className="text-sm text-gray-500 mt-1">{t('queueStatus.pageSubtitle')}</p>
                    </div>

                    <div className="p-5 sm:p-6">
                        <div className="flex gap-2 mb-5 overflow-x-auto -mx-1 px-1" role="tablist">
                            {tabs.map(tab => (
                                <button
                                    key={tab.key}
                                    role="tab"
                                    aria-selected={view === tab.key}
                                    onClick={() => { setView(tab.key); setExpandedAppointmentId(null); }}
                                    className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold transition ${
                                        view === tab.key ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {view === 'PAST' && (
                            <div className="mb-5 flex gap-2 overflow-x-auto -mx-1 px-1">
                                {([
                                    ['ALL', t('queueStatus.filterAll', 'All')],
                                    ['COMPLETED', t('queueStatus.status.completed')],
                                    ['MISSED', t('queueStatus.status.missed')],
                                    ['CANCELLED', t('queueStatus.status.cancelled')],
                                ] as const).map(([key, label]) => (
                                    <button
                                        key={key}
                                        onClick={() => setArchiveFilter(key)}
                                        aria-pressed={archiveFilter === key}
                                        className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                                            archiveFilter === key ? 'bg-gray-900 border-gray-900 text-white' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                                        }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        )}

                        {error && (
                            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-5 text-sm font-medium" role="alert">
                                {error}
                            </div>
                        )}
                        {success && (
                            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl mb-5 text-sm font-medium" role="status">
                                {success}
                            </div>
                        )}

                        {appointments.length === 0 ? (
                            <div className="text-center py-12">
                                <IconBadge icon={Calendar} tone="gray" size="lg" className="mb-4" />
                                <p className="text-gray-500 font-medium">
                                    {view === 'ACTIVE' ? t('queueStatus.noActive') : archiveFilter === 'COMPLETED' ? t('queueStatus.noCompleted') : t('queueStatus.noArchive')}
                                </p>
                                {view === 'ACTIVE' && (
                                    <Link to="/book" className="mt-4 inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700">
                                        {t('queueStatus.bookNew')}
                                    </Link>
                                )}
                            </div>
                        ) : view === 'ACTIVE' ? (
                            <div className="space-y-6">
                                <p className="text-xs text-gray-500">
                                    {t('queueStatus.showToStaffHint', 'At the counter, tap "Show to Staff" to open your confirmation. It stays readable offline once this page has loaded.')}
                                </p>
                                {upcomingGroups.map(group => (
                                    <section key={group.key} className="space-y-3">
                                        <h3 className="text-sm font-bold text-gray-700">{group.title}</h3>
                                        {group.items.map(renderCard)}
                                    </section>
                                ))}
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {appointments.map(renderCard)}
                            </div>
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
                                    <span className="text-gray-900">{formatTicket(cancelModal.appointment.queueNumber)}</span>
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