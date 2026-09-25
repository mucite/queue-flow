import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clock, ExternalLink, MapPin } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import { usePageMeta } from '../../hooks/usePageMeta';
import { safeExternalUrl } from '../../utils/sanitize';
import { savePendingBooking } from '../../utils/pendingBooking';

/**
 * A public page per approved service, at /p/<publicSlug>.
 *
 * Bing shows people searching for a named venue plus "online booking" —
 * "mkrez hospital addis ababa online booking". Nothing here could answer that
 * before: every listing sat behind auth, so the best a searcher found was a
 * generic landing page. One page per venue is what turns that demand into
 * traffic, and it grows with every business onboarded rather than staying at a
 * fixed handful of marketing URLs.
 *
 * Reads /api/public/providers/:slug, which publishes an allow-listed set of
 * fields for ACTIVE services only.
 */

interface PublicProvider {
    _id: string;
    name: string;
    providerName?: string;
    category?: string;
    subCity?: string;
    woreda?: string;
    address?: string;
    buildingName?: string;
    area?: string;
    landmark?: string;
    mapUrl?: string;
    publicSlug: string;
    branch?: string;
    startTime?: string;
    endTime?: string;
    availableDays?: number[];
}

const CATEGORY_LABEL: Record<string, string> = {
    PASSPORT_IMMIGRATION: 'Passport & Immigration',
    TRANSPORT_VEHICLES: 'Transport & Vehicles',
    CIVIL_REGISTRATION: 'Civil Registration',
    TAX_REVENUE: 'Tax & Revenue',
    MAJOR_HOSPITALS: 'Hospital',
    BUSINESS_TRADE: 'Business & Trade',
    BANKING_FINANCE: 'Bank',
    EMBASSY_CONSULAR: 'Embassy & Consular',
    LEGAL_NOTARY: 'Legal & Notary',
    LAND_PROPERTY: 'Land & Property',
    BEAUTY_SALON: 'Salon & Barber',
    OTHER: 'Service',
};

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const locationLine = (p: PublicProvider) =>
    [p.buildingName, p.address, p.area, p.subCity, p.woreda && `Woreda ${p.woreda}`]
        .filter(Boolean)
        .join(' · ');

