import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePageMeta } from '../../hooks/usePageMeta';
import Layout from '../../components/layout/Layout';
import { Check as CheckIcon } from 'lucide-react';
import {
    listTiers, formatLimit, effectiveMonthlyPrice, isUnlimited,
    BILLING_OPTIONS, type Tier, type BillingPeriod,
} from '../../config/pricing';

// Keep the descriptions and FAQ in step with src/config/pricing.ts and the
// pricing.* strings in the locale files.
const PRICING_SCHEMA = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Pricing, ተራዬ Teraye | Queue and appointment system for clinics',
    url: 'https://teraye.com/pricing',
    description: 'Teraye plans for clinics in Ethiopia start at 2,500 ETB/month. Prepay 6 or 12 months and save up to 15%. TV queue board with Amharic voice calls, SMS reminders. No commissions. Free for patients.',
    mainEntity: {
        '@type': 'ItemList',
        name: 'Teraye pricing plans',
        itemListElement: [
            {
                '@type': 'ListItem', position: 1,
                item: {
                    '@type': 'Offer',
                    name: 'Clinic',
                    description: 'One clinic, up to about 80 patients a day: 5 staff, 4 services (rooms), 2,500 patients a month. TV board with Amharic voice calls and SMS booking confirmations.',
                    price: '2500', priceCurrency: 'ETB',
                    priceSpecification: { '@type': 'UnitPriceSpecification', price: '2500', priceCurrency: 'ETB', unitText: 'MONTH' },
                    seller: { '@type': 'Organization', name: 'Teraye by Easymaz', url: 'https://teraye.com/' },
                },
            },
            {
                '@type': 'ListItem', position: 2,
                item: {
                    '@type': 'Offer',
                    name: 'Clinic Plus',
                    description: 'Busy clinic with several rooms: 15 staff, 12 services, 3 branches, 6,000 patients a month. Telegram Mini App and up to 1,500 "your turn is near" SMS a month.',
                    price: '4500', priceCurrency: 'ETB',
                    priceSpecification: { '@type': 'UnitPriceSpecification', price: '4500', priceCurrency: 'ETB', unitText: 'MONTH' },
                    seller: { '@type': 'Organization', name: 'Teraye by Easymaz', url: 'https://teraye.com/' },
                },
            },
            {
                '@type': 'ListItem', position: 3,
                item: {
                    '@type': 'Offer',
                    name: 'Multi-Branch',
                    description: 'Clinic groups and hospital outpatient departments: unlimited staff, services, branches and patients, up to 5,000 reminder SMS a month, advanced reports and dedicated support.',
                    price: '9500', priceCurrency: 'ETB',
                    priceSpecification: { '@type': 'UnitPriceSpecification', price: '9500', priceCurrency: 'ETB', unitText: 'MONTH' },
                    seller: { '@type': 'Organization', name: 'Teraye by Easymaz', url: 'https://teraye.com/' },
                },
            },
        ],
    },
};

