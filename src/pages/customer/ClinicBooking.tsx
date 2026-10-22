import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock, Hospital, MessageSquare, Stethoscope, Syringe, Users } from 'lucide-react';
import Layout from '../../components/layout/Layout';
import { usePageMeta } from '../../hooks/usePageMeta';

/**
 * Healthcare is the one theme the search data actually shows demand for.
 *
 * Bing's keyword report has the site already placing 3rd to 9th on
 * "ethiopia clinic queue appointment problem 2026", "ethiopia healthcare
 * appointment queue app 2026", "mkrez hospital addis ababa online booking" and
 * "clinicbooking" — with nothing written for any of them. The landing page
 * pitches clinics, banks, salons, driving schools and offices in one breath,
 * which is why it ranks for the theme but not strongly.
 *
 * This page is about clinics and hospitals and nothing else.
 */

const FAQ = {
    en: [
        { q: 'How do I book a clinic appointment online in Ethiopia?', a: 'Open teraye.com, choose the clinic or hospital you need, pick a free time slot and confirm with your phone number. Booking takes about 30 seconds and costs nothing.' },
        { q: 'Can I book a hospital appointment in Addis Ababa?', a: 'Yes. Hospitals, clinics and dental offices across Addis Ababa and the rest of Ethiopia take appointments through Teraye. You get a queue number and an SMS before your turn.' },
        { q: 'Do I still have to wait at the clinic?', a: 'No. Your slot is reserved, so you arrive at your time rather than waiting for one. Teraye tells you how many people are ahead of you before you leave home.' },
        { q: 'Is it free for patients?', a: 'Always. Patients never pay to book. Clinics pay a flat monthly subscription with no per-booking charges.' },
        { q: 'Does it work in Amharic?', a: 'Yes. The whole booking flow and the SMS reminders work in Amharic and English.' },
    ],
    am: [
        { q: 'በኢትዮጵያ የክሊኒክ ቀጠሮ በኦንላይን እንዴት ማስያዝ እችላለሁ?', a: 'teraye.com ይክፈቱ፣ የሚፈልጉትን ክሊኒክ ወይም ሆስፒታል ይምረጡ፣ ነጻ ሰዓት መርጠው በስልክ ቁጥርዎ ያረጋግጡ። 30 ሰከንድ ይወስዳል፤ ክፍያም የለውም።' },
        { q: 'በአዲስ አበባ የሆስፒታል ቀጠሮ ማስያዝ እችላለሁ?', a: 'አዎ። በአዲስ አበባ እና በመላው ኢትዮጵያ የሚገኙ ሆስፒታሎች፣ ክሊኒኮች እና የጥርስ ሕክምና ቤቶች በተራዬ ቀጠሮ ይቀበላሉ። የተራ ቁጥር ያገኛሉ፤ ከተራዎ በፊትም ኤስኤምኤስ ይደርስዎታል።' },
        { q: 'አሁንም ክሊኒክ ውስጥ መጠበቅ አለብኝ?', a: 'የለም። ሰዓትዎ ተይዞልዎታል፤ ስለዚህ በሰዓትዎ ይምጣሉ እንጂ ሰዓት ሲጠብቁ አይቆዩም። ስንት ሰው እንደቀደመዎት ከቤትዎ ሆነው ያውቃሉ።' },
        { q: 'ለታካሚዎች ነጻ ነው?', a: 'ሁሌም። ታካሚዎች ለቀጠሮ ክፍያ አይከፍሉም። ክሊኒኮች በወር የተወሰነ ክፍያ ይከፍላሉ፤ በእያንዳንዱ ቀጠሮ ክፍያ የለም።' },
        { q: 'በአማርኛ ይሰራል?', a: 'አዎ። ሙሉው የቀጠሮ ሂደትና የኤስኤምኤስ ማስታወሻዎች በአማርኛና በእንግሊዝኛ ይሰራሉ።' },
    ],
};

const FAQ_SCHEMA = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.en.map(f => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
};

const PAGE_SCHEMA = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Clinic & Hospital Appointment Booking in Ethiopia, ተራዬ Teraye',
    url: 'https://teraye.com/book/clinics',
    description:
        'Book appointments at clinics, hospitals and dental offices across Ethiopia. Free for patients, with SMS reminders and live queue position.',
    inLanguage: ['en', 'am'],
    about: { '@type': 'Thing', name: 'Medical appointment scheduling' },
    isPartOf: { '@type': 'WebSite', name: 'ተራዬ Teraye', url: 'https://teraye.com/' },
};

