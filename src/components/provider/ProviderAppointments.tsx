import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useState, memo } from 'react';
import SearchInput from '../ui/SearchInput';
import Select from '../ui/Select';
import EthiopianDateInput from '../ui/EthiopianDateInput';
import { useProviderDashboard } from '../../contexts/providerDashboardShared';
import { formatEthiopianDateTime, getTodayEthiopian } from '../../utils/ethiopian';
import { Calendar } from 'lucide-react';
import IconBadge from '../ui/IconBadge';
import { formatTicket } from '../../utils/ticket';
import { placeLabel } from '../../data/categories';

const ProviderAppointments = memo(function ProviderAppointments() {
    const { t, i18n } = useTranslation();
    const language = i18n.language as 'en' | 'am';

    // Helper function to get translated status label
    const getStatusLabel = (status: string) => {
        switch (status) {
            case 'SCHEDULED': return t('providerDashboard.statusScheduled', 'Scheduled');
            case 'WAITING': return t('providerDashboard.statusWaiting');
            case 'SERVING': return t('providerDashboard.statusServing');
            case 'COMPLETED': return t('providerDashboard.statusCompleted');
            case 'MISSED': return t('providerDashboard.statusMissed');
            case 'MISSED_TIMEOUT': return t('providerDashboard.statusMissedTimeout');
            case 'MISSED_EXPIRED': return t('providerDashboard.statusMissedExpired');
            case 'CANCELLED': return t('providerDashboard.statusCancelled');
            default: return status;
        }
    };

    const {
        appointments,
        services,
        appointmentStatusFilter,
        appointmentServiceFilter,
        appointmentDateFilter,
        appointmentSearch,
        appointmentPage,
        appointmentLimit,
        appointmentTotal,
        setAppointmentStatusFilter,
        setAppointmentServiceFilter,
        setAppointmentDateFilter,
        setAppointmentSearch,
        setAppointmentPage
    } = useProviderDashboard();

    // Typed text is sent once typing pauses, so each key press is not a request
    const [searchDraft, setSearchDraft] = useState(appointmentSearch);
    useEffect(() => {
        if (searchDraft === appointmentSearch) return;
        const timer = window.setTimeout(() => setAppointmentSearch(searchDraft), 300);
        return () => window.clearTimeout(timer);
    }, [searchDraft, appointmentSearch, setAppointmentSearch]);

    const totalPages = Math.max(1, Math.ceil(appointmentTotal / appointmentLimit));
    const pageStart = appointmentTotal === 0 ? 0 : (appointmentPage - 1) * appointmentLimit + 1;
    const pageEnd = Math.min(appointmentPage * appointmentLimit, appointmentTotal);

    // Year range for date filter: 3 years back, 2 years forward (EC)
    const filterYearRange = useMemo(() => {
        const today = getTodayEthiopian();
        return Array.from({ length: 6 }, (_, i) => today.year - 3 + i);
    }, []);

    // Status chips replace the old count tiles: those only counted the current page
    const statusChips = [
        { value: '', label: t('providerDashboard.allStatuses') },
        { value: 'SCHEDULED', label: t('providerDashboard.statusScheduled', 'Scheduled') },
        { value: 'WAITING', label: t('providerDashboard.statusWaiting') },
        { value: 'SERVING', label: t('providerDashboard.statusServing') },
        { value: 'COMPLETED', label: t('providerDashboard.statusCompleted') },
        { value: 'MISSED', label: t('providerDashboard.statusMissed') },
        { value: 'CANCELLED', label: t('providerDashboard.statusCancelled') }
    ];

    const serviceOptions = [
        { value: '', label: t('providerDashboard.allServices') },
        ...services.map(service => ({ value: service._id, label: service.name }))
    ];

    const statusTone = (status: string) =>
        status === 'COMPLETED' ? 'bg-emerald-50 text-emerald-700' :
        status === 'SERVING' ? 'bg-blue-50 text-blue-700' :
        status === 'WAITING' ? 'bg-amber-50 text-amber-800' :
        status === 'SCHEDULED' ? 'bg-purple-50 text-purple-700' :
        (status === 'MISSED' || status === 'MISSED_TIMEOUT' || status === 'MISSED_EXPIRED') ? 'bg-red-50 text-red-700' :
        'bg-gray-100 text-gray-600';

    return (
        <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
            <SearchInput
                value={searchDraft}
                onChange={setSearchDraft}
                placeholder={t('providerDashboard.searchAppointments', 'Search by name, phone or queue number')}
                label={t('providerDashboard.searchAppointmentsLabel', 'Search appointments')}
            />

            <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1" role="tablist">
                {statusChips.map(chip => (
                    <button
                        key={chip.value || 'all'}
                        type="button"
                        role="tab"
                        aria-selected={appointmentStatusFilter === chip.value}
                        onClick={() => setAppointmentStatusFilter(chip.value)}
                        className={`shrink-0 px-3.5 py-1.5 rounded-full text-sm font-semibold border transition ${
                            appointmentStatusFilter === chip.value
                                ? 'bg-blue-600 border-blue-600 text-white'
                                : 'bg-white border-gray-200 text-gray-700 hover:border-blue-300'
                        }`}
                    >
                        {chip.label}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex gap-2 items-start">
                    <div className="flex-1">
                        <EthiopianDateInput
                            value={appointmentDateFilter}
                            onChange={setAppointmentDateFilter}
                            placeholder={t('providerDashboard.allDates', 'All dates')}
                            yearRange={filterYearRange}
                            allowHolidaySelection
                        />
                    </div>
                    {appointmentDateFilter && (
                        <button
                            type="button"
                            onClick={() => setAppointmentDateFilter('')}
                            className="px-3 py-2 text-xs font-semibold text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 whitespace-nowrap"
                        >
                            {t('providerDashboard.clear', 'Clear')}
                        </button>
                    )}
                </div>
                {services.length > 1 && (
                    <Select
                        value={appointmentServiceFilter}
                        onChange={setAppointmentServiceFilter}
                        options={serviceOptions}
                    />
                )}
            </div>

            {appointments.length === 0 ? (
                <div className="text-center py-12">
                    <IconBadge icon={Calendar} tone="gray" size="lg" className="mb-3" />
                    {appointmentSearch ? (
                        <p className="text-gray-500 font-semibold">
                            {t('providerDashboard.noSearchMatches', { query: appointmentSearch, defaultValue: 'No appointments match "{{query}}"' })}
                        </p>
                    ) : (
                        <>
                            <p className="text-gray-500 font-semibold">{t('providerDashboard.noAppointments')}</p>
                            <p className="text-sm text-gray-400 mt-1">{t('providerDashboard.noAppointmentsDesc')}</p>
                        </>
                    )}
                </div>
            ) : (
                <ul className="divide-y divide-gray-100 border-t border-gray-100">
                    {appointments.map(appointment => (
                        <li key={appointment._id} className="py-3 flex items-start gap-3">
                            <span className="w-11 shrink-0 text-lg font-extrabold text-blue-600">{formatTicket(appointment.queueNumber)}</span>
                            <div className="min-w-0 flex-1 sm:grid sm:grid-cols-[1fr_1.2fr] sm:gap-4">
                                <div className="min-w-0">
                                    <div className="font-semibold text-gray-900 truncate">
                                        {appointment.userId?.firstName} {appointment.userId?.fatherName}
                                    </div>
                                    <div className="text-xs text-gray-500">{appointment.userId?.phone}</div>
                                </div>
                                <div className="min-w-0 mt-1 sm:mt-0 text-sm text-gray-600">
                                    <span className="font-semibold text-gray-800">{appointment.serviceId?.name}</span>
                                    {' · '}
                                    {formatEthiopianDateTime(appointment.appointmentDate, language)}
                                    {appointment.assignedDeskNumber ? (
                                        <span className="text-gray-500"> · {placeLabel(appointment.serviceId?.category, language, appointment.assignedDeskNumber, appointment.serviceId?.deskLabels)}</span>
                                    ) : null}
                                </div>
                            </div>
                            <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-bold ${statusTone(appointment.status)}`}>
                                {getStatusLabel(appointment.status)}
                            </span>
                        </li>
                    ))}
                </ul>
            )}

                {/* Pagination */}
                {appointmentTotal > 0 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 pt-4 border-t border-gray-100">
                        <div className="text-sm text-gray-600">
                            {t('providerDashboard.pageRange', { start: pageStart, end: pageEnd, total: appointmentTotal, defaultValue: '{{start}}–{{end}} of {{total}}' })}
                        </div>
                        {totalPages > 1 && <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setAppointmentPage(appointmentPage - 1)}
                                disabled={appointmentPage <= 1}
                                className="px-3 py-1.5 text-sm font-semibold text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                {t('providerDashboard.prev', 'Previous')}
                            </button>
                            <span className="text-sm text-gray-600 px-2">
                                {t('providerDashboard.pageOf', { page: appointmentPage, total: totalPages, defaultValue: 'Page {{page}} of {{total}}' })}
                            </span>
                            <button
                                type="button"
                                onClick={() => setAppointmentPage(appointmentPage + 1)}
                                disabled={appointmentPage >= totalPages}
                                className="px-3 py-1.5 text-sm font-semibold text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                {t('providerDashboard.next', 'Next')}
                            </button>
                        </div>}
                    </div>
                )}
        </div>
    );
});

export default ProviderAppointments;