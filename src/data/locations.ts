import type { SelectOption } from '../components/ui/Select';

/**
 * Woreda Options (01-20) - shared across all forms
 */
export const WOREDA_OPTIONS: SelectOption[] = Array.from({ length: 20 }, (_, i) => {
    const num = String(i + 1).padStart(2, '0');
    return { value: num, label: `Woreda ${num}` };
});

/**
 * Get woreda numbers as simple string array
 */
export const getWoredaNumbers = (): string[] => {
    return Array.from({ length: 20 }, (_, i) => String(i + 1).padStart(2, '0'));
};
