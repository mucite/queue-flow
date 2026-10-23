export type TierKey = 'STARTER' | 'GROWTH' | 'PRO' | 'ENTERPRISE';
export type BillingPeriod = 'QUARTERLY' | 'BIANNUAL' | 'ANNUAL';

export interface Tier {
    key: TierKey;
    label: string;
    priceEtb: number;
    target: string;
    maxStaff: number;
    maxServices: number;
    maxBranches: number;
    /** The plan's size. A soft limit: past it the owner is asked to move up, patients are never turned away. */
    monthlyAppointments: number;
    telegramMiniApp: boolean;
    /** Proactive "your turn is near" SMS while the patient waits. */
    priorityReminders: boolean;
    /** Every SMS to the clinic's patients a month, of any kind. -1 = no cap. Past it: Telegram only. */
    smsPerMonth: number;
    /** Multi-Branch only: each branch past maxBranches, a month, and the SMS it adds. 0 = cannot buy more. */
    extraBranchPriceEtb: number;
    extraBranchSms: number;
}

interface BillingOption {
    key: BillingPeriod;
    months: number;
    discount: number;
}

export const BILLING_OPTIONS: BillingOption[] = [
    { key: 'QUARTERLY', months: 3,  discount: 0    },
    { key: 'BIANNUAL',  months: 6,  discount: 0.10 },
    { key: 'ANNUAL',    months: 12, discount: 0.15 },
];

const UNLIMITED = -1;
export const isUnlimited = (n: number) => n === UNLIMITED;

export const effectiveMonthlyPrice = (basePrice: number, discount: number): number =>
    Math.round(basePrice * (1 - discount));

export const computeBillingAmount = (basePrice: number, months: number): number => {
    const discount = BILLING_OPTIONS.find(o => o.months === months)?.discount ?? 0;
    return Math.round(basePrice * months * (1 - discount));
};

// Health sector only. Mirrors queue-flow-api src/config/tiers.ts; keep the two
// in step.
export const TIERS: Record<TierKey, Tier> = {
    STARTER: {
        key: 'STARTER',
        label: 'Clinic',
        priceEtb: 2500,
        target: 'One clinic, up to about 80 patients a day',
        maxStaff: 5,
        maxServices: 4,
        maxBranches: 1,
        monthlyAppointments: 2500,
        telegramMiniApp: false,
        smsPerMonth: 600,
        extraBranchPriceEtb: 0,
        extraBranchSms: 0,
        priorityReminders: false,
    },
    GROWTH: {
        key: 'GROWTH',
        label: 'Clinic Plus',
        priceEtb: 4500,
        target: 'Busy clinic, up to about 200 patients a day',
        maxStaff: 15,
        maxServices: 12,
        maxBranches: 1,
        monthlyAppointments: 6000,
        telegramMiniApp: true,
        smsPerMonth: 2500,
        extraBranchPriceEtb: 0,
        extraBranchSms: 0,
        priorityReminders: true,
    },
    PRO: {
        key: 'PRO',
        label: 'Multi-Branch',
        priceEtb: 9500,
        target: 'Clinic groups and hospital outpatient departments',
        maxStaff: UNLIMITED,
        maxServices: UNLIMITED,
        maxBranches: 3,
        monthlyAppointments: UNLIMITED,
        telegramMiniApp: true,
        smsPerMonth: 7500,
        extraBranchPriceEtb: 3000,
        extraBranchSms: 2500,
        priorityReminders: true,
    },
    ENTERPRISE: {
        key: 'ENTERPRISE',
        label: 'Enterprise',
        priceEtb: 0,
        target: 'Hospitals and national health networks',
        maxStaff: UNLIMITED,
        maxServices: UNLIMITED,
        maxBranches: UNLIMITED,
        monthlyAppointments: UNLIMITED,
        telegramMiniApp: true,
        smsPerMonth: UNLIMITED,
        extraBranchPriceEtb: 0,
        extraBranchSms: 0,
        priorityReminders: true,
    },
};

export const listTiers = (): Tier[] => [TIERS.STARTER, TIERS.GROWTH, TIERS.PRO];
export const listAllTiers = (): Tier[] => [TIERS.STARTER, TIERS.GROWTH, TIERS.PRO, TIERS.ENTERPRISE];

/** Branches a subscription covers: the plan's, or more where the plan sells extra ones. */
export const branchesFor = (tierKey: TierKey, paidBranches?: number | null): number => {
    const tier = TIERS[tierKey];
    if (isUnlimited(tier.maxBranches) || tier.extraBranchPriceEtb <= 0) return tier.maxBranches;
    return Math.max(tier.maxBranches, Math.floor(Number(paidBranches) || 0));
};

/** The monthly price with this many branches. Mirrors the API's monthlyPriceFor. */
export const monthlyPriceFor = (tierKey: TierKey, paidBranches?: number | null): number => {
    const tier = TIERS[tierKey];
    if (isUnlimited(tier.maxBranches)) return tier.priceEtb;
    return tier.priceEtb + Math.max(0, branchesFor(tierKey, paidBranches) - tier.maxBranches) * tier.extraBranchPriceEtb;
};

export const formatLimit = (n: number, unlimitedLabel = 'Unlimited'): string =>
    isUnlimited(n) ? unlimitedLabel : n.toLocaleString();
