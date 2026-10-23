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
    monthlyAppointments: number;
    telegramMiniApp: boolean;
    /** Proactive "your turn is near" SMS while the patient waits. High volume. */
    priorityReminders: boolean;
    /** "Your turn is near" SMS a month, for patients not on Telegram. -1 = no cap. */
    reminderSmsPerMonth: number;
    /** One SMS receipt per booking, when the customer is not on Telegram. */
    confirmationSms: boolean;
    analyticsLevel: 'basic' | 'standard' | 'advanced';
    supportLevel: 'email' | 'priority_email' | 'dedicated_am';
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
        priorityReminders: false,
        reminderSmsPerMonth: 0,
        confirmationSms: true,
        analyticsLevel: 'basic',
        supportLevel: 'email',
    },
    GROWTH: {
        key: 'GROWTH',
        label: 'Clinic Plus',
        priceEtb: 4500,
        target: 'Busy clinic with several rooms, up to 3 branches',
        maxStaff: 15,
        maxServices: 12,
        maxBranches: 3,
        monthlyAppointments: 6000,
        telegramMiniApp: true,
        priorityReminders: true,
        reminderSmsPerMonth: 1500,
        confirmationSms: true,
        analyticsLevel: 'standard',
        supportLevel: 'priority_email',
    },
    PRO: {
        key: 'PRO',
        label: 'Multi-Branch',
        priceEtb: 9500,
        target: 'Clinic groups and hospital outpatient departments',
        maxStaff: UNLIMITED,
        maxServices: UNLIMITED,
        maxBranches: UNLIMITED,
        monthlyAppointments: UNLIMITED,
        telegramMiniApp: true,
        priorityReminders: true,
        reminderSmsPerMonth: 5000,
        confirmationSms: true,
        analyticsLevel: 'advanced',
        supportLevel: 'dedicated_am',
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
        priorityReminders: true,
        reminderSmsPerMonth: UNLIMITED,
        confirmationSms: true,
        analyticsLevel: 'advanced',
        supportLevel: 'dedicated_am',
    },
};

export const listTiers = (): Tier[] => [TIERS.STARTER, TIERS.GROWTH, TIERS.PRO];
export const listAllTiers = (): Tier[] => [TIERS.STARTER, TIERS.GROWTH, TIERS.PRO, TIERS.ENTERPRISE];

export const formatLimit = (n: number, unlimitedLabel = 'Unlimited'): string =>
    isUnlimited(n) ? unlimitedLabel : n.toLocaleString();
