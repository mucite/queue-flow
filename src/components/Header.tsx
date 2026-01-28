import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useState, useEffect } from 'react';
import { getDefaultRoute } from '../utils/auth';
import LanguageSwitcher from './LanguageSwitcher';

export default function Header() {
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
        <header className="fixed top-0 left-0 right-0 bg-white/95 backdrop-blur-lg border-b border-gray-100 z-50 shadow-sm">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex justify-between items-center">
                {/* Logo - Clickable */}
                <button
                    onClick={handleLogoClick}
                    className="flex items-center gap-3 hover:scale-105 transition-transform cursor-pointer group"
                >
                    <div className="w-12 h-12 bg-gradient-to-br from-emerald-600 to-emerald-500 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-shadow">
                        <span className="text-white font-bold text-2xl">ተ</span>
                    </div>
                    <div>
                        <div className="font-bold text-gray-900 text-lg">ተራ - Tera</div>
                        <div className="text-[10px] text-emerald-600 font-medium">by Easymaz</div>
                    </div>
                </button>

                {/* Right side */}
                <div className="flex items-center gap-4">
                    <LanguageSwitcher />
                    {!isAuthenticated && (
                        <button
                            onClick={() => navigate('/admin/login')}
                            className="text-sm font-medium text-gray-700 hover:text-emerald-600 transition-colors px-4 py-2 rounded-lg hover:bg-emerald-50"
                        >
                            {t('common.businessLogin', 'Business Login')}
                        </button>
                    )}
                </div>
            </div>
        </header>
    );
}
