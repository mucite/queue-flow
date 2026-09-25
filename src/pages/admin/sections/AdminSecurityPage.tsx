import { useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../../api/axios';
import AdminSecurity from '../../../components/admin/AdminSecurity';

interface SecurityEvent {
    _id: string;
    type: string;
    eventType: string;
    userRole?: string;
    action: string;
    success: boolean;
    userId?: { firstName: string; fatherName: string; phone: string };
    ip?: string;
    userAgent?: string;
    createdAt: string;
}

export default function AdminSecurityPage() {
    const { i18n } = useTranslation();
    const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
    const [securityEventTypeFilter, setSecurityEventTypeFilter] = useState('');
    const [securityEventRoleFilter, setSecurityEventRoleFilter] = useState('');

    const loadSecurityEvents = useCallback(async () => {
        try {
            const res = await axiosInstance.get('/users/security-events?limit=50');
            const data = Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.events) ? res.data.events : []);
            setSecurityEvents(data);
        } catch (err) {
            console.error('Failed to load security events:', err);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; the loader only sets state after its request resolves, and is shared with the refresh button
        loadSecurityEvents();
    }, [loadSecurityEvents]);

    return (
        <AdminSecurity
            securityEvents={securityEvents}
            securityEventTypeFilter={securityEventTypeFilter}
            securityEventRoleFilter={securityEventRoleFilter}
            language={i18n.language as 'en' | 'am'}
            onTypeFilterChange={setSecurityEventTypeFilter}
            onRoleFilterChange={setSecurityEventRoleFilter}
            onRefresh={loadSecurityEvents}
        />
    );
}
