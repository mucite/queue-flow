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

import { formatEthiopianDateOnly } from './ethiopian';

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
function isBackendDateResponse(value: any): value is BackendDateResponse {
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
function extractISOString(dateValue: BackendDateResponse | string | Date | null | undefined): string | null {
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