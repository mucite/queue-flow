import { useState, useCallback, useEffect } from 'react';
import { TextAreaField } from '../../../components/ui/Field';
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
    }, [t]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; the loader's synchronous error reset is shared with the reload after approve/decline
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
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white border border-line rounded-lg max-w-md w-full p-6 shadow-xs">
                        <h3 className="text-lg font-semibold text-ink mb-4">
                            {t('adminDashboard.declineServiceTitle', 'Decline Provider Service')}
                        </h3>
                        {/* The reason reaches the provider, so it is labelled as
                            what it is rather than left as a bare box under a
                            sentence of instructions. */}
                        <TextAreaField
                            className="mb-4"
                            label={t('adminDashboard.declineReasonLabel', 'Reason for declining')}
                            hint={t('adminDashboard.declineServiceMessage', 'Please provide a reason for declining.')}
                            placeholder={t('adminDashboard.declineReasonPlaceholder', 'e.g., Business license does not match')}
                            value={declineReason}
                            onChange={(e) => setDeclineReason(e.target.value)}
                            rows={4}
                            required
                        />
                        <div className="flex gap-3">
                            <button
                                onClick={declineService}
                                disabled={!declineReason.trim()}
                                className="flex-1 inline-flex items-center justify-center rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-5 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                {t('adminDashboard.confirmDecline', 'Confirm Decline')}
                            </button>
                            <button
                                onClick={() => {
                                    setDeclineServiceId(null);
                                    setDeclineReason('');
                                }}
                                className="flex-1 inline-flex items-center justify-center rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-5 py-2.5 transition-colors"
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
