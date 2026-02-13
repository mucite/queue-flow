import { useState } from 'react';
import axiosInstance from '../../../api/axios';
import AdminPayouts from '../../../components/admin/AdminPayouts';

interface PayoutPreviewItem {
    serviceId: string;
    providerName: string;
    serviceName: string;
    subCity: string;
    woreda: string;
    payoutMethod?: 'BANK' | 'MOBILE';
    payoutAccountName?: string;
    payoutAccountNumber?: string;
    payoutMobileName?: string;
    payoutMobilePhone?: string;
    amount: number;
    appointmentCount: number;
}

interface PayoutLineItem {
    _id: string;
    appointmentDate: string;
    queueNumber?: number;
    providerShare: number;
    platformShare: number;
    penaltyType?: 'NO_SHOW' | 'LATE_CANCEL';
    status: string;
    serviceId?: { name?: string; providerName?: string; subCity?: string; woreda?: string };
}

export default function AdminPayoutsPage() {
    const [period, setPeriod] = useState('');
    const [payouts, setPayouts] = useState<PayoutPreviewItem[]>([]);
    const [payoutItems, setPayoutItems] = useState<PayoutLineItem[]>([]);
    const [payoutItemsServiceId, setPayoutItemsServiceId] = useState('');

    const loadPayouts = async () => {
        if (!period) return;
        const res = await axiosInstance.get(`/payouts/preview?period=${period}`);
        setPayouts(Array.isArray(res.data) ? res.data : []);
    };

    const markPayoutPaid = async (serviceId: string) => {
        if (!period) return;
        await axiosInstance.post(`/payouts/${serviceId}/mark-paid`, { period });
        await loadPayouts();
    };

    const loadPayoutItems = async (serviceId: string) => {
        if (!period) return;
        const res = await axiosInstance.get(`/payouts/${serviceId}/items?period=${period}`);
        setPayoutItems(Array.isArray(res.data) ? res.data : []);
        setPayoutItemsServiceId(serviceId);
    };

    return (
        <AdminPayouts
            period={period}
            payouts={payouts}
            payoutItems={payoutItems}
            payoutItemsServiceId={payoutItemsServiceId}
            onPeriodChange={setPeriod}
            onLoadPayouts={loadPayouts}
            onMarkPaid={markPayoutPaid}
            onViewItems={loadPayoutItems}
        />
    );
}
