import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import { useTranslation } from 'react-i18next';
import Select from '../ui/Select';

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
    details?: Record<string, never>;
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

    const fetchLogs = useCallback(async () => {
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
        } catch (err) {
            setError((axios.isAxiosError(err) && err.response?.data?.message) || t('auditLog.loadError', { defaultValue: 'Failed to load audit logs' }));
        } finally {
            setLoading(false);
        }
    }, [endpoint, page, limit, filters, t]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- refetch on page/filter change must reset the spinner and error; the page buttons can set an unchanged page, so this can't move into their handlers
        fetchLogs();
    }, [fetchLogs]);

    const formatDate = (dateString: string | undefined | null, id?: string) => {
        if (dateString) {
            const date = new Date(dateString);
            if (!isNaN(date.getTime())) {
                return date.toLocaleString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                });
            }
        }
        // Fallback: extract timestamp from MongoDB ObjectId
        if (id && id.length >= 8) {
            const date = new Date(parseInt(id.substring(0, 8), 16) * 1000);
            if (!isNaN(date.getTime())) {
                return date.toLocaleString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                });
            }
        }
        return ', ';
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
                    <label className="block text-sm font-medium mb-2 text-gray-700">{t('auditLog.filterByAction')}</label>
                    <Select
                        value={filters.action}
                        onChange={(value) => setFilters({ ...filters, action: value })}
                        options={[
                            { value: '', label: t('auditLog.allActions') },
                            { value: 'LOGIN', label: t('auditLog.actions.login') },
                            { value: 'LOGOUT', label: t('auditLog.actions.logout') },
                            { value: 'REGISTER', label: t('auditLog.actions.register') },
                            { value: 'SERVICE_CREATE', label: t('auditLog.actions.serviceCreate') },
                            { value: 'SERVICE_UPDATE', label: t('auditLog.actions.serviceUpdate') },
                            { value: 'SERVICE_DELETE', label: t('auditLog.actions.serviceDelete') },
                            { value: 'APPOINTMENT_CREATE', label: t('auditLog.actions.appointmentCreate') },
                            { value: 'APPOINTMENT_CANCEL', label: t('auditLog.actions.appointmentCancel') },
                            { value: 'APPOINTMENT_COMPLETE', label: t('auditLog.actions.appointmentComplete') },
                            { value: 'STAFF_CREATE', label: t('auditLog.actions.staffCreate') },
                            { value: 'STAFF_UPDATE', label: t('auditLog.actions.staffUpdate') },
                            { value: 'STAFF_DELETE', label: t('auditLog.actions.staffDelete') }
                        ]}
                        placeholder={t('auditLog.allActions')}
                    />
                </div>

                {showUser && (
                    <div>
                        <label className="block text-sm font-medium mb-2 text-gray-700">{t('auditLog.filterByRole')}</label>
                        <Select
                            value={filters.userRole}
                            onChange={(value) => setFilters({ ...filters, userRole: value })}
                            options={[
                                { value: '', label: t('auditLog.allRoles') },
                                { value: 'CUSTOMER', label: t('auditLog.roles.customer') },
                                { value: 'STAFF', label: t('auditLog.roles.staff') },
                                { value: 'PROVIDER', label: t('auditLog.roles.provider') },
                                { value: 'ADMIN', label: t('auditLog.roles.admin') }
                            ]}
                            placeholder={t('auditLog.allRoles')}
                        />
                    </div>
                )}

                <div>
                    <label className="block text-sm font-medium mb-2 text-gray-700">{t('auditLog.filterByStatus')}</label>
                    <Select
                        value={filters.status}
                        onChange={(value) => setFilters({ ...filters, status: value })}
                        options={[
                            { value: '', label: t('auditLog.allStatus') },
                            { value: 'SUCCESS', label: t('auditLog.statuses.success') },
                            { value: 'FAILED', label: t('auditLog.statuses.failed') }
                        ]}
                        placeholder={t('auditLog.allStatus')}
                    />
                </div>
            </div>

            {error && (
                <div className="mb-4 p-4 bg-red-100 text-red-700 rounded-sm">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="text-center py-8">{t('auditLog.loading')}</div>
            ) : logs.length === 0 ? (
                <div className="text-center py-8 text-gray-500">{t('auditLog.noLogs')}</div>
            ) : (
                <>
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        {t('auditLog.headers.dateTime')}
                                    </th>
                                    {showUser && (
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                            {t('auditLog.headers.user')}
                                        </th>
                                    )}
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        {t('auditLog.headers.action')}
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        {t('auditLog.headers.resource')}
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        {t('auditLog.headers.status')}
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        {t('auditLog.headers.ip')}
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        {t('auditLog.headers.details')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {logs.map((log) => (
                                    <React.Fragment key={log._id}>
                                        <tr className="hover:bg-gray-50">
                                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                                                {formatDate(log.createdAt, log._id)}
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
                                                        <span className="text-gray-400">{t('auditLog.system')}</span>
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
                                                        {expandedRow === log._id ? t('auditLog.hide') : t('auditLog.view')}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                        {expandedRow === log._id && (
                                            <tr>
                                                <td colSpan={showUser ? 7 : 6} className="px-6 py-4 bg-gray-50">
                                                    <div className="text-sm">
                                                        <h4 className="font-medium mb-2">{t('auditLog.detailsLabel')}</h4>
                                                        {log.errorMessage && (
                                                            <div className="mb-2 text-red-600">
                                                                <strong>{t('auditLog.error')}</strong> {log.errorMessage}
                                                            </div>
                                                        )}
                                                        {log.details && (
                                                            <pre className="bg-white p-3 rounded-sm border overflow-auto max-h-48">
                                                                {JSON.stringify(log.details, null, 2)}
                                                            </pre>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="mt-6 flex items-center justify-between">
                            <div className="text-sm text-gray-700">
                                {t('auditLog.pagination.showing', { from: (page - 1) * limit + 1, to: Math.min(page * limit, total), total })}
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setPage(p => Math.max(1, p - 1))}
                                    disabled={page === 1}
                                    className="px-4 py-2 border rounded-sm bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {t('auditLog.pagination.previous')}
                                </button>
                                <span className="px-4 py-2">
                                    {t('auditLog.pagination.page', { page, total: totalPages })}
                                </span>
                                <button
                                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                    disabled={page === totalPages}
                                    className="px-4 py-2 border rounded-sm bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {t('auditLog.pagination.next')}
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