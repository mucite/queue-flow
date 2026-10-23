import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../components/layout/Layout';
import axiosInstance from '../../api/axios';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import Select from '../../components/ui/Select';
import { formatEthiopianDateTime } from '../../utils/ethiopian';

interface AuditEvent {
    _id: string;
    createdAt: string;
    action: string;
    status: string;
    userId?: { firstName: string; fatherName: string; role: string } | null;
}

interface AuditStats {
    timeframe: string;
    totalEvents: number;
    eventsByAction: Array<{ _id: string; count: number }>;
    eventsByRole: Array<{ _id: string; count: number }>;
    failedEvents: number;
    recentEvents: AuditEvent[];
}

const AdminAuditStats = () => {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const [stats, setStats] = useState<AuditStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [timeframe, setTimeframe] = useState('24h');

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const response = await axiosInstance.get<AuditStats>(`/audit/stats?timeframe=${timeframe}`);
                setStats(response.data);
            } catch (err: unknown) {
                const errorMessage = axios.isAxiosError(err) ? err.response?.data?.message : null;
                setError(errorMessage || t('auditStats.loadError'));
            } finally {
                setLoading(false);
            }
        };
        fetchStats();
    }, [timeframe, t]);

    const handleTimeframeChange = (value: string) => {
        if (value === timeframe) return;
        setLoading(true);
        setError('');
        setTimeframe(value);
    };

    const formatDate = (dateString: string) => {
        return formatEthiopianDateTime(dateString, i18n.language as 'en' | 'am');
    };

    const getActionColor = (action: string) => {
        if (action.includes('DELETE') || action.includes('CANCEL')) return 'text-red-700';
        if (action.includes('CREATE') || action.includes('REGISTER')) return 'text-green-700';
        if (action.includes('UPDATE')) return 'text-brand';
        return 'text-body';
    };

    return (
        <Layout>
            <div className="max-w-7xl mx-auto">
                <button
                    onClick={() => navigate('/admin')}
                    className="inline-flex items-center gap-2 text-brand hover:text-brand-dark font-medium mb-4 transition-colors"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    {t('auditStats.backToDashboard')}
                </button>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl text-ink mb-1">{t('auditStats.title')}</h1>
                        <p className="text-body">
                            {t('auditStats.subtitle')}
                        </p>
                    </div>
                    <div>
                        <Select
                            value={timeframe}
                            onChange={handleTimeframeChange}
                            options={[
                                { value: '1h', label: t('auditStats.periods.1hour') },
                                { value: '24h', label: t('auditStats.periods.24hours') },
                                { value: '7d', label: t('auditStats.periods.7days') },
                                { value: '30d', label: t('auditStats.periods.30days') }
                            ]}
                        />
                    </div>
                </div>

                {error && (
                    <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                        {error}
                    </div>
                )}

                {loading ? (
                    <div className="text-center py-12 text-muted">{t('auditStats.loading')}</div>
                ) : stats ? (
                    <>
                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                            <div className="bg-white border border-line rounded-lg p-5 sm:p-6">
                                <div className="text-sm text-muted">{t('auditStats.totalEvents')}</div>
                                <div className="mt-1 text-2xl sm:text-3xl font-semibold text-ink tabular-nums">{stats.totalEvents.toLocaleString()}</div>
                                <div className="text-xs text-muted mt-2">{t('auditStats.in', { timeframe })}</div>
                            </div>

                            <div className="bg-white border border-line rounded-lg p-5 sm:p-6">
                                <div className="text-sm text-muted">{t('auditStats.successRate')}</div>
                                <div className="mt-1 text-2xl sm:text-3xl font-semibold text-ink tabular-nums">
                                    {stats.totalEvents > 0
                                        ? ((((stats.totalEvents - stats.failedEvents) / stats.totalEvents) * 100).toFixed(1))
                                        : 0}%
                                </div>
                                <div className="text-xs text-muted mt-2">
                                    {t('auditStats.successful', { count: stats.totalEvents - stats.failedEvents })}
                                </div>
                            </div>

                            <div className="bg-white border border-line rounded-lg p-5 sm:p-6">
                                <div className="text-sm text-muted">{t('auditStats.failedEvents')}</div>
                                <div className="mt-1 text-2xl sm:text-3xl font-semibold text-ink tabular-nums">{stats.failedEvents.toLocaleString()}</div>
                                <div className="text-xs text-muted mt-2">
                                    {t('auditStats.failureRate', {
                                        rate: stats.totalEvents > 0
                                            ? ((stats.failedEvents / stats.totalEvents) * 100).toFixed(1)
                                            : 0
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* Charts */}
                        <div className="grid md:grid-cols-2 gap-4 mb-6">
                            {/* Top Actions */}
                            <div className="bg-white border border-line rounded-lg p-5 sm:p-6">
                                <h3 className="text-lg font-semibold text-ink mb-4">{t('auditStats.topActions')}</h3>
                                {stats.eventsByAction.length > 0 ? (
                                    <div className="space-y-3">
                                        {stats.eventsByAction.map((item) => {
                                            const percentage = (item.count / stats.totalEvents) * 100;
                                            return (
                                                <div key={item._id}>
                                                    <div className="flex justify-between mb-1">
                                                        <span className={`text-sm font-medium ${getActionColor(item._id)}`}>
                                                            {item._id.replace(/_/g, ' ')}
                                                        </span>
                                                        <span className="text-sm text-muted tabular-nums">
                                                            {item.count} ({percentage.toFixed(1)}%)
                                                        </span>
                                                    </div>
                                                    <div className="w-full bg-subtle rounded-full h-2">
                                                        <div
                                                            className="bg-brand h-2 rounded-full transition-all"
                                                            style={{ width: `${percentage}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted">{t('auditStats.noData')}</p>
                                )}
                            </div>

                            {/* Events by Role */}
                            <div className="bg-white border border-line rounded-lg p-5 sm:p-6">
                                <h3 className="text-lg font-semibold text-ink mb-4">{t('auditStats.activityByRole')}</h3>
                                {stats.eventsByRole.length > 0 ? (
                                    <div className="space-y-3">
                                        {stats.eventsByRole.map((item) => {
                                            const percentage = (item.count / stats.totalEvents) * 100;
                                            const roleColors: Record<string, string> = {
                                                CUSTOMER: 'bg-brand',
                                                STAFF: 'bg-brand',
                                                PROVIDER: 'bg-brand',
                                                ADMIN: 'bg-brand',
                                                SYSTEM: 'bg-gray-400'
                                            };
                                            return (
                                                <div key={item._id}>
                                                    <div className="flex justify-between mb-1">
                                                        <span className="text-sm font-medium text-ink">
                                                            {item._id || 'Unknown'}
                                                        </span>
                                                        <span className="text-sm text-muted tabular-nums">
                                                            {item.count} ({percentage.toFixed(1)}%)
                                                        </span>
                                                    </div>
                                                    <div className="w-full bg-subtle rounded-full h-2">
                                                        <div
                                                            className={`${roleColors[item._id] || 'bg-gray-400'} h-2 rounded-full transition-all`}
                                                            style={{ width: `${percentage}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted">{t('auditStats.noData')}</p>
                                )}
                            </div>
                        </div>

                        {/* Recent Events */}
                        <div className="bg-white border border-line rounded-lg p-5 sm:p-6">
                            <h3 className="text-lg font-semibold text-ink mb-4">{t('auditStats.recentActivity')}</h3>
                            {stats.recentEvents.length > 0 ? (
                                <div className="overflow-x-auto border border-line rounded-lg">
                                    <table className="min-w-full divide-y divide-line">
                                        <thead className="bg-subtle">
                                            <tr>
                                                <th className="px-4 py-3 text-left text-sm font-medium text-muted">
                                                    {t('auditStats.headers.time')}
                                                </th>
                                                <th className="px-4 py-3 text-left text-sm font-medium text-muted">
                                                    {t('auditStats.headers.user')}
                                                </th>
                                                <th className="px-4 py-3 text-left text-sm font-medium text-muted">
                                                    {t('auditStats.headers.action')}
                                                </th>
                                                <th className="px-4 py-3 text-left text-sm font-medium text-muted">
                                                    {t('auditStats.headers.status')}
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="bg-white divide-y divide-line">
                                            {stats.recentEvents.map((event) => (
                                                <tr key={event._id} className="hover:bg-subtle">
                                                    <td className="px-4 py-3 text-sm text-body whitespace-nowrap">
                                                        {formatDate(event.createdAt)}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-body">
                                                        {event.userId ? (
                                                            <div>
                                                                <div className="font-medium text-ink">
                                                                    {event.userId.firstName} {event.userId.fatherName}
                                                                </div>
                                                                <div className="text-xs text-muted">
                                                                    {event.userId.role}
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <span className="text-muted">{t('auditLog.system')}</span>
                                                        )}
                                                    </td>
                                                    <td className={`px-4 py-3 text-sm font-medium ${getActionColor(event.action)}`}>
                                                        {event.action.replace(/_/g, ' ')}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm">
                                                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                                            event.status === 'SUCCESS'
                                                                ? 'bg-green-50 text-green-700'
                                                                : 'bg-red-50 text-red-700'
                                                        }`}>
                                                            {event.status}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <p className="text-sm text-muted">{t('auditStats.noRecentEvents')}</p>
                            )}
                        </div>
                    </>
                ) : null}
            </div>
        </Layout>
    );
};

export default AdminAuditStats;