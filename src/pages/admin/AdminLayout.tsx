import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, Building2, ChartBar, ClipboardList, ConciergeBell, CreditCard, Lock, Users } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import axiosInstance from '../../api/axios';

interface AttentionCounts {
    pendingApprovals: number;
    endingSoon: number;
    securityEvents: number;
}

// When the admin last opened the Security page; only newer events are counted
const SECURITY_SEEN_KEY = 'admin_security_seen_at';
const readSecuritySeen = () => {
    try { return localStorage.getItem(SECURITY_SEEN_KEY) || ''; } catch { return ''; }
};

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

    // Things waiting on an admin, for the menu badges and the bell. Refreshed on
    // a timer, on every section change and when the tab regains focus, so an
    // approval made on one page clears its badge soon after.
    const [counts, setCounts] = useState<AttentionCounts | null>(null);
    const [bellOpen, setBellOpen] = useState(false);
    const bellRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (activeSection === 'SECURITY') {
            try { localStorage.setItem(SECURITY_SEEN_KEY, new Date().toISOString()); } catch { /* per-visit only */ }
        }
        let cancelled = false;
        const load = () => {
            const since = readSecuritySeen();
            axiosInstance.get<AttentionCounts>('/admin/attention', { params: since ? { securitySince: since } : undefined })
                .then(res => { if (!cancelled) setCounts(res.data); })
                .catch(() => { /* badges are a convenience; the pages still work */ });
        };
        load();
        const timer = window.setInterval(load, 30_000);
        window.addEventListener('focus', load);
        return () => { cancelled = true; window.clearInterval(timer); window.removeEventListener('focus', load); };
    }, [activeSection]);

    // Close the bell menu on an outside click
    useEffect(() => {
        if (!bellOpen) return;
        const onDown = (e: MouseEvent) => {
            if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
        };
        document.addEventListener('mousedown', onDown);
        return () => document.removeEventListener('mousedown', onDown);
    }, [bellOpen]);

    // On the Security page its events are being looked at, so they are not "new"
    const securityCount = activeSection === 'SECURITY' ? 0 : counts?.securityEvents ?? 0;
    const badgeFor: Record<string, number> = {
        PROVIDERS: counts?.pendingApprovals ?? 0,
        SERVICES: counts?.pendingApprovals ?? 0,
        SUBSCRIPTIONS: counts?.endingSoon ?? 0,
        SECURITY: securityCount,
    };
    const bellItems = [
        { key: 'approvals', count: counts?.pendingApprovals ?? 0, path: '/admin/providers', label: t('adminDashboard.attention.pendingApprovals', { count: counts?.pendingApprovals ?? 0, defaultValue: '{{count}} service(s) waiting for approval' }) },
        { key: 'ending', count: counts?.endingSoon ?? 0, path: '/admin/subscriptions', label: t('adminDashboard.attention.endingSoon', { count: counts?.endingSoon ?? 0, defaultValue: '{{count}} plan(s) ending within 7 days' }) },
        { key: 'security', count: securityCount, path: '/admin/security', label: t('adminDashboard.attention.securityEvents', { count: securityCount, defaultValue: '{{count}} new security event(s)' }) },
    ].filter(item => item.count > 0);
    const total = bellItems.reduce((n, item) => n + item.count, 0);
    const badgeText = (n: number) => (n > 99 ? '99+' : String(n));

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
                <div className="flex items-center justify-between gap-4">
                    <h2 className="text-2xl sm:text-3xl text-ink">{t('adminDashboard.title')}</h2>
                    <div className="relative" ref={bellRef}>
                        <button
                            type="button"
                            onClick={() => setBellOpen(open => !open)}
                            aria-expanded={bellOpen}
                            aria-label={t('adminDashboard.attention.bellLabel', { count: total, defaultValue: 'Notifications: {{count}}' })}
                            className="relative p-2.5 rounded-md border border-line bg-white text-body hover:text-ink hover:bg-subtle transition-colors"
                        >
                            <Bell className="w-5 h-5" aria-hidden="true" />
                            {total > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-red-600 text-white text-xs font-semibold flex items-center justify-center">
                                    {badgeText(total)}
                                </span>
                            )}
                        </button>
                        {bellOpen && (
                            <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] bg-white border border-line rounded-lg shadow-xs z-30 py-2">
                                {bellItems.length === 0 ? (
                                    <p className="px-4 py-3 text-sm text-muted">{t('adminDashboard.attention.allClear', 'Nothing needs your attention.')}</p>
                                ) : bellItems.map(item => (
                                    <Link
                                        key={item.key}
                                        to={item.path}
                                        onClick={() => setBellOpen(false)}
                                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm text-body hover:bg-subtle transition-colors"
                                    >
                                        <span>{item.label}</span>
                                        <span className="shrink-0 min-w-6 px-1.5 py-0.5 rounded-full bg-red-50 text-red-700 text-xs font-semibold text-center">{badgeText(item.count)}</span>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Navigation Tabs */}
                <div className="flex gap-6 overflow-x-auto border-b border-line">
                    {navItems.map(item => (
                        <Link
                            key={item.key}
                            to={item.path}
                            className={`shrink-0 inline-flex items-center whitespace-nowrap py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${
                                activeSection === item.key
                                    ? 'border-brand text-ink'
                                    : 'border-transparent text-muted hover:text-ink'
                            }`}
                        >
                            <item.icon className={`w-4 h-4 mr-1.5 ${activeSection === item.key ? 'text-brand' : ''}`} aria-hidden="true" />
                            {item.label}
                            {badgeFor[item.key] > 0 && (
                                <span className={`ml-2 inline-flex min-w-5 h-5 px-1 items-center justify-center rounded-full text-xs font-semibold ${
                                    activeSection === item.key ? 'bg-red-50 text-red-700' : 'bg-red-600 text-white'
                                }`}>
                                    {badgeText(badgeFor[item.key])}
                                </span>
                            )}
                        </Link>
                    ))}
                </div>

                {/* Child routes render here */}
                <Outlet />
            </div>
        </Layout>
    );
}
