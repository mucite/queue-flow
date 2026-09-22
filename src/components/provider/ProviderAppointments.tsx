import { useTranslation } from 'react-i18next';
import { useMemo, memo } from 'react';
import Select from '../ui/Select';
import EthiopianDateInput from '../ui/EthiopianDateInput';
import { useProviderDashboard } from '../../contexts/ProviderDashboardContext';
import { formatEthiopianDateTime, getTodayEthiopian } from '../../utils/ethiopian';
import { Calendar } from 'lucide-react';
import IconBadge from '../ui/IconBadge';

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
        appointmentPage,
        appointmentLimit,
        appointmentTotal,
        setAppointmentStatusFilter,
        setAppointmentServiceFilter,
        setAppointmentDateFilter,
        setAppointmentPage
    } = useProviderDashboard();

    // Server already filters by date/service/status — avoid double-filtering client-side
    const filteredAppointments = appointments;

    // Statistics (page-scoped — server returns total separately)
    const stats = {
        total: appointmentTotal,
        waiting: filteredAppointments.filter(a => a.status === 'WAITING' || a.status === 'SCHEDULED').length,
        serving: filteredAppointments.filter(a => a.status === 'SERVING').length,
        completed: filteredAppointments.filter(a => a.status === 'COMPLETED').length,
        missed: filteredAppointments.filter(a => a.status === 'MISSED' || a.status === 'MISSED_TIMEOUT' || a.status === 'MISSED_EXPIRED').length,
        cancelled: filteredAppointments.filter(a => a.status === 'CANCELLED').length
    };

    const totalPages = Math.max(1, Math.ceil(appointmentTotal / appointmentLimit));
    const pageStart = appointmentTotal === 0 ? 0 : (appointmentPage - 1) * appointmentLimit + 1;
    const pageEnd = Math.min(appointmentPage * appointmentLimit, appointmentTotal);

    // Year range for date filter: 3 years back, 2 years forward (EC)
    const filterYearRange = useMemo(() => {
        const today = getTodayEthiopian();
        return Array.from({ length: 6 }, (_, i) => today.year - 3 + i);
    }, []);

    // Status options for filter
    const statusOptions = [
        { value: '', label: t('providerDashboard.allStatuses') },
        { value: 'SCHEDULED', label: t('providerDashboard.statusScheduled', 'Scheduled') },
        { value: 'WAITING', label: t('providerDashboard.statusWaiting') },
        { value: 'SERVING', label: t('providerDashboard.statusServing') },
        { value: 'COMPLETED', label: t('providerDashboard.statusCompleted') },
        { value: 'MISSED', label: t('providerDashboard.statusMissed') },
        { value: 'CANCELLED', label: t('providerDashboard.statusCancelled') }
    ];

    // Service options for filter
    const serviceOptions = [
        { value: '', label: t('providerDashboard.allServices') },
        ...services.map(service => ({
            value: service._id,
            label: `${service.name} - ${service.address}`
        }))
    ];

    return (
        <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="bg-white border-2 border-gray-200 rounded-xl p-4 text-center">
                    <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
                    <div className="text-xs text-gray-600 mt-1">{t('providerDashboard.total')}</div>
                </div>
                <div className="bg-yellow-50 border-2 border-yellow-200 rounded-xl p-4 text-center">
                    <div className="text-2xl font-bold text-yellow-700">{stats.waiting}</div>
                    <div className="text-xs text-yellow-600 mt-1">{t('providerDashboard.waiting')}</div>
                </div>
                <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4 text-center">
                    <div className="text-2xl font-bold text-blue-700">{stats.serving}</div>
                    <div className="text-xs text-blue-600 mt-1">{t('providerDashboard.serving')}</div>
                </div>
                <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 text-center">
                    <div className="text-2xl font-bold text-green-700">{stats.completed}</div>
                    <div className="text-xs text-green-600 mt-1">{t('providerDashboard.completed')}</div>
                </div>
                <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 text-center">
                    <div className="text-2xl font-bold text-red-700">{stats.missed}</div>
                    <div className="text-xs text-red-600 mt-1">{t('providerDashboard.missed')}</div>
                </div>
                <div className="bg-gray-50 border-2 border-gray-200 rounded-xl p-4 text-center">
                    <div className="text-2xl font-bold text-gray-700">{stats.cancelled}</div>
                    <div className="text-xs text-gray-600 mt-1">{t('providerDashboard.cancelled')}</div>
                </div>
            </div>

            {/* Filters and Table */}
            <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <h3 className="text-lg font-semibold">{t('providerDashboard.appointmentsList')}</h3>
                    {filteredAppointments.length > 0 && (
                        <div className="text-sm text-gray-600">
                            {filteredAppointments.length} {filteredAppointments.length === 1 ? t('providerDashboard.appointment') : t('providerDashboard.appointments')}
                        </div>
                    )}
                </div>

                {/* Filters */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-2">
                            {t('providerDashboard.filterByDate', 'Filter by Date')}
                        </label>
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
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-2">
                            {t('providerDashboard.filterByStatus')}
                        </label>
                        <Select
                            value={appointmentStatusFilter}
                            onChange={setAppointmentStatusFilter}
                            options={statusOptions}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-2">
                            {t('providerDashboard.filterByService')}
                        </label>
                        <Select
                            value={appointmentServiceFilter}
                            onChange={setAppointmentServiceFilter}
                            options={serviceOptions}
                        />
                    </div>
                </div>

                {/* Appointments Table */}
                {filteredAppointments.length === 0 ? (
                    <div className="text-center py-12">
                        <IconBadge icon={Calendar} tone="gray" size="lg" className="mb-3" />
                        <p className="text-gray-500 font-semibold">{t('providerDashboard.noAppointments')}</p>
                        <p className="text-sm text-gray-400 mt-1">{t('providerDashboard.noAppointmentsDesc')}</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto -mx-4 px-4 sm:-mx-6 sm:px-6">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b-2 border-gray-200">
                                    <th className="text-left p-3 font-semibold text-gray-700">{t('providerDashboard.queueNumber')}</th>
                                    <th className="text-left p-3 font-semibold text-gray-700">{t('providerDashboard.customer')}</th>
                                    <th className="text-left p-3 font-semibold text-gray-700">{t('providerDashboard.service')}</th>
                                    <th className="text-left p-3 font-semibold text-gray-700">{t('providerDashboard.date')}</th>
                                    <th className="text-left p-3 font-semibold text-gray-700">{t('providerDashboard.status')}</th>
                                    <th className="text-left p-3 font-semibold text-gray-700">{t('providerDashboard.desk')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredAppointments.map(appointment => (
                                    <tr key={appointment._id} className="border-b border-gray-100 hover:bg-gray-50 transition">
                                        <td className="p-3">
                                            <span className="font-bold text-lg text-blue-600">#{appointment.queueNumber}</span>
                                        </td>
                                        <td className="p-3">
                                            <div className="font-semibold text-gray-900">
                                                {appointment.userId.firstName} {appointment.userId.fatherName}
                                            </div>
                                            <div className="text-xs text-gray-500">{appointment.userId.phone}</div>
                                        </td>
                                        <td className="p-3">
                                            <div className="font-semibold text-gray-900">{appointment.serviceId.name}</div>
                                            <div className="text-xs text-gray-500">
                                                {appointment.subCity} • W{appointment.woreda}
                                            </div>
                                        </td>
                                        <td className="p-3 text-gray-700">
                                            <div className="text-sm">
                                                {formatEthiopianDateTime(appointment.appointmentDate, language)}
                                            </div>
                                        </td>
                                        <td className="p-3">
                                            <span
                                                className={`px-3 py-1 rounded-full text-xs font-bold ${
                                                    appointment.status === 'COMPLETED'
                                                        ? 'bg-green-100 text-green-700'
                                                        : appointment.status === 'SERVING'
                                                        ? 'bg-blue-100 text-blue-700'
                                                        : appointment.status === 'WAITING'
                                                        ? 'bg-yellow-100 text-yellow-700'
                                                        : appointment.status === 'SCHEDULED'
                                                        ? 'bg-purple-100 text-purple-700'
                                                        : (appointment.status === 'MISSED' || appointment.status === 'MISSED_TIMEOUT' || appointment.status === 'MISSED_EXPIRED')
                                                        ? 'bg-red-100 text-red-700'
                                                        : 'bg-gray-100 text-gray-700'
                                                }`}
                                            >
                                                {getStatusLabel(appointment.status)}
                                            </span>
                                        </td>
                                        <td className="p-3">
                                            {appointment.assignedDeskNumber ? (
                                                <span className="font-semibold text-gray-700">
                                                    {t('providerDashboard.deskNumber', { number: appointment.assignedDeskNumber })}
                                                </span>
                                            ) : (
                                                <span className="text-gray-400">, </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Pagination */}
                {appointmentTotal > 0 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 pt-4 border-t border-gray-100">
                        <div className="text-sm text-gray-600">
                            {t('providerDashboard.pageRange', { start: pageStart, end: pageEnd, total: appointmentTotal, defaultValue: '{{start}}–{{end}} of {{total}}' })}
                        </div>
                        <div className="flex items-center gap-2">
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
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
});

export default ProviderAppointments;