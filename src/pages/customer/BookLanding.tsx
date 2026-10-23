import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
    BookOpen,
    CheckCircle2,
    ClipboardList,
    Eye,
    HeartPulse,
    Hospital,
    Microscope,
    Smile,
    Stethoscope,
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

// Teraye is for the health sector only, so these are the kinds of place a
// patient books at rather than sectors.
const CATEGORIES: Category[] = [
    { icon: Stethoscope, en: 'General clinics', am: 'አጠቃላይ ክሊኒኮች' },
    { icon: Smile, en: 'Dental clinics', am: 'የጥርስ ክሊኒኮች' },
    { icon: Eye, en: 'Eye clinics', am: 'የዓይን ክሊኒኮች' },
    { icon: Microscope, en: 'Labs & diagnostics', am: 'ላብራቶሪና የምርመራ ማዕከላት' },
    { icon: HeartPulse, en: 'Specialist clinics', am: 'የስፔሻሊስት ክሊኒኮች' },
    { icon: Hospital, en: 'Hospital OPD', am: 'የሆስፒታል ተመላላሽ ሕክምና (OPD)' },
];

const STEPS = [
    {
        icon: ClipboardList,
        en: { title: 'Pick your clinic', body: 'Choose the clinic, hospital, dental or eye clinic or lab you need, anywhere in Addis Ababa and beyond.' },
        am: { title: 'ክሊኒክ ይምረጡ', body: 'የሚፈልጉትን ክሊኒክ፣ ሆስፒታል፣ የጥርስ ወይም የዓይን ክሊኒክ ወይም ላብራቶሪ ይምረጡ።' },
    },
    {
        icon: BookOpen,
        en: { title: 'Choose your time', body: 'See the times that are actually free and take the one that suits you.' },
        am: { title: 'ሰዓት ይምረጡ', body: 'ነጻ የሆኑትን ሰዓታት ያዩ እና የሚመችዎትን ይያዙ።' },
    },
    {
        icon: CheckCircle2,
        en: { title: 'Turn up at your slot', body: 'We send an SMS reminder before your turn, so you wait at home instead of in the corridor.' },
        am: { title: 'በሰዓትዎ ይምጡ', body: 'ከተራዎ በፊት በኤስኤምኤስ እናስታውስዎታለን፤ ኮሪደር ላይ ሳይሆን ቤትዎ ሆነው ይጠብቃሉ።' },
    },
];

const BOOK_SCHEMA = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Book a clinic appointment in Ethiopia, ተራዬ Teraye',
    url: 'https://teraye.com/book',
    description:
        'Book appointments at clinics, hospital OPDs, dental and eye clinics and labs across Ethiopia. Free for patients, with SMS reminders before your turn.',
    inLanguage: ['en', 'am'],
    isPartOf: { '@type': 'WebSite', name: 'ተራዬ Teraye', url: 'https://teraye.com/' },
};

export default function BookLanding() {
    usePageMeta({
        title: 'ቀጠሮ ማስያዝ · Book a Clinic Appointment in Ethiopia, ተራዬ Teraye',
        description:
            'Book appointments at clinics, hospital OPDs, dental and eye clinics and labs across Ethiopia. Free for patients · SMS reminders · የክሊኒክ ቀጠሮ በአንድ ክሊክ።',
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
                        {t('book.free', 'Always free for patients')}
                    </span>

                    <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-gray-900 leading-tight">
                        {t('book.heading', 'Book your clinic appointment and skip the queue')}
                    </h1>

                    <p className="mt-5 text-lg text-gray-600 leading-relaxed">
                        {t(
                            'book.subheading',
                            'Reserve your turn at clinics, hospitals, dental and eye clinics and labs across Ethiopia, from home, in about 30 seconds.'
                        )}
                    </p>

                    <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
                        <Link
                            to="/login"
                            className="px-7 py-3.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition shadow-xs"
                        >
                            {t('book.signIn', 'Log in to book')}
                        </Link>
                        <Link
                            to="/register"
                            className="px-7 py-3.5 rounded-xl bg-white text-emerald-700 font-bold border-2 border-emerald-200 hover:border-emerald-400 transition"
                        >
                            {t('book.createAccount', 'Create a free account')}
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
                                    className="bg-white rounded-2xl border border-gray-100 p-6 shadow-xs"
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
                        {t('book.whatHeading', 'Where you can book')}
                    </h2>
                    <p className="text-center text-gray-600 mb-10 max-w-2xl mx-auto">
                        {t(
                            'book.whatSubheading',
                            'Clinics, hospital outpatient departments and labs across Ethiopia take appointments through Teraye.'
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
                                    <span className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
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
                    <div className="bg-linear-to-br from-emerald-600 to-teal-600 rounded-3xl px-6 py-12 text-white">
                        <h2 className="text-2xl sm:text-3xl font-black mb-3">
                            {t('book.ctaHeading', 'Ready to skip your next queue?')}
                        </h2>
                        <p className="text-emerald-50 mb-8 max-w-xl mx-auto">
                            {t('book.ctaBody', 'Booking is free, takes about 30 seconds, and we remind you by SMS before your turn.')}
                        </p>
                        <Link
                            to="/login"
                            className="inline-block px-8 py-3.5 rounded-xl bg-white text-emerald-700 font-bold hover:bg-emerald-50 transition"
                        >
                            {t('book.ctaButton', 'Book an appointment')}
                        </Link>
                    </div>

                    <p className="mt-8 text-sm text-gray-600">
                        {t('book.providerPrompt', 'Run a clinic that takes appointments?')}{' '}
                        <Link to="/business/login" className="text-emerald-700 font-semibold hover:underline">
                            {t('book.providerLink', 'List it on Teraye')}
                        </Link>
                    </p>
                </section>
            </div>
        </Layout>
    );
}
