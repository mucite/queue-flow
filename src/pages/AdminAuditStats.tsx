import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import axiosInstance from '../api/axios';
import { useTranslation } from 'react-i18next';

interface AuditStats {
    timeframe: string;
    totalEvents: number;
    eventsByAction: Array<{ _id: string; count: number }>;
    eventsByRole: Array<{ _id: string; count: number }>;
    failedEvents: number;
    recentEvents: Array<any>;
}

const AdminAuditStats = () => {
    const { t } = useTranslation();
    const [stats, setStats] = useState<AuditStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [timeframe, setTimeframe] = useState('24h');

    useEffect(() => {
        fetchStats();
    }, [timeframe]);

    const fetchStats = async () => {
        try {
            setLoading(true);
            setError('');
            const response = await axiosInstance.get(`/audit/stats?timeframe=${timeframe}`);
            setStats(response.data);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to load statistics');
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const getActionColor = (action: string) => {
        if (action.includes('DELETE') || action.includes('CANCEL')) return 'text-red-600';
        if (action.includes('CREATE') || action.includes('REGISTER')) return 'text-green-600';
        if (action.includes('UPDATE')) return 'text-blue-600';
        return 'text-gray-600';
    };

    return (
        <Layout role="admin">
            <div className="max-w-7xl mx-auto">
                <div className="mb-6 flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold mb-2">Audit Statistics & Overview</h1>
                        <p className="text-gray-600">
                            Real-time insights into platform activities
                        </p>
                    </div>
                    <div>
                        <select
                            value={timeframe}
                            onChange={(e) => setTimeframe(e.target.value)}
                            className="px-4 py-2 border rounded-lg"
                        >
                            <option value="1h">Last Hour</option>
                            <option value="24h">Last 24 Hours</option>
                            <option value="7d">Last 7 Days</option>
                            <option value="30d">Last 30 Days</option>
                        </select>
                    </div>
                </div>

                {error && (
                    <div className="mb-6 p-4 bg-red-100 text-red-700 rounded-lg">
                        {error}
                    </div>
                )}

                {loading ? (
                    <div className="text-center py-12">Loading statistics...</div>
                ) : stats ? (
                    <>
                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                            <div className="bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-lg shadow-lg p-6">
                                <div className="text-sm opacity-90 mb-2">Total Events</div>
                                <div className="text-4xl font-bold">{stats.totalEvents.toLocaleString()}</div>
                                <div className="text-xs opacity-75 mt-2">in {timeframe}</div>
                            </div>

                            <div className="bg-gradient-to-br from-green-500 to-green-600 text-white rounded-lg shadow-lg p-6">
                                <div className="text-sm opacity-90 mb-2">Success Rate</div>
                                <div className="text-4xl font-bold">
                                    {stats.totalEvents > 0
                                        ? ((((stats.totalEvents - stats.failedEvents) / stats.totalEvents) * 100).toFixed(1))
                                        : 0}%
                                </div>
                                <div className="text-xs opacity-75 mt-2">
                                    {stats.totalEvents - stats.failedEvents} successful
                                </div>
                            </div>

                            <div className="bg-gradient-to-br from-red-500 to-red-600 text-white rounded-lg shadow-lg p-6">
                                <div className="text-sm opacity-90 mb-2">Failed Events</div>
                                <div className="text-4xl font-bold">{stats.failedEvents.toLocaleString()}</div>
                                <div className="text-xs opacity-75 mt-2">
                                    {stats.totalEvents > 0
                                        ? ((stats.failedEvents / stats.totalEvents) * 100).toFixed(1)
                                        : 0}% failure rate
                                </div>
                            </div>
                        </div>

                        {/* Charts */}
                        <div className="grid md:grid-cols-2 gap-6 mb-8">
                            {/* Top Actions */}
                            <div className="bg-white rounded-lg shadow-md p-6">
                                <h3 className="text-xl font-bold mb-4">Top Actions</h3>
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
                                                        <span className="text-sm text-gray-600">
                                                            {item.count} ({percentage.toFixed(1)}%)
                                                        </span>
                                                    </div>
                                                    <div className="w-full bg-gray-200 rounded-full h-2">
                                                        <div
                                                            className="bg-blue-600 h-2 rounded-full transition-all"
                                                            style={{ width: `${percentage}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <p className="text-gray-500">No data available</p>
                                )}
                            </div>

                            {/* Events by Role */}
                            <div className="bg-white rounded-lg shadow-md p-6">
                                <h3 className="text-xl font-bold mb-4">Activity by Role</h3>
                                {stats.eventsByRole.length > 0 ? (
                                    <div className="space-y-3">
                                        {stats.eventsByRole.map((item) => {
                                            const percentage = (item.count / stats.totalEvents) * 100;
                                            const roleColors: Record<string, string> = {
                                                CUSTOMER: 'bg-green-600',
                                                STAFF: 'bg-blue-600',
                                                PROVIDER: 'bg-purple-600',
                                                ADMIN: 'bg-red-600',
                                                SYSTEM: 'bg-gray-600'
                                            };
                                            return (
                                                <div key={item._id}>
                                                    <div className="flex justify-between mb-1">
                                                        <span className="text-sm font-medium">
                                                            {item._id || 'Unknown'}
                                                        </span>
                                                        <span className="text-sm text-gray-600">
                                                            {item.count} ({percentage.toFixed(1)}%)
                                                        </span>
                                                    </div>
                                                    <div className="w-full bg-gray-200 rounded-full h-2">
                                                        <div
                                                            className={`${roleColors[item._id] || 'bg-gray-600'} h-2 rounded-full transition-all`}
                                                            style={{ width: `${percentage}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <p className="text-gray-500">No data available</p>
                                )}
                            </div>
                        </div>

                        {/* Recent Events */}
                        <div className="bg-white rounded-lg shadow-md p-6">
                            <h3 className="text-xl font-bold mb-4">Recent Activity</h3>
                            {stats.recentEvents.length > 0 ? (
                                <div className="overflow-x-auto">
                                    <table className="min-w-full divide-y divide-gray-200">
                                        <thead className="bg-gray-50">
                                            <tr>
                                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                                    Time
                                                </th>
                                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                                    User
                                                </th>
                                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                                    Action
                                                </th>
                                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                                    Status
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="bg-white divide-y divide-gray-200">
                                            {stats.recentEvents.map((event) => (
                                                <tr key={event._id} className="hover:bg-gray-50">
                                                    <td className="px-4 py-3 text-sm whitespace-nowrap">
                                                        {formatDate(event.createdAt)}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm">
                                                        {event.userId ? (
                                                            <div>
                                                                <div className="font-medium">
                                                                    {event.userId.firstName} {event.userId.fatherName}
                                                                </div>
                                                                <div className="text-xs text-gray-500">
                                                                    {event.userId.role}
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <span className="text-gray-400">System</span>
                                                        )}
                                                    </td>
                                                    <td className={`px-4 py-3 text-sm font-medium ${getActionColor(event.action)}`}>
                                                        {event.action.replace(/_/g, ' ')}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm">
                                                        <span className={`px-2 py-1 text-xs rounded-full ${
                                                            event.status === 'SUCCESS'
                                                                ? 'bg-green-100 text-green-800'
                                                                : 'bg-red-100 text-red-800'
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
                                <p className="text-gray-500">No recent events</p>
                            )}
                        </div>
                    </>
                ) : null}
            </div>
        </Layout>
    );
};

export default AdminAuditStats;