const FAQ_SCHEMA = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
        {
            '@type': 'Question',
            name: 'How much does clinic queue and appointment software cost in Ethiopia?',
            acceptedAnswer: { '@type': 'Answer', text: "The Clinic plan is 2,500 ETB/month for one clinic seeing up to about 80 patients a day: 5 staff, 4 services (rooms) and 2,500 patients a month, with the TV board, numbers called aloud in Amharic and SMS booking confirmations. Clinic Plus is 4,500 ETB/month for a busy clinic with several rooms: 15 staff, 12 services, up to 3 branches and 6,000 patients a month, plus the Telegram Mini App and up to 1,500 \"your turn is near\" SMS reminders a month. Multi-Branch is 9,500 ETB/month for clinic groups and hospital OPDs, with no limits on staff, services, branches or patients and up to 5,000 reminder SMS a month. All plans are paid at least 3 months upfront; pay 6 months to save 10% or 12 months to save 15%. Booking is always free for patients." },
        },
        {
            '@type': 'Question',
            name: 'Is booking free for patients?',
            acceptedAnswer: { '@type': 'Answer', text: 'Yes, patients never pay to book. Clinics pay one flat monthly fee with no per-booking charges or commissions.' },
        },
        {
            '@type': 'Question',
            name: 'Can I pay with Telebirr, CBE Birr, or a bank card in Ethiopia?',
            acceptedAnswer: { '@type': 'Answer', text: 'Yes. Subscriptions are paid in ETB via Chapa, which supports Telebirr, CBE Birr, and most Ethiopian bank cards. You receive a receipt and can cancel any time.' },
        },
        {
            '@type': 'Question',
            name: 'Can I cancel my Teraye subscription at any time?',
            acceptedAnswer: { '@type': 'Answer', text: 'Yes, no contract required. Cancel from your dashboard at any time. Your account stays active through the period you already paid for.' },
        },
        {
            '@type': 'Question',
            name: 'Does Teraye work for clinics in Addis Ababa?',
            acceptedAnswer: { '@type': 'Answer', text: "Yes. Teraye is built for the health sector: private clinics, dental and eye clinics, diagnostic centres and labs, and hospital outpatient departments. Numbers are called on the clinic's own TV in Amharic, and patients see their place in the queue on their phone." },
        },
        {
            '@type': 'Question',
            name: 'Do I need special hardware?',
            acceptedAnswer: { '@type': 'Answer', text: "No. The queue board runs in the browser of the clinic's own TV, or any tablet or computer, and staff use their phones or computers. If the TV is not on the wall yet, you may need a wall mount and fitting from any electronics shop, paid to your own installer, not to Teraye." },
        },
    ],
};

const HIGHLIGHT: Record<string, string> = {
    STARTER: 'border-gray-200',
    GROWTH: 'border-blue-500 ring-2 ring-blue-500',
    PRO: 'border-purple-500',
};

const BADGE_COLOR: Record<string, string | null> = {
    STARTER: null,
    GROWTH: 'bg-blue-500 text-white',
    PRO: null,
};

const BADGE_KEY: Record<string, string | null> = {
    STARTER: null,
    GROWTH: 'pricing.badgeMostPopular',
    PRO: null,
};

function Check() {
    return <><CheckIcon className="w-4 h-4 inline-block" aria-hidden="true" /><span className="sr-only">Yes</span></>;
}

function Dash() {
    return <><span aria-hidden="true">—</span><span className="sr-only">No</span></>;
}

function FeatureRow({ label, value }: { label: string; value: ReactNode }) {
    return (
        <li className="flex justify-between text-sm py-2 border-b border-gray-100 last:border-0">
            <span className="text-gray-600">{label}</span>
            <span className="font-semibold text-gray-900">{value}</span>
        </li>
    );
}

