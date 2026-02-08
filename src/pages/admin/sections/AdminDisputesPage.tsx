import { useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import axiosInstance from '../../../api/axios';
import AdminDisputes from '../../../components/admin/AdminDisputes';
import { type BackendDateResponse } from '../../../utils/dateResponse';

interface Dispute {
    _id: string;
    appointmentId: {
        _id: string;
        queueNumber: number;
        appointmentDate: string | BackendDateResponse;
        serviceId?: {
            name: string;
            providerName?: string;
        };
    };
    userId: {
        firstName: string;
        fatherName: string;
        grandfatherName: string;
        phone: string;
        email?: string;
    };
    type: 'NOT_SERVED' | 'TECHNICAL_ISSUE' | 'OTHER';
    reason: string;
    status: 'PENDING' | 'APPROVED_REFUND' | 'REJECTED';
    statusFormatted?: string;
    resolution?: string;
    resolvedBy?: string;
    resolvedAt?: string | BackendDateResponse;
    createdAt: string | BackendDateResponse;
}

export default function AdminDisputesPage() {
    const { i18n } = useTranslation();
    const [disputes, setDisputes] = useState<Dispute[]>([]);
    const [disputeStatusFilter, setDisputeStatusFilter] = useState('');
    const [disputePage, setDisputePage] = useState(1);
    const [disputeTotalPages, setDisputeTotalPages] = useState(1);
    const [disputeTotal, setDisputeTotal] = useState(0);
    const [selectedDispute, setSelectedDispute] = useState<Dispute | null>(null);
    const [resolutionNote, setResolutionNote] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const loadDisputes = useCallback(async () => {
        try {
            const res = await axiosInstance.get('/disputes', {
                params: {
                    status: disputeStatusFilter || undefined,
                    page: disputePage,
                    limit: 10
                }
            });
            const data = res.data;
            if (data && typeof data === 'object' && 'items' in data) {
                setDisputes(data.items || []);
                setDisputeTotal(data.total || 0);
                setDisputeTotalPages(data.totalPages || 1);
            } else {
                setDisputes([]);
            }
        } catch (err) {
            console.error('Failed to load disputes:', err);
            setDisputes([]);
        }
    }, [disputeStatusFilter, disputePage]);

    useEffect(() => {
        loadDisputes();
    }, [loadDisputes]);

    const handleSelectDispute = useCallback((dispute: typeof selectedDispute) => {
        setSelectedDispute(dispute);
        if (!dispute) {
            setError('');
            setSuccess('');
        }
    }, []);

    const resolveWithRefund = async () => {
        if (!selectedDispute || !resolutionNote.trim()) {
            setError('Please provide a resolution note');
            return;
        }

        setError('');
        setSuccess('');

        try {
            await axiosInstance.post(`/disputes/${selectedDispute._id}/refund`, {
                disputeId: selectedDispute._id,
                resolution: resolutionNote
            });

            setSuccess('Dispute resolved with full refund (15br)');
            setSelectedDispute(null);
            setResolutionNote('');
            await loadDisputes();
        } catch (err: unknown) {
            const errorMessage = axios.isAxiosError(err) ? err.response?.data?.message : 'Failed to process refund';
            setError(errorMessage || 'Failed to process refund');
        }
    };

    const rejectDispute = async () => {
        if (!selectedDispute || !resolutionNote.trim()) {
            setError('Please provide a rejection reason');
            return;
        }

        setError('');
        setSuccess('');

        try {
            await axiosInstance.post(`/disputes/${selectedDispute._id}/reject`, {
                disputeId: selectedDispute._id,
                resolution: resolutionNote
            });

            setSuccess('Dispute rejected');
            setSelectedDispute(null);
            setResolutionNote('');
            await loadDisputes();
        } catch (err: unknown) {
            const errorMessage = axios.isAxiosError(err) ? err.response?.data?.message : 'Failed to reject dispute';
            setError(errorMessage || 'Failed to reject dispute');
        }
    };

    return (
        <AdminDisputes
            disputes={disputes}
            disputeStatusFilter={disputeStatusFilter}
            disputePage={disputePage}
            disputeTotalPages={disputeTotalPages}
            disputeTotal={disputeTotal}
            selectedDispute={selectedDispute}
            resolutionNote={resolutionNote}
            error={error}
            success={success}
            language={i18n.language as 'en' | 'am'}
            onStatusFilterChange={setDisputeStatusFilter}
            onPageChange={setDisputePage}
            onRefresh={loadDisputes}
            onSelectDispute={handleSelectDispute}
            onResolutionNoteChange={setResolutionNote}
            onResolveWithRefund={resolveWithRefund}
            onRejectDispute={rejectDispute}
        />
    );
}
