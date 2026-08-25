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
    /** Proactive "your turn is near" SMS while the customer waits. High volume. */
    priorityReminders: boolean;
    /** One SMS receipt per booking, when the customer is not on Telegram. */
    confirmationSms: boolean;
    analyticsLevel: 'basic' | 'standard' | 'advanced';
    supportLevel: 'email' | 'priority_email' | 'dedicated_am';
}

export interface BillingOption {
    key: BillingPeriod;
    months: number;
    discount: number;
}

export const BILLING_OPTIONS: BillingOption[] = [
    { key: 'QUARTERLY', months: 3,  discount: 0    },
    { key: 'BIANNUAL',  months: 6,  discount: 0.15 },
    { key: 'ANNUAL',    months: 12, discount: 0.20 },
];

export const UNLIMITED = -1;
export const isUnlimited = (n: number) => n === UNLIMITED;

export const effectiveMonthlyPrice = (basePrice: number, discount: number): number =>
    Math.round(basePrice * (1 - discount));

export const computeBillingAmount = (basePrice: number, months: number): number => {
    const discount = BILLING_OPTIONS.find(o => o.months === months)?.discount ?? 0;
    return Math.round(basePrice * months * (1 - discount));
};

export const TIERS: Record<TierKey, Tier> = {
    STARTER: {
        key: 'STARTER',
        label: 'Single Location',
        priceEtb: 1500,
        target: 'Solo clinic · Single-instructor driving school',
        maxStaff: 2,
        maxServices: 2,
        maxBranches: 1,
        monthlyAppointments: 1000,
        telegramMiniApp: false,
        priorityReminders: false,
        confirmationSms: true,
        analyticsLevel: 'basic',
        supportLevel: 'email',
    },
    GROWTH: {
        key: 'GROWTH',
        label: 'Multi-Staff',
        priceEtb: 5500,
        target: 'Mid clinic · Salon · Spa · Driving school',
        maxStaff: 10,
        maxServices: 8,
        maxBranches: 3,
        monthlyAppointments: 2000,
        telegramMiniApp: true,
        priorityReminders: false,
        confirmationSms: true,
        analyticsLevel: 'standard',
        supportLevel: 'priority_email',
    },
    PRO: {
        key: 'PRO',
        label: 'Multi-Branch',
        priceEtb: 12000,
        target: 'Multi-branch clinic · Driving school chain',
        maxStaff: UNLIMITED,
        maxServices: UNLIMITED,
        maxBranches: UNLIMITED,
        monthlyAppointments: UNLIMITED,
        telegramMiniApp: true,
        priorityReminders: true,
        confirmationSms: true,
        analyticsLevel: 'advanced',
        supportLevel: 'dedicated_am',
    },
    ENTERPRISE: {
        key: 'ENTERPRISE',
        label: 'Enterprise',
        priceEtb: 0,
        target: 'Hospitals · Banks · Enterprise chains',
        maxStaff: UNLIMITED,
        maxServices: UNLIMITED,
        maxBranches: UNLIMITED,
        monthlyAppointments: UNLIMITED,
        telegramMiniApp: true,
        priorityReminders: true,
        confirmationSms: true,
        analyticsLevel: 'advanced',
        supportLevel: 'dedicated_am',
    },
};

export const listTiers = (): Tier[] => [TIERS.STARTER, TIERS.GROWTH, TIERS.PRO];
export const listAllTiers = (): Tier[] => [TIERS.STARTER, TIERS.GROWTH, TIERS.PRO, TIERS.ENTERPRISE];

export const formatLimit = (n: number, unlimitedLabel = 'Unlimited'): string =>
    isUnlimited(n) ? unlimitedLabel : n.toLocaleString();
