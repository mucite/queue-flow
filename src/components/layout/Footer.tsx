import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useState, useEffect, memo, type ReactNode } from 'react';
import { getDefaultRoute } from '../../utils/auth';

/*
 * The footer, with links in it.
 *
 * It had none. Not one anchor on any page in the site — the logo was a <button>
 * calling navigate(), the rest was a tagline and a copyright line. So every
 * indexable page sat at the end of whatever single path led to it, and /book
 * was reachable by a crawler from exactly one place (a provider page) plus the
 * sitemap. Google's own starter guide is blunt about this: "Links are a great
 * way to connect your users and search engines to other parts of your site."
 *
 * Two rules followed from that guide here. The anchors say where they go —
 * "Book an appointment", not "click here" — because that text is what tells
 * Google what the target page is about. And they are real <Link>s, which render
 * <a href>, so they are crawlable; a button that calls navigate() is invisible
 * to a crawler.
 *
 * The Amharic pages are linked from the English ones and vice versa. They are
 * separate indexable URLs with reciprocal hreflang already, and the Amharic
 * side is where the search demand showed up, so leaving them discoverable only
 * through the sitemap was wasting them.
 *
 * Shown only to signed-out visitors: every authenticated page is noindex, and a
 * dashboard does not need a column of marketing links. A crawler is never
 * signed in, so nothing is hidden from it.
 */

const Footer = memo(function Footer() {
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();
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

    const isAmharic = i18n.language?.startsWith('am');

    // Each column is one intent, and every label names its destination.
    const customerLinks = isAmharic
        ? [
            { to: '/am/book', label: 'ቀጠሮ ማስያዝ' },
            { to: '/am/book/clinics', label: 'የክሊኒክ ቀጠሮ' },
        ]
        : [
            { to: '/book', label: t('footer.bookAppointment', 'Book an appointment') },
            { to: '/book/clinics', label: t('footer.bookClinic', 'Book a clinic appointment') },
        ];

    const businessLinks = isAmharic
        ? [
            { to: '/business/login', label: 'የክሊኒክ መግቢያ' },
            { to: '/am/pricing', label: 'ዋጋ' },
            { to: '/am/clinic-queue-system', label: 'የክሊኒክ ወረፋ ሥርዓት' },
        ]
        : [
            { to: '/business/login', label: t('footer.businessLogin', 'Clinic login') },
            { to: '/pricing', label: t('footer.pricing', 'Pricing for clinics') },
            { to: '/clinic-queue-system', label: t('footer.queueGuide', 'Clinic queue system') },
        ];

    const linkClass = 'text-[15px] text-body hover:text-brand hover:underline underline-offset-4';

    return (
        <footer className="bg-subtle text-body border-t border-line pt-12 pb-8 px-4 sm:px-6">
            <div className="max-w-6xl mx-auto">
                {!isAuthenticated && (
                    <nav
                        aria-label={t('footer.navLabel', 'Site links')}
                        className="grid gap-8 sm:grid-cols-2 md:grid-cols-4 pb-10 mb-8 border-b border-line"
                    >
                        <div>
                            <h2 className="font-sans text-ink font-semibold text-[15px] mb-3">
                                {t('footer.forCustomers', 'For patients')}
                            </h2>
                            <ul className="space-y-2.5 list-none p-0">
                                {customerLinks.map(link => (
                                    <li key={link.to}>
                                        <Link to={link.to} className={linkClass}>{link.label}</Link>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div>
                            <h2 className="font-sans text-ink font-semibold text-[15px] mb-3">
                                {t('footer.forBusiness', 'For clinics')}
                            </h2>
                            <ul className="space-y-2.5 list-none p-0">
                                {businessLinks.map(link => (
                                    <li key={link.to}>
                                        <Link to={link.to} className={linkClass}>{link.label}</Link>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div>
                            <h2 className="font-sans text-ink font-semibold text-[15px] mb-3">
                                {t('footer.language', 'Language')}
                            </h2>
                            <ul className="space-y-2.5 list-none p-0">
                                {/* Points at the other language's home page, which is
                                    a separate indexable URL, not a toggle. */}
                                <li>
                                    <Link to={isAmharic ? '/' : '/am'} className={linkClass}>
                                        {isAmharic ? 'Teraye in English' : 'ተራዬ በአማርኛ'}
                                    </Link>
                                </li>
                                <li>
                                    <Link to={isAmharic ? '/am' : '/'} className={linkClass}>
                                        {isAmharic ? 'ተራዬ መግቢያ ገጽ' : t('footer.home', 'Teraye home')}
                                    </Link>
                                </li>
                            </ul>
                        </div>

                        <div>
                            <h2 className="font-sans text-ink font-semibold text-[15px] mb-3">
                                {t('footer.contact', 'Contact')}
                            </h2>
                            <ul className="space-y-2.5 list-none p-0">
                                <li>
                                    <TelegramLink className={linkClass}>Telegram: @easymaz</TelegramLink>
                                </li>
                                <li>
                                    <a href="mailto:info@easymaz.app" className={linkClass}>info@easymaz.app</a>
                                </li>
                            </ul>
                        </div>
                    </nav>
                )}

                <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                    {/* A real anchor when signed out, so the crawler can follow it
                        home from every page; still a button for a signed-in user,
                        whose home is their own dashboard. */}
                    {isAuthenticated ? (
                        <button
                            onClick={() => navigate(getDefaultRoute(role))}
                            className="flex items-center gap-3 hover:opacity-90 transition-opacity"
                        >
                            <FooterMark />
                        </button>
                    ) : (
                        <Link to="/" className="flex items-center gap-3 hover:opacity-90 transition-opacity">
                            <FooterMark />
                        </Link>
                    )}

                    <div className="flex flex-col items-center gap-1 text-sm text-center text-muted">
                        <span>{t('landing.footer', 'Smart appointment booking for Ethiopia')}</span>
                        {/* Signed-in users get no link columns, so their contact
                            links live here instead. */}
                        {isAuthenticated && (
                            <span className="flex flex-wrap justify-center gap-x-2">
                                <TelegramLink className={linkClass}>
                                    {t('footer.contactTelegram', 'Contact us on Telegram')}
                                </TelegramLink>
                                <span aria-hidden="true">·</span>
                                <a href="mailto:info@easymaz.app" className={linkClass}>info@easymaz.app</a>
                            </span>
                        )}
                    </div>

                    <div className="text-sm text-muted flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                        <span>{t('layout.footer', { year: new Date().getFullYear() })}</span>
                        <Link to={isAmharic ? '/am/privacy' : '/privacy'} className={linkClass}>{isAmharic ? 'ግላዊነት' : t('footer.privacy', 'Privacy')}</Link>
                        <Link to={isAmharic ? '/am/terms' : '/terms'} className={linkClass}>{isAmharic ? 'ደንቦች' : t('footer.terms', 'Terms')}</Link>
                    </div>
                </div>
            </div>
        </footer>
    );
});

function TelegramLink({ className, children }: { className: string; children: ReactNode }) {
    return (
        <a href="https://t.me/easymaz" target="_blank" rel="noopener noreferrer" className={className}>
            {children}
        </a>
    );
}

function FooterMark() {
    // One ተ, not two. The badge glyph sat immediately left of a wordmark that
    // already starts with the same character, so the lockup read "ተ ተራዬ".
    return <span className="text-ink font-semibold text-[17px]">ተራዬ Teraye</span>;
}

export default Footer;
