import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
    Banknote,
    BookOpen,
    Building,
    Car,
    CheckCircle2,
    ClipboardList,
    Hospital,
    IdCard,
    Landmark,
    Scale,
    Scissors,
    Sparkles,
    type LucideIcon,
} from 'lucide-react';
import Layout from '../../components/layout/Layout';
import { usePageMeta } from '../../hooks/usePageMeta';

/**
 * The public face of /book.
 *
 * Signed-in customers get the real booking flow; everyone else used to be sent
 * straight to /login, which meant anyone arriving from search hit a password
 * field with no explanation of what they had found. The route ranks, so the
 * anonymous case needs to be a page rather than a bounce.
 *
 * Everything here is static on purpose. /api/services answers 401, so a booking
 * UI cannot be shown before sign-in without opening that endpoint up.
 */

interface Category {
    icon: LucideIcon;
    en: string;
    am: string;
}

const CATEGORIES: Category[] = [
    { icon: Hospital, en: 'Clinics & hospitals', am: 'ክሊኒኮች እና ሆስፒታሎች' },
    { icon: Banknote, en: 'Banks', am: 'ባንኮች' },
    { icon: Landmark, en: 'Government offices', am: 'የመንግስት ጽሕፈት ቤቶች' },
    { icon: IdCard, en: 'Fayda, Kebele & passport', am: 'ፋይዳ፣ ቀበሌ እና ፓስፖርት' },
    { icon: Scissors, en: 'Salons & barbershops', am: 'ሳሎኖች እና ፀጉር ቤቶች' },
    { icon: Sparkles, en: 'Spas & beauty', am: 'ስፓ እና ውበት' },
    { icon: Car, en: 'Driving schools', am: 'የመንጃ ፍቃድ ትምህርት ቤቶች' },
    { icon: Scale, en: 'Legal & notary', am: 'ሕግ እና ኖታሪ' },
    { icon: Building, en: 'Property & land', am: 'ንብረት እና መሬት' },
];

const STEPS = [
    {
        icon: ClipboardList,
        en: { title: 'Pick a service', body: 'Choose the clinic, bank, salon or office you need, anywhere in Addis Ababa and beyond.' },
        am: { title: 'አገልግሎት ይምረጡ', body: 'የሚፈልጉትን ክሊኒክ፣ ባንክ፣ ሳሎን ወይም ጽሕፈት ቤት ይምረጡ።' },
    },
    {
        icon: BookOpen,
        en: { title: 'Choose your time', body: 'See the times that are actually free and take the one that suits you.' },
        am: { title: 'ሰዓት ይምረጡ', body: 'ነጻ የሆኑትን ሰዓታት ያዩ እና የሚመችዎትን ይያዙ።' },
    },
    {
        icon: CheckCircle2,
        en: { title: 'Turn up at your slot', body: 'We send an SMS reminder before your turn, so you skip the queue entirely.' },
        am: { title: 'በሰዓትዎ ይምጡ', body: 'ከተራዎ በፊት በኤስኤምኤስ እናስታውስዎታለን — ሰልፍ አይጠብቁም።' },
    },
];

const BOOK_SCHEMA = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Book an appointment in Ethiopia — ተራዬ Teraye',
    url: 'https://teraye.com/book',
    description:
        'Book appointments at clinics, hospitals, banks, salons, driving schools and government offices across Ethiopia. Free for customers, with SMS reminders before your turn.',
    inLanguage: ['en', 'am'],
    isPartOf: { '@type': 'WebSite', name: 'ተራዬ Teraye', url: 'https://teraye.com/' },
};

