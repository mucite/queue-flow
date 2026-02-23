/**
 * Frontend mirror of service-queue/src/config/env.ts pricing constants.
 * Keep in sync with backend DEFAULT_BOOKING_FEE, NO_SHOW_FEE, PROVIDER_NO_SHOW_SHARE.
 */
export const PRICING = {
    /** ETB charged when a customer books — mirrors DEFAULT_BOOKING_FEE */
    bookingFee: 15,

    /** ETB charged to customer when they miss an appointment — mirrors NO_SHOW_FEE */
    noShowFee: 25,

    /** ETB the provider receives from a no-show penalty — mirrors PROVIDER_NO_SHOW_SHARE */
    noShowProviderShare: 20,
} as const;