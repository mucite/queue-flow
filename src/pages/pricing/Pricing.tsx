import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCanonical } from '../../hooks/useCanonical';
import Layout from '../../components/layout/Layout';
import { listTiers, formatLimit, type Tier } from '../../config/pricing';

const HIGHLIGHT: Record<string, string> = {
    STARTER: 'border-gray-200',
    GROWTH: 'border-blue-500 ring-2 ring-blue-500',
    PRO: 'border-purple-500',
};

const BADGE_COLOR: Record<string, string | null> = {
    STARTER: null,
    GROWTH: 'bg-blue-500 text-white',
    PRO: 'bg-purple-500 text-white',
};

const BADGE_KEY: Record<string, string | null> = {
    STARTER: null,
    GROWTH: 'pricing.badgeMostPopular',
    PRO: 'pricing.badgeForScale',
};

function FeatureRow({ label, value }: { label: string; value: string }) {
    return (
        <li className="flex justify-between text-sm py-2 border-b border-gray-100 last:border-0">
            <span className="text-gray-600">{label}</span>
            <span className="font-semibold text-gray-900">{value}</span>
        </li>
    );
}

function PlanCard({ tier }: { tier: Tier }) {
    const { t } = useTranslation();
    const role = localStorage.getItem('role');
    const ctaHref = role === 'PROVIDER'
        ? `/provider/subscribe?tier=${tier.key}`
        : `/provider/register?tier=${tier.key}`;
    const badgeColor = BADGE_COLOR[tier.key];
    const badgeKey = BADGE_KEY[tier.key];
    const unlimitedLabel = t('common.unlimited');
    const tierLabel = t(`pricing.tier_${tier.key}_label`, tier.label);
    const tierTarget = t(`pricing.tier_${tier.key}_target`, tier.target);
    const analyticsLabel = t(`pricing.analytics_${tier.analyticsLevel}`, tier.analyticsLevel);
    const supportLabel = t(`pricing.support_${tier.supportLevel}`, tier.supportLevel.replace('_', ' '));

    return (
        <div className={`relative bg-white rounded-2xl border-2 p-6 shadow-sm flex flex-col ${HIGHLIGHT[tier.key]}`}>
            {badgeKey && badgeColor && (
                <span className={`absolute -top-3 left-6 px-3 py-1 rounded-full text-xs font-bold ${badgeColor}`}>
                    {t(badgeKey)}
                </span>
            )}
            <h3 className="text-2xl font-black text-gray-900">{tierLabel}</h3>
            <p className="text-sm text-gray-500 mt-1">{tierTarget}</p>
            <div className="mt-6">
                <span className="text-4xl font-black text-gray-900">{tier.priceEtb.toLocaleString()}</span>
                <span className="text-gray-500 font-medium"> {t('pricing.currency', 'ETB')} / {t('pricing.month', 'month')}</span>
            </div>
            <ul className="mt-6 flex-1">
                <FeatureRow label={t('pricing.staff', 'Staff')} value={formatLimit(tier.maxStaff, unlimitedLabel)} />
                <FeatureRow label={t('pricing.services', 'Services')} value={formatLimit(tier.maxServices, unlimitedLabel)} />
                <FeatureRow label={t('pricing.branches', 'Branches')} value={formatLimit(tier.maxBranches, unlimitedLabel)} />
                <FeatureRow label={t('pricing.monthlyAppts', 'Monthly appointments')} value={formatLimit(tier.monthlyAppointments, unlimitedLabel)} />
                <FeatureRow label={t('pricing.telegram', 'Telegram Mini App')} value={tier.telegramMiniApp ? '✓' : '—'} />
                <FeatureRow label={t('pricing.priorityReminders', 'Priority SMS reminders')} value={tier.priorityReminders ? '✓' : '—'} />
                <FeatureRow label={t('pricing.analytics', 'Analytics')} value={analyticsLabel} />
                <FeatureRow label={t('pricing.support', 'Support')} value={supportLabel} />
            </ul>
            <Link
                to={ctaHref}
                className={`mt-6 w-full text-center py-3 rounded-xl font-bold transition ${
                    tier.key === 'GROWTH'
                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                        : 'border-2 border-gray-900 text-gray-900 hover:bg-gray-900 hover:text-white'
                }`}
            >
                {role === 'PROVIDER' ? t('pricing.choosePlan', 'Choose this plan') : t('pricing.getStarted', 'Get started')}
            </Link>
        </div>
    );
}

