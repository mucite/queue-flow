import type {ReactNode} from 'react';
import { useEffect, useState, memo } from 'react';
import { useTranslation } from 'react-i18next';
import Navbar from './Navbar';
import Header from './Header';
import Footer from './Footer';

interface Props {
    children: ReactNode;
    /** Work screens (the staff queue) leave out the site's marketing footer */
    hideFooter?: boolean;
    disableLoadingOverlay?: boolean;
    /** Full-width page that lays out its own sections (marketing pages) */
    bare?: boolean;
}

const Layout = memo(({ children, disableLoadingOverlay = false, hideFooter = false, bare = false }: Props) => {
    const { t } = useTranslation();
    const [loading, setLoading] = useState(false);
    const [showDismiss, setShowDismiss] = useState(false);

    useEffect(() => {
        const handleLoading = (event: Event) => {
            const customEvent = event as CustomEvent<boolean>;
            setLoading(Boolean(customEvent.detail));
            if (!customEvent.detail) {
                setShowDismiss(false); // Reset dismiss button when loading stops
            }
        };

        window.addEventListener('loading-change', handleLoading);
        return () => window.removeEventListener('loading-change', handleLoading);
    }, []);

    // Show dismiss button after 10 seconds
    useEffect(() => {
        if (loading) {
            const dismissTimer = setTimeout(() => {
                setShowDismiss(true);
            }, 10000);

            return () => clearTimeout(dismissTimer);
        }
    }, [loading]);

    // Safety timeout: Force hide loading after 35 seconds
    useEffect(() => {
        if (loading) {
            const timer = setTimeout(() => {
                setLoading(false);
                setShowDismiss(false);
            }, 35000);

            return () => clearTimeout(timer);
        }
    }, [loading]);

    const handleDismiss = () => {
        setLoading(false);
        setShowDismiss(false);
        // Dispatch event to reset any pending axios requests counter
        window.dispatchEvent(new CustomEvent('loading-change', { detail: false }));
    };

    return (
        <div className="min-h-screen flex flex-col app-shell bg-white">
            {/* Visitors see the site header; signed-in users their app bar */}
            {localStorage.getItem('role') ? <Navbar /> : <Header />}
            <main className={bare ? 'flex-1 pt-16' : 'flex-1 container mx-auto px-4 py-6 sm:px-6 pt-20 pb-8'}>
                {!disableLoadingOverlay && loading && (
                    <div className="fixed inset-0 z-50 bg-white/70 backdrop-blur-xs flex items-center justify-center">
                        <div className="flex flex-col items-center gap-3 relative">
                            <div className="h-12 w-12 rounded-full border-4 border-emerald-200 border-t-emerald-600 animate-spin" />
                            <p className="text-sm font-semibold text-emerald-700">{t('common.loading')}</p>
                            {showDismiss && (
                                <button
                                    onClick={handleDismiss}
                                    className="mt-4 px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-2"
                                    title="Dismiss loading overlay"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                    {t('common.dismiss', 'Dismiss')}
                                </button>
                            )}
                        </div>
                    </div>
                )}
                {children}
            </main>
            {/* Was a bare copyright line. Every indexable marketing page —
                /book, /pricing, /provider/register, the provider directory and
                all the Amharic twins, wraps in this Layout, so they all ended
                with a footer containing no links at all, while the shared
                Footer component (with the site nav in it) reached only the home
                page and the auth screens. */}
            {!hideFooter && <Footer />}
        </div>
    );
});

Layout.displayName = 'Layout';

export default Layout;
