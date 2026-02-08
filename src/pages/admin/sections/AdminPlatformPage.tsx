import { useState } from 'react';
import axiosInstance from '../../../api/axios';
import AdminPlatform from '../../../components/admin/AdminPlatform';

interface PlatformEarnings {
    bookingFees: number;
    noShowPlatform: number;
    total: number;
    count?: number;
}

export default function AdminPlatformPage() {
    const [platformPeriod, setPlatformPeriod] = useState('');
    const [platformEarnings, setPlatformEarnings] = useState<PlatformEarnings | null>(null);

    const loadPlatformEarnings = async () => {
        if (!platformPeriod) return;
        const res = await axiosInstance.get(`/platform/earnings?period=${platformPeriod}`);
        setPlatformEarnings(res.data);
    };

    const markPlatformWithdrawn = async () => {
        if (!platformPeriod) return;
        await axiosInstance.post('/platform/withdraw', { period: platformPeriod });
        await loadPlatformEarnings();
    };

    return (
        <AdminPlatform
            platformPeriod={platformPeriod}
            platformEarnings={platformEarnings}
            onPeriodChange={setPlatformPeriod}
            onLoadEarnings={loadPlatformEarnings}
            onMarkWithdrawn={markPlatformWithdrawn}
        />
    );
}
