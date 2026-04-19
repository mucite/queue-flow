import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useState, useEffect, memo } from 'react';
import { getDefaultRoute } from '../../utils/auth';

const Footer = memo(function Footer() {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(localStorage.getItem('role')));
    const [role, setRole] = useState<string | null>(() => localStorage.getItem('role'));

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

    const handleLogoClick = () => {
        if (isAuthenticated) {
            navigate(getDefaultRoute(role));
        } else {
            navigate('/');
        }
    };

    return (
        <footer className="bg-gray-900 text-gray-400 py-8 sm:py-10 px-4">
            <div className="max-w-7xl mx-auto">
                <div className="flex flex-col md:flex-row justify-between items-center gap-4 sm:gap-6">
                    {/* Logo */}
                    <button
                        onClick={handleLogoClick}
                        className="flex items-center gap-2 sm:gap-3 hover:scale-105 transition-transform cursor-pointer group"
                    >
                        <div className="w-9 h-9 sm:w-10 sm:h-10 bg-gradient-to-br from-emerald-600 to-emerald-500 rounded-lg sm:rounded-xl flex items-center justify-center group-hover:shadow-lg transition-shadow">
                            <span className="text-white font-bold text-lg sm:text-xl">ተ</span>
                        </div>
                        <span className="text-white font-bold text-base sm:text-lg">ተራዬ - Teraye</span>
                    </button>

                    {/* Tagline */}
                    <div className="text-xs sm:text-sm text-center">
                        {t('landing.footer', 'Smart appointment booking for Ethiopia')}
                    </div>

                    {/* Copyright */}
                    <div className="text-xs sm:text-sm">
                        © 2026 Easymaz
                    </div>
                </div>
            </div>
        </footer>
    );
});

export default Footer;
