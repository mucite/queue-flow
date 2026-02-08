import { useState, useCallback, useEffect } from 'react';
import axios from 'axios';
import axiosInstance from '../../../api/axios';
import AdminServices from '../../../components/admin/AdminServices';

interface Service {
    _id: string;
    name: string;
    providerName?: string;
    subCity?: string;
    subcity?: string;
    woreda?: string;
    isFrozen?: boolean;
}

export default function AdminServicesPage() {
    const [services, setServices] = useState<Service[]>([]);
    const [serviceSearch, setServiceSearch] = useState('');
    const [servicePage, setServicePage] = useState(1);
    const [serviceTotalPages, setServiceTotalPages] = useState(1);
    const [serviceLoading, setServiceLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const loadServices = useCallback(async () => {
        setServiceLoading(true);
        setError('');
        try {
            const res = await axiosInstance.get('/services', {
                params: {
                    showAll: true,
                    q: serviceSearch || undefined,
                    page: servicePage,
                    limit: 20
                }
            });
            const data = Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.items) ? res.data.items : []);
            setServices(data);

            if (res.data?.total && res.data?.limit) {
                setServiceTotalPages(Math.ceil(res.data.total / res.data.limit));
            }
        } catch (err) {
            setError('Failed to load services');
        } finally {
            setServiceLoading(false);
        }
    }, [serviceSearch, servicePage]);

    useEffect(() => {
        loadServices();
    }, [loadServices]);

    const toggleServiceFreeze = async (serviceId: string, currentStatus: string) => {
        const isFrozen = currentStatus === 'FROZEN';
        try {
            await axiosInstance.patch(`/services/${serviceId}/freeze`, { freeze: !isFrozen });
            setSuccess(isFrozen ? 'Service unfrozen successfully' : 'Service frozen successfully');
            await loadServices();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : 'Failed to update service';
            setError(message);
        }
    };

    return (
        <AdminServices
            services={services}
            serviceSearch={serviceSearch}
            servicePage={servicePage}
            serviceTotalPages={serviceTotalPages}
            serviceLoading={serviceLoading}
            error={error}
            success={success}
            onSearchChange={setServiceSearch}
            onPageChange={setServicePage}
            onLoadServices={loadServices}
            onToggleFreeze={toggleServiceFreeze}
        />
    );
}
