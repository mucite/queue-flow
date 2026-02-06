/**
 * Ethiopian phone number validation utilities
 */

/**
 * Phone number regex: must start with 09 or 07 and be exactly 10 digits
 */
export const ETHIOPIAN_PHONE_REGEX = /^(09|07)\d{8}$/;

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
 */
export const isValidEthiopianPhone = (phone: string | undefined | null): boolean => {
    if (!phone) return false;
    return ETHIOPIAN_PHONE_REGEX.test(phone);
};
