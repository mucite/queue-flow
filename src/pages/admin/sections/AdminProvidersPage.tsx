import { useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import axiosInstance from '../../../api/axios';
import AdminProviders from '../../../components/admin/AdminProviders';

interface Service {
    _id: string;
    name: string;
    providerName?: string;
    subCity?: string;
    subcity?: string;
    woreda?: string;
    status?: 'PENDING' | 'ACTIVE' | 'DECLINED';
    providerUserId?: { firstName: string; fatherName: string; phone: string; businessName?: string; licenseNumber?: string };
}

export default function AdminProvidersPage() {
    const { t } = useTranslation();
    const [pendingServices, setPendingServices] = useState<Service[]>([]);
    const [error, setError] = useState('');
    const [declineServiceId, setDeclineServiceId] = useState<string | null>(null);
    const [declineReason, setDeclineReason] = useState('');

    const loadPendingServices = useCallback(async () => {
        try {
            setError('');
            const res = await axiosInstance.get('/users/providers/requests');
            const data = Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.items) ? res.data.items : []);
            setPendingServices(data);
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : t('adminDashboard.errors.loadProviderRequests');
            setError(message);
        }
    }, []);

    useEffect(() => {
        loadPendingServices();
    }, [loadPendingServices]);

    const approveService = async (serviceId: string) => {
        try {
            await axiosInstance.patch(`/users/providers/services/${serviceId}/approve`);
            await loadPendingServices();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : t('adminDashboard.errors.approveService');
            setError(message);
        }
    };

    const declineService = async () => {
        if (!declineServiceId || !declineReason.trim()) return;

        try {
            await axiosInstance.patch(`/users/providers/services/${declineServiceId}/decline`, { reason: declineReason });
            setDeclineServiceId(null);
            setDeclineReason('');
            await loadPendingServices();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : t('adminDashboard.errors.declineService');
            setError(message);
        }
    };

    return (
        <>
            <AdminProviders
                pendingServices={pendingServices}
                error={error}
                onRefresh={loadPendingServices}
                onApprove={approveService}
                onDecline={setDeclineServiceId}
            />

            {/* Decline Modal */}
            {declineServiceId && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
                        <h3 className="text-lg font-bold text-gray-900 mb-4">
                            {t('adminDashboard.declineServiceTitle', 'Decline Provider Service')}
                        </h3>
                        <p className="text-sm text-gray-600 mb-4">
                            {t('adminDashboard.declineServiceMessage', 'Please provide a reason for declining.')}
                        </p>
                        <textarea
                            className="w-full border border-gray-300 rounded-lg p-3 text-sm mb-4 min-h-[120px] focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none"
                            placeholder={t('adminDashboard.declineReasonPlaceholder', 'e.g., Business license does not match')}
                            value={declineReason}
                            onChange={(e) => setDeclineReason(e.target.value)}
                        />
                        <div className="flex gap-3">
                            <button
                                onClick={declineService}
                                disabled={!declineReason.trim()}
                                className="flex-1 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white py-2 rounded-lg text-sm font-semibold"
                            >
                                {t('adminDashboard.confirmDecline', 'Confirm Decline')}
                            </button>
                            <button
                                onClick={() => {
                                    setDeclineServiceId(null);
                                    setDeclineReason('');
                                }}
                                className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 py-2 rounded-lg text-sm font-semibold"
                            >
                                {t('common.cancel', 'Cancel')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
