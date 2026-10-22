import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useState, useEffect, memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, List, LogOut, LayoutDashboard, ClipboardList, Shield, Menu, X, Crown } from 'lucide-react';
import LanguageSwitcher from '../ui/LanguageSwitcher';
import axiosInstance from '../../api/axios';
import { getDefaultRoute } from '../../utils/auth';

function NavbarMark() {
    return (
        <>
            <div aria-hidden="true" className="w-10 h-10 sm:w-11 sm:h-11 bg-linear-to-br from-emerald-600 to-emerald-500 rounded-xl flex items-center justify-center shadow-xs group-hover:shadow-md transition-shadow">
                <span className="text-white font-bold text-xl sm:text-2xl">ተ</span>
            </div>
            <div className="flex flex-col leading-none text-left">
                <span className="font-bold text-gray-900 text-lg sm:text-xl">Teraye</span>
                <span className="text-[10px] sm:text-[11px] text-emerald-600 font-medium mt-0.5">by Easymaz</span>
            </div>
        </>
    );
}

const Navbar = memo(function Navbar() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [isAuthenticated, setIsAuthenticated] = useState(Boolean(localStorage.getItem('role')));
    const [role, setRole] = useState<string | null>(localStorage.getItem('role'));
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const location = useLocation();

    useEffect(() => {
        const handleAuthChange = () => {
            const nextRole = localStorage.getItem('role');
            setRole(nextRole);
            setIsAuthenticated(Boolean(nextRole));
        };

        window.addEventListener('auth-change', handleAuthChange);
        window.addEventListener('storage', handleAuthChange);

        return () => {
            window.removeEventListener('auth-change', handleAuthChange);
            window.removeEventListener('storage', handleAuthChange);
        };
    }, []);

    // Close mobile menu on route change. Resetting state from an effect is what
    // the rule is warning about, but the trigger here is a route change rather
    // than a prop, and the alternative (resetting in every caller that can
    // navigate) misses back and forward. Same exemption the login page uses.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMobileMenuOpen(false);
    }, [location.pathname]);

    // Prevent body scroll when menu is open
    useEffect(() => {
        if (mobileMenuOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [mobileMenuOpen]);

    const logout = async () => {
        try {
            await axiosInstance.post('/auth/logout');
        } catch {
            // Ignore logout errors.
        }
        localStorage.removeItem('role');
        localStorage.removeItem('must_change_password');
        localStorage.removeItem('token');
        localStorage.removeItem('userId');
        window.dispatchEvent(new Event('auth-change'));
        navigate('/');
    };

    const handleLogoClick = () => {
        if (isAuthenticated) {
            navigate(getDefaultRoute(role));
        } else {
            navigate('/');
        }
    };

    const getNavLinks = () => {
        if (!isAuthenticated || !role) return [];

        switch (role) {
            case 'CUSTOMER':
                return [
                    { to: '/book', label: t('navbar.bookAppointment'), icon: Calendar },
                    { to: '/status', label: t('navbar.queueStatus'), icon: List },
                ];
            case 'STAFF':
                return [
                    { to: '/staff', label: t('navbar.staffQueue'), icon: ClipboardList }
                ];
            case 'PROVIDER':
                return [
                    { to: '/provider', label: t('navbar.providerDashboard'), icon: LayoutDashboard },
                    { to: '/provider/subscribe', label: t('navbar.subscription', 'Subscription'), icon: Crown },
                ];
            case 'ADMIN':
                return [
                    { to: '/admin', label: t('navbar.adminDashboard'), icon: Shield }
                ];
            default:
                return [];
        }
    };

    const navLinks = getNavLinks();

    return (
        <>
            <nav className="fixed top-0 left-0 right-0 bg-white/95 backdrop-blur-lg border-b border-gray-100 z-50 shadow-xs">
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                    <div className="flex justify-between items-center h-16">
                        {/* Logo */}
                        {isAuthenticated ? (
                        <button
                            onClick={handleLogoClick}
                            className="flex items-center gap-2 sm:gap-3 hover:scale-105 transition-transform cursor-pointer group"
                        >
                            <NavbarMark />
                        </button>
                        ) : (
                        <Link
                            to="/"
                            className="flex items-center gap-2 sm:gap-3 hover:scale-105 transition-transform cursor-pointer group"
                        >
                            <NavbarMark />
                        </Link>
                        )}

                        {/* Desktop Navigation */}
                        <div className="hidden md:flex items-center gap-2">
                            {navLinks.map((link) => {
                                const Icon = link.icon;
                                const isActive = location.pathname === link.to;
                                return (
                                    <Link
                                        key={link.to}
                                        to={link.to}
                                        className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${
                                            isActive
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : 'text-gray-700 hover:bg-gray-50 hover:text-emerald-600'
                                        }`}
                                    >
                                        <Icon className="w-4 h-4" />
                                        <span className="text-sm">{link.label}</span>
                                    </Link>
                                );
                            })}
                            <div className="ml-2 pl-2 border-l border-gray-200 flex items-center gap-2">
                                <LanguageSwitcher variant="compact" />
                                {isAuthenticated && (
                                    <button
                                        onClick={logout}
                                        className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-red-600 transition-colors px-4 py-2 rounded-lg hover:bg-red-50"
                                    >
                                        <LogOut className="w-4 h-4" />
                                        <span>{t('common.logout')}</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Mobile Navigation - Menu Button Only */}
                        <div className="flex md:hidden items-center">
                            <button
                                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                                className="p-2 rounded-lg hover:bg-gray-100 active:bg-gray-200 transition-colors"
                                aria-label="Toggle menu"
                            >
                                {mobileMenuOpen ? (
                                    <X className="w-6 h-6 text-gray-700" />
                                ) : (
                                    <Menu className="w-6 h-6 text-gray-700" />
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </nav>

            {/* Mobile Menu Overlay */}
            <div
                className={`fixed inset-0 bg-black/50 backdrop-blur-xs z-40 transition-opacity duration-300 md:hidden ${
                    mobileMenuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
                onClick={() => setMobileMenuOpen(false)}
            />

            {/* Mobile Menu Drawer */}
            <div
                className={`fixed top-16 right-0 bottom-0 w-[280px] bg-white shadow-lg z-40 transition-transform duration-300 ease-out md:hidden ${
                    mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
                }`}
            >
                <div className="flex flex-col h-full">
                    <div className="flex-1 overflow-y-auto p-4">
                        {/* Navigation Links - Priority */}
                        {navLinks.length > 0 && (
                            <div className="space-y-1 mb-6">
                                {navLinks.map((link) => {
                                    const Icon = link.icon;
                                    const isActive = location.pathname === link.to;
                                    return (
                                        <Link
                                            key={link.to}
                                            to={link.to}
                                            className={`flex items-center gap-3 px-4 py-3.5 rounded-lg font-medium transition-all ${
                                                isActive
                                                    ? 'bg-emerald-50 text-emerald-700 shadow-xs'
                                                    : 'text-gray-700 hover:bg-gray-50'
                                            }`}
                                        >
                                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                                                isActive ? 'bg-emerald-100' : 'bg-gray-100'
                                            }`}>
                                                <Icon className="w-5 h-5" />
                                            </div>
                                            <span className="text-base">{link.label}</span>
                                        </Link>
                                    );
                                })}
                            </div>
                        )}

                        {/* Language Section - Compact */}
                        <div className="border-t border-gray-200 pt-4 mb-4">
                            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 px-4">
                                {t('common.language', 'Language')}
                            </h3>
                            <div className="flex gap-2 px-2">
                                <LanguageSwitcher variant="compact" />
                            </div>
                        </div>

                        {/* Logout Button */}
                        {isAuthenticated && (
                            <button
                                onClick={logout}
                                className="w-full flex items-center gap-3 px-4 py-3.5 rounded-lg bg-red-50 text-red-700 font-medium hover:bg-red-100 active:scale-[0.98] transition-all"
                            >
                                <div className="w-9 h-9 rounded-lg bg-red-100 flex items-center justify-center">
                                    <LogOut className="w-5 h-5" />
                                </div>
                                <span className="text-base">{t('common.logout')}</span>
                            </button>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="border-t border-gray-100 p-4">
                        <p className="text-xs text-gray-500 text-center">
                            &copy; 2026 Teraye by Easymaz
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
});

export default Navbar;
