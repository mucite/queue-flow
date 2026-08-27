import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, Calendar, ChartBar, Footprints, Users } from 'lucide-react';
import { useProviderDashboard } from '../../contexts/ProviderDashboardContext';
import IconBadge from '../ui/IconBadge';

const ProviderOverview = memo(function ProviderOverview() {
    const { t } = useTranslation();
    const {
        services,
        staff,
        appointments,
        setActiveTab
    } = useProviderDashboard();

    // Helper function to get translated status label
    const getStatusLabel = (status: string) => {
        switch (status) {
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

    // Calculate statistics
    const totalServices = services.length;
    const activeServices = services.filter(s => s.status === 'ACTIVE').length;
    const totalStaff = staff.length;
    const totalAppointments = appointments.length;
    const waitingAppointments = appointments.filter(a => a.status === 'WAITING').length;
    const completedAppointments = appointments.filter(a => a.status === 'COMPLETED').length;

    // Get today's appointments
    const today = new Date().toISOString().split('T')[0];
    const todayAppointments = appointments.filter(a => a.appointmentDate?.startsWith(today));
    const todayWalkIns = todayAppointments.filter(a => !!a.assistedByStaff).length;
    const walkInShare = todayAppointments.length > 0
        ? Math.round((todayWalkIns / todayAppointments.length) * 100)
        : 0;

    const stats = [
        {
            label: t('providerDashboard.totalServices'),
            value: totalServices,
            subValue: `${activeServices} active`,
            icon: Building2,
            color: 'bg-blue-50 text-blue-700 border-blue-200',
            onClick: () => setActiveTab('SERVICES')
        },
        {
            label: t('providerDashboard.totalAppointments'),
            value: totalAppointments,
            subValue: `${waitingAppointments} waiting`,
            icon: Calendar,
            color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            onClick: () => setActiveTab('APPOINTMENTS')
        },
        {
            label: t('providerDashboard.staffMembers'),
            value: totalStaff,
            subValue: totalStaff === 1 ? '1 member' : `${totalStaff} members`,
            icon: Users,
            color: 'bg-purple-50 text-purple-700 border-purple-200',
            onClick: () => setActiveTab('STAFF')
        },
        {
            label: t('providerDashboard.todayAppointments'),
            value: todayAppointments.length,
            subValue: `${completedAppointments} completed`,
            icon: ChartBar,
            color: 'bg-orange-50 text-orange-700 border-orange-200',
            onClick: () => setActiveTab('APPOINTMENTS')
        },
        {
            label: t('providerDashboard.todayWalkIns'),
            value: todayWalkIns,
            subValue: `${walkInShare}% ${t('providerDashboard.ofToday')}`,
            icon: Footprints,
            color: 'bg-teal-50 text-teal-700 border-teal-200',
            onClick: () => setActiveTab('APPOINTMENTS')
        }
    ];

    return (
        <div className="space-y-6">
            {/* Welcome Section */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-2xl p-4 sm:p-6 shadow-lg">
                <h2 className="text-xl sm:text-2xl font-bold mb-2">{t('providerDashboard.welcomeBack')}</h2>
                <p className="text-blue-100 text-sm sm:text-base">{t('providerDashboard.overviewSubtitle')}</p>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                {stats.map((stat, index) => (
                    <button
                        key={index}
                        onClick={stat.onClick}
                        className={`${stat.color} border-2 rounded-2xl p-4 sm:p-6 text-left transition-all hover:shadow-md hover:scale-105 cursor-pointer`}
                    >
                        <div className="flex items-start justify-between mb-3">
                            <stat.icon className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true" />
                            <div className="text-right">
                                <div className="text-2xl sm:text-3xl font-bold">{stat.value}</div>
                                <div className="text-xs opacity-75 mt-1">{stat.subValue}</div>
                            </div>
                        </div>
                        <div className="text-xs sm:text-sm font-semibold">{stat.label}</div>
                    </button>
                ))}
            </div>

            {/* Quick Actions */}
            <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-sm">
                <h3 className="text-lg font-semibold mb-4">{t('providerDashboard.quickActions')}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    <button
                        onClick={() => setActiveTab('SERVICES')}
                        className="flex items-center gap-3 p-4 bg-blue-50 border border-blue-200 rounded-xl hover:bg-blue-100 transition"
                    >
                        <IconBadge icon={Building2} tone="blue" size="sm" />
                        <div className="text-left">
                            <div className="font-semibold text-blue-900">{t('providerDashboard.manageServices')}</div>
                            <div className="text-xs text-blue-600">{t('providerDashboard.addOrEditServices')}</div>
                        </div>
                    </button>
                    <button
                        onClick={() => setActiveTab('APPOINTMENTS')}
                        className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition"
                    >
                        <IconBadge icon={Calendar} tone="emerald" size="sm" />
                        <div className="text-left">
                            <div className="font-semibold text-emerald-900">{t('providerDashboard.viewAppointments')}</div>
                            <div className="text-xs text-emerald-600">{t('providerDashboard.checkSchedule')}</div>
                        </div>
                    </button>
                    <button
                        onClick={() => setActiveTab('STAFF')}
                        className="flex items-center gap-3 p-4 bg-purple-50 border border-purple-200 rounded-xl hover:bg-purple-100 transition"
                    >
                        <IconBadge icon={Users} tone="purple" size="sm" />
                        <div className="text-left">
                            <div className="font-semibold text-purple-900">{t('providerDashboard.manageStaff')}</div>
                            <div className="text-xs text-purple-600">{t('providerDashboard.addOrRemoveStaff')}</div>
                        </div>
                    </button>
                </div>
            </div>

            {/* Service Capacity Overview */}
            {totalServices > 0 && (
                <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-sm">
                    <h3 className="text-lg font-semibold mb-4">{t('providerDashboard.serviceCapacity')}</h3>
                    <div className="space-y-3">
                        {services.slice(0, 5).map(service => (
                            <div key={service._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                <div>
                                    <div className="font-semibold text-gray-900">{service.name}</div>
                                    <div className="text-xs text-gray-500">{service.address}</div>
                                </div>
                                <div className="text-right">
                                    <div className="text-sm font-semibold text-gray-700">
                                        {service.deskCount} {t('providerDashboard.desks')}
                                    </div>
                                    <div className="text-xs text-gray-500">
                                        {service.slotInterval} {t('providerDashboard.minutes')}
                                    </div>
                                </div>
                            </div>
                        ))}
                        {services.length > 5 && (
                            <button
                                onClick={() => setActiveTab('SERVICES')}
                                className="w-full text-center text-sm text-blue-600 font-semibold hover:text-blue-700 py-2"
                            >
                                {t('providerDashboard.viewAllServices')} ({services.length})
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* No Services Message */}
            {totalServices === 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-6 text-center">
                    <IconBadge icon={Building2} tone="yellow" size="lg" className="mb-3" />
                    <h3 className="text-lg font-semibold text-yellow-900 mb-2">
                        {t('providerDashboard.noServicesYet')}
                    </h3>
                    <p className="text-sm text-yellow-700 mb-4">
                        {t('providerDashboard.getStartedByAdding')}
                    </p>
                    <button
                        onClick={() => setActiveTab('SERVICES')}
                        className="px-6 py-2 bg-yellow-600 text-white rounded-lg font-semibold hover:bg-yellow-700 transition"
                    >
                        {t('providerDashboard.addFirstService')}
                    </button>
                </div>
            )}

            {/* Recent Appointments */}
            {todayAppointments.length > 0 && (
                <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-sm">
                    <h3 className="text-lg font-semibold mb-4">{t('providerDashboard.todayAppointments')}</h3>
                    <div className="space-y-2">
                        {todayAppointments.slice(0, 5).map(appointment => (
                            <div key={appointment._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                <div>
                                    <div className="font-semibold text-gray-900">
                                        {`${appointment.userId.firstName} ${appointment.userId.fatherName}`}
                                    </div>
                                    <div className="text-xs text-gray-500">
                                        Queue #{appointment.queueNumber}
                                    </div>
                                </div>
                                <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                                    appointment.status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
                                    appointment.status === 'WAITING' ? 'bg-yellow-100 text-yellow-700' :
                                    appointment.status === 'SERVING' ? 'bg-blue-100 text-blue-700' :
                                    (appointment.status === 'MISSED' || appointment.status === 'MISSED_TIMEOUT' || appointment.status === 'MISSED_EXPIRED') ? 'bg-red-100 text-red-700' :
                                    appointment.status === 'CANCELLED' ? 'bg-red-100 text-red-700' :
                                    'bg-gray-100 text-gray-700'
                                }`}>
                                    {getStatusLabel(appointment.status)}
                                </span>
                            </div>
                        ))}
                        {todayAppointments.length > 5 && (
                            <button
                                onClick={() => setActiveTab('APPOINTMENTS')}
                                className="w-full text-center text-sm text-blue-600 font-semibold hover:text-blue-700 py-2"
                            >
                                {t('providerDashboard.viewAllAppointments')} ({todayAppointments.length})
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
});

export default ProviderOverview;