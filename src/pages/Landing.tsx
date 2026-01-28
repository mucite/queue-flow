import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
    Clock,
    Smartphone,
    CheckCircle,
    XCircle,
    Sun,
    Hourglass,
    Frown,
    Home,
    MessageSquare,
    Sparkles,
    Search,
    CreditCard,
    Bell,
    ArrowRight,
    Users,
    Star,
    TrendingUp,
    Building2,
    Landmark,
    Hospital,
    Banknote,
    FileText,
    ShieldCheck
} from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';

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
                        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-8">
                            <button
                                onClick={() => navigate('/fin-auth')}
                                className="group relative bg-gradient-to-r from-emerald-600 to-emerald-500 text-white px-12 py-5 rounded-2xl font-bold text-xl shadow-xl hover:shadow-2xl transition-all hover:scale-[1.02] overflow-hidden"
                            >
                                <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
                                <span className="relative flex items-center gap-2">
                                    {t('landing.cta', 'Get My Queue Number')}
                                    <ArrowRight className="w-5 h-5" />
                                </span>
                            </button>
                        </div>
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
                            <p className="text-sm text-gray-500 mb-6 uppercase tracking-wide font-semibold flex items-center justify-center gap-2">
                                <Users className="w-4 h-4" />
                                {t('landing.socialProof', 'Trusted by thousands in Addis Ababa')}
                            </p>
                            <div className="flex justify-center items-center gap-12 flex-wrap">
                                <div>
                                    <div className="text-4xl font-black bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">10,000+</div>
                                    <div className="text-sm text-gray-600 font-medium">{t('landing.bookings', 'bookings')}</div>
                                </div>
                                <div>
                                    <div className="text-4xl font-black bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">3-5h</div>
                                    <div className="text-sm text-gray-600 font-medium">{t('landing.timeSaved', 'saved per visit')}</div>
                                </div>
                                <div>
                                    <div className="text-4xl font-black bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent flex items-center gap-1">
                                        4.9
                                        <Star className="w-6 h-6 fill-current text-emerald-600" />
                                    </div>
                                    <div className="text-sm text-gray-600 font-medium">{t('landing.rating', 'user rating')}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Before/After Comparison */}
            <section className="py-24 px-4 sm:px-6 bg-gradient-to-b from-gray-50 to-white">
                <div className="max-w-6xl mx-auto">
                    <div className="grid lg:grid-cols-2 gap-8">
                        {/* Before */}
                        <div className="relative group">
                            <div className="absolute -inset-1 bg-gradient-to-r from-red-500 to-orange-500 rounded-3xl opacity-20 group-hover:opacity-30 blur transition-opacity"></div>
                            <div className="relative bg-white border-2 border-red-200 rounded-3xl p-8 h-full">
                                <div className="flex items-center gap-3 mb-8">
                                    <div className="w-14 h-14 bg-gradient-to-br from-red-500 to-red-600 rounded-2xl flex items-center justify-center shadow-lg">
                                        <XCircle className="w-7 h-7 text-white" />
                                    </div>
                                    <div>
                                        <h3 className="text-2xl font-bold text-gray-900">{t('landing.beforeTitle', 'Before ተራ')}</h3>
                                        <p className="text-sm text-red-600 font-semibold">The old way</p>
                                    </div>
                                </div>
                                <ul className="space-y-5">
                                    {[
                                        { icon: Frown, text: t('landing.pain1', 'Wake up at 5 AM to queue') },
                                        { icon: Sun, text: t('landing.pain2', 'Stand under the sun for hours') },
                                        { icon: Hourglass, text: t('landing.pain3', 'Lose 3-5 hours of your day') },
                                        { icon: XCircle, text: t('landing.pain4', 'Come back exhausted') }
                                    ].map((item, i) => (
                                        <li key={i} className="flex items-center gap-4">
                                            <item.icon className="w-8 h-8 text-red-500 flex-shrink-0" />
                                            <span className="text-lg text-gray-700">{item.text}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>

                        {/* After */}
                        <div className="relative group">
                            <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-3xl opacity-30 group-hover:opacity-40 blur transition-opacity"></div>
                            <div className="relative bg-gradient-to-br from-emerald-50 to-teal-50 border-2 border-emerald-300 rounded-3xl p-8 h-full">
                                <div className="flex items-center gap-3 mb-8">
                                    <div className="w-14 h-14 bg-gradient-to-br from-emerald-600 to-emerald-500 rounded-2xl flex items-center justify-center shadow-lg">
                                        <CheckCircle className="w-7 h-7 text-white" />
                                    </div>
                                    <div>
                                        <h3 className="text-2xl font-bold text-gray-900">{t('landing.afterTitle', 'With ተራ')}</h3>
                                        <p className="text-sm text-emerald-600 font-semibold">The smart way</p>
                                    </div>
                                </div>
                                <ul className="space-y-5 mb-8">
                                    {[
                                        { icon: Smartphone, text: t('landing.benefit1', 'Book from your phone in 30 seconds') },
                                        { icon: Home, text: t('landing.benefit2', 'Stay home until it\'s your turn') },
                                        { icon: MessageSquare, text: t('landing.benefit3', 'Get SMS reminder 2 hours before') },
                                        { icon: Sparkles, text: t('landing.benefit4', 'Walk in and get served immediately') }
                                    ].map((item, i) => (
                                        <li key={i} className="flex items-center gap-4">
                                            <item.icon className="w-8 h-8 text-emerald-600 flex-shrink-0" />
                                            <span className="text-lg text-gray-900 font-medium">{item.text}</span>
                                        </li>
                                    ))}
                                </ul>
                                <div className="pt-6 border-t border-emerald-200">
                                    <p className="text-center text-2xl font-black bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent flex items-center justify-center gap-2">
                                        <TrendingUp className="w-6 h-6 text-emerald-600" />
                                        {t('landing.result', 'Save 3-5 hours every visit!')}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* How It Works */}
            <section className="py-24 px-4 sm:px-6 bg-white">
                <div className="max-w-6xl mx-auto">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl sm:text-5xl font-black text-gray-900 mb-4">
                            {t('landing.howTitle', 'How It Works')}
                        </h2>
                        <p className="text-xl text-gray-600">
                            {t('landing.howSubtitle', 'Three simple steps. Takes 30 seconds.')}
                        </p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-8">
                        {[
                            {
                                num: '1',
                                icon: Search,
                                title: t('landing.step1Title', 'Pick Service'),
                                desc: t('landing.step1Desc', 'Choose the service you need'),
                                gradient: 'from-blue-500 to-blue-600'
                            },
                            {
                                num: '2',
                                icon: CreditCard,
                                title: t('landing.step2Title', 'Pay 15 Birr'),
                                desc: t('landing.step2Desc', 'Get your queue number instantly'),
                                gradient: 'from-emerald-500 to-emerald-600'
                            },
                            {
                                num: '3',
                                icon: Bell,
                                title: t('landing.step3Title', 'Receive SMS'),
                                desc: t('landing.step3Desc', 'Get notified 2 hours before your turn'),
                                gradient: 'from-purple-500 to-purple-600'
                            }
                        ].map((step) => (
                            <div key={step.num} className="relative group">
                                <div className="text-center bg-gray-50 rounded-3xl p-8 hover:shadow-xl transition-all hover:-translate-y-1 border border-gray-100">
                                    <div className={`w-16 h-16 bg-gradient-to-br ${step.gradient} text-white rounded-2xl flex items-center justify-center text-2xl font-black mx-auto mb-6 shadow-lg`}>
                                        {step.num}
                                    </div>
                                    <step.icon className="w-16 h-16 mx-auto mb-6 text-gray-400" strokeWidth={1.5} />
                                    <h3 className="text-xl font-bold text-gray-900 mb-3">{step.title}</h3>
                                    <p className="text-gray-600 leading-relaxed">{step.desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Services Showcase - Government & Private */}
            <section className="py-24 px-4 sm:px-6 bg-gradient-to-b from-white to-gray-50">
                <div className="max-w-7xl mx-auto">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl sm:text-5xl font-black text-gray-900 mb-4">
                            {t('landing.servicesTitle', 'Works for Government & Private Services')}
                        </h2>
                        <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                            {t('landing.servicesSubtitle', 'Skip the line at any service. From government offices to banks, hospitals, and more.')}
                        </p>
                    </div>

                    <div className="grid lg:grid-cols-2 gap-8 mb-12">
                        {/* Government Services */}
                        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-3xl p-8 border-2 border-blue-200">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-14 h-14 bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl flex items-center justify-center shadow-lg">
                                    <Landmark className="w-7 h-7 text-white" />
                                </div>
                                <div>
                                    <h3 className="text-2xl font-bold text-gray-900">{t('landing.govServices', 'Government Services')}</h3>
                                    <p className="text-sm text-blue-600 font-semibold">{t('landing.govTag', 'Federal & Regional Offices')}</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { icon: FileText, name: t('landing.passport', 'Passport Office') },
                                    { icon: ShieldCheck, name: t('landing.id', 'ID Card Renewal') },
                                    { icon: FileText, name: t('landing.birth', 'Birth Certificate') },
                                    { icon: FileText, name: t('landing.license', 'Driver\'s License') },
                                    { icon: FileText, name: t('landing.land', 'Land Registration') },
                                    { icon: Building2, name: t('landing.kebele', 'Kebele Services') }
                                ].map((service, i) => (
                                    <div key={i} className="bg-white rounded-xl p-4 border border-blue-100 hover:shadow-md transition-shadow">
                                        <service.icon className="w-6 h-6 text-blue-600 mb-2" />
                                        <p className="text-sm font-semibold text-gray-900">{service.name}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Private Services */}
                        <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-3xl p-8 border-2 border-emerald-200">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-14 h-14 bg-gradient-to-br from-emerald-600 to-emerald-700 rounded-2xl flex items-center justify-center shadow-lg">
                                    <Building2 className="w-7 h-7 text-white" />
                                </div>
                                <div>
                                    <h3 className="text-2xl font-bold text-gray-900">{t('landing.privateServices', 'Private Services')}</h3>
                                    <p className="text-sm text-emerald-600 font-semibold">{t('landing.privateTag', 'Banks, Hospitals & More')}</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { icon: Banknote, name: t('landing.banks', 'Banks & Finance') },
                                    { icon: Hospital, name: t('landing.hospitals', 'Hospitals & Clinics') },
                                    { icon: Building2, name: t('landing.telecom', 'Telecom Offices') },
                                    { icon: ShieldCheck, name: t('landing.insurance', 'Insurance Companies') },
                                    { icon: FileText, name: t('landing.legal', 'Legal Services') },
                                    { icon: Building2, name: t('landing.business', 'Business Centers') }
                                ].map((service, i) => (
                                    <div key={i} className="bg-white rounded-xl p-4 border border-emerald-100 hover:shadow-md transition-shadow">
                                        <service.icon className="w-6 h-6 text-emerald-600 mb-2" />
                                        <p className="text-sm font-semibold text-gray-900">{service.name}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Provider CTA */}
                    <div className="bg-gradient-to-r from-purple-600 to-purple-500 rounded-3xl p-8 text-white text-center shadow-xl">
                        <h3 className="text-3xl font-bold mb-3">{t('landing.providerTitle', 'Are You a Service Provider?')}</h3>
                        <p className="text-xl mb-6 opacity-95">
                            {t('landing.providerDesc', 'Join ተራ and eliminate queues at your office. Happy customers, efficient service.')}
                        </p>
                        <button
                            onClick={() => navigate('/provider/register')}
                            className="bg-white text-purple-600 px-10 py-4 rounded-xl font-bold text-lg shadow-lg hover:shadow-xl hover:scale-105 transition-all inline-flex items-center gap-2"
                        >
                            {t('landing.providerCta', 'Register Your Service')}
                            <ArrowRight className="w-5 h-5" />
                        </button>
                        <p className="mt-4 text-purple-100 text-sm">
                            {t('landing.providerNote', '1 month free trial • 1,200 birr/month per desk after trial')}
                        </p>
                    </div>
                </div>
            </section>

            {/* Testimonials */}
            <section className="py-24 px-4 sm:px-6 bg-gradient-to-b from-gray-50 to-white">
                <div className="max-w-6xl mx-auto">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl sm:text-5xl font-black text-gray-900 mb-4">
                            {t('landing.testimonialsTitle', 'Real Stories from Real People')}
                        </h2>
                        <p className="text-xl text-gray-600">
                            {t('landing.testimonialsSubtitle', 'Join thousands who got their time back')}
                        </p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-6">
                        {[
                            {
                                name: 'አሌክስ ተስፋዬ',
                                service: 'Birth Certificate',
                                quote: t('landing.testimonial1', '"Saved me 5 hours. No more waking up at dawn!"')
                            },
                            {
                                name: 'ሳራ መኮንን',
                                service: 'Business License',
                                quote: t('landing.testimonial2', '"Booked from my office. Got SMS reminder. Perfect!"')
                            },
                            {
                                name: 'ዳዊት አበበ',
                                service: 'ID Renewal',
                                quote: t('landing.testimonial3', '"So simple! My mom can use it too."')
                            }
                        ].map((testimonial, i) => (
                            <div key={i} className="bg-white rounded-2xl p-6 shadow-lg hover:shadow-xl transition-shadow border border-gray-100">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="w-14 h-14 bg-gradient-to-br from-emerald-100 to-emerald-200 rounded-full flex items-center justify-center">
                                        <Users className="w-7 h-7 text-emerald-600" />
                                    </div>
                                    <div>
                                        <div className="font-bold text-gray-900">{testimonial.name}</div>
                                        <div className="text-sm text-gray-500">{testimonial.service}</div>
                                    </div>
                                </div>
                                <p className="text-gray-700 italic mb-4 leading-relaxed">{testimonial.quote}</p>
                                <div className="flex gap-1">
                                    {[...Array(5)].map((_, i) => (
                                        <Star key={i} className="w-5 h-5 text-yellow-400 fill-current" />
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Final CTA */}
            <section className="py-24 px-4 sm:px-6 bg-gradient-to-br from-emerald-600 via-emerald-500 to-teal-500 relative overflow-hidden">
                <div className="absolute inset-0 opacity-10">
                    <div className="absolute top-0 right-0 w-96 h-96 bg-white rounded-full blur-3xl"></div>
                    <div className="absolute bottom-0 left-0 w-96 h-96 bg-white rounded-full blur-3xl"></div>
                </div>
                <div className="max-w-4xl mx-auto text-center text-white relative z-10">
                    <h2 className="text-4xl sm:text-5xl font-black mb-6 leading-tight">
                        {t('landing.finalTitle', 'Stop Wasting Your Time')}
                    </h2>
                    <p className="text-2xl mb-4 font-semibold">
                        {t('landing.finalSubtitle', 'Reserve your queue number right now.')}
                    </p>
                    <p className="text-xl mb-12 opacity-95">
                        {t('landing.finalDesc', 'Join 10,000+ people in Addis Ababa who got their time back.')}
                    </p>
                    <button
                        onClick={() => navigate('/fin-auth')}
                        className="bg-white text-emerald-600 px-16 py-6 rounded-2xl font-bold text-2xl shadow-2xl hover:shadow-3xl hover:scale-105 transition-all inline-flex items-center gap-3"
                    >
                        {t('landing.finalCta', 'Get My Queue Number - 15 Birr')}
                        <ArrowRight className="w-6 h-6" />
                    </button>
                    <p className="mt-8 text-emerald-50 flex items-center justify-center gap-4 flex-wrap text-lg">
                        <span className="flex items-center gap-2">
                            <CheckCircle className="w-5 h-5" />
                            Takes 30 seconds
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-2">
                            <MessageSquare className="w-5 h-5" />
                            SMS reminder included
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-2">
                            <TrendingUp className="w-5 h-5" />
                            Save 3-5 hours
                        </span>
                    </p>
                </div>
            </section>

            <Footer />
        </div>
    );
}