function EnterpriseCard() {
    const { t } = useTranslation();
    const perks = [
        t('pricing.entMultibranch', 'Multi-branch rollup dashboard'),
        t('pricing.entAM', 'Dedicated account manager with direct phone line'),
        t('pricing.entOnsite', 'On-site onboarding and staff training'),
        t('pricing.entSLA', '99.9% uptime SLA with credits'),
        t('pricing.entExport', 'Data export and API access'),
        t('pricing.entContract', 'Custom contract terms, annual invoicing'),
    ];
    return (
        <div className="relative bg-gray-900 rounded-2xl border-2 border-gray-900 p-6 shadow-sm flex flex-col text-white">
            <span className="absolute -top-3 left-6 px-3 py-1 rounded-full text-xs font-bold bg-amber-400 text-gray-900">
                {t('pricing.badgeEnterprise', 'For scale')}
            </span>
            <h3 className="text-2xl font-black">{t('pricing.tier_ENTERPRISE_label', 'Enterprise')}</h3>
            <p className="text-sm text-gray-300 mt-1">{t('pricing.tier_ENTERPRISE_target', 'Multi-branch banks, hospitals, chains')}</p>
            <div className="mt-6">
                <span className="text-4xl font-black">{t('pricing.custom', 'Custom')}</span>
                <div className="text-gray-300 font-medium mt-1 text-sm">{t('pricing.enterpriseContactNote', 'Priced by size and needs')}</div>
            </div>
            <p className="text-sm text-gray-200 mt-6 font-semibold">{t('pricing.entEverythingInPro', 'Everything in PRO, plus:')}</p>
            <ul className="mt-3 flex-1 space-y-2 text-sm text-gray-100">
                {perks.map(p => (
                    <li key={p} className="flex items-start gap-2">
                        <span className="text-amber-400">✓</span>
                        <span>{p}</span>
                    </li>
                ))}
            </ul>
            <a
                href="mailto:info@easymaz.com"
                className="mt-6 w-full text-center py-3 rounded-xl font-bold transition bg-amber-400 text-gray-900 hover:bg-amber-300"
            >
                {t('pricing.talkToSales', 'Talk to sales')}
            </a>
        </div>
    );
}

export default function Pricing() {
    useCanonical('https://teraye.com/pricing');
    const { t } = useTranslation();
    const tiers = listTiers();

    return (
        <Layout>
            <div className="max-w-7xl mx-auto px-4 py-12">
                <div className="text-center mb-12">
                    <h1 className="text-4xl md:text-5xl font-black text-gray-900">
                        {t('pricing.title', 'Simple, predictable pricing for Ethiopian businesses')}
                    </h1>
                    <p className="mt-4 text-lg text-gray-600 max-w-2xl mx-auto">
                        {t('pricing.subtitle', 'Booking is free for your customers. You pay one flat monthly fee — no per-booking fees, no commissions.')}
                    </p>
                    <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
                        🛡️ {t('pricing.guarantee')}
                    </p>
                </div>

                <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {tiers.map(tier => <PlanCard key={tier.key} tier={tier} />)}
                    <EnterpriseCard />
                </div>

                <div className="mt-12 text-center text-sm text-gray-500">
                    <p>{t('pricing.footer', 'All prices in ETB. Paid via Chapa. Cancel anytime — keeps running through the period you already paid for.')}</p>
                </div>
            </div>
        </Layout>
    );
}
