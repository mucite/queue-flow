import { useState, useEffect } from 'react';
import axiosInstance from '../api/axios';
import { useTranslation } from 'react-i18next';

interface AuditLogEntry {
    _id: string;
    userId?: {
        _id: string;
        firstName: string;
        fatherName: string;
        phone: string;
        role: string;
    };
    userRole?: string;
    action: string;
    resource?: string;
    resourceId?: string;
    details?: Record<string, any>;
    ip?: string;
    status: 'SUCCESS' | 'FAILED';
    errorMessage?: string;
    createdAt: string;
}

interface AuditLogProps {
    endpoint: string;
    title?: string;
    showUser?: boolean;
    filters?: {
        action?: string;
        userRole?: string;
        status?: string;
    };
}

const AuditLog = ({ endpoint, title, showUser = true, filters: initialFilters }: AuditLogProps) => {
    const { t } = useTranslation();
    const [logs, setLogs] = useState<AuditLogEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [limit] = useState(50);

    const [filters, setFilters] = useState({
        action: initialFilters?.action || '',
        userRole: initialFilters?.userRole || '',
        status: initialFilters?.status || ''
    });

    const [expandedRow, setExpandedRow] = useState<string | null>(null);

    useEffect(() => {
        fetchLogs();
    }, [page, filters]);

    const fetchLogs = async () => {
        try {
            setLoading(true);
            setError('');
            const params = new URLSearchParams({
                page: page.toString(),
                limit: limit.toString(),
                ...(filters.action && { action: filters.action }),
                ...(filters.userRole && { userRole: filters.userRole }),
                ...(filters.status && { status: filters.status })
            });

            const response = await axiosInstance.get(`${endpoint}?${params}`);
            setLogs(response.data.items || []);
            setTotal(response.data.total || 0);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to load audit logs');
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleString(undefined, {
            year: 'numeric',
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
        if (action.includes('LOGIN')) return 'text-purple-600';
        return 'text-gray-600';
    };

    const getStatusBadge = (status: string) => {
        const colors = {
            SUCCESS: 'bg-green-100 text-green-800',
            FAILED: 'bg-red-100 text-red-800'
        };
        return (
            <span className={`px-2 py-1 text-xs rounded-full ${colors[status as keyof typeof colors]}`}>
                {status}
            </span>
        );
    };

    const toggleDetails = (id: string) => {
        setExpandedRow(expandedRow === id ? null : id);
    };

    const totalPages = Math.ceil(total / limit);

    return (
        <div className="bg-white rounded-lg shadow-md p-6">
            {title && <h2 className="text-2xl font-bold mb-6">{title}</h2>}

            {/* Filters */}
            <div className="mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <label className="block text-sm font-medium mb-2">Filter by Action</label>
                    <select
                        value={filters.action}
                        onChange={(e) => setFilters({ ...filters, action: e.target.value })}
                        className="w-full p-2 border rounded"
                    >
                        <option value="">All Actions</option>
                        <option value="LOGIN">Login</option>
                        <option value="LOGOUT">Logout</option>
                        <option value="REGISTER">Register</option>
                        <option value="SERVICE_CREATE">Service Create</option>
                        <option value="SERVICE_UPDATE">Service Update</option>
                        <option value="SERVICE_DELETE">Service Delete</option>
                        <option value="APPOINTMENT_CREATE">Appointment Create</option>
                        <option value="APPOINTMENT_CANCEL">Appointment Cancel</option>
                        <option value="APPOINTMENT_COMPLETE">Appointment Complete</option>
                        <option value="STAFF_CREATE">Staff Create</option>
                        <option value="STAFF_UPDATE">Staff Update</option>
                        <option value="STAFF_DELETE">Staff Delete</option>
                    </select>
                </div>

                {showUser && (
                    <div>
                        <label className="block text-sm font-medium mb-2">Filter by Role</label>
                        <select
                            value={filters.userRole}
                            onChange={(e) => setFilters({ ...filters, userRole: e.target.value })}
                            className="w-full p-2 border rounded"
                        >
                            <option value="">All Roles</option>
                            <option value="CUSTOMER">Customer</option>
                            <option value="STAFF">Staff</option>
                            <option value="PROVIDER">Provider</option>
                            <option value="ADMIN">Admin</option>
                        </select>
                    </div>
                )}

                <div>
                    <label className="block text-sm font-medium mb-2">Filter by Status</label>
                    <select
                        value={filters.status}
                        onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                        className="w-full p-2 border rounded"
                    >
                        <option value="">All Status</option>
                        <option value="SUCCESS">Success</option>
                        <option value="FAILED">Failed</option>
                    </select>
                </div>
            </div>

            {error && (
                <div className="mb-4 p-4 bg-red-100 text-red-700 rounded">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="text-center py-8">Loading...</div>
            ) : logs.length === 0 ? (
                <div className="text-center py-8 text-gray-500">No audit logs found</div>
            ) : (
                <>
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        Date & Time
                                    </th>
                                    {showUser && (
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                            User
                                        </th>
                                    )}
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        Action
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        Resource
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        Status
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        IP Address
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        Details
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {logs.map((log) => (
                                    <>
                                        <tr key={log._id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                                                {formatDate(log.createdAt)}
                                            </td>
                                            {showUser && (
                                                <td className="px-6 py-4 whitespace-nowrap text-sm">
                                                    {log.userId ? (
                                                        <div>
                                                            <div className="font-medium">
                                                                {log.userId.firstName} {log.userId.fatherName}
                                                            </div>
                                                            <div className="text-gray-500 text-xs">
                                                                {log.userId.phone}
                                                            </div>
                                                            <div className="text-gray-400 text-xs">
                                                                {log.userId.role}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span className="text-gray-400">System</span>
                                                    )}
                                                </td>
                                            )}
                                            <td className={`px-6 py-4 whitespace-nowrap text-sm font-medium ${getActionColor(log.action)}`}>
                                                {log.action.replace(/_/g, ' ')}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {log.resource || '-'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                                                {getStatusBadge(log.status)}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {log.ip || '-'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                                                {(log.details || log.errorMessage) && (
                                                    <button
                                                        onClick={() => toggleDetails(log._id)}
                                                        className="text-blue-600 hover:text-blue-800"
                                                    >
                                                        {expandedRow === log._id ? 'Hide' : 'View'}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                        {expandedRow === log._id && (
                                            <tr>
                                                <td colSpan={showUser ? 7 : 6} className="px-6 py-4 bg-gray-50">
                                                    <div className="text-sm">
                                                        <h4 className="font-medium mb-2">Details:</h4>
                                                        {log.errorMessage && (
                                                            <div className="mb-2 text-red-600">
                                                                <strong>Error:</strong> {log.errorMessage}
                                                            </div>
                                                        )}
                                                        {log.details && (
                                                            <pre className="bg-white p-3 rounded border overflow-auto max-h-48">
                                                                {JSON.stringify(log.details, null, 2)}
                                                            </pre>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="mt-6 flex items-center justify-between">
                            <div className="text-sm text-gray-700">
                                Showing {(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total} logs
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setPage(p => Math.max(1, p - 1))}
                                    disabled={page === 1}
                                    className="px-4 py-2 border rounded bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    Previous
                                </button>
                                <span className="px-4 py-2">
                                    Page {page} of {totalPages}
                                </span>
                                <button
                                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                    disabled={page === totalPages}
                                    className="px-4 py-2 border rounded bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default AuditLog;