function BillingToggle({ value, onChange }: { value: BillingPeriod; onChange: (v: BillingPeriod) => void }) {
    const { t } = useTranslation();
    return (
        <div
            className="inline-flex items-center gap-1 bg-gray-100 rounded-xl p-1"
            role="group"
            aria-label={t('pricing.billingToggleLabel', 'Billing period')}
        >
            {BILLING_OPTIONS.map(opt => {
                const isActive = value === opt.key;
                const savePct = Math.round(opt.discount * 100);
                return (
                    <button
                        key={opt.key}
                        onClick={() => onChange(opt.key)}
                        aria-pressed={isActive}
                        className={`relative px-3 py-1.5 rounded-lg text-sm font-semibold transition-all ${
                            isActive ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        {`${opt.months} ${t('pricing.billingMonths', 'mo')}`}
                        {savePct > 0 && (
                            <span className={`ml-1 text-xs font-bold ${isActive ? 'text-emerald-600' : 'text-emerald-500'}`}>
                                -{savePct}%
                            </span>
                        )}
                        {opt.key === 'ANNUAL' && (
                            <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 rounded-sm text-[10px] font-bold bg-amber-400 text-gray-900">
                                {t('pricing.bestValue', 'Best value')}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}

function PlanCard({ tier, billingPeriod }: { tier: Tier; billingPeriod: BillingPeriod }) {
    const { t } = useTranslation();
    const role = localStorage.getItem('role');
    const subscribeHref = `/provider/subscribe?tier=${tier.key}&billing=${billingPeriod}`;
    // Signed out, the plan goes through business login like every other way
    // in: a returning provider lands on checkout for it, and a new one's
    // Register button carries it on to the sign-up form.
    const ctaHref = role === 'PROVIDER'
        ? subscribeHref
        : `/business/login?next=${encodeURIComponent(subscribeHref)}&tier=${tier.key}&billing=${billingPeriod}`;
    const badgeColor = BADGE_COLOR[tier.key];
    const badgeKey = BADGE_KEY[tier.key];
    const unlimitedLabel = t('common.unlimited');
    const tierLabel = t(`pricing.tier_${tier.key}_label`, tier.label);
    const tierTarget = t(`pricing.tier_${tier.key}_target`, tier.target);
    const analyticsLabel = t(`pricing.analytics_${tier.analyticsLevel}`, tier.analyticsLevel);
    const supportLabel = t(`pricing.support_${tier.supportLevel}`, tier.supportLevel.replace('_', ' '));
    const currency = t('pricing.currency', 'ETB');
    const month = t('pricing.month', 'month');
    const ctaLabel = role === 'PROVIDER' ? t('pricing.choosePlan', 'Choose this plan') : t('pricing.getStarted', 'Get started');

    const period = BILLING_OPTIONS.find(o => o.key === billingPeriod)!;
    const monthlyPrice = effectiveMonthlyPrice(tier.priceEtb, period.discount);
    const totalBilled = monthlyPrice * period.months;
    const savingsPct = Math.round(period.discount * 100);
    // The "turn is near" SMS is capped per month on every plan that has it
    const reminderValue = !tier.priorityReminders
        ? <Dash />
        : isUnlimited(tier.reminderSmsPerMonth)
            ? <Check />
            : t('pricing.reminderSmsValue', { n: tier.reminderSmsPerMonth.toLocaleString(), defaultValue: 'Up to {{n}}/mo' });

    return (
        <article
            className={`relative bg-white rounded-2xl border-2 p-6 shadow-xs flex flex-col ${HIGHLIGHT[tier.key]}`}
            aria-label={`${tierLabel}, ${monthlyPrice.toLocaleString()} ${currency} ${t('pricing.perMonth', 'per month')}`}
        >
            {badgeKey && badgeColor && (
                <span aria-hidden="true" className={`absolute -top-3 left-6 px-3 py-1 rounded-full text-xs font-bold ${badgeColor}`}>
                    {t(badgeKey)}
                </span>
            )}
            <h3 className="text-2xl font-black text-gray-900">{tierLabel}</h3>
            <p className="text-sm text-gray-500 mt-1">{tierTarget}</p>
            <div className="mt-6">
                <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-4xl font-black text-gray-900">{totalBilled.toLocaleString()}</span>
                    <span className="text-gray-500 font-medium">{currency} / {period.months} {t('pricing.months', 'months')}</span>
                    {savingsPct > 0 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">
                            Save {savingsPct}%
                        </span>
                    )}
                </div>
                <p className="mt-1 text-xs text-gray-400">
                    {monthlyPrice.toLocaleString()} {currency} / {month}
                </p>
            </div>
            <ul className="mt-6 flex-1" aria-label={`${tierLabel} ${t('pricing.planFeatures', 'plan features')}`}>
                <FeatureRow label={t('pricing.staff', 'Staff')} value={formatLimit(tier.maxStaff, unlimitedLabel)} />
                <FeatureRow label={t('pricing.services', 'Services (rooms)')} value={formatLimit(tier.maxServices, unlimitedLabel)} />
                <FeatureRow label={t('pricing.branches', 'Branches')} value={formatLimit(tier.maxBranches, unlimitedLabel)} />
                <FeatureRow label={t('pricing.monthlyAppts', 'Patients a month')} value={formatLimit(tier.monthlyAppointments, unlimitedLabel)} />
                <FeatureRow label={t('pricing.telegram', 'Telegram Mini App')} value={tier.telegramMiniApp ? <Check /> : <Dash />} />
                <FeatureRow label={t('pricing.confirmationSms', 'SMS booking confirmation')} value={tier.confirmationSms ? <Check /> : <Dash />} />
                <FeatureRow label={t('pricing.priorityReminders', '"Your turn is near" SMS')} value={reminderValue} />
                <FeatureRow label={t('pricing.analytics', 'Analytics')} value={analyticsLabel} />
                <FeatureRow label={t('pricing.support', 'Support')} value={supportLabel} />
            </ul>
            <Link
                to={ctaHref}
                aria-label={`${ctaLabel}, ${tierLabel}`}
                className={`mt-6 w-full text-center py-3 rounded-xl font-bold transition ${
                    tier.key === 'GROWTH'
                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                        : 'border-2 border-gray-900 text-gray-900 hover:bg-gray-900 hover:text-white'
                }`}
            >
                {ctaLabel}
            </Link>
            <a
                href="mailto:info@easymaz.com?subject=Demo Request"
                className="mt-2 w-full text-center text-sm text-gray-500 hover:text-gray-700 transition py-1"
            >
                {t('pricing.bookDemo', 'or book a free demo →')}
            </a>
        </article>
    );
}

function EnterpriseCard() {
    const { t } = useTranslation();
    const tierLabel = t('pricing.tier_ENTERPRISE_label', 'Enterprise');
    const perks = [
        t('pricing.entMultibranch', 'Multi-branch rollup dashboard'),
        t('pricing.entAM', 'Dedicated account manager with direct phone line'),
        t('pricing.entOnsite', 'On-site onboarding and staff training'),
        t('pricing.entSLA', '99.9% uptime SLA with credits'),
        t('pricing.entExport', 'Data export and API access'),
        t('pricing.entContract', 'Custom contract terms, annual invoicing'),
    ];
    return (
        <article
            className="relative bg-gray-900 rounded-2xl border-2 border-gray-900 p-6 shadow-xs flex flex-col text-white"
            aria-label={`${tierLabel}, ${t('pricing.custom', 'Custom')} pricing`}
        >
            <span aria-hidden="true" className="absolute -top-3 left-6 px-3 py-1 rounded-full text-xs font-bold bg-amber-400 text-gray-900">
                {t('pricing.badgeEnterprise', 'Hospitals & networks')}
            </span>
            <h3 className="text-2xl font-black">{tierLabel}</h3>
            <p className="text-sm text-gray-300 mt-1">{t('pricing.tier_ENTERPRISE_target', 'Hospitals and national health networks')}</p>
            <div className="mt-6">
                <span className="text-4xl font-black">{t('pricing.custom', 'Custom')}</span>
                <div className="text-gray-300 font-medium mt-1 text-sm">{t('pricing.enterpriseContactNote', 'Priced by size and needs, contact us')}</div>
                <div className="mt-1 text-xs text-amber-400 font-semibold">{t('pricing.enterprisePriceFloor', 'Implementations from 75,000 ETB/month')}</div>
            </div>
            <p className="text-sm text-gray-200 mt-6 font-semibold">{t('pricing.entEverythingInPro', 'Everything in Multi-Branch, plus:')}</p>
            <ul className="mt-3 flex-1 space-y-2 text-sm text-gray-100" aria-label={`${tierLabel} ${t('pricing.planFeatures', 'plan features')}`}>
                {perks.map(p => (
                    <li key={p} className="flex items-start gap-2">
                        <CheckIcon className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" aria-hidden="true" />
                        <span>{p}</span>
                    </li>
                ))}
            </ul>
            <a
                href="mailto:info@easymaz.com"
                aria-label={t('pricing.talkToSalesAria', 'Contact sales about Enterprise pricing')}
                className="mt-6 w-full text-center py-3 rounded-xl font-bold transition bg-amber-400 text-gray-900 hover:bg-amber-300"
            >
                {t('pricing.talkToSales', 'Talk to sales')}
            </a>
        </article>
    );
}

export default function Pricing() {
    usePageMeta({
        title: 'ዋጋ · Pricing, ተራዬ Teraye | Queue and appointments for clinics',
        description: 'Teraye plans for clinics in Ethiopia start at 2,500 ETB/month. Prepay 6 or 12 months and save up to 15%. TV queue board with Amharic voice calls, SMS reminders. No commissions. Free for patients.',
        structuredData: [PRICING_SCHEMA, FAQ_SCHEMA],
    });
    const { t } = useTranslation();
    const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('ANNUAL');
    const tiers = listTiers();

    const faqs = [
        {
            q: t('pricing.faq1Q', 'How much does clinic queue and appointment software cost in Ethiopia?'),
            a: t('pricing.faq1A', FAQ_SCHEMA.mainEntity[0].acceptedAnswer.text),
        },
        {
            q: t('pricing.faq2Q', 'Is booking free for patients?'),
            a: t('pricing.faq2A', 'Yes, patients never pay to book. Clinics pay one flat monthly fee with no per-booking charges or commissions.'),
        },
        {
            q: t('pricing.faq3Q', 'Can I pay with Telebirr, CBE Birr, or a bank card?'),
            a: t('pricing.faq3A', 'Yes. Subscriptions are paid in ETB via Chapa, supporting Telebirr, CBE Birr, and most Ethiopian bank cards. You receive a receipt and can cancel any time.'),
        },
        {
            q: t('pricing.faq4Q', 'Can I cancel at any time?'),
            a: t('pricing.faq4A', 'Yes, no contract required. Cancel from your dashboard any time. Your account stays active through the period you already paid for.'),
        },
        {
            q: t('pricing.faq5Q', 'Does Teraye work for clinics in Addis Ababa?'),
            a: t('pricing.faq5A', FAQ_SCHEMA.mainEntity[4].acceptedAnswer.text),
        },
        {
            q: t('pricing.faq6Q', 'Do I need special hardware?'),
            a: t('pricing.faq6A', FAQ_SCHEMA.mainEntity[5].acceptedAnswer.text),
        },
    ];

    return (
        <Layout>
            <main>
                <div className="max-w-7xl mx-auto px-4 py-12">
                    <header className="text-center mb-10">
                        <h1 className="text-4xl md:text-5xl font-black text-gray-900">
                            {t('pricing.title', 'Simple, predictable pricing for clinics')}
                        </h1>
                        <p className="mt-4 text-lg text-gray-600 max-w-2xl mx-auto">
                            {t('pricing.subtitle', 'Booking is free for your patients. You pay one flat monthly fee, no per-booking fees, no commissions.')}
                        </p>
                    </header>

                    <div className="flex flex-col items-center gap-2 mb-8">
                        <p className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                            {t('pricing.billingToggleLabel', 'Billing period')}
                        </p>
                        <BillingToggle value={billingPeriod} onChange={setBillingPeriod} />
                    </div>

                    <section aria-label={t('pricing.plansLabel', 'Pricing plans')}>
                        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                            {tiers.map(tier => <PlanCard key={tier.key} tier={tier} billingPeriod={billingPeriod} />)}
                            <EnterpriseCard />
                        </div>
                        <p className="mt-8 text-center text-sm text-gray-500">
                            {t('pricing.footer', 'All prices in ETB. Paid via Chapa. Cancel anytime, keeps running through the period you already paid for.')}
                        </p>
                    </section>

                    <section aria-labelledby="pricing-faq-heading" className="mt-20 max-w-3xl mx-auto">
                        <h2 id="pricing-faq-heading" className="text-2xl font-black text-gray-900 mb-8 text-center">
                            {t('pricing.faqHeading', 'Common questions about Teraye pricing')}
                        </h2>
                        <dl className="space-y-6">
                            {faqs.map((faq, i) => (
                                <div key={i} className="border-b border-gray-200 pb-6 last:border-0">
                                    <dt className="font-semibold text-gray-900 mb-2">{faq.q}</dt>
                                    <dd className="text-gray-600 leading-relaxed">{faq.a}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                </div>
            </main>
        </Layout>
    );
}
