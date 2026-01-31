import type { SelectOption } from '../components/ui/Select';

/**
 * Ethiopian Banks - shared across all forms
 */
export const ETHIOPIAN_BANKS: SelectOption[] = [
    { value: 'Commercial Bank of Ethiopia', label: 'Commercial Bank of Ethiopia (CBE)' },
    { value: 'Awash Bank', label: 'Awash Bank' },
    { value: 'Dashen Bank', label: 'Dashen Bank' },
    { value: 'Bank of Abyssinia', label: 'Bank of Abyssinia' },
    { value: 'Wegagen Bank', label: 'Wegagen Bank' },
    { value: 'United Bank', label: 'United Bank' },
    { value: 'Nib International Bank', label: 'Nib International Bank' },
    { value: 'Cooperative Bank of Oromia', label: 'Cooperative Bank of Oromia' },
    { value: 'Lion International Bank', label: 'Lion International Bank' },
    { value: 'Zemen Bank', label: 'Zemen Bank' },
    { value: 'Bunna International Bank', label: 'Bunna International Bank' },
    { value: 'Berhan International Bank', label: 'Berhan International Bank' },
    { value: 'Abay Bank', label: 'Abay Bank' },
    { value: 'Addis International Bank', label: 'Addis International Bank' },
    { value: 'Debub Global Bank', label: 'Debub Global Bank' },
    { value: 'Enat Bank', label: 'Enat Bank' },
    { value: 'Gadaa Bank', label: 'Gadaa Bank' },
    { value: 'Shabelle Bank', label: 'Shabelle Bank' },
    { value: 'Siinqee Bank', label: 'Siinqee Bank' },
    { value: 'Hijra Bank', label: 'Hijra Bank' },
    { value: 'Zamzam Bank', label: 'Zamzam Bank' },
    { value: 'Goh Betoch Bank', label: 'Goh Betoch Bank' },
    { value: 'Tsehay Bank', label: 'Tsehay Bank' },
    { value: 'Ahadu Bank', label: 'Ahadu Bank' },
    { value: 'Ramis Bank', label: 'Ramis Bank' },
    { value: 'Sidama Bank', label: 'Sidama Bank' },
    { value: 'Omo Bank', label: 'Omo Bank' },
    { value: 'Rammis Bank', label: 'Rammis Bank' }
];

/**
 * Get Ethiopian banks as simple string array (for forms without Select component)
 */
export const getEthiopianBankNames = (): string[] => {
    return ETHIOPIAN_BANKS.map(bank => bank.value);
};
