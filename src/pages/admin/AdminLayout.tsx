import { Link, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Building2, ChartBar, ClipboardList, ConciergeBell, CreditCard, Lock, Users } from 'lucide-react';
import Layout from '../../components/layout/Layout';

/**
 * AdminLayout - Shell component for admin dashboard with navigation tabs
 * Each section is now a separate route for better code splitting
 */
export default function AdminLayout() {
    const { t } = useTranslation();
    const location = useLocation();

    const getActiveSection = () => {
        const path = location.pathname;
        if (path.includes('/admin/providers')) return 'PROVIDERS';
        if (path.includes('/admin/services')) return 'SERVICES';
        if (path.includes('/admin/subscriptions')) return 'SUBSCRIPTIONS';
        if (path.includes('/admin/users')) return 'USERS';
        if (path.includes('/admin/security')) return 'SECURITY';
        if (path.includes('/admin/audit')) return 'AUDIT';
        return 'OVERVIEW';
    };

    const activeSection = getActiveSection();

    const navItems = [
        { key: 'OVERVIEW', path: '/admin', label: t('adminDashboard.menu.overview'), icon: ChartBar },
        { key: 'PROVIDERS', path: '/admin/providers', label: t('adminDashboard.menu.providers'), icon: Building2 },
        { key: 'SERVICES', path: '/admin/services', label: t('adminDashboard.menu.services'), icon: ConciergeBell },
        { key: 'SUBSCRIPTIONS', path: '/admin/subscriptions', label: t('adminDashboard.menu.subscriptions'), icon: CreditCard },
        { key: 'USERS', path: '/admin/users', label: t('adminDashboard.menu.users'), icon: Users },
        { key: 'SECURITY', path: '/admin/security', label: t('adminDashboard.menu.security'), icon: Lock },
        { key: 'AUDIT', path: '/admin/audit', label: t('adminDashboard.menu.audit'), icon: ClipboardList }
    ];

    return (
        <Layout>
            <div className="max-w-7xl mx-auto mt-6 space-y-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <h2 className="text-2xl font-bold">{t('adminDashboard.title')}</h2>
                </div>

                {/* Navigation Tabs */}
                <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
                    {navItems.map(item => (
                        <Link
                            key={item.key}
                            to={item.path}
                            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                                activeSection === item.key
                                    ? 'bg-blue-600 text-white shadow-md'
                                    : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
                            }`}
                        >
                            <item.icon className="w-4 h-4 mr-1.5 inline-block -mt-0.5" aria-hidden="true" />
                            {item.label}
                        </Link>
                    ))}
                </div>

                {/* Child routes render here */}
                <Outlet />
            </div>
        </Layout>
    );
}
