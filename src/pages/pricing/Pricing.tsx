import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePageMeta } from '../../hooks/usePageMeta';
import Layout from '../../components/layout/Layout';
import { CLINIC_COPY } from '../landing/clinicContent';
import { Check as CheckIcon } from 'lucide-react';
import {
    listTiers, formatLimit, effectiveMonthlyPrice,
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
                    description: 'One clinic, up to about 80 patients a day: 5 staff, 4 rooms, 2,500 patients a month. TV board with Amharic voice calls, card numbers, room-to-room transfers, follow-up visits, and 600 SMS to patients a month.',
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
                    description: 'Busy clinic, up to about 200 patients a day: 15 staff, 12 rooms, 6,000 patients a month. Everything in Clinic, plus "your turn is near" SMS, the Telegram Mini App and 2,500 SMS to patients a month.',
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
                    description: 'Clinic groups and hospital outpatient departments: 3 branches included and 3,000 ETB a month for each more, with unlimited staff, rooms and patients. Everything in Clinic Plus, with 7,500 SMS to patients a month for 3 branches and 2,500 more for each branch added.',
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
            acceptedAnswer: { '@type': 'Answer', text: "The Clinic plan is 2,500 ETB/month for one clinic seeing up to about 80 patients a day: 5 staff, 4 rooms and 2,500 patients a month, with the TV board, numbers called aloud in Amharic, card numbers, room-to-room transfers, follow-up visits and 600 SMS to patients a month. Clinic Plus is 4,500 ETB/month for a busy clinic seeing up to about 200 patients a day: 15 staff, 12 rooms and 6,000 patients a month, plus \"your turn is near\" SMS, the Telegram Mini App and 2,500 SMS a month. Multi-Branch is 9,500 ETB/month for clinic groups and hospital OPDs: 3 branches with unlimited staff, rooms and patients and 7,500 SMS a month; each more branch is 3,000 ETB a month with 2,500 more SMS. Messages to patients on Telegram are free and not counted. A busy month never stops a clinic taking patients. All plans are paid at least 3 months upfront; pay 6 months to save 10% or 12 months to save 15%. Booking is always free for patients." },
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
            acceptedAnswer: { '@type': 'Answer', text: "A smart TV with a web browser works as it is; any other TV or monitor works with an Android TV stick in its HDMI port. Staff use their phones or computers. The TV and reception need internet: Wi-Fi or a mobile data hotspot is enough. If the TV is not on the wall yet, you may need a wall mount and fitting from any electronics shop, paid to your own installer, not to Teraye." },
        },
    ],
};

const DEMO_LINK = 'https://t.me/easymaz';

function Check() {
    return <><CheckIcon className="w-4 h-4 inline-block text-brand" aria-hidden="true" /><span className="sr-only">Yes</span></>;
}

function Dash() {
    return <><span aria-hidden="true" className="text-muted">-</span><span className="sr-only">No</span></>;
}

function BillingToggle({ value, onChange }: { value: BillingPeriod; onChange: (v: BillingPeriod) => void }) {
    const { t } = useTranslation();
    return (
        <div
            className="inline-flex rounded-full border border-line bg-white p-1"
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
                        className={`px-3 sm:px-4 py-2 rounded-full text-[14px] sm:text-[15px] font-medium whitespace-nowrap ${
                            isActive ? 'bg-brand text-white' : 'text-body hover:text-ink'
                        }`}
                    >
                        {`${opt.months} ${t('pricing.billingMonths', 'months')}`}
                        {savePct > 0 && <span className={`hidden sm:inline ${isActive ? 'text-white/80' : 'text-muted'}`}>{` · -${savePct}%`}</span>}
                    </button>
                );
            })}
        </div>
    );
}

