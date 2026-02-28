import { useState } from 'react';
import axiosInstance from '../../../api/axios';
import AdminPayouts from '../../../components/admin/AdminPayouts';
import { getTodayEthiopian, ethiopianToGregorian, getDaysInEthiopianMonth } from '../../../utils/ethiopian';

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
    penaltyType?: 'NO_SHOW';
    status: string;
    serviceId?: { name?: string; providerName?: string; subCity?: string; woreda?: string };
}

function ethMonthToDateRange(ethYear: number, ethMonth: number): { startDate: string; endDate: string; label: string } {
    const startGreg = ethiopianToGregorian({ year: ethYear, month: ethMonth, day: 1 });
    const lastDay = getDaysInEthiopianMonth(ethYear, ethMonth);
    const endGreg = ethiopianToGregorian({ year: ethYear, month: ethMonth, day: lastDay });
    endGreg.setDate(endGreg.getDate() + 1); // exclusive end
    const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T00:00:00.000Z`;
    return {
        startDate: fmt(startGreg),
        endDate: fmt(endGreg),
        label: `eth-${ethYear}-${String(ethMonth).padStart(2, '0')}`
    };
}

export default function AdminPayoutsPage() {
    const today = getTodayEthiopian();
    const [ethYear, setEthYear] = useState(today.year);
    const [ethMonth, setEthMonth] = useState(today.month);
    const [payouts, setPayouts] = useState<PayoutPreviewItem[]>([]);
    const [payoutItems, setPayoutItems] = useState<PayoutLineItem[]>([]);
    const [payoutItemsServiceId, setPayoutItemsServiceId] = useState('');

    const { startDate, endDate, label } = ethMonthToDateRange(ethYear, ethMonth);

    const loadPayouts = async () => {
        const res = await axiosInstance.get(`/payouts/preview?startDate=${startDate}&endDate=${endDate}`);
        const data = res.data;
        setPayouts(Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : []);
    };

    const markPayoutPaid = async (serviceId: string) => {
        await axiosInstance.post('/payouts/mark-paid', { startDate, endDate, label, serviceId });
        await loadPayouts();
    };

    const loadPayoutItems = async (serviceId: string) => {
        if (!serviceId) { setPayoutItemsServiceId(''); return; }
        const res = await axiosInstance.get(`/payouts/line-items?serviceId=${serviceId}&startDate=${startDate}&endDate=${endDate}`);
        const data = res.data;
        setPayoutItems(Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : []);
        setPayoutItemsServiceId(serviceId);
    };

    return (
        <AdminPayouts
            ethYear={ethYear}
            ethMonth={ethMonth}
            startDate={startDate}
            endDate={endDate}
            payouts={payouts}
            payoutItems={payoutItems}
            payoutItemsServiceId={payoutItemsServiceId}
            onYearChange={setEthYear}
            onMonthChange={setEthMonth}
            onLoadPayouts={loadPayouts}
            onMarkPaid={markPayoutPaid}
            onViewItems={loadPayoutItems}
        />
    );
}