export default function BookLanding() {
    usePageMeta({
        title: 'ቀጠሮ ማስያዝ · Book an Appointment in Ethiopia — ተራዬ Teraye',
        description:
            'Book appointments at clinics, banks, salons, driving schools and government offices across Ethiopia. Free for customers · SMS reminders · ቀጠሮ ማስያዝ በአንድ ክሊክ።',
        canonical: 'https://teraye.com/book',
        structuredData: [BOOK_SCHEMA],
    });

    const { t, i18n } = useTranslation();
    const isAmharic = i18n.language === 'am';

    return (
        <Layout>
            <div className="max-w-6xl mx-auto">
                <header className="text-center max-w-3xl mx-auto pt-6 pb-12">
                    <span className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 px-4 py-2 rounded-full mb-6 border border-emerald-100 text-sm font-semibold">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        {t('book.free', 'Always free for customers')}
                    </span>

                    <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-gray-900 leading-tight">
                        {t('book.heading', 'Book your appointment and skip the queue')}
                    </h1>

                    <p className="mt-5 text-lg text-gray-600 leading-relaxed">
                        {t(
                            'book.subheading',
                            'Reserve your turn at clinics, hospitals, banks, salons and government offices across Ethiopia — from home, in about 30 seconds.'
                        )}
                    </p>

                    <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
                        <Link
                            to="/register"
                            className="px-7 py-3.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition shadow-sm"
                        >
                            {t('book.createAccount', 'Create a free account')}
                        </Link>
                        <Link
                            to="/login"
                            className="px-7 py-3.5 rounded-xl bg-white text-emerald-700 font-bold border-2 border-emerald-200 hover:border-emerald-400 transition"
                        >
                            {t('book.haveAccount', 'I already have an account')}
                        </Link>
                    </div>

                    <p className="mt-4 text-sm text-gray-500">
                        {t('book.whyAccount', 'An account takes a phone number and keeps your bookings and reminders in one place.')}
                    </p>
                </header>

                <section className="py-10" aria-labelledby="how-it-works">
                    <h2 id="how-it-works" className="text-2xl font-black text-gray-900 text-center mb-10">
                        {t('book.howItWorks', 'How booking works')}
                    </h2>

                    <ol className="grid gap-6 md:grid-cols-3 list-none p-0">
                        {STEPS.map((step, index) => {
                            const copy = isAmharic ? step.am : step.en;
                            const Icon = step.icon;
                            return (
                                <li
                                    key={copy.title}
                                    className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
                                        <Icon className="w-6 h-6" aria-hidden="true" />
                                    </div>
                                    <p className="text-xs font-bold text-emerald-600 mb-1">
                                        {t('book.step', 'Step')} {index + 1}
                                    </p>
                                    <h3 className="font-bold text-gray-900 mb-2">{copy.title}</h3>
                                    <p className="text-sm text-gray-600 leading-relaxed">{copy.body}</p>
                                </li>
                            );
                        })}
                    </ol>
                </section>

                <section className="py-10" aria-labelledby="what-you-can-book">
                    <h2 id="what-you-can-book" className="text-2xl font-black text-gray-900 text-center mb-3">
                        {t('book.whatHeading', 'What you can book')}
                    </h2>
                    <p className="text-center text-gray-600 mb-10 max-w-2xl mx-auto">
                        {t(
                            'book.whatSubheading',
                            'Businesses and offices across Ethiopia take appointments through Teraye.'
                        )}
                    </p>

                    <ul className="grid gap-3 grid-cols-2 lg:grid-cols-3 list-none p-0">
                        {CATEGORIES.map(category => {
                            const Icon = category.icon;
                            return (
                                <li
                                    key={category.en}
                                    className="flex items-center gap-3 bg-white rounded-xl border border-gray-100 px-4 py-3.5"
                                >
                                    <span className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center flex-shrink-0">
                                        <Icon className="w-4.5 h-4.5" aria-hidden="true" />
                                    </span>
                                    <span className="font-semibold text-gray-800 text-sm">
                                        {isAmharic ? category.am : category.en}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                </section>

                <section className="py-12 text-center">
                    <div className="bg-gradient-to-br from-emerald-600 to-teal-600 rounded-3xl px-6 py-12 text-white">
                        <h2 className="text-2xl sm:text-3xl font-black mb-3">
                            {t('book.ctaHeading', 'Ready to skip your next queue?')}
                        </h2>
                        <p className="text-emerald-50 mb-8 max-w-xl mx-auto">
                            {t('book.ctaBody', 'Booking is free, takes about 30 seconds, and we remind you by SMS before your turn.')}
                        </p>
                        <Link
                            to="/register"
                            className="inline-block px-8 py-3.5 rounded-xl bg-white text-emerald-700 font-bold hover:bg-emerald-50 transition"
                        >
                            {t('book.ctaButton', 'Book an appointment')}
                        </Link>
                    </div>

                    <p className="mt-8 text-sm text-gray-600">
                        {t('book.providerPrompt', 'Run a business that takes appointments?')}{' '}
                        <Link to="/provider/register" className="text-emerald-700 font-semibold hover:underline">
                            {t('book.providerLink', 'List it on Teraye')}
                        </Link>
                    </p>
                </section>
            </div>
        </Layout>
    );
}