function PlanCard({ tier, billingPeriod }: { tier: Tier; billingPeriod: BillingPeriod }) {
    const { t, i18n } = useTranslation();
    // The same three lines the clinic page shows, so both say what the plan holds
    const lines = CLINIC_COPY[i18n.language === 'am' ? 'am' : 'en'].plans.find(pl => pl.key === tier.key)?.lines ?? [];
    const role = localStorage.getItem('role');
    const subscribeHref = `/provider/subscribe?tier=${tier.key}&billing=${billingPeriod}`;
    // Signed out, the plan goes through business login like every other way
    // in: a returning provider lands on checkout for it, and a new one's
    // Register button carries it on to the sign-up form.
    const ctaHref = role === 'PROVIDER'
        ? subscribeHref
        : `/business/login?next=${encodeURIComponent(subscribeHref)}&tier=${tier.key}&billing=${billingPeriod}`;
    const tierLabel = t(`pricing.tier_${tier.key}_label`, tier.label);
    const tierTarget = t(`pricing.tier_${tier.key}_target`, tier.target);
    const currency = t('pricing.currency', 'ETB');
    const ctaLabel = role === 'PROVIDER' ? t('pricing.choosePlan', 'Choose this plan') : t('pricing.getStarted', 'Get started');

    const period = BILLING_OPTIONS.find(o => o.key === billingPeriod)!;
    const monthlyPrice = effectiveMonthlyPrice(tier.priceEtb, period.discount);
    const totalBilled = monthlyPrice * period.months;
    // Most clinics start on Clinic and move up when the doorway is still full
    const featured = tier.key === 'STARTER';

    return (
        <article
            className={`bg-white flex flex-col p-7 ${featured ? 'md:bg-subtle' : ''}`}
            aria-label={`${tierLabel}, ${monthlyPrice.toLocaleString()} ${currency} ${t('pricing.perMonth', 'per month')}`}
        >
            <div className="flex items-center justify-between gap-2">
                <h3 className="text-[20px] font-semibold text-ink">{tierLabel}</h3>
                {featured && <span className="text-xs font-semibold text-brand bg-white border border-brand/30 px-2.5 py-0.5 rounded-full">{t('pricing.startHere', 'Most clinics start here')}</span>}
            </div>
            <p className="mt-1 text-[15px] text-muted min-h-[3em]">{tierTarget}</p>
            <p className="mt-6 flex items-baseline gap-2">
                <span className="text-[40px] leading-none font-semibold text-ink tabular-nums tracking-[-0.02em]">{monthlyPrice.toLocaleString()}</span>
                <span className="text-[15px] text-muted">{currency} {t('pricing.perMonthShort', 'a month')}</span>
            </p>
            <p className="mt-2 text-[14px] text-muted">
                {t('pricing.billedAs', { total: totalBilled.toLocaleString(), months: period.months, defaultValue: '{{total}} ETB every {{months}} months' })}
            </p>
            <ul className="mt-5 flex-1 space-y-2 text-[15px] text-body">
                {lines.map(line => (
                    <li key={line} className="flex gap-2">
                        <CheckIcon className="w-4 h-4 mt-1 shrink-0 text-brand" aria-hidden="true" />
                        <span>{line}</span>
                    </li>
                ))}
            </ul>
            <Link
                to={ctaHref}
                aria-label={`${ctaLabel}, ${tierLabel}`}
                className={`mt-7 text-center py-3 rounded-full font-semibold text-[15px] ${
                    featured ? 'bg-brand text-white hover:bg-brand-dark' : 'border border-brand text-brand hover:bg-emerald-50'
                }`}
            >
                {ctaLabel}
            </Link>
        </article>
    );
}