const FOR_PATIENTS = [
    {
        icon: Clock,
        en: { title: 'Arrive at your time', body: 'Your slot is held. No sitting on a bench from 6am hoping to be seen.' },
        am: { title: 'በሰዓትዎ ይምጡ', body: 'ሰዓትዎ ተይዞልዎታል። ከጠዋቱ 12 ሰዓት ጀምሮ ወንበር ላይ መቀመጥ የለም።' },
    },
    {
        icon: Users,
        en: { title: 'See who is ahead', body: 'Live queue position before you leave the house, so you know when to travel.' },
        am: { title: 'ስንት ሰው እንደቀደመዎት ይዩ', body: 'ከቤት ከመውጣትዎ በፊት የተራዎን ቦታ ያውቃሉ፤ መቼ እንደሚነሱም ይረዳሉ።' },
    },
    {
        icon: MessageSquare,
        en: { title: 'SMS before your turn', body: 'A reminder in Amharic or English so an appointment is never missed.' },
        am: { title: 'ከተራዎ በፊት ኤስኤምኤስ', body: 'በአማርኛ ወይም በእንግሊዝኛ ማስታወሻ፤ ቀጠሮ አያመልጥዎትም።' },
    },
];

const FOR_CLINICS = [
    {
        icon: Stethoscope,
        en: { title: 'A day you can plan', body: 'See the schedule in advance instead of managing a crowd at reception.' },
        am: { title: 'የሚታቀድ ቀን', body: 'በአቀባበል ላይ ሕዝብ ከማስተናገድ ይልቅ መርሃ ግብሩን አስቀድመው ይዩ።' },
    },
    {
        icon: Syringe,
        en: { title: 'Fewer no-shows', body: 'Reminders and a no-show policy you set, rather than empty chairs.' },
        am: { title: 'ያልመጡ ታካሚዎች ይቀንሳሉ', body: 'ማስታወሻዎችና እርስዎ የሚወስኑት የአለመምጣት ደንብ፤ ባዶ ወንበር አይኖርም።' },
    },
    {
        icon: Hospital,
        en: { title: 'Multi-branch and multi-desk', body: 'Several doctors, desks or branches under one queue.' },
        am: { title: 'ብዙ ቅርንጫፍና ብዙ ዴስክ', body: 'በርካታ ሐኪሞች፣ ዴስኮች ወይም ቅርንጫፎች በአንድ ተራ ስር።' },
    },
];

