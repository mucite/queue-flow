/**
 * Ethiopian phone number validation utilities
 * Using shared validation package for consistency with backend
 */
import { ETHIOPIAN_PHONE_REGEX, validatePhone } from 'queue-validation-shared';

// Re-export for backward compatibility
export { ETHIOPIAN_PHONE_REGEX };

/**
 * Format phone input - only allows digits, must start with 0, second digit must be 7 or 9
 */
export const formatPhoneInput = (value: string | undefined | null): string => {
    if (!value) return '';

    const digits = String(value).replace(/\D/g, '');
    let formatted = digits;

    if (digits.length > 0 && digits[0] !== '0') {
        formatted = '';
    } else if (digits.length > 1 && !['7', '9'].includes(digits[1])) {
        formatted = digits[0];
    } else {
        formatted = digits.slice(0, 10);
    }

    return formatted;
};

/**
 * Validate Ethiopian phone number format
 * Uses shared validation package for consistency
 */
export const isValidEthiopianPhone = (phone: string | undefined | null): boolean => {
    if (!phone) return false;
    return validatePhone(phone);
};
