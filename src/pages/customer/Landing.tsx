import { useLocation, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useCanonical } from '../../hooks/useCanonical';
import {
    Clock,
    CheckCircle,
    XCircle,
    Search,
    CalendarCheck,
    Bell,
    ArrowRight,
    Star,
    Building2,
    Landmark,
    Hospital,
    Banknote,
    FileText,
    ShieldCheck,
    Stethoscope,
    Scissors,
    Car,
    HelpCircle
} from 'lucide-react';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { TIERS } from '../../config/pricing';

export default function Landing() {
    useCanonical('https://teraye.com/');
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();

    // The header's Business tab points at /#business rather than its own route,
    // since the business audience is a section of this page.
    useEffect(() => {
        if (location.hash !== '#business') return;
        document.getElementById('provider-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, [location.hash]);

    const scrollToProviderSection = () => {
        document.getElementById('provider-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    return (
        <div className="min-h-screen bg-white">
            <Header />

            {/* Hero Section */}
            <section className="pt-24 pb-16 px-4 sm:px-6 relative overflow-hidden">
                {/* Background decoration */}
                <div className="absolute inset-0 -z-10">
                    <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-emerald-50 rounded-full blur-3xl opacity-60"></div>
                    <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-teal-50 rounded-full blur-3xl opacity-60"></div>
                </div>

                <div className="max-w-7xl mx-auto">
                    <div className="text-center max-w-4xl mx-auto pt-12">
                        {/* Pain badge */}
                        <div className="inline-flex items-center gap-2 bg-red-50 text-red-700 px-5 py-2.5 rounded-full mb-8 border border-red-100">
                            <XCircle className="w-4 h-4" />
                            <span className="font-semibold text-sm">
                                {t('landing.pain', 'Tired of wasting hours in line?')}
                            </span>
                        </div>

                        {/* Main headline */}
                        <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black text-gray-900 leading-[1.1] mb-6">
                            {t('landing.heroTitle', 'Your time is')}
                            <br />
                            <span className="bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 bg-clip-text text-transparent">
                                {t('landing.heroHighlight', 'too valuable')}
                            </span>
                        </h1>

                        {/* Solution */}
                        <p className="text-2xl sm:text-3xl text-gray-800 mb-3 font-semibold">
                            {t('landing.solution', 'Reserve your turn from home.')}
                        </p>
                        <p className="text-xl text-gray-600 mb-10 max-w-2xl mx-auto">
                            {t('landing.subSolution', 'Arrive when it\'s your turn. Save 3-5 hours every visit.')}
                        </p>

                        {/* CTA */}
                        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-4">
                            <button
                                onClick={() => navigate('/book')}
                                className="group relative bg-gradient-to-r from-emerald-600 to-emerald-500 text-white px-12 py-5 rounded-2xl font-bold text-xl shadow-xl hover:shadow-2xl transition-all hover:scale-[1.02] overflow-hidden"
                            >
                                <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
                                <span className="relative flex items-center gap-2">
                                    {t('landing.cta', 'Book Appointment')}
                                    <ArrowRight className="w-5 h-5" />
                                </span>
                            </button>
                        </div>
                        <p className="text-sm text-gray-500 flex items-center justify-center gap-2 flex-wrap">
                            <span className="flex items-center gap-1">
                                <CheckCircle className="w-4 h-4 text-emerald-600" />
                                {t('landing.free', 'Free for customers')}
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                                <Clock className="w-4 h-4" />
                                {t('landing.quick', 'Takes 30 seconds')}
                            </span>
                        </p>

                    </div>
                </div>
            </section>

            {/* Provider Attention Banner */}
            {/* Business band. Blue was the only saturated non-brand hue on the page
                and read as a slab dropped between the hero and the sections below.
                Deep teal keeps it in the family the hero already ends on, while
                staying distinct from the emerald used for customer actions. */}
            <section className="py-10 px-4 sm:px-6 bg-gradient-to-br from-teal-50 via-emerald-50 to-teal-100 border-y border-teal-100 relative overflow-hidden">
                <div className="absolute inset-0 -z-0 pointer-events-none">
                    <div className="absolute -top-24 right-0 w-[420px] h-[420px] bg-teal-200/40 rounded-full blur-3xl"></div>
                    <div className="absolute -bottom-32 left-10 w-[360px] h-[360px] bg-emerald-200/30 rounded-full blur-3xl"></div>
                </div>
                <div className="max-w-6xl mx-auto relative">
                    {/* A waiting room: people sat in a row of chairs, which is the
                        thing this product removes. Decorative, so hidden from
                        assistive tech, and held at low stroke opacity so the copy
                        over it is unaffected.

                        The container stops short of the right-hand edge so the
                        drawing never runs underneath the two buttons, and is hidden
                        Positioned inside the centred content container rather than
                        the full-bleed section: the buttons live in that container,
                        so sharing its coordinate space is what keeps the reserved
                        gutter stable instead of drifting apart on wide screens. */}
                    <div className="hidden lg:block absolute inset-y-0 left-0 right-[38%] pointer-events-none">
                        <svg
                            aria-hidden="true"
                            className="w-full h-full"
                            viewBox="0 0 720 92"
                            preserveAspectRatio="xMinYMax slice"
                            fill="none"
                        >
                            <line x1="0" y1="86" x2="720" y2="86" stroke="#0f766e" strokeOpacity="0.16" strokeWidth="1.5" />

                            {/* Seated in profile, facing the front of the queue.
                                Filled silhouettes rather than outlines: at this size
                                and opacity, line art read as furniture instead of
                                people. The viewBox matches the container's aspect,
                                since a taller one gets sliced and takes the heads
                                off. */}
                            {[
                                { x: 70, o: 0.10 }, { x: 178, o: 0.13 }, { x: 286, o: 0.16 },
                                { x: 394, o: 0.19 }, { x: 502, o: 0.22 }, { x: 610, o: 0.25 },
                            ].map(({ x, o }) => (
                                <g key={x}>
                                    {/* chair, drawn behind the figure */}
                                    <g stroke="#0f766e" strokeOpacity={o * 0.5} strokeWidth="1.8" strokeLinecap="round">
                                        <path d={`M${x - 13} 65 h29`} />
                                        <path d={`M${x - 13} 65 v-26`} />
                                        <path d={`M${x - 13} 65 v21`} />
                                        <path d={`M${x + 15} 65 v21`} />
                                    </g>

                                    <g fill="#0f766e" fillOpacity={o}>
                                        <circle cx={x - 3} cy="33" r="7" />
                                        {/* torso, leaning back into the chair */}
                                        <rect x={x - 8} y="39" width="11" height="25" rx="5.5"
                                              transform={`rotate(-6 ${x - 2} 51)`} />
                                        {/* upper arm resting toward the lap */}
                                        <rect x={x - 1} y="44" width="6" height="17" rx="3"
                                              transform={`rotate(-22 ${x + 2} 52)`} />
                                        {/* thigh forward, shin down, foot on the floor */}
                                        <rect x={x - 4} y="58" width="23" height="9" rx="4.5" />
                                        <rect x={x + 12} y="62" width="8" height="21" rx="3.5" />
                                        <rect x={x + 10} y="80" width="15" height="5.5" rx="2.5" />
                                    </g>
                                </g>
                            ))}
                        </svg>
                    </div>

                    <div
                        role="button"
                        tabIndex={0}
                        onClick={scrollToProviderSection}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                scrollToProviderSection();
                            }
                        }}
                        aria-label={t('landing.providerBannerTitle', 'For Service Providers')}
                        className="group cursor-pointer flex flex-col md:flex-row items-center justify-between gap-4 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
                    >
                        <div className="text-gray-900 text-center md:text-left">
                            <h3 className="text-xl sm:text-2xl font-bold mb-1">
                                {t('landing.providerBannerTitle', 'For Service Providers')}
                            </h3>
                            <p className="text-gray-800 font-medium max-w-xl">
                                {t('landing.providerBannerDesc', 'Give your customers a modern booking experience. Plans from {{starter}} ETB/mo. Cancel anytime.', { starter: TIERS.STARTER.priceEtb.toLocaleString() })}
                            </p>
                        </div>
                        {/* No buttons of its own: the band itself is the target,
                            so the provider path is one CTA (Register) further down
                            instead of three competing ones on the way there. */}
                        <div className="flex-shrink-0 w-12 h-12 rounded-full bg-teal-700 text-white flex items-center justify-center shadow-lg shadow-teal-200 group-hover:bg-teal-800 group-hover:scale-105 transition-all">
                            <ArrowRight className="w-5 h-5" />
                        </div>
                    </div>
                </div>
            </section>

            {/* Before/After Comparison */}
            <section className="py-16 px-4 sm:px-6 bg-gray-50">
                <div className="max-w-5xl mx-auto">
                    <div className="grid md:grid-cols-2 gap-6">
                        {/* Before */}
                        <div className="bg-white border-2 border-red-200 rounded-2xl p-6">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 bg-red-500 rounded-lg flex items-center justify-center">
                                    <XCircle className="w-5 h-5 text-white" />
                                </div>
                                <h3 className="text-xl font-bold text-gray-900">{t('landing.beforeTitle', 'Before Teraye')}</h3>
                            </div>
                            <ul className="space-y-3">
                                {[
                                    t('landing.pain1', 'Wake up at 5 AM'),
                                    t('landing.pain2', 'Wait for hours'),
                                    t('landing.pain3', 'Lose 3-5 hours')
                                ].map((text, i) => (
                                    <li key={i} className="flex items-center gap-2 text-gray-700">
                                        <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                                        <span>{text}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* After */}
                        <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border-2 border-emerald-300 rounded-2xl p-6">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 bg-emerald-600 rounded-lg flex items-center justify-center">
                                    <CheckCircle className="w-5 h-5 text-white" />
                                </div>
                                <h3 className="text-xl font-bold text-gray-900">{t('landing.afterTitle', 'With Teraye')}</h3>
                            </div>
                            <ul className="space-y-3 mb-4">
                                {[
                                    t('landing.benefit1', 'Book in 30 seconds'),
                                    t('landing.benefit2', 'Stay home'),
                                    t('landing.benefit3', 'Get SMS reminder')
                                ].map((text, i) => (
                                    <li key={i} className="flex items-center gap-2 text-gray-900 font-medium">
                                        <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                        <span>{text}</span>
                                    </li>
                                ))}
                            </ul>
                            <p className="text-center text-lg font-bold text-emerald-700 pt-4 border-t border-emerald-200">
                                {t('landing.result', 'Save 3-5 hours!')}
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* How It Works */}
            <section className="py-16 px-4 sm:px-6 bg-white">
                <div className="max-w-5xl mx-auto">
                    <div className="text-center mb-12">
                        <h2 className="text-3xl sm:text-4xl font-black text-gray-900 mb-2">
                            {t('landing.howTitle', 'How It Works')}
                        </h2>
                        <p className="text-lg text-gray-600">
                            {t('landing.howSubtitle', 'Three simple steps')}
                        </p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-6">
                        {[
                            {
                                num: '1',
                                icon: Search,
                                title: t('landing.step1Title', 'Pick Service'),
                                desc: t('landing.step1Desc', 'Choose what you need')
                            },
                            {
                                num: '2',
                                icon: CalendarCheck,
                                title: t('landing.step2Title', 'Confirm Booking'),
                                desc: t('landing.step2Desc', 'Get your queue number — no payment needed')
                            },
                            {
                                num: '3',
                                icon: Bell,
                                title: t('landing.step3Title', 'Get Notified'),
                                desc: t('landing.step3Desc', 'Arrive when ready')
                            }
                        ].map((step) => (
                            <div key={step.num} className="text-center bg-gray-50 rounded-xl p-6 border border-gray-100">
                                <div className="w-12 h-12 bg-emerald-600 text-white rounded-lg flex items-center justify-center text-xl font-bold mx-auto mb-4">
                                    {step.num}
                                </div>
                                <step.icon className="w-12 h-12 mx-auto mb-4 text-gray-400" strokeWidth={1.5} />
                                <h3 className="text-lg font-bold text-gray-900 mb-2">{step.title}</h3>
                                <p className="text-gray-600 text-sm">{step.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Services Showcase */}
            <section className="py-16 px-4 sm:px-6 bg-gray-50">
                <div className="max-w-5xl mx-auto text-center">
                    <h2 className="text-3xl sm:text-4xl font-black text-gray-900 mb-3">
                        {t('landing.servicesTitle', 'Works Everywhere')}
                    </h2>
                    <p className="text-lg text-gray-600 mb-10">
                        {t('landing.servicesSubtitle', 'Government offices, banks, hospitals, and more')}
                    </p>
                    <div className="flex flex-wrap justify-center gap-3">
                        {[
                            { icon: Landmark, name: t('landing.passport', 'Passport') },
                            { icon: Banknote, name: t('landing.banks', 'Banks') },
                            { icon: Hospital, name: t('landing.hospitals', 'Hospitals') },
                            { icon: ShieldCheck, name: t('landing.id', 'Fayda & IDs') },
                            { icon: FileText, name: t('landing.license', 'License') },
                            { icon: Building2, name: t('landing.kebele', 'Kebele') }
                        ].map((service, i) => (
                            <div key={i} className="bg-white rounded-lg px-5 py-3 shadow-sm border border-gray-200 flex items-center gap-2">
                                <service.icon className="w-5 h-5 text-emerald-600" />
                                <span className="font-semibold text-gray-900">{service.name}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* PROVIDER SECTION */}
            <section id="provider-section" className="py-20 px-4 sm:px-6 bg-gradient-to-b from-white to-gray-50">
                <div className="max-w-6xl mx-auto">
                    {/* Section Header */}
                    <div className="text-center mb-12">
                        <h2 className="text-3xl sm:text-4xl font-black text-gray-900 mb-3">
                            {t('landing.providerMainTitle', 'For Service Providers')}
                        </h2>
                        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                            {t('landing.providerMainDesc', 'Flat monthly pricing. No per-booking fees, no commissions. Pick the plan that fits your business.')}
                        </p>
                    </div>

                    <div className="grid md:grid-cols-2 gap-8 mb-12">
                        <div className="bg-white rounded-2xl p-8 shadow-lg border-2 border-gray-200">
                            <h3 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                                <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center text-white font-bold">✓</div>
                                {t('landing.providerFeatures', 'What You Get')}
                            </h3>
                            <ul className="space-y-4">
                                {[
                                    t('landing.providerFeature1', 'Online booking page for customers'),
                                    t('landing.providerFeature2', 'Queue & appointment management'),
                                    t('landing.providerFeature3', 'Staff and multi-desk support'),
                                    t('landing.providerFeature4', 'SMS reminders to reduce no-shows'),
                                    t('landing.providerFeature5', 'Customer block controls for repeat no-shows'),
                                    t('landing.providerFeature6', 'Telegram Mini App (Multi-Staff & Multi-Branch)'),
                                    t('landing.providerFeature7', 'Analytics & reports'),
                                    t('landing.providerFeature8', 'Email / priority support')
                                ].map((item, i) => (
                                    <li key={i} className="flex items-start gap-3">
                                        <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                                        <span className="text-gray-700">{item}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="bg-white rounded-2xl p-8 shadow-lg border-2 border-teal-200">
                            <h3 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                                <div className="w-8 h-8 bg-teal-700 rounded-lg flex items-center justify-center text-white font-bold">$</div>
                                {t('landing.providerPricing', 'Prepay Plans')}
                            </h3>
                            <div className="space-y-4">
                                {[TIERS.STARTER, TIERS.GROWTH, TIERS.PRO].map(tier => (
                                    <div key={tier.key} className="flex items-center justify-between p-4 rounded-lg border border-gray-100 bg-gray-50">
                                        <div>
                                            <div className="font-bold text-gray-900">{t(`pricing.tier_${tier.key}_label`, tier.label)}</div>
                                            <div className="text-xs text-gray-500">{t(`pricing.tier_${tier.key}_target`, tier.target)}</div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-xl font-black text-gray-900">{tier.priceEtb.toLocaleString()}</div>
                                            <div className="text-xs text-gray-500">ETB / {t('subscribe.monthShort', 'mo')} · 3 {t('subscribe.monthShort', 'mo')} {i18n.language === 'am' ? 'በትንሹ' : 'min'}</div>
                                        </div>
                                    </div>
                                ))}
                                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-center">
                                    {t('landing.setupFeeNote', '★ Setup fee: 500–800 birr (collect before setup day) — applies to all tiers')}
                                </p>
                                <button
                                    onClick={() => navigate('/pricing')}
                                    className="w-full text-center text-sm font-bold text-teal-700 hover:text-teal-800 py-2"
                                >
                                    {t('landing.seeFullPricing', 'See full pricing comparison →')}
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="text-center">
                        <button
                            onClick={() => navigate('/provider/register')}
                            className="group relative bg-gradient-to-r from-emerald-600 to-emerald-500 text-white px-12 py-5 rounded-2xl font-bold text-lg shadow-xl hover:shadow-2xl transition-all hover:scale-[1.02] inline-flex items-center gap-2"
                        >
                            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 rounded-2xl"></div>
                            <span className="relative">{t('landing.getStartedProvider', 'Register your business')} <ArrowRight className="w-5 h-5 inline ml-2" /></span>
                        </button>
                        <p className="text-sm text-gray-600 mt-4">
                            {t('landing.businessHaveAccount', 'Already registered your business?')}{' '}
                            <button
                                onClick={() => navigate('/business/login')}
                                className="text-teal-700 hover:text-teal-800 font-bold underline"
                            >
                                {t('common.login', 'Log in')}
                            </button>
                        </p>
                    </div>
                </div>
            </section>

            {/* Testimonials */}
            <section className="py-16 px-4 sm:px-6 bg-white">
                <div className="max-w-5xl mx-auto">
                    <h2 className="text-3xl sm:text-4xl font-black text-gray-900 text-center mb-10">
                        {t('landing.testimonialsTitle', 'What Customers Say')}
                    </h2>
                    <div className="grid md:grid-cols-3 gap-4">
                        {[
                            {
                                name: 'አሌክስ ተ.',
                                quote: t('landing.testimonial1', '"Saved me 5 hours!"')
                            },
                            {
                                name: 'ሳራ መ.',
                                quote: t('landing.testimonial2', '"Got SMS reminder. Perfect!"')
                            },
                            {
                                name: 'ዳዊት አ.',
                                quote: t('landing.testimonial3', '"So simple to use."')
                            }
                        ].map((testimonial, i) => (
                            <div key={i} className="bg-gray-50 rounded-xl p-5 border border-gray-200">
                                <div className="flex gap-1 mb-3">
                                    {[...Array(5)].map((_, i) => (
                                        <Star key={i} className="w-4 h-4 text-yellow-400 fill-current" />
                                    ))}
                                </div>
                                <p className="text-gray-700 italic mb-3">{testimonial.quote}</p>
                                <p className="text-sm font-semibold text-gray-900">{testimonial.name}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Use Cases — SEO keyword-rich */}
            <section className="py-16 px-4 sm:px-6 bg-white">
                <div className="max-w-6xl mx-auto">
                    <div className="text-center mb-12">
                        <h2 className="text-3xl sm:text-4xl font-black text-gray-900 mb-3">
                            {t('landing.useCasesTitle', 'Online appointment booking for every business in Ethiopia')}
                        </h2>
                        <p className="text-lg text-gray-600 max-w-3xl mx-auto">
                            {t('landing.useCasesSubtitle', 'From Addis Ababa clinics to regional banks — Teraye handles queues and bookings for service providers across Ethiopia.')}
                        </p>
                    </div>
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {[
                            { icon: Stethoscope, title: t('landing.useCaseClinicTitle'), desc: t('landing.useCaseClinicDesc') },
                            { icon: Hospital,    title: t('landing.useCaseHospitalTitle'), desc: t('landing.useCaseHospitalDesc') },
                            { icon: Banknote,    title: t('landing.useCaseBankTitle'), desc: t('landing.useCaseBankDesc') },
                            { icon: Scissors,    title: t('landing.useCaseSalonTitle'), desc: t('landing.useCaseSalonDesc') },
                            { icon: Car,         title: t('landing.useCaseDrivingTitle'), desc: t('landing.useCaseDrivingDesc') },
                            { icon: ShieldCheck, title: t('landing.useCaseGovTitle'), desc: t('landing.useCaseGovDesc') },
                        ].map((u, i) => (
                            <article key={i} className="bg-gray-50 border border-gray-200 rounded-xl p-6 hover:border-emerald-300 hover:shadow-md transition">
                                <div className="w-11 h-11 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mb-4">
                                    <u.icon className="w-5 h-5" />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900 mb-2">{u.title}</h3>
                                <p className="text-sm text-gray-600 leading-relaxed">{u.desc}</p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* FAQ */}
            <section className="py-16 px-4 sm:px-6 bg-gray-50">
                <div className="max-w-3xl mx-auto">
                    <div className="text-center mb-10">
                        <div className="inline-flex items-center gap-2 text-emerald-700 bg-emerald-100 px-3 py-1 rounded-full text-xs font-semibold mb-4">
                            <HelpCircle className="w-4 h-4" />
                            FAQ
                        </div>
                        <h2 className="text-3xl sm:text-4xl font-black text-gray-900 mb-3">
                            {t('landing.faqTitle', 'Frequently asked questions')}
                        </h2>
                        <p className="text-gray-600">
                            {t('landing.faqSubtitle', 'Everything you need to know about booking appointments in Ethiopia with Teraye.')}
                        </p>
                    </div>
                    <div className="space-y-3">
                        {[1, 2, 3, 4, 5].map((n) => (
                            <details key={n} className="group bg-white rounded-xl border border-gray-200 px-5 py-4 open:shadow-md transition">
                                <summary className="flex items-center justify-between cursor-pointer list-none">
                                    <span className="font-bold text-gray-900 pr-4">{t(`landing.faq${n}Q`)}</span>
                                    <ArrowRight className="w-4 h-4 text-gray-400 group-open:rotate-90 transition flex-shrink-0" />
                                </summary>
                                <p className="mt-3 text-gray-700 leading-relaxed text-sm">{t(`landing.faq${n}A`)}</p>
                            </details>
                        ))}
                    </div>
                </div>
            </section>

            <Footer />
        </div>
    );
}