export default function ProviderPage() {
    const navigate = useNavigate();
    const { slug = '' } = useParams();
    const { t } = useTranslation();
    // Keyed by slug so the result of a previous slug is never shown for a new
    // one; loading is derived from that rather than reset inside the effect.
    const [result, setResult] = useState<{ slug: string; provider: PublicProvider | null }>();

    useEffect(() => {
        let cancelled = false;

        fetch(`/api/public/providers/${encodeURIComponent(slug)}`)
            .then(res => (res.ok ? (res.json() as Promise<PublicProvider>) : Promise.reject(res.status)))
            .then(data => {
                if (!cancelled) setResult({ slug, provider: data });
            })
            .catch(() => {
                if (!cancelled) setResult({ slug, provider: null });
            });

        return () => {
            cancelled = true;
        };
    }, [slug]);

    const settled = result?.slug === slug;
    const provider = settled ? result.provider : null;
    const state = !settled ? 'loading' : provider ? 'ready' : 'missing';

    const displayName = provider
        ? [provider.providerName, provider.name].filter(Boolean).join(', ')
        : '';
    const category = provider?.category ? CATEGORY_LABEL[provider.category] ?? 'Service' : '';
    const where = provider ? locationLine(provider) : '';

    const schema = useMemo(() => {
        if (!provider) return [];
        return [
            {
                '@context': 'https://schema.org',
                '@type': 'LocalBusiness',
                name: displayName,
                url: `https://teraye.com/p/${provider.publicSlug}`,
                address: {
                    '@type': 'PostalAddress',
                    streetAddress: [provider.buildingName, provider.address].filter(Boolean).join(', ') || undefined,
                    addressLocality: provider.subCity || 'Addis Ababa',
                    addressCountry: 'ET',
                },
                ...(provider.startTime && provider.endTime
                    ? {
                          openingHoursSpecification: {
                              '@type': 'OpeningHoursSpecification',
                              opens: provider.startTime,
                              closes: provider.endTime,
                              ...(provider.availableDays?.length
                                  ? { dayOfWeek: provider.availableDays.map(d => DAYS[d]).filter(Boolean) }
                                  : {}),
                          },
                      }
                    : {}),
                potentialAction: {
                    '@type': 'ReserveAction',
                    target: `https://teraye.com/p/${provider.publicSlug}`,
                    name: 'Book an appointment',
                },
            },
        ];
    }, [provider, displayName]);

    usePageMeta({
        title: provider
            ? `${displayName}, Book Online · ተራዬ Teraye`
            : 'Book Online · ተራዬ Teraye',
        description: provider
            ? `Book an appointment at ${displayName}${where ? `, ${where}` : ''}. Free for customers, with SMS reminders and live queue position on Teraye.`
            : 'Book appointments at clinics, banks, salons and government offices across Ethiopia.',
        structuredData: schema,
        // A listing that is gone still answers 200 with "this listing is not
        // available", which Google counts as a soft 404 and keeps indexed as a
        // thin page. Once the lookup has come back empty, say so.
        //
        // Only on 'missing'. Testing `!provider` as well looked equivalent and
        // was not: provider is also null while the request is in flight, so a
        // real listing advertised noindex until its fetch landed, and a crawler
        // that snapshotted early would have taken it at its word.
        robots: state === 'missing' ? 'noindex, follow' : undefined,
    });

    if (state === 'loading') {
        return (
            <Layout>
                <div className="max-w-3xl mx-auto py-16 text-center text-gray-500">
                    {t('common.loading', 'Loading…')}
                </div>
            </Layout>
        );
    }

    if (state === 'missing' || !provider) {
        return (
            <Layout>
                <div className="max-w-3xl mx-auto py-16 text-center">
                    <h1 className="text-2xl font-black text-gray-900 mb-3">
                        {t('provider.notFoundHeading', 'This listing is not available')}
                    </h1>
                    <p className="text-gray-600 mb-8">
                        {t('provider.notFoundBody', 'It may have been removed, or it is not taking online bookings yet.')}
                    </p>
                    <Link to="/book" className="px-6 py-3 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition">
                        {t('provider.notFoundCta', 'Find somewhere to book')}
                    </Link>
                </div>
            </Layout>
        );
    }

    const mapHref = provider.mapUrl ? safeExternalUrl(provider.mapUrl) : '';

    return (
        <Layout>
            <article className="max-w-3xl mx-auto">
                <header className="pt-4 pb-8">
                    {category && (
                        <span className="inline-block bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-full text-xs font-bold mb-4 border border-emerald-100">
                            {category}
                        </span>
                    )}
                    <h1 className="text-3xl sm:text-4xl font-black text-gray-900 leading-tight">{displayName}</h1>
                    {provider.branch && <p className="mt-2 text-gray-500 font-medium">{provider.branch}</p>}
                </header>

                <dl className="grid gap-4 sm:grid-cols-2 mb-8">
                    {where && (
                        <div className="bg-white rounded-2xl border border-gray-100 p-5">
                            <dt className="flex items-center gap-2 text-xs font-bold text-emerald-700 mb-2">
                                <MapPin className="w-4 h-4" aria-hidden="true" />
                                {t('provider.where', 'Where')}
                            </dt>
                            <dd className="text-gray-800 font-medium leading-relaxed">{where}</dd>
                            {provider.landmark && (
                                <dd className="text-sm text-gray-500 mt-1">
                                    {t('provider.landmark', 'Near')} {provider.landmark}
                                </dd>
                            )}
                        </div>
                    )}

                    {provider.startTime && provider.endTime && (
                        <div className="bg-white rounded-2xl border border-gray-100 p-5">
                            <dt className="flex items-center gap-2 text-xs font-bold text-emerald-700 mb-2">
                                <Clock className="w-4 h-4" aria-hidden="true" />
                                {t('provider.hours', 'Opening hours')}
                            </dt>
                            <dd className="text-gray-800 font-medium">
                                {provider.startTime} – {provider.endTime}
                            </dd>
                            {provider.availableDays?.length ? (
                                <dd className="text-sm text-gray-500 mt-1">
                                    {provider.availableDays.map(d => DAYS[d]?.slice(0, 3)).filter(Boolean).join(', ')}
                                </dd>
                            ) : null}
                        </div>
                    )}
                </dl>

                <div className="bg-gradient-to-br from-emerald-600 to-teal-600 rounded-3xl px-6 py-10 text-center text-white mb-8">
                    <h2 className="text-2xl font-black mb-3">
                        {t('provider.bookHeading', 'Book your appointment')}
                    </h2>
                    <p className="text-emerald-50 mb-7 max-w-md mx-auto">
                        {t('provider.bookBody', 'Reserve your turn and arrive at your time. Free, with an SMS reminder before your turn.')}
                    </p>
                    {/* Straight to date & time for this service: a visitor who came from
                        the business's own website should not have to find it again.
                        Logged-out visitors log in first; the hand-off waits for them. */}
                    <button
                        type="button"
                        onClick={() => {
                            const booking = { serviceId: provider._id, subcity: provider.subCity || '' };
                            if (localStorage.getItem('role') === 'CUSTOMER') {
                                navigate('/book', { state: { rebook: booking } });
                            } else {
                                savePendingBooking(booking);
                                navigate('/login');
                            }
                        }}
                        className="inline-block px-8 py-3.5 rounded-xl bg-white text-emerald-700 font-bold hover:bg-emerald-50 transition"
                    >
                        {t('provider.bookCta', 'Book Appointment')}
                    </button>
                </div>

                {mapHref && (
                    <p className="text-center mb-10">
                        <a
                            href={mapHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-emerald-700 font-semibold hover:underline"
                        >
                            <ExternalLink className="w-4 h-4" aria-hidden="true" />
                            {t('provider.directions', 'Get directions')}
                        </a>
                    </p>
                )}

                <p className="text-center text-sm text-gray-500 pb-10">
                    {t('provider.ownerPrompt', 'Is this your business?')}{' '}
                    <Link to="/business/login" className="text-emerald-700 font-semibold hover:underline">
                        {t('provider.ownerLink', 'Manage it on Teraye')}
                    </Link>
                </p>
            </article>
        </Layout>
    );
}
