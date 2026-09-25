import { useState, useCallback, useEffect } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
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
    const { t } = useTranslation();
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
        } catch {
            setError('Failed to load services');
        } finally {
            setServiceLoading(false);
        }
    }, [serviceSearch, servicePage]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- refetch when search/page change; the loader's synchronous loading/error reset is shared with the reload after freezing
        loadServices();
    }, [loadServices]);

    const toggleServiceFreeze = async (serviceId: string, currentStatus: string) => {
        // Frozen is the DECLINED status — 'FROZEN' is not one of the values the
        // schema allows, so this comparison was always false and every click
        // sent freeze: true. Unfreezing could never have worked.
        const isFrozen = currentStatus === 'DECLINED';
        try {
            await axiosInstance.patch(`/services/${serviceId}/freeze`, { freeze: !isFrozen });
            setSuccess(isFrozen ? 'Service unfrozen successfully' : 'Service frozen successfully');
            await loadServices();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : t('adminDashboard.errors.updateService');
            setError(message);
        }
    };

    const deleteService = async (serviceId: string, serviceName: string) => {
        if (!window.confirm(`Delete "${serviceName}"? It will stop appearing anywhere. Existing appointment history is kept.`)) {
            return;
        }
        try {
            await axiosInstance.delete(`/services/${serviceId}`);
            setSuccess('Service deleted');
            await loadServices();
        } catch (err: unknown) {
            // 409 means the queue is not empty — surface the API's explanation
            // rather than a generic failure, since it tells the admin what to do.
            const message = axios.isAxiosError(err)
                ? err.response?.data?.message || 'Failed to delete service'
                : 'Failed to delete service';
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
            onDelete={deleteService}
        />
    );
}
