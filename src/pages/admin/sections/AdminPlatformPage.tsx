import { useState } from 'react';
import axiosInstance from '../../../api/axios';
import AdminPlatform from '../../../components/admin/AdminPlatform';
import { getTodayEthiopian, ethiopianToGregorian, getDaysInEthiopianMonth } from '../../../utils/ethiopian';

interface PlatformEarnings {
    bookingFees: number;
    noShowPlatform: number;
    total: number;
    count?: number;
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

export default function AdminPlatformPage() {
    const today = getTodayEthiopian();
    const [ethYear, setEthYear] = useState(today.year);
    const [ethMonth, setEthMonth] = useState(today.month);
    const [platformEarnings, setPlatformEarnings] = useState<PlatformEarnings | null>(null);

    const { startDate, endDate, label } = ethMonthToDateRange(ethYear, ethMonth);

    const loadPlatformEarnings = async () => {
        const res = await axiosInstance.get(`/platform/earnings?startDate=${startDate}&endDate=${endDate}`);
        setPlatformEarnings(res.data);
    };

    const markPlatformWithdrawn = async () => {
        await axiosInstance.post('/platform/withdraw', { startDate, endDate, label });
        await loadPlatformEarnings();
    };

    return (
        <AdminPlatform
            ethYear={ethYear}
            ethMonth={ethMonth}
            platformEarnings={platformEarnings}
            onYearChange={setEthYear}
            onMonthChange={setEthMonth}
            onLoadEarnings={loadPlatformEarnings}
            onMarkWithdrawn={markPlatformWithdrawn}
        />
    );
}
