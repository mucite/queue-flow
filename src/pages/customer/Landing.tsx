import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
    Clock,
    CheckCircle,
    XCircle,
    Search,
    CreditCard,
    Bell,
    ArrowRight,
    Users,
    Star,
    Building2,
    Landmark,
    Hospital,
    Banknote,
    FileText,
    ShieldCheck
} from 'lucide-react';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';

export default function Landing() {
    const { t } = useTranslation();
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-white">
            <Header />

            {/* Hero Section */}
            <section className="pt-24 pb-16 px-4 sm:px-6 relative overflow-hidden">
                {/* Background decoration */}
                <div className="absolute inset-0 -z-10">
                    <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-emerald-50 rounded-full blur-3xl opacity-60"></div>
                    <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-blue-50 rounded-full blur-3xl opacity-60"></div>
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
                        <p className="text-sm text-gray-600 mb-8">
                            {t('landing.haveAccount', 'Already have an account?')}{' '}
                            <button
                                onClick={() => navigate('/login')}
                                className="text-emerald-600 hover:text-emerald-700 font-bold underline"
                            >
                                {t('landing.login', 'Login')}
                            </button>
                        </p>
                        <p className="text-sm text-gray-500 flex items-center justify-center gap-2 flex-wrap">
                            <span className="flex items-center gap-1">
                                <CreditCard className="w-4 h-4" />
                                15 birr
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                                <Clock className="w-4 h-4" />
                                Takes 30 seconds
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                                <CheckCircle className="w-4 h-4" />
                                FIN verified
                            </span>
                        </p>

                        {/* Social proof */}
                        <div className="mt-16 pt-12 border-t border-gray-200">
                            <p className="text-xs sm:text-sm text-gray-500 mb-6 uppercase tracking-wide font-semibold flex items-center justify-center gap-2">
                                <Users className="w-4 h-4" />
                                {t('landing.socialProof', 'Trusted by thousands in Addis Ababa')}
                            </p>
                            <div className="flex justify-center items-center gap-4 sm:gap-8 lg:gap-12">
                                <div className="text-center">
                                    <div className="text-2xl sm:text-3xl lg:text-4xl font-black bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">10,000+</div>
                                    <div className="text-xs sm:text-sm text-gray-600 font-medium">{t('landing.bookings', 'bookings')}</div>
                                </div>
                                <div className="text-center">
                                    <div className="text-2xl sm:text-3xl lg:text-4xl font-black bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">3-5h</div>
                                    <div className="text-xs sm:text-sm text-gray-600 font-medium">{t('landing.timeSaved', 'saved per visit')}</div>
                                </div>
                                <div className="text-center">
                                    <div className="text-2xl sm:text-3xl lg:text-4xl font-black bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent flex items-center justify-center gap-1">
                                        4.9
                                        <Star className="w-5 h-5 sm:w-6 sm:h-6 fill-current text-emerald-600" />
                                    </div>
                                    <div className="text-xs sm:text-sm text-gray-600 font-medium">{t('landing.rating', 'user rating')}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Provider Attention Banner */}
            <section className="py-8 px-4 sm:px-6 bg-gradient-to-r from-blue-600 to-blue-500">
                <div className="max-w-6xl mx-auto">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="text-white text-center md:text-left">
                            <h3 className="text-xl sm:text-2xl font-bold mb-1">
                                {t('landing.providerBannerTitle', 'Service Providers: Eliminate Queues, Boost Efficiency')}
                            </h3>
                            <p className="text-blue-100">
                                {t('landing.providerBannerDesc', '30-day free trial • STARTER 1,500 ETB • PROFESSIONAL 2,500 ETB')}
                            </p>
                        </div>
                        <button
                            onClick={() => {
                                const providerSection = document.getElementById('provider-section');
                                if (providerSection) {
                                    providerSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                }
                            }}
                            className="flex-shrink-0 bg-white text-blue-600 px-6 py-3 rounded-lg font-bold shadow-lg hover:shadow-xl hover:scale-105 transition-all inline-flex items-center gap-2"
                        >
                            {t('landing.learnMoreProvider', 'Learn More')}
                            <ArrowRight className="w-4 h-4" />
                        </button>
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
                                <h3 className="text-xl font-bold text-gray-900">{t('landing.beforeTitle', 'Before ተራ')}</h3>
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
                                <h3 className="text-xl font-bold text-gray-900">{t('landing.afterTitle', 'With ተራ')}</h3>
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
                                icon: CreditCard,
                                title: t('landing.step2Title', 'Pay 15 Birr'),
                                desc: t('landing.step2Desc', 'Get queue number')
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
                            { icon: ShieldCheck, name: t('landing.id', 'ID Card') },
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
                            {t('landing.providerMainDesc', 'Eliminate queues, reduce costs, and serve more customers efficiently')}
                        </p>
                    </div>

                    {/* Trial Banner */}
                    <div className="bg-gradient-to-r from-blue-500 to-indigo-500 rounded-2xl p-6 mb-8 text-center shadow-xl">
                        <div className="text-white">
                            <h3 className="text-2xl font-bold mb-2">{t('landing.trialPlan', 'START WITH FREE TRIAL')}</h3>
                            <p className="text-lg opacity-90">{t('landing.trialDesc', 'Try STARTER plan risk-free for 30 days')}</p>
                            <p className="text-sm opacity-75 mt-2">{t('pricing.trial.subtitle', 'No credit card required. Upgrade anytime.')}</p>
                        </div>
                    </div>

                    {/* Pricing Plans */}
                    <div className="grid md:grid-cols-3 gap-8 mb-12">
                        {/* STARTER Plan */}
                        <div className="bg-white rounded-2xl p-8 shadow-lg border-2 border-gray-200 relative">
                            <div className="inline-block bg-blue-100 px-3 py-1 rounded-full text-sm font-bold text-blue-700 mb-4">
                                {t('landing.starterPlan', 'STARTER')}
                            </div>
                            <div className="flex items-baseline gap-2 mb-2">
                                <span className="text-5xl font-black text-gray-900">1,500</span>
                                <span className="text-xl text-gray-600">{t('landing.birr', 'birr')}</span>
                            </div>
                            <p className="text-sm text-gray-500 mb-4">
                                {t('landing.perMonth', 'per month')}
                            </p>
                            <p className="text-base mb-6 text-gray-600 font-medium">
                                {t('landing.starterDesc', 'Perfect for small businesses')}
                            </p>
                            <ul className="space-y-3 mb-8">
                                {[
                                    t('landing.starter1', '3 service locations'),
                                    t('landing.starter2', '1,000 appointments/month'),
                                    t('landing.starter3', '3 service desks'),
                                    t('landing.starter4', 'Basic analytics'),
                                    t('landing.starter5', 'Email support')
                                ].map((item, i) => (
                                    <li key={i} className="flex items-start gap-3">
                                        <CheckCircle className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
                                        <span className="text-gray-700">{item}</span>
                                    </li>
                                ))}
                            </ul>
                            <button
                                onClick={() => navigate('/provider/register?tier=STARTER')}
                                className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 hover:shadow-lg transition-all"
                            >
                                {t('landing.startStarter', 'Start Free Trial')}
                            </button>
                            <p className="text-xs text-center text-gray-500 mt-2">
                                ✨ {t('landing.starterTrial', '30-day free trial included')}
                            </p>
                        </div>

                        {/* PROFESSIONAL Plan (MOST POPULAR) */}
                        <div className="bg-white rounded-2xl p-8 shadow-xl border-2 border-emerald-400 relative transform scale-105">
                            <div className="absolute -top-3 right-8">
                                <div className="bg-emerald-500 px-4 py-1 rounded-full text-sm font-bold shadow-lg text-white">
                                    ⭐ {t('landing.popular', 'MOST POPULAR')}
                                </div>
                            </div>
                            <div className="inline-block bg-emerald-100 px-3 py-1 rounded-full text-sm font-bold text-emerald-700 mb-4">
                                {t('landing.professionalPlan', 'PROFESSIONAL')}
                            </div>
                            <div className="flex items-baseline gap-2 mb-2">
                                <span className="text-5xl font-black text-gray-900">2,500</span>
                                <span className="text-xl text-gray-600">{t('landing.birr', 'birr')}</span>
                            </div>
                            <p className="text-sm text-gray-500 mb-4">
                                {t('landing.perMonth', 'per month')}
                            </p>
                            <p className="text-base mb-6 text-gray-600 font-medium">
                                {t('landing.professionalDesc', 'For Woredas & mid-sized businesses')}
                            </p>
                            <ul className="space-y-3 mb-8">
                                {[
                                    t('landing.professional1', '10 service locations'),
                                    t('landing.professional2', '5,000 appointments/month'),
                                    t('landing.professional3', '10 service desks'),
                                    t('landing.professional4', 'Advanced analytics'),
                                    t('landing.professional5', 'Priority support')
                                ].map((item, i) => (
                                    <li key={i} className="flex items-start gap-3">
                                        <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                                        <span className="text-gray-700">{item}</span>
                                    </li>
                                ))}
                            </ul>
                            <button
                                onClick={() => navigate('/provider/register?tier=PROFESSIONAL')}
                                className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold hover:bg-emerald-700 hover:shadow-lg transition-all"
                            >
                                {t('landing.startProfessional', 'Get Started')}
                            </button>
                            <p className="text-xs text-center text-gray-500 mt-2">
                                {t('landing.professionalPayment', 'Payment required to activate')}
                            </p>
                        </div>

                        {/* ENTERPRISE Plan */}
                        <div className="bg-white rounded-2xl p-8 shadow-lg border-2 border-gray-300 relative">
                            <div className="inline-block bg-gray-900 text-white px-3 py-1 rounded-full text-sm font-bold mb-4">
                                {t('landing.enterprisePlan', 'ENTERPRISE')}
                            </div>
                            <div className="flex items-baseline gap-2 mb-2">
                                <span className="text-4xl font-black text-gray-900">{t('landing.enterprisePrice', 'Custom')}</span>
                            </div>
                            <p className="text-sm text-gray-500 mb-4">
                                {t('landing.perMonth', 'pricing')}
                            </p>
                            <p className="text-base mb-6 text-gray-600 font-medium">
                                {t('landing.enterpriseDesc', 'For banks, hospitals, large organizations')}
                            </p>
                            <ul className="space-y-3 mb-8">
                                {[
                                    t('landing.enterprise1', 'Everything in Professional'),
                                    t('landing.enterprise2', 'Dedicated account manager'),
                                    t('landing.enterprise3', 'Custom integrations'),
                                    t('landing.enterprise4', 'SLA guarantees'),
                                    t('landing.enterprise5', '24/7 phone support')
                                ].map((item, i) => (
                                    <li key={i} className="flex items-start gap-3">
                                        <CheckCircle className="w-5 h-5 text-gray-700 flex-shrink-0 mt-0.5" />
                                        <span className="text-gray-700">{item}</span>
                                    </li>
                                ))}
                            </ul>
                            <button
                                onClick={() => navigate('/provider/register?tier=ENTERPRISE')}
                                className="w-full bg-gray-900 text-white py-3 rounded-xl font-bold hover:bg-gray-800 hover:shadow-lg transition-all"
                            >
                                {t('landing.contactSales', 'Contact Sales')}
                            </button>
                            <p className="text-sm text-gray-500 mt-4 text-center">
                                {t('landing.upgrade', 'Upgrade or downgrade anytime')}
                            </p>
                        </div>
                    </div>

                    {/* Subscription Policy Information */}
                    <div className="bg-gray-50 rounded-xl p-6 mb-8 border border-gray-200">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4">
                            {t('landing.subscriptionPolicies', 'Subscription Policies')}
                        </h3>
                        <ul className="space-y-2 text-sm text-gray-700">
                            <li className="flex items-start gap-2">
                                <CheckCircle className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                                <span><strong>{t('landing.trialPolicyTitle', 'STARTER Free Trial:')}</strong> {t('landing.trialPolicyDesc', 'STARTER plan includes 30-day free trial - no credit card required')}</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                                <span><strong>{t('landing.upgradePolicy', 'Upgrade Path:')}</strong> {t('landing.upgradePolicyDesc', 'Start with STARTER trial, then upgrade to PROFESSIONAL or ENTERPRISE anytime')}</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                                <span>{t('landing.gracePeriodDesc', '3 days grace period after subscription expires')}</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                                <span>{t('landing.flexiblePaymentDesc', 'Pay monthly via Chapa - upgrade or downgrade anytime')}</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                                <span>{t('landing.autoSuspendDesc', 'Service suspended if payment expires - reactivate anytime by paying')}</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                                <span>{t('landing.instantUpgradeDesc', 'Instant upgrades and downgrades with no penalties')}</span>
                            </li>
                        </ul>
                    </div>

                    {/* Success Story */}
                    <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-2xl p-8 border-2 border-emerald-200">
                        <div className="flex items-start gap-4 mb-4">
                            <div className="w-12 h-12 bg-emerald-600 rounded-lg flex items-center justify-center flex-shrink-0">
                                <Landmark className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <div className="text-sm text-emerald-600 font-semibold uppercase mb-1">
                                    {t('landing.successStory', 'Success Story')}
                                </div>
                                <p className="text-gray-700 italic mb-2">
                                    {t('landing.successQuote', '"We eliminated crowded waiting areas and now serve 200+ customers daily with zero chaos. Staff efficiency improved dramatically."')}
                                </p>
                                <p className="text-sm text-gray-600 font-medium">
                                    {t('landing.successAttribution', '— Government Office, Addis Ababa')}
                                </p>
                            </div>
                        </div>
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

            <Footer />
        </div>
    );
}
