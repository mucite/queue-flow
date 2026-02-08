import { Link, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Layout from '../../components/layout/Layout';

/**
 * AdminLayout - Shell component for admin dashboard with navigation tabs
 * Each section is now a separate route for better code splitting
 */
export default function AdminLayout() {
    const { t } = useTranslation();
    const location = useLocation();

    // Determine active section based on current route
    const getActiveSection = () => {
        const path = location.pathname;
        if (path.includes('/admin/providers')) return 'PROVIDERS';
        if (path.includes('/admin/services')) return 'SERVICES';
        if (path.includes('/admin/payouts')) return 'PAYOUTS';
        if (path.includes('/admin/subscriptions')) return 'SUBSCRIPTIONS';
        if (path.includes('/admin/platform')) return 'PLATFORM';
        if (path.includes('/admin/money')) return 'MONEY';
        if (path.includes('/admin/tax-reports')) return 'TAX_REPORTS';
        if (path.includes('/admin/disputes')) return 'DISPUTES';
        if (path.includes('/admin/users')) return 'USERS';
        if (path.includes('/admin/security')) return 'SECURITY';
        if (path.includes('/admin/audit')) return 'AUDIT';
        return 'OVERVIEW';
    };

    const activeSection = getActiveSection();

    const navItems = [
        { key: 'OVERVIEW', path: '/admin', label: t('adminDashboard.menu.overview'), icon: '📊' },
        { key: 'PROVIDERS', path: '/admin/providers', label: t('adminDashboard.menu.providers'), icon: '🏢' },
        { key: 'SERVICES', path: '/admin/services', label: 'Services', icon: '🛎️' },
        { key: 'PAYOUTS', path: '/admin/payouts', label: t('adminDashboard.menu.payouts'), icon: '💰' },
        { key: 'SUBSCRIPTIONS', path: '/admin/subscriptions', label: t('adminDashboard.menu.subscriptions'), icon: '💳' },
        { key: 'PLATFORM', path: '/admin/platform', label: t('adminDashboard.menu.platform'), icon: '📈' },
        { key: 'MONEY', path: '/admin/money', label: 'Money Monitor', icon: '💵' },
        { key: 'TAX_REPORTS', path: '/admin/tax-reports', label: t('adminDashboard.menu.taxReports') || 'Tax Reports', icon: '🧾' },
        { key: 'DISPUTES', path: '/admin/disputes', label: 'Disputes', icon: '⚖️' },
        { key: 'USERS', path: '/admin/users', label: t('adminDashboard.menu.users'), icon: '👥' },
        { key: 'SECURITY', path: '/admin/security', label: t('adminDashboard.menu.security'), icon: '🔒' },
        { key: 'AUDIT', path: '/admin/audit', label: 'Audit', icon: '📋' }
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
                            <span className="mr-1.5">{item.icon}</span>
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
