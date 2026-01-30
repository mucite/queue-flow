/**
 * React Hook for Ethiopian Date Formatting
 *
 * Provides easy-to-use helpers for displaying dates in Ethiopian calendar format.
 * Automatically handles the new backend date format with backward compatibility.
 */

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BackendDateResponse,
  extractISOString,
  extractEthiopianDate,
  extractEthiopianDateTime,
  toDateObject,
  formatDate,
  getRelativeTime,
  isPast,
  isFuture,
  compareDates
} from '../utils/dateResponse';

/**
 * Hook for formatting and working with Ethiopian dates
 *
 * @param dateValue - The date value from API response
 * @returns Object with various date formatting and utility functions
 */
export function useEthiopianDate(dateValue: BackendDateResponse | string | Date | null | undefined) {
  const { i18n } = useTranslation();
  const language = i18n.language as 'en' | 'am';

  const result = useMemo(() => {
    // Extract base values
    const isoString = extractISOString(dateValue);
    const dateObject = toDateObject(dateValue);

    return {
      // Raw values
      iso: isoString,
      date: dateObject,

      // Ethiopian formatted strings
      ethiopianDate: extractEthiopianDate(dateValue, language),
      ethiopianDateTime: extractEthiopianDateTime(dateValue, language),

      // Formatted display strings
      display: formatDate(dateValue, language, true),
      displayDateOnly: formatDate(dateValue, language, false),

      // Relative time
      relative: getRelativeTime(dateValue, language),

      // Utility checks
      isPast: isPast(dateValue),
      isFuture: isFuture(dateValue),
      isValid: dateObject !== null,

      // Comparison function
      isAfter: (other: BackendDateResponse | string | Date | null | undefined) =>
        compareDates(dateValue, other) > 0,
      isBefore: (other: BackendDateResponse | string | Date | null | undefined) =>
        compareDates(dateValue, other) < 0,
      isSame: (other: BackendDateResponse | string | Date | null | undefined) =>
        compareDates(dateValue, other) === 0,
    };
  }, [dateValue, language]);

  return result;
}

/**
 * Hook for formatting multiple dates (useful for lists)
 *
 * @param dates - Array of date values
 * @returns Array of formatted date information
 */
export function useEthiopianDates(dates: Array<BackendDateResponse | string | Date | null | undefined>) {
  const { i18n } = useTranslation();
  const language = i18n.language as 'en' | 'am';

  return useMemo(() => {
    return dates.map(dateValue => ({
      iso: extractISOString(dateValue),
      date: toDateObject(dateValue),
      ethiopianDate: extractEthiopianDate(dateValue, language),
      ethiopianDateTime: extractEthiopianDateTime(dateValue, language),
      display: formatDate(dateValue, language, true),
      displayDateOnly: formatDate(dateValue, language, false),
      relative: getRelativeTime(dateValue, language),
      isPast: isPast(dateValue),
      isFuture: isFuture(dateValue),
      isValid: toDateObject(dateValue) !== null,
    }));
  }, [dates, language]);
}

/**
 * Hook that returns date formatting functions bound to current language
 * Useful when you need to format dates dynamically
 *
 * @returns Object with formatting functions
 */
export function useEthiopianDateFormatter() {
  const { i18n } = useTranslation();
  const language = i18n.language as 'en' | 'am';

  return useMemo(() => ({
    formatDate: (dateValue: BackendDateResponse | string | Date | null | undefined, includeTime = true) =>
      formatDate(dateValue, language, includeTime),

    formatDateTime: (dateValue: BackendDateResponse | string | Date | null | undefined) =>
      extractEthiopianDateTime(dateValue, language),

    formatDateOnly: (dateValue: BackendDateResponse | string | Date | null | undefined) =>
      extractEthiopianDate(dateValue, language),

    getRelativeTime: (dateValue: BackendDateResponse | string | Date | null | undefined) =>
      getRelativeTime(dateValue, language),

    toISO: (dateValue: BackendDateResponse | string | Date | null | undefined) =>
      extractISOString(dateValue),

    toDate: (dateValue: BackendDateResponse | string | Date | null | undefined) =>
      toDateObject(dateValue),
  }), [language]);
}