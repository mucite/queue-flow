import type { SelectOption } from '../components/ui/Select';

/**
 * Mobile Money Providers - shared across all forms
 */
export const MOBILE_MONEY_PROVIDERS: SelectOption[] = [
    { value: 'Telebirr', label: 'Telebirr (Ethio Telecom)' },
    { value: 'CBE Birr', label: 'CBE Birr (Commercial Bank of Ethiopia)' },
    { value: 'M-Pesa', label: 'M-Pesa (Safaricom Ethiopia)' },
    { value: 'Amole', label: 'Amole (Dashen Bank)' },
    { value: 'HelloCash', label: 'HelloCash' }
];

/**
 * Get mobile money provider names as simple string array (for forms without Select component)
 */
export const getMobilePaymentProviderNames = (): string[] => {
    return MOBILE_MONEY_PROVIDERS.map(provider => provider.value);
};
