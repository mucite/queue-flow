/**
 * Date Response Utilities
 *
 * Handles the new backend date format that includes both ISO and Ethiopian calendar info.
 * Provides backward compatibility for APIs that still return plain ISO strings.
 *
 * Backend returns dates in this format:
 * {
 *   iso: "2026-01-30T10:30:00.000Z",
 *   ethiopian: {
 *     date: "Tir 22 2018",
 *     time: "13:30:00",
 *     full: "Tir 22 2018 13:30:00"
 *   }
 * }
 */

import { formatEthiopianDateTime, formatEthiopianDateOnly } from './ethiopian';

/**
 * Backend date response format
 */
export type BackendDateResponse = {
  iso: string;
  ethiopian: {
    date: string;
    time: string;
    full: string;
  };
};

/**
 * Type guard to check if a value is a BackendDateResponse
 */
export function isBackendDateResponse(value: any): value is BackendDateResponse {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof value.iso === 'string' &&
    value.ethiopian !== null &&
    typeof value.ethiopian === 'object' &&
    typeof value.ethiopian.date === 'string' &&
    typeof value.ethiopian.time === 'string' &&
    typeof value.ethiopian.full === 'string'
  );
}

/**
 * Extract ISO string from various date formats
 * Handles:
 * - BackendDateResponse objects
 * - Plain ISO strings
 * - Date objects
 * - null/undefined (returns null)
 *
 * @param dateValue - The date value from API response
 * @returns ISO string or null
 */
export function extractISOString(dateValue: BackendDateResponse | string | Date | null | undefined): string | null {
  if (!dateValue) return null;

  // Handle BackendDateResponse
  if (isBackendDateResponse(dateValue)) {
    return dateValue.iso;
  }

  // Handle Date object
  if (dateValue instanceof Date) {
    return dateValue.toISOString();
  }

  // Handle plain string
  if (typeof dateValue === 'string') {
    return dateValue;
  }

  return null;
}

/**
 * Extract Ethiopian date string from various date formats
 * Handles:
 * - BackendDateResponse objects (uses pre-formatted Ethiopian date)
 * - Plain ISO strings (converts to Ethiopian using utilities)
 * - Date objects (converts to Ethiopian using utilities)
 * - null/undefined (returns null)
 *
 * @param dateValue - The date value from API response
 * @param language - Language for formatting ('en' or 'am')
 * @returns Ethiopian date string or null
 */
export function extractEthiopianDate(
  dateValue: BackendDateResponse | string | Date | null | undefined,
  language: 'en' | 'am' = 'en'
): string | null {
  if (!dateValue) return null;

  // Handle BackendDateResponse - use pre-formatted value
  if (isBackendDateResponse(dateValue)) {
    return dateValue.ethiopian.date;
  }

  // For other formats, convert using utility function
  const isoString = extractISOString(dateValue);
  if (!isoString) return null;

  return formatEthiopianDateOnly(isoString, language);
}

/**
 * Extract Ethiopian date and time string from various date formats
 * Handles:
 * - BackendDateResponse objects (uses pre-formatted Ethiopian datetime)
 * - Plain ISO strings (converts to Ethiopian using utilities)
 * - Date objects (converts to Ethiopian using utilities)
 * - null/undefined (returns null)
 *
 * @param dateValue - The date value from API response
 * @param language - Language for formatting ('en' or 'am')
 * @returns Ethiopian datetime string or null
 */
export function extractEthiopianDateTime(
  dateValue: BackendDateResponse | string | Date | null | undefined,
  language: 'en' | 'am' = 'en'
): string | null {
  if (!dateValue) return null;

  // Handle BackendDateResponse - use pre-formatted value
  if (isBackendDateResponse(dateValue)) {
    return dateValue.ethiopian.full;
  }

  // For other formats, convert using utility function
  const isoString = extractISOString(dateValue);
  if (!isoString) return null;

  return formatEthiopianDateTime(isoString, language);
}

/**
 * Create a Date object from various date formats
 * Handles:
 * - BackendDateResponse objects
 * - Plain ISO strings
 * - Date objects
 * - null/undefined (returns null)
 *
 * @param dateValue - The date value from API response
 * @returns Date object or null
 */
