import { memo, useCallback } from 'react';
import { List } from 'react-window';

interface Appointment {
    _id: string;
    serviceId?: {
        name: string;
        providerName?: string;
    };
    providerName?: string;
    subCity?: string;
    woreda?: string;
    appointmentDate: string;
    queueNumber: number;
    status: string;
    assignedDeskNumber?: number;
    disputeStatus?: string;
}

interface AppointmentListProps {
    appointments: Appointment[];
    formatDateTime: (date: string) => string;
    translateSubcity: (subcity?: string) => string;
    statusLabel: (status: string) => string;
    expandedAppointmentId: string | null;
    onToggleExpand: (id: string) => void;
    onCancel: (appointment: Appointment) => void;
    onReportIssue: (appointmentId: string) => void;
    t: (key: string) => string;
}

// Single appointment row component (memoized)
const AppointmentRow = memo(function AppointmentRow({
    appointment,
    formatDateTime,
    translateSubcity,
    statusLabel,
    isExpanded,
    onToggleExpand,
    onCancel,
    onReportIssue,
    t
}: {
    appointment: Appointment;
    formatDateTime: (date: string) => string;
    translateSubcity: (subcity?: string) => string;
    statusLabel: (status: string) => string;
    isExpanded: boolean;
    onToggleExpand: () => void;
    onCancel: () => void;
    onReportIssue: () => void;
    t: (key: string) => string;
}) {
    return (
        <div className="px-2">
            <div className="border border-gray-100 rounded-2xl p-4 shadow-sm mb-2">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                        <div className="text-sm font-bold text-gray-900">
                            {appointment.serviceId?.name || t('common.notAvailable')}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                            {appointment.providerName || t('common.notAvailable')} • {translateSubcity(appointment.subCity)}
                            {appointment.woreda ? `, ${appointment.woreda}` : ''}
                        </div>
                        <div className="text-xs text-gray-500 mt-2">
                            {formatDateTime(appointment.appointmentDate)}
                        </div>
                        {appointment.assignedDeskNumber && (
                            <div className="text-xs text-gray-500 mt-1">
                                {t('queueStatus.counterLabel')}: {appointment.assignedDeskNumber}
                            </div>
                        )}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                        <div className="text-xs font-bold text-gray-500">
                            {t('queueStatus.window')} #{appointment.queueNumber}
                        </div>
                        <span className={`inline-flex px-3 py-1 rounded-full text-xs font-bold ${
                            appointment.status === 'SERVING' ? 'bg-amber-100 text-amber-700' :
                            appointment.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' :
                            (appointment.status === 'MISSED' || appointment.status === 'MISSED_TIMEOUT' || appointment.status === 'MISSED_EXPIRED') ? 'bg-red-100 text-red-700' :
                            appointment.status === 'CANCELLED' ? 'bg-gray-200 text-gray-700' :
                            'bg-blue-100 text-blue-700'
                        }`}>
                            {appointment.status === 'MISSED_TIMEOUT' || appointment.status === 'MISSED_EXPIRED' ? 'Missed' : statusLabel(appointment.status)}
                        </span>
                        <div className="flex gap-2">
                            {(appointment.status === 'WAITING' || appointment.status === 'SERVING') && (
                                <button
                                    onClick={onToggleExpand}
                                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-lg text-xs font-bold transition"
                                >
                                    {isExpanded ? t('queueStatus.hide') : t('queueStatus.showToStaff')}
                                </button>
                            )}
                            {appointment.status === 'WAITING' && (
                                <button
                                    onClick={onCancel}
                                    className="bg-gray-700 hover:bg-gray-800 text-white px-3 py-1 rounded-lg text-xs font-bold transition"
                                >
                                    {t('common.cancel')}
                                </button>
                            )}
                            {(appointment.status === 'MISSED_TIMEOUT' || appointment.status === 'MISSED_EXPIRED') && !appointment.disputeStatus && (
                                <button
                                    onClick={onReportIssue}
                                    className="bg-orange-600 hover:bg-orange-700 text-white px-3 py-1 rounded-lg text-xs font-bold transition"
                                >
                                    {t('queueStatus.reportIssue')}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
                {isExpanded && (
                    <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                        <div className="text-sm font-bold text-blue-900 mb-2">
                            {t('queueStatus.yourWindow')}: #{appointment.queueNumber}
                        </div>
                        <div className="text-xs text-blue-800">
                            {t('queueStatus.showStaffMessage')}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
});

// Virtualized list component
const AppointmentList = memo(function AppointmentList({
    appointments,
    formatDateTime,
    translateSubcity,
    statusLabel,
    expandedAppointmentId,
    onToggleExpand,
    onCancel,
    onReportIssue,
    t
}: AppointmentListProps) {
    // Calculate height: expanded items are taller (react-window 2.x uses rowHeight)
    const getRowHeight = useCallback((index: number) => {
        const appointment = appointments[index];
        return expandedAppointmentId === appointment._id ? 280 : 160;
    }, [appointments, expandedAppointmentId]);

    const Row = useCallback((props: {
        ariaAttributes: {
            "aria-posinset": number;
            "aria-setsize": number;
            role: "listitem";
        };
        index: number;
        style: React.CSSProperties;
    }) => {
        const { index } = props;
        const appointment = appointments[index];
        const isExpanded = expandedAppointmentId === appointment._id;

        return (
            <AppointmentRow
                appointment={appointment}
                formatDateTime={formatDateTime}
                translateSubcity={translateSubcity}
                statusLabel={statusLabel}
                isExpanded={isExpanded}
                onToggleExpand={() => onToggleExpand(appointment._id)}
                onCancel={() => onCancel(appointment)}
                onReportIssue={() => onReportIssue(appointment._id)}
                t={t}
            />
        );
    }, [appointments, formatDateTime, translateSubcity, statusLabel, expandedAppointmentId, onToggleExpand, onCancel, onReportIssue, t]);

    if (appointments.length === 0) {
        return (
            <div className="text-center py-12">
                <p className="text-gray-500 font-medium">{t('queueStatus.noAppointments')}</p>
            </div>
        );
    }

    return (
        <List<Record<string, never>>
            defaultHeight={Math.min(appointments.length * 160, 800)} // Max 800px height
            rowCount={appointments.length}
            rowHeight={getRowHeight}
            style={{ width: '100%' }}
            overscanCount={3} // Render 3 extra items for smooth scrolling
            rowComponent={Row}
            rowProps={{}}
        />
    );
});

export default AppointmentList;
