import { useState, useEffect } from 'react';
import axiosInstance from '../../../api/axios';
import AdminOverview from '../../../components/admin/AdminOverview';

interface StatsTotals {
    total: number;
    completed: number;
    pending: number;
    cancelled: number;
    missed: number;
}

interface Service {
    _id: string;
    name: string;
    providerName?: string;
    subCity?: string;
    subcity?: string;
    woreda?: string;
}

interface ProviderStats {
    serviceId: string;
    serviceName: string;
    providerName: string;
    subCity: string;
    woreda: string;
    total: number;
    completed: number;
    pending: number;
    cancelled: number;
    missed: number;
}

export default function AdminOverviewPage() {
    const [stats, setStats] = useState<StatsTotals>({ total: 0, completed: 0, pending: 0, cancelled: 0, missed: 0 });
    const [services, setServices] = useState<Service[]>([]);
    const [perProvider, setPerProvider] = useState<ProviderStats[]>([]);
    const [filterSubcity, setFilterSubcity] = useState('');
    const [filterWoreda, setFilterWoreda] = useState('');
    const [filterServiceId, setFilterServiceId] = useState('');
    const [statsView, setStatsView] = useState<'ALL' | 'TOTAL' | 'COMPLETED' | 'PENDING' | 'CANCELLED' | 'MISSED'>('ALL');

    useEffect(() => {
        loadServices();
        loadStats();
    }, [filterSubcity, filterWoreda, filterServiceId]);

    const loadServices = async () => {
        try {
            const res = await axiosInstance.get('/services?status=ACTIVE');
            setServices(res.data);
        } catch (error) {
            console.error('Failed to load services:', error);
        }
    };

    const loadStats = async () => {
        try {
            const params = new URLSearchParams();
            if (filterSubcity) params.append('subCity', filterSubcity);
            if (filterWoreda) params.append('woreda', filterWoreda);
            if (filterServiceId) params.append('serviceId', filterServiceId);

            const res = await axiosInstance.get(`/admin/stats?${params.toString()}`);
            setStats(res.data.totals);
            setPerProvider(res.data.perProvider || []);
        } catch (error) {
            console.error('Failed to load stats:', error);
        }
    };

    return (
        <AdminOverview
            stats={stats}
            services={services}
            perProvider={perProvider}
            filterSubcity={filterSubcity}
            filterWoreda={filterWoreda}
            filterServiceId={filterServiceId}
            statsView={statsView}
            onFilterSubcityChange={setFilterSubcity}
            onFilterWoredaChange={setFilterWoreda}
            onFilterServiceIdChange={setFilterServiceId}
            onStatsViewChange={setStatsView}
        />
    );
}
