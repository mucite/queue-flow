import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useState, useEffect } from 'react';
import { Menu, X, LogOut, User } from 'lucide-react';
import { getDefaultRoute } from '../../utils/auth';
import LanguageSwitcher from '../ui/LanguageSwitcher';

function HeaderMark() {
    return (
        <>
            <div aria-hidden="true" className="w-9 h-9 bg-brand rounded-full flex items-center justify-center">
                <span className="text-white font-semibold text-lg leading-none">ተ</span>
            </div>
            <div className="text-left leading-none">
                <div className="font-semibold text-ink text-[19px] tracking-[-0.01em]">Teraye</div>
                <div className="text-[11px] text-muted mt-0.5">by Easymaz</div>
            </div>
        </>
    );
}

const DEMO_LINK = 'https://t.me/easymaz';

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

    // Patients sign in at /login, clinics at /business/login. A visitor on a
    // patient page (booking, a clinic's page, their queue) means a patient.
    const PATIENT_PATHS = ['/book', '/am/book', '/login', '/register', '/p/', '/queue', '/status'];
    const isBusinessAudience = !PATIENT_PATHS.some(p => location.pathname.startsWith(p));

    const navLinks = [
        { to: '/', label: t('nav.forClinics', 'For clinics') },
        { to: '/pricing', label: t('nav.pricing', 'Pricing') },
        { to: '/book', label: t('nav.book', 'Book an appointment') },
    ];
    const isCurrent = (to: string) => (to === '/' ? location.pathname === '/' || location.pathname === '/am' : location.pathname.startsWith(to));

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
            <header className="fixed top-0 left-0 right-0 bg-white border-b border-line z-50">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex justify-between items-center gap-6">
                    {/* The logo points home from every page, the most-followed
                        internal link on the site, so it is a real link for
                        crawlers. Signed in, home is a dashboard: a button. */}
                    {isAuthenticated ? (
                        <button onClick={handleLogoClick} className="flex items-center gap-2.5 cursor-pointer">
                            <HeaderMark />
                        </button>
                    ) : (
                        <Link to="/" className="flex items-center gap-2.5">
                            <HeaderMark />
                        </Link>
                    )}

                    {!isAuthenticated && (
                        <nav aria-label={t('nav.main', 'Main')} className="hidden lg:flex items-center gap-7 mr-auto ml-6">
                            {navLinks.map(l => (
                                <Link
                                    key={l.to}
                                    to={l.to}
                                    aria-current={isCurrent(l.to) ? 'page' : undefined}
                                    className={`text-[15px] font-medium py-5 border-b-2 -mb-px transition-colors ${
                                        isCurrent(l.to) ? 'border-brand text-ink' : 'border-transparent text-body hover:text-ink'
                                    }`}
                                >
                                    {l.label}
                                </Link>
                            ))}
                        </nav>
                    )}

                    <div className="hidden sm:flex items-center gap-3">
                        <LanguageSwitcher variant="compact" />
                        {!isAuthenticated ? (
                            <>
                                <button
                                    onClick={handleLoginClick}
                                    className="text-[15px] font-medium text-ink px-3 py-2 rounded-full hover:bg-subtle"
                                >
                                    {t('common.login', 'Log in')}
                                </button>
                                <a
                                    href={DEMO_LINK}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[15px] font-semibold text-white bg-brand hover:bg-brand-dark px-4 py-2 rounded-full"
                                >
                                    {t('nav.demo', 'Book a demo')}
                                </a>
                            </>
                        ) : (
                            <button
                                onClick={handleLogout}
                                className="flex items-center gap-2 text-[15px] font-medium text-body hover:text-red-700 px-3 py-2 rounded-md hover:bg-red-50"
                            >
                                <LogOut className="w-4 h-4" />
                                {t('common.logout', 'Logout')}
                            </button>
                        )}
                    </div>

                    <button
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        className="sm:hidden p-2 rounded-md hover:bg-subtle"
                        aria-label={t('nav.menu', 'Menu')}
                        aria-expanded={mobileMenuOpen}
                    >
                        {mobileMenuOpen ? <X className="w-6 h-6 text-ink" /> : <Menu className="w-6 h-6 text-ink" />}
                    </button>
                </div>
            </header>

            <div
                className={`fixed inset-0 bg-black/40 z-40 transition-opacity duration-200 sm:hidden ${
                    mobileMenuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
                onClick={() => setMobileMenuOpen(false)}
            />

            <div
                className={`fixed top-16 right-0 bottom-0 w-[288px] bg-white border-l border-line z-40 transition-transform duration-200 ease-out sm:hidden ${
                    mobileMenuOpen ? 'translate-x-0' : 'translate-x-full invisible'
                }`}
            >
                <div className="flex flex-col h-full overflow-y-auto">
                    {isAuthenticated && (
                        <div className="px-6 py-5 border-b border-line flex items-center gap-3">
                            <div className="w-10 h-10 bg-brand rounded-full flex items-center justify-center">
                                <User className="w-5 h-5 text-white" />
                            </div>
                            <div>
                                <p className="font-semibold text-ink capitalize">{role?.toLowerCase() || 'User'}</p>
                                <p className="text-xs text-muted">{t('common.loggedIn', 'Logged in')}</p>
                            </div>
                        </div>
                    )}

                    {!isAuthenticated && (
                        <nav aria-label={t('nav.main', 'Main')} className="py-2 border-b border-line">
                            {navLinks.map(l => (
                                <Link
                                    key={l.to}
                                    to={l.to}
                                    className={`block px-6 py-3 text-[16px] font-medium ${isCurrent(l.to) ? 'text-brand' : 'text-ink'}`}
                                >
                                    {l.label}
                                </Link>
                            ))}
                        </nav>
                    )}

                    <div className="px-6 py-5 border-b border-line">
                        <p className="text-sm text-muted mb-3">{t('common.language', 'Language')}</p>
                        <LanguageSwitcher variant="expanded" />
                    </div>

                    <div className="px-6 py-5 space-y-3">
                        {!isAuthenticated ? (
                            <>
                                <a
                                    href={DEMO_LINK}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block text-center px-4 py-3 rounded-full bg-brand text-white font-semibold"
                                >
                                    {t('nav.demo', 'Book a demo')}
                                </a>
                                <button
                                    onClick={handleLoginClick}
                                    className="w-full px-4 py-3 rounded-full border border-ink text-ink font-medium"
                                >
                                    {t('common.login', 'Log in')}
                                </button>
                            </>
                        ) : (
                            <button
                                onClick={handleLogout}
                                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-md bg-red-50 text-red-700 font-medium"
                            >
                                <LogOut className="w-5 h-5" />
                                {t('common.logout', 'Logout')}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