export function toDateObject(
  dateValue: BackendDateResponse | string | Date | null | undefined
): Date | null {
  if (!dateValue) return null;

  const isoString = extractISOString(dateValue);
  if (!isoString) return null;

  try {
    return new Date(isoString);
  } catch (error) {
    console.error('Error creating Date object:', error);
    return null;
  }
}

/**
 * Format date for display using Ethiopian calendar
 * Automatically handles both new and old backend formats
 *
 * @param dateValue - The date value from API response
 * @param language - Language for formatting ('en' or 'am')
 * @param includeTime - Whether to include time in the output
 * @returns Formatted Ethiopian date string
 */
export function formatDate(
  dateValue: BackendDateResponse | string | Date | null | undefined,
  language: 'en' | 'am' = 'en',
  includeTime: boolean = true
): string {
  if (!dateValue) return '';

  if (includeTime) {
    const ethiopianDateTime = extractEthiopianDateTime(dateValue, language);
    return ethiopianDateTime || '';
  } else {
    const ethiopianDate = extractEthiopianDate(dateValue, language);
    return ethiopianDate || '';
  }
}

/**
 * Compare two date values (for sorting, filtering, etc.)
 *
 * @param date1 - First date value
 * @param date2 - Second date value
 * @returns Comparison result (-1, 0, or 1)
 */
export function compareDates(
  date1: BackendDateResponse | string | Date | null | undefined,
  date2: BackendDateResponse | string | Date | null | undefined
): number {
  const d1 = toDateObject(date1);
  const d2 = toDateObject(date2);

  if (!d1 && !d2) return 0;
  if (!d1) return 1;
  if (!d2) return -1;

  return d1.getTime() - d2.getTime();
}

/**
 * Check if a date is in the past
 *
 * @param dateValue - The date value to check
 * @returns true if date is in the past
 */
export function isPast(dateValue: BackendDateResponse | string | Date | null | undefined): boolean {
  const date = toDateObject(dateValue);
  if (!date) return false;

  return date.getTime() < Date.now();
}

/**
 * Check if a date is in the future
 *
 * @param dateValue - The date value to check
 * @returns true if date is in the future
 */
export function isFuture(dateValue: BackendDateResponse | string | Date | null | undefined): boolean {
  const date = toDateObject(dateValue);
  if (!date) return false;

  return date.getTime() > Date.now();
}

/**
 * Get relative time string (e.g., "2 hours ago", "in 3 days")
 *
 * @param dateValue - The date value
 * @param language - Language for formatting ('en' or 'am')
 * @returns Relative time string
 */
export function getRelativeTime(
  dateValue: BackendDateResponse | string | Date | null | undefined,
  language: 'en' | 'am' = 'en'
): string {
  const date = toDateObject(dateValue);
  if (!date) return '';

  const now = Date.now();
  const diff = date.getTime() - now;
  const absDiff = Math.abs(diff);

  const seconds = Math.floor(absDiff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  const isPast = diff < 0;

  if (language === 'am') {
    if (days > 0) {
      return isPast ? `${days} ቀን በፊት` : `በ ${days} ቀን`;
    } else if (hours > 0) {
      return isPast ? `${hours} ሰዓት በፊት` : `በ ${hours} ሰዓት`;
    } else if (minutes > 0) {
      return isPast ? `${minutes} ደቂቃ በፊት` : `በ ${minutes} ደቂቃ`;
    } else {
      return 'አሁን';
    }
  } else {
    if (days > 0) {
      return isPast ? `${days} day${days > 1 ? 's' : ''} ago` : `in ${days} day${days > 1 ? 's' : ''}`;
    } else if (hours > 0) {
      return isPast ? `${hours} hour${hours > 1 ? 's' : ''} ago` : `in ${hours} hour${hours > 1 ? 's' : ''}`;
    } else if (minutes > 0) {
      return isPast ? `${minutes} minute${minutes > 1 ? 's' : ''} ago` : `in ${minutes} minute${minutes > 1 ? 's' : ''}`;
    } else {
      return 'just now';
    }
  }
}