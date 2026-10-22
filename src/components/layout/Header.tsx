import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useState, useEffect } from 'react';
import { Menu, X, LogOut, User } from 'lucide-react';
import { getDefaultRoute } from '../../utils/auth';
import LanguageSwitcher from '../ui/LanguageSwitcher';

function HeaderMark() {
    return (
        <>
            <div aria-hidden="true" className="w-10 h-10 sm:w-12 sm:h-12 bg-linear-to-br from-emerald-600 to-emerald-500 rounded-xl flex items-center justify-center shadow-xs group-hover:shadow-md transition-shadow">
                <span className="text-white font-bold text-xl sm:text-2xl">ተ</span>
            </div>
            <div className="text-left leading-none">
                {/* One wordmark, not a bilingual pair: the Amharic name already
                    sits in the tile beside it. "by Easymaz" stays visible at
                    every width, which is exactly where the brand needs saying. */}
                <div className="font-bold text-gray-900 text-lg sm:text-xl">Teraye</div>
                <div className="text-[10px] sm:text-[11px] text-emerald-600 font-medium mt-0.5">by Easymaz</div>
            </div>
        </>
    );
}

export default function Header() {
    const navigate = useNavigate();
    const location = useLocation();
    const { t } = useTranslation();
    const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(localStorage.getItem('role')));
    const [role, setRole] = useState<string | null>(() => localStorage.getItem('role'));
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    useEffect(() => {
        const handleAuthChange = () => {
            const storedRole = localStorage.getItem('role');
            setIsAuthenticated(Boolean(storedRole));
            setRole(storedRole);
        };

        window.addEventListener('storage', handleAuthChange);
        window.addEventListener('auth-change', handleAuthChange);

        return () => {
            window.removeEventListener('storage', handleAuthChange);
            window.removeEventListener('auth-change', handleAuthChange);
        };
    }, []);

    // Close mobile menu on route change (navigate's identity only changed with the pathname)
    const [menuPathname, setMenuPathname] = useState(location.pathname);
    if (menuPathname !== location.pathname) {
        setMenuPathname(location.pathname);
        setMobileMenuOpen(false);
    }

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

    const handleLogoClick = () => {
        if (isAuthenticated) {
            navigate(getDefaultRoute(role));
        } else {
            navigate('/');
        }
        setMobileMenuOpen(false);
    };

    // Which audience the visitor is currently browsing as. Business pages own
    // their paths; on the landing page the #business hash is what the toggle
    // flips, and Landing scrolls to the provider section when it sees it.
    const isBusinessAudience =
        location.pathname.startsWith('/business') ||
        location.pathname.startsWith('/provider') ||
        location.pathname === '/pricing' ||
        location.hash === '#business';

    // Someone already on a sign-in or sign-up page is not browsing, they are
    // trying to get in. Sending them to a marketing section to switch audience
    // and then back again is why the login page needed its own "Business login"
    // link. From here the toggle goes straight to the matching door.
    const AUTH_PATHS = ['/login', '/register', '/forgot-password', '/business/login'];
    const onAuthPage = AUTH_PATHS.includes(location.pathname);

    const handleAudienceClick = (audience: 'private' | 'business') => {
        setMobileMenuOpen(false);
        if (audience === 'business') {
            if (onAuthPage) { navigate('/business/login'); return; }
            navigate('/#business');
            const providerSection = document.getElementById('provider-section');
            if (providerSection) {
                providerSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        } else {
            if (onAuthPage) { navigate('/login'); return; }
            navigate('/');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    // One login entry, pointed at whichever audience is being browsed.
    const handleLoginClick = () => {
        navigate(isBusinessAudience ? '/business/login' : '/login');
        setMobileMenuOpen(false);
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        localStorage.removeItem('must_change_password');
        localStorage.removeItem('userId');
        window.dispatchEvent(new Event('auth-change'));
        setMobileMenuOpen(false);
        navigate('/');
    };

    return (
        <>
            <header className="fixed top-0 left-0 right-0 bg-white/95 backdrop-blur-lg border-b border-gray-100 z-50 shadow-xs">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex justify-between items-center">
                    {/* Logo - Clickable */}
                    {/* The logo points home from every page, the most-followed
                        internal link on the site, and as a button calling
                        navigate() no crawler could follow it. Signed in, home is
                        a dashboard, so it stays a button there. */}
                    {isAuthenticated ? (
                    <button
                        onClick={handleLogoClick}
                        className="flex items-center gap-2 sm:gap-3 hover:scale-105 transition-transform cursor-pointer group"
                    >
                        <HeaderMark />
                    </button>
                    ) : (
                    <Link
                        to="/"
                        className="flex items-center gap-2 sm:gap-3 hover:scale-105 transition-transform cursor-pointer group"
                    >
                        <HeaderMark />
                    </Link>
                    )}

                    {/* Desktop Navigation */}
                    <div className="hidden sm:flex items-center gap-3">
                        {!isAuthenticated && (
                            <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5 shadow-xs" role="tablist">
                                {([
                                    ['private', t('common.private', 'Private')] as const,
                                    ['business', t('common.business', 'Business')] as const,
                                ]).map(([audience, label]) => {
                                    const active = (audience === 'business') === isBusinessAudience;
                                    return (
                                        <button
                                            key={audience}
                                            role="tab"
                                            aria-selected={active}
                                            onClick={() => handleAudienceClick(audience)}
                                            className={`px-3.5 py-1.5 rounded-md text-sm font-semibold transition-all ${
                                                active
                                                    ? 'bg-emerald-600 text-white shadow-xs'
                                                    : 'text-gray-600 hover:bg-gray-200'
                                            }`}
                                        >
                                            {label}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                        {!isAuthenticated && <span aria-hidden="true" className="h-6 w-px bg-gray-200" />}
                        <LanguageSwitcher variant="compact" />
                        {!isAuthenticated ? (
                            <button
                                onClick={handleLoginClick}
                                className="text-sm font-semibold text-gray-800 border border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-colors px-4 py-2 rounded-lg"
                            >
                                {t('common.login', 'Log in')}
                            </button>
                        ) : (
                            <button
                                onClick={handleLogout}
                                className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-red-600 transition-colors px-4 py-2 rounded-lg hover:bg-red-50"
                            >
                                <LogOut className="w-4 h-4" />
                                {t('common.logout', 'Logout')}
                            </button>
                        )}
                    </div>

                    {/* Mobile Menu Button */}
                    <button
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        className="sm:hidden p-2 rounded-lg hover:bg-gray-100 active:bg-gray-200 transition-colors"
                        aria-label="Toggle menu"
                    >
                        {mobileMenuOpen ? (
                            <X className="w-6 h-6 text-gray-700" />
                        ) : (
                            <Menu className="w-6 h-6 text-gray-700" />
                        )}
                    </button>
                </div>
            </header>

            {/* Mobile Menu Overlay */}
            <div
                className={`fixed inset-0 bg-black/50 backdrop-blur-xs z-40 transition-opacity duration-300 sm:hidden ${
                    mobileMenuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
                onClick={() => setMobileMenuOpen(false)}
            />

            {/* Mobile Menu Drawer */}
            <div
                className={`fixed top-[73px] right-0 bottom-0 w-[280px] bg-white shadow-lg z-40 transition-transform duration-300 ease-out sm:hidden ${
                    mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
                }`}
            >
                <div className="flex flex-col h-full">
                    {/* Menu Content */}
                    <div className="flex-1 overflow-y-auto">
                        <div className="p-6 space-y-6">
                            {/* User Info (when authenticated) */}
                            {isAuthenticated && (
                                <div className="pb-6 border-b border-gray-100">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 bg-linear-to-br from-emerald-600 to-emerald-500 rounded-full flex items-center justify-center shadow-xs">
                                            <User className="w-6 h-6 text-white" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-gray-900 capitalize">
                                                {role?.toLowerCase() || 'User'}
                                            </p>
                                            <p className="text-xs text-gray-500">
                                                {t('common.loggedIn', 'Logged in')}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Audience */}
                            {!isAuthenticated && (
                                <div>
                                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                                        {t('common.browsingAs', 'Browsing as')}
                                    </h3>
                                    <div className="flex items-center bg-gray-100 rounded-xl p-1">
                                        {([
                                            ['private', t('common.private', 'Private')] as const,
                                            ['business', t('common.business', 'Business')] as const,
                                        ]).map(([audience, label]) => {
                                            const active = (audience === 'business') === isBusinessAudience;
                                            return (
                                                <button
                                                    key={audience}
                                                    onClick={() => handleAudienceClick(audience)}
                                                    aria-selected={active}
                                                    className={`flex-1 text-sm font-semibold px-4 py-2.5 rounded-lg transition-all ${
                                                        active
                                                            ? 'bg-emerald-600 text-white shadow-xs'
                                                            : 'text-gray-600'
                                                    }`}
                                                >
                                                    {label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Language Switcher */}
                            <div>
                                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                                    {t('common.language', 'Language')}
                                </h3>
                                <LanguageSwitcher variant="expanded" />
                            </div>

                            {/* Account Section */}
                            <div>
                                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                                    {t('common.account', 'Account')}
                                </h3>
                                {!isAuthenticated ? (
                                    <button
                                        onClick={handleLoginClick}
                                        className="w-full text-left px-4 py-3 rounded-lg bg-linear-to-r from-emerald-600 to-emerald-500 text-white font-medium hover:from-emerald-700 hover:to-emerald-600 active:scale-[0.98] transition-all shadow-xs"
                                    >
                                        {t('common.login', 'Log in')}
                                    </button>
                                ) : (
                                    <button
                                        onClick={handleLogout}
                                        className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-red-50 text-red-700 font-medium hover:bg-red-100 active:scale-[0.98] transition-all"
                                    >
                                        <LogOut className="w-5 h-5" />
                                        {t('common.logout', 'Logout')}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="border-t border-gray-100 p-6">
                        <p className="text-xs text-gray-500 text-center">
                            &copy; 2026 Teraye by Easymaz
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
}
