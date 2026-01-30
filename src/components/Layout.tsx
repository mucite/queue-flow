import type {ReactNode} from 'react';
import { useEffect, useState, memo } from 'react';
import { useTranslation } from 'react-i18next';
import Navbar from './Navbar';

interface Props {
    children: ReactNode;
    disableLoadingOverlay?: boolean;
}

const Layout = memo(({ children, disableLoadingOverlay = false }: Props) => {
    const { t } = useTranslation();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const handleLoading = (event: Event) => {
            const customEvent = event as CustomEvent<boolean>;
            setLoading(Boolean(customEvent.detail));
        };

        window.addEventListener('loading-change', handleLoading);
        return () => window.removeEventListener('loading-change', handleLoading);
    }, []);

    return (
        <div className="min-h-screen flex flex-col app-shell bg-gradient-to-br from-slate-50 via-white to-emerald-50">
            <Navbar />
            <main className="flex-1 container mx-auto px-4 py-6 sm:px-6 pt-20 pb-8">
                {!disableLoadingOverlay && loading && (
                    <div className="fixed inset-0 z-50 bg-white/70 backdrop-blur-sm flex items-center justify-center">
                        <div className="flex flex-col items-center gap-3">
                            <div className="h-12 w-12 rounded-full border-4 border-emerald-200 border-t-emerald-600 animate-spin" />
                            <p className="text-sm font-semibold text-emerald-700">{t('common.loading')}</p>
                        </div>
                    </div>
                )}
                {children}
            </main>
            <footer className="p-6 text-center text-gray-600 bg-white/80 border-t border-gray-100 mt-auto">
                <p className="text-sm">{t('layout.footer', { year: new Date().getFullYear() })}</p>
            </footer>
        </div>
    );
});

Layout.displayName = 'Layout';

export default Layout;