/** The plans side by side, one row per limit or feature. */
function ComparisonTable({ tiers }: { tiers: Tier[] }) {
    const { t } = useTranslation();
    const unlimited = t('common.unlimited');
    const yes = () => <Check />;
    // Only what is built: every row here is something the clinic can use today
    const rows: [string, (tier: Tier) => ReactNode][] = [
        [t('pricing.staff', 'Staff'), tier => formatLimit(tier.maxStaff, unlimited)],
        [t('pricing.services', 'Services (rooms)'), tier => formatLimit(tier.maxServices, unlimited)],
        [t('pricing.branches', 'Branches'), tier => tier.extraBranchPriceEtb > 0
            ? t('pricing.branchesExtra', { n: tier.maxBranches, price: tier.extraBranchPriceEtb.toLocaleString(), defaultValue: '{{n}} included · each more: {{price}} ETB a month' })
            : formatLimit(tier.maxBranches, unlimited)],
        [t('pricing.monthlyAppts', 'Patients a month'), tier => formatLimit(tier.monthlyAppointments, unlimited)],
        [t('pricing.boardVoice', 'TV board with Amharic voice'), yes],
        [t('pricing.cardsTransfers', 'Card numbers, room-to-room transfers'), yes],
        [t('pricing.followUps', 'Follow-up visits with a reminder'), yes],
        [t('pricing.reports', 'Reports'), yes],
        [t('pricing.smsPerMonth', 'SMS to patients a month'), tier => formatLimit(tier.smsPerMonth, unlimited)],
        [t('pricing.priorityReminders', '"Your turn is near" SMS'), tier => (tier.priorityReminders ? <Check /> : <Dash />)],
        [t('pricing.telegram', 'Telegram Mini App'), tier => (tier.telegramMiniApp ? <Check /> : <Dash />)],
    ];
    return (
        <>
        {/* Phones: one plan after another */}
        <div className="md:hidden divide-y divide-line">
            {tiers.map(tier => (
                <section key={tier.key} className="py-4">
                    <h3 className="text-[17px] font-semibold text-ink">{t(`pricing.tier_${tier.key}_label`, tier.label)}</h3>
                    <dl className="mt-2 text-[15px]">
                        {rows.map(([label, cell]) => (
                            <div key={label} className="flex justify-between gap-4 py-1.5">
                                <dt className="text-body">{label}</dt>
                                <dd className="text-ink text-right">{cell(tier)}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            ))}
        </div>
        <div className="hidden md:block">
            <table className="w-full text-[15px] border-collapse">
                <caption className="sr-only">{t('pricing.compareCaption', 'What each plan includes')}</caption>
                <thead>
                    <tr className="border-b-2 border-ink">
                        <th scope="col" className="text-left font-medium text-muted py-3 pr-4 w-[34%]">{t('pricing.compareFeature', 'Included')}</th>
                        {tiers.map(tier => (
                            <th key={tier.key} scope="col" className="text-left font-semibold text-ink py-3 px-4">
                                {t(`pricing.tier_${tier.key}_label`, tier.label)}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(([label, cell]) => (
                        <tr key={label} className="border-b border-line">
                            <th scope="row" className="text-left font-normal text-body py-3 pr-4">{label}</th>
                            {tiers.map(tier => <td key={tier.key} className="py-3 px-4 text-ink">{cell(tier)}</td>)}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
        </>
    );
}

export default function Pricing() {
    usePageMeta({
        title: 'ዋጋ · Pricing, ተራዬ Teraye | Queue and appointments for clinics',
        description: 'Teraye plans for clinics in Ethiopia start at 2,500 ETB/month. Prepay 6 or 12 months and save up to 15%. TV queue board with Amharic voice calls, SMS reminders. No commissions. Free for patients.',
        structuredData: [PRICING_SCHEMA, FAQ_SCHEMA],
    });
    const { t } = useTranslation();
    const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('QUARTERLY');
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
        <Layout bare>
            <div className="text-ink">
                <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-12">
                    <h1 className="text-[36px] sm:text-[48px] leading-[1.1] font-semibold tracking-[-0.02em] max-w-[20ch]">
                        {t('pricing.title', 'Pricing for clinics')}
                    </h1>
                    <p className="mt-4 text-[18px] leading-[1.6] text-body max-w-[60ch]">
                        {t('pricing.subtitle', 'One flat monthly fee, paid every 3 months. No per-booking fees, no commissions, and patients never pay.')}
                    </p>
                    <div className="mt-8">
                        <BillingToggle value={billingPeriod} onChange={setBillingPeriod} />
                    </div>

                    <div aria-label={t('pricing.plansLabel', 'Pricing plans')} className="mt-8 grid md:grid-cols-3 border border-line rounded-lg overflow-hidden divide-y md:divide-y-0 md:divide-x divide-line">
                        {tiers.map(tier => <PlanCard key={tier.key} tier={tier} billingPeriod={billingPeriod} />)}
                    </div>
                    <p className="mt-4 text-[14px] text-muted">
                        {t('pricing.footer', 'All prices in ETB, paid through Chapa with telebirr, CBE Birr or a bank card. Cancel any time; your plan runs to the end of the period you paid for.')}
                    </p>

                    <div className="mt-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-line rounded-lg px-7 py-6">
                        <div>
                            <h2 className="text-[18px] font-semibold">{t('pricing.tier_ENTERPRISE_label', 'Enterprise')}</h2>
                            <p className="mt-1 text-[15px] text-body max-w-[60ch]">
                                {t('pricing.enterpriseLine', 'For hospitals and health networks: priced to your size, with on-site onboarding, a named account manager and a service-level agreement.')}
                            </p>
                        </div>
                        <a href={DEMO_LINK} target="_blank" rel="noopener noreferrer" className="shrink-0 text-center px-5 py-3 rounded-full border border-brand text-brand font-semibold text-[15px] hover:bg-emerald-50">
                            {t('pricing.talkToSales', 'Talk to us')}
                        </a>
                    </div>
                </section>

                <section aria-labelledby="pricing-compare-heading" className="bg-subtle border-y border-line">
                    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
                        <h2 id="pricing-compare-heading" className="text-[28px] font-semibold tracking-[-0.01em] mb-6">
                            {t('pricing.compareHeading', 'Compare plans')}
                        </h2>
                        <div className="bg-white border border-line rounded-lg px-5 sm:px-7 py-2">
                            <ComparisonTable tiers={tiers} />
                        </div>
                    </div>
                </section>

                <section aria-labelledby="pricing-faq-heading" className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
                    <h2 id="pricing-faq-heading" className="text-[28px] font-semibold tracking-[-0.01em]">
                        {t('pricing.faqHeading', 'Questions about pricing')}
                    </h2>
                    <div className="mt-6 border-t border-line">
                        {faqs.map(faq => (
                            <details key={faq.q} className="group border-b border-line py-5">
                                <summary className="cursor-pointer list-none flex justify-between gap-6 text-[17px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand">
                                    {faq.q}
                                    <span aria-hidden="true" className="text-brand text-[22px] leading-none transition-transform group-open:rotate-45">+</span>
                                </summary>
                                <p className="mt-3 text-[16px] leading-[1.65] text-body max-w-[65ch]">{faq.a}</p>
                            </details>
                        ))}
                    </div>
                </section>
            </div>
        </Layout>
    );
}
