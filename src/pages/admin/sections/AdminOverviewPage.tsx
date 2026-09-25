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
        let isMounted = true;
        const controller = new AbortController();

        const fetchData = async () => {
            try {
                const [servicesRes, statsRes] = await Promise.all([
                    axiosInstance.get('/services?status=ACTIVE', { signal: controller.signal }),
                    axiosInstance.get('/stats/summary', {
                        signal: controller.signal,
                        params: {
                            subCity: filterSubcity,
                            woreda: filterWoreda,
                            serviceId: filterServiceId
                        }
                    })
                ]);

                if (!isMounted) return;

                const sData = Array.isArray(servicesRes.data) ? servicesRes.data : (servicesRes.data?.items || []);
                setServices(sData);

                setStats(statsRes.data.totals || { total: 0, completed: 0, pending: 0, cancelled: 0, missed: 0 });
                setPerProvider(Array.isArray(statsRes.data.perProvider) ? statsRes.data.perProvider : []);

            } catch (error: unknown) {
                if (error instanceof Error && error.name === 'CanceledError') return;
                console.error('Fetch failed:', error);
                if (isMounted) {
                    setServices([]);
                    setStats({ total: 0, completed: 0, pending: 0, cancelled: 0, missed: 0 });
                    setPerProvider([]);
                }
            }
        };

        fetchData();

        return () => {
            isMounted = false;
            controller.abort();
        };
    }, [filterSubcity, filterWoreda, filterServiceId]);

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