export default function ClinicBooking() {
    const { t, i18n } = useTranslation();
    const isAmharic = i18n.language === 'am';

    // Same copy as the static head in scripts/seo-html.mjs; keep the two in sync.
    usePageMeta({
        title: isAmharic
            ? 'ቀጠሮ ክሊኒክ · የሆስፒታል ካርድ እና የኦፒዲ ቀጠሮ በኦንላይን — ተራዬ'
            : 'Online Hospital, Clinic & OPD Appointment in Ethiopia — ተራዬ Teraye',
        description: isAmharic
            ? 'የሆስፒታል ካርድ፣ የኦፒዲ ቀጠሮ፣ የላብራቶሪ ምርመራ እና የሕክምና ምርመራ በኦንላይን ያስይዙ። በአዲስ አበባ እና በመላው ኢትዮጵያ በክሊኒኮች እና በሆስፒታሎች ሰልፍ አይጠብቁ። ለታካሚዎች ነጻ · በኤስኤምኤስ ማስታወሻ።'
            : 'Book your hospital OPD card, clinic visit, lab test or medical exam online and skip the queue. Find a clinic near you in Addis Ababa and see how many patients are ahead of you. Free for patients · SMS reminders.',
        structuredData: [PAGE_SCHEMA, FAQ_SCHEMA],
    });
    const faq = isAmharic ? FAQ.am : FAQ.en;

    return (
        <Layout>
            <div className="max-w-6xl mx-auto">
                <header className="text-center max-w-3xl mx-auto pt-6 pb-12">
                    <span className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 px-4 py-2 rounded-full mb-6 border border-emerald-100 text-sm font-semibold">
                        <Hospital className="w-4 h-4" aria-hidden="true" />
                        {t('clinics.badge', 'For clinics, hospitals & dental offices')}
                    </span>

                    <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-gray-900 leading-tight">
                        {t('clinics.heading', 'Book a clinic appointment online in Ethiopia')}
                    </h1>

                    <p className="mt-5 text-lg text-gray-600 leading-relaxed">
                        {t(
                            'clinics.subheading',
                            'Reserve your turn at clinics, hospitals and dental offices across Addis Ababa and Ethiopia. See how many people are ahead of you before you leave home.'
                        )}
                    </p>

                    <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
                        <Link to="/login" className="px-7 py-3.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition shadow-xs">
                            {t('clinics.bookCta', 'Book an appointment')}
                        </Link>
                        <Link to="/business/login" className="px-7 py-3.5 rounded-xl bg-white text-emerald-700 font-bold border-2 border-emerald-200 hover:border-emerald-400 transition">
                            {t('clinics.clinicCta', 'List your clinic')}
                        </Link>
                    </div>
                </header>

                <section className="py-10" aria-labelledby="for-patients">
                    <h2 id="for-patients" className="text-2xl font-black text-gray-900 text-center mb-10">
                        {t('clinics.patientsHeading', 'For patients')}
                    </h2>
                    <ul className="grid gap-6 md:grid-cols-3 list-none p-0">
                        {FOR_PATIENTS.map(({ icon: Icon, ...copy }) => {
                            const { title, body } = isAmharic ? copy.am : copy.en;
                            return (
                            <li key={title} className="bg-white rounded-2xl border border-gray-100 p-6 shadow-xs">
                                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
                                    <Icon className="w-6 h-6" aria-hidden="true" />
                                </div>
                                <h3 className="font-bold text-gray-900 mb-2">{title}</h3>
                                <p className="text-sm text-gray-600 leading-relaxed">{body}</p>
                            </li>
                            );
                        })}
                    </ul>
                </section>

                <section className="py-10" aria-labelledby="for-clinics">
                    <h2 id="for-clinics" className="text-2xl font-black text-gray-900 text-center mb-10">
                        {t('clinics.clinicsHeading', 'For clinics and hospitals')}
                    </h2>
                    <ul className="grid gap-6 md:grid-cols-3 list-none p-0">
                        {FOR_CLINICS.map(({ icon: Icon, ...copy }) => {
                            const { title, body } = isAmharic ? copy.am : copy.en;
                            return (
                            <li key={title} className="bg-white rounded-2xl border border-gray-100 p-6 shadow-xs">
                                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
                                    <Icon className="w-6 h-6" aria-hidden="true" />
                                </div>
                                <h3 className="font-bold text-gray-900 mb-2">{title}</h3>
                                <p className="text-sm text-gray-600 leading-relaxed">{body}</p>
                            </li>
                            );
                        })}
                    </ul>
                    <p className="text-center mt-8 text-gray-600">
                        {t('clinics.pricingPrompt', 'Plans start at 1,500 ETB per month with no commissions.')}{' '}
                        <Link to="/pricing" className="text-emerald-700 font-semibold hover:underline">
                            {t('clinics.pricingLink', 'See pricing')}
                        </Link>
                    </p>
                </section>

                <section className="py-10" aria-labelledby="clinic-faq">
                    <h2 id="clinic-faq" className="text-2xl font-black text-gray-900 text-center mb-10">
                        {t('clinics.faqHeading', 'Common questions')}
                    </h2>
                    <div className="max-w-3xl mx-auto space-y-4">
                        {faq.map(({ q, a }) => (
                            <article key={q} className="bg-white rounded-2xl border border-gray-100 p-6">
                                <h3 className="font-bold text-gray-900 mb-2">{q}</h3>
                                <p className="text-gray-600 leading-relaxed text-sm">{a}</p>
                            </article>
                        ))}
                    </div>
                </section>

                <section className="py-12 text-center">
                    <div className="bg-linear-to-br from-emerald-600 to-teal-600 rounded-3xl px-6 py-12 text-white">
                        <h2 className="text-2xl sm:text-3xl font-black mb-3">
                            {t('clinics.ctaHeading', 'Stop queueing at the clinic')}
                        </h2>
                        <p className="text-emerald-50 mb-8 max-w-xl mx-auto">
                            {t('clinics.ctaBody', 'Booking is free for patients and takes about 30 seconds.')}
                        </p>
                        <Link to="/login" className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-white text-emerald-700 font-bold hover:bg-emerald-50 transition">
                            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                            {t('clinics.ctaButton', 'Book an appointment')}
                        </Link>
                    </div>
                </section>
            </div>
        </Layout>
    );
}
