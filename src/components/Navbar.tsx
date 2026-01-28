import { Link, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from './LanguageSwitcher';
import axiosInstance from '../api/axios';

export default function Navbar() {
    const { t } = useTranslation();
    const [isAuthenticated, setIsAuthenticated] = useState(Boolean(localStorage.getItem('role')));
    const [role, setRole] = useState<string | null>(localStorage.getItem('role'));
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

    const logout = async () => {
        try {
            await axiosInstance.post('/auth/logout');
        } catch {
            // Ignore logout errors.
        }
        localStorage.removeItem('role');
        window.dispatchEvent(new Event('auth-change'));
    };

    return (
        <nav className="bg-gradient-to-r from-slate-950 via-emerald-950 to-emerald-900 text-white px-4 py-3 shadow-[0_10px_30px_rgba(16,185,129,0.15)]">
            <div className="max-w-7xl mx-auto">
                {/* Mobile Layout */}
                <div className="flex md:hidden flex-col gap-3">
                    <div className="flex justify-between items-center">
                        <Link to="/" className="group flex items-center gap-2">
                            <div className="flex items-center justify-center w-8 h-8 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-lg shadow-md">
                                <span className="text-white font-bold text-lg">ተ</span>
                            </div>
                            <div className="flex flex-col leading-none">
                                <span className="brand-title text-lg text-white font-bold">ተራ - Tera</span>
                                <span className="brand-tagline text-[9px] text-emerald-300/90">by Easymaz</span>
                            </div>
                        </Link>
                        <div className="flex items-center gap-2">
                            <LanguageSwitcher />
                            {isAuthenticated && (
                                <button
                                    onClick={logout}
                                    className="bg-amber-300 text-slate-900 hover:bg-amber-200 px-3 py-1.5 rounded-full text-xs font-bold shadow-sm transition-all active:scale-95"
                                >
                                    {t('common.logout')}
                                </button>
                            )}
                        </div>
                    </div>
                    <div />
                </div>

                {/* Desktop Layout */}
                <div className="hidden md:flex justify-between items-center">
                    <div className="flex items-center space-x-6">
                        {isAuthenticated && (
                            <>
                                {role === 'CUSTOMER' && (
                                    <>
                                        <Link to="/book" className="hover:text-amber-200 font-medium transition-colors">{t('navbar.bookAppointment')}</Link>
                                        <Link to="/status" className="hover:text-amber-200 font-medium transition-colors">{t('navbar.queueStatus')}</Link>
                                        <Link to="/wallet" className="hover:text-amber-200 font-medium transition-colors">{t('navbar.wallet')}</Link>
                                    </>
                                )}
                                {role === 'STAFF' && (
                                    <Link to="/staff" className="hover:text-amber-200 font-medium transition-colors">{t('navbar.staffQueue')}</Link>
                                )}
                                {role === 'PROVIDER' && (
                                    <Link to="/provider" className="hover:text-amber-200 font-medium transition-colors">{t('navbar.providerDashboard')}</Link>
                                )}
                                {role === 'ADMIN' && (
                                    <Link to="/admin" className="hover:text-amber-200 font-medium transition-colors">{t('navbar.adminDashboard')}</Link>
                                )}
                            </>
                        )}
                    </div>

                    <Link to="/" className="group flex items-center gap-3">
                        <div className="flex items-center justify-center w-10 h-10 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-xl shadow-lg">
                            <span className="text-white font-bold text-2xl">ተ</span>
                        </div>
                        <div className="flex flex-col leading-none">
                            <span className="brand-title text-2xl text-white font-bold">ተራ - Tera</span>
                            <span className="brand-tagline text-[11px] text-emerald-300/90">by Easymaz</span>
                        </div>
                    </Link>

                    <div className="flex items-center space-x-4">
                        <div className="mr-4" />
                        <LanguageSwitcher />
                        {isAuthenticated && (
                            <button
                                onClick={logout}
                                className="bg-amber-300 text-slate-900 hover:bg-amber-200 px-4 py-1.5 rounded-full text-sm font-bold shadow-sm transition-all active:scale-95"
                            >
                                {t('common.logout')}
                            </button>
                        )}
                    </div>
                </div>
            </div>
            {isAuthenticated && (
                <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-100 shadow-[0_-6px_20px_rgba(15,23,42,0.08)]">
                    <div className={`grid ${role === 'CUSTOMER' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                        {role === 'CUSTOMER' && (
                            <>
                                <Link to="/book" className={`flex flex-col items-center justify-center py-2 text-[10px] font-semibold text-center px-2 ${location.pathname === '/book' ? 'text-blue-600' : 'text-gray-600 hover:text-blue-600'}`}>
                                    <span className={`mb-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-blue-600 ${location.pathname === '/book' ? 'bg-blue-100' : 'bg-blue-50'}`}>
                                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                            <rect x="3" y="4" width="18" height="16" rx="2" />
                                            <path d="M8 2v4M16 2v4M3 10h18" />
                                        </svg>
                                    </span>
                                    <span>{t('navbar.bookAppointment')}</span>
                                </Link>
                                <Link to="/status" className={`flex flex-col items-center justify-center py-2 text-[10px] font-semibold text-center px-2 ${location.pathname === '/status' ? 'text-blue-600' : 'text-gray-600 hover:text-blue-600'}`}>
                                    <span className={`mb-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-blue-600 ${location.pathname === '/status' ? 'bg-blue-100' : 'bg-blue-50'}`}>
                                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M4 7h16M4 12h16M4 17h10" />
                                        </svg>
                                    </span>
                                    <span>{t('navbar.queueStatus')}</span>
                                </Link>
                                <Link to="/wallet" className={`flex flex-col items-center justify-center py-2 text-[10px] font-semibold text-center px-2 ${location.pathname === '/wallet' ? 'text-blue-600' : 'text-gray-600 hover:text-blue-600'}`}>
                                    <span className={`mb-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-blue-600 ${location.pathname === '/wallet' ? 'bg-blue-100' : 'bg-blue-50'}`}>
                                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                            <rect x="3" y="6" width="18" height="12" rx="2" />
                                            <path d="M16 12h3" />
                                        </svg>
                                    </span>
                                    <span>{t('navbar.wallet')}</span>
                                </Link>
                            </>
                        )}
                        {role === 'STAFF' && (
                            <Link to="/staff" className={`flex flex-col items-center justify-center py-2 text-[10px] font-semibold text-center px-2 ${location.pathname === '/staff' ? 'text-blue-600' : 'text-gray-600 hover:text-blue-600'}`}>
                                <span className={`mb-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-blue-600 ${location.pathname === '/staff' ? 'bg-blue-100' : 'bg-blue-50'}`}>
                                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M7 4h10v4H7z" />
                                        <path d="M6 8h12v12H6z" />
                                        <path d="M9 12h6M9 16h6" />
                                    </svg>
                                </span>
                                <span>{t('navbar.staffQueue')}</span>
                            </Link>
                        )}
                        {role === 'PROVIDER' && (
                            <Link to="/provider" className={`flex flex-col items-center justify-center py-2 text-[10px] font-semibold text-center px-2 ${location.pathname === '/provider' ? 'text-blue-600' : 'text-gray-600 hover:text-blue-600'}`}>
                                <span className={`mb-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-blue-600 ${location.pathname === '/provider' ? 'bg-blue-100' : 'bg-blue-50'}`}>
                                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M4 4h16v6H4z" />
                                        <path d="M4 14h16v6H4z" />
                                    </svg>
                                </span>
                                <span>{t('navbar.providerDashboard')}</span>
                            </Link>
                        )}
                        {role === 'ADMIN' && (
                            <Link to="/admin" className={`flex flex-col items-center justify-center py-2 text-[10px] font-semibold text-center px-2 ${location.pathname === '/admin' ? 'text-blue-600' : 'text-gray-600 hover:text-blue-600'}`}>
                                <span className={`mb-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-blue-600 ${location.pathname === '/admin' ? 'bg-blue-100' : 'bg-blue-50'}`}>
                                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M12 3l7 4v5c0 4-2.6 7.2-7 9-4.4-1.8-7-5-7-9V7l7-4z" />
                                    </svg>
                                </span>
                                <span>{t('navbar.adminDashboard')}</span>
                            </Link>
                        )}
                    </div>
                </div>
            )}
        </nav>
    );
}
