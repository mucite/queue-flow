import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useState, useEffect } from 'react';
import { getDefaultRoute } from '../utils/auth';

export default function Footer() {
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
        <footer className="bg-gray-900 text-gray-400 py-10 px-4">
            <div className="max-w-7xl mx-auto">
                <div className="flex flex-col md:flex-row justify-between items-center gap-6">
                    {/* Logo */}
                    <button
                        onClick={handleLogoClick}
                        className="flex items-center gap-3 hover:scale-105 transition-transform cursor-pointer group"
                    >
                        <div className="w-10 h-10 bg-gradient-to-br from-emerald-600 to-emerald-500 rounded-xl flex items-center justify-center group-hover:shadow-lg transition-shadow">
                            <span className="text-white font-bold text-xl">ተ</span>
                        </div>
                        <span className="text-white font-bold text-lg">ተራ - Tera</span>
                    </button>

                    {/* Tagline */}
                    <div className="text-sm text-center">
                        {t('landing.footer', 'Smart queue management for Ethiopia')}
                    </div>

                    {/* Copyright */}
                    <div className="text-sm">
                        © 2026 Easymaz
                    </div>
                </div>
            </div>
        </footer>
    );
}
