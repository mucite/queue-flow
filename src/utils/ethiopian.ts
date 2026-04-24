/**
 * Ethiopian Calendar and Time Utilities
 *
 * Unified utilities for working with Ethiopian calendar and time system.
 * Uses the kenat package for accurate calendar conversions.
 *
 * Ethiopian Calendar:
 * - 13 months: 12 months of 30 days + Pagume (5-6 days)
 * - Approximately 7-8 years behind Gregorian
 * - New Year (1 Meskerem) = September 11/12
 *
 * Ethiopian Time:
 * - Day starts at dawn (6:00 AM standard = 12:00 ET)
 * - Uses Africa/Addis_Ababa timezone (UTC+3)
 */

import { toEC, toGC, monthNames } from 'kenat';

// ============================================================================
// CONSTANTS
// ============================================================================

export const ETHIOPIAN_TIMEZONE = 'Africa/Addis_Ababa';
export const ETHIOPIAN_TIME_OFFSET_HOURS = 6;

// Month names (from kenat)
export const ETHIOPIAN_MONTHS_EN = monthNames.english;
export const ETHIOPIAN_MONTHS_AM = monthNames.amharic;

// ============================================================================
// TYPES
// ============================================================================

export interface EthiopianDate {
  year: number;
  month: number; // 1-13
  day: number;
}

export interface EthiopianTime {
  hour: number;      // 1-12
  minute: number;
  period: 'day' | 'night';
  formatted: string;
}

// ============================================================================
// HELPER FUNCTIONS (Internal)
// ============================================================================

/**
 * Parse date to Ethiopian timezone components
 */
function parseToEthiopianTimezone(date: Date | string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: ETHIOPIAN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });

  const parts = formatter.formatToParts(dateObj);
  return {
    year: parseInt(parts.find(p => p.type === 'year')?.value || '0', 10),
    month: parseInt(parts.find(p => p.type === 'month')?.value || '0', 10),
    day: parseInt(parts.find(p => p.type === 'day')?.value || '0', 10),
    hour: parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10),
    minute: parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10),
    second: parseInt(parts.find(p => p.type === 'second')?.value || '0', 10)
  };
}

/**
 * Get localized month name
 */
function getMonthName(monthIndex: number, language: 'en' | 'am'): string {
  const names = language === 'am' ? ETHIOPIAN_MONTHS_AM : ETHIOPIAN_MONTHS_EN;
  return names[monthIndex] || names[0];
}

/**
 * Get localized period label
 */
function getPeriodLabel(period: 'day' | 'night', language: 'en' | 'am'): string {
  return language === 'am'
    ? (period === 'day' ? 'ከቀኑ' : 'ከሌሊቱ')
    : (period === 'day' ? 'Day' : 'Night');
}

// ============================================================================
// CALENDAR OPERATIONS
// ============================================================================

/**
 * Check if an Ethiopian year is a leap year
 */
export function isEthiopianLeapYear(year: number): boolean {
  return (year % 4) === 3;
}

/**
 * Get the number of days in an Ethiopian month
 */
export function getDaysInEthiopianMonth(year: number, month: number): number {
  if (month < 1 || month > 13) {
    throw new Error('Invalid Ethiopian month');
  }
  if (month === 13) {
    return isEthiopianLeapYear(year) ? 6 : 5;
  }
  return 30;
}

/**
 * Convert Gregorian date to Ethiopian date
 */
export function gregorianToEthiopian(gregorianDate: Date): EthiopianDate {
  const year = gregorianDate.getFullYear();
  const month = gregorianDate.getMonth() + 1;
  const day = gregorianDate.getDate();

  const result = toEC(year, month, day);
  return { year: result.year, month: result.month, day: result.day };
}

/**
 * Convert Ethiopian date to Gregorian date
 */
export function ethiopianToGregorian(ethiopianDate: EthiopianDate): Date {
  const { year, month, day } = ethiopianDate;

  if (month < 1 || month > 13) {
    throw new Error('Invalid Ethiopian month');
  }

  const maxDays = getDaysInEthiopianMonth(year, month);
  if (day < 1 || day > maxDays) {
    throw new Error(`Invalid Ethiopian day for month ${month}`);
  }

  const result = toGC(year, month, day);
  return new Date(result.year, result.month - 1, result.day);
}

/**
 * Get today's Ethiopian date
 */
export function getTodayEthiopian(): EthiopianDate {
  const now = new Date();
  const { year, month, day } = parseToEthiopianTimezone(now);
  // Directly convert the Ethiopian timezone date components to Ethiopian calendar
  // Don't create a new Date object which would use local timezone
  const result = toEC(year, month, day);
  return { year: result.year, month: result.month, day: result.day };
}

/**
 * Compare two Ethiopian dates
 * Returns: -1 if date1 < date2, 0 if equal, 1 if date1 > date2
 */
export function compareEthiopianDates(date1: EthiopianDate, date2: EthiopianDate): number {
  if (date1.year !== date2.year) return date1.year < date2.year ? -1 : 1;
  if (date1.month !== date2.month) return date1.month < date2.month ? -1 : 1;
  if (date1.day !== date2.day) return date1.day < date2.day ? -1 : 1;
  return 0;
}

/**
 * Add months to an Ethiopian date
 */
export function addEthiopianMonths(ethDate: EthiopianDate, months: number): EthiopianDate {
  const gregDate = ethiopianToGregorian(ethDate);
  gregDate.setMonth(gregDate.getMonth() + months);
  return gregorianToEthiopian(gregDate);
}

/**
 * Get Ethiopian month name
 */
export function getEthiopianMonthName(month: number, language: 'en' | 'am' = 'en'): string {
  if (month < 1 || month > 13) {
    throw new Error('Invalid Ethiopian month');
  }
  return getMonthName(month - 1, language);
}

/**
 * Get the first day of the week for an Ethiopian month (0-6, Sunday=0)
 */
export function getFirstDayOfEthiopianMonth(year: number, month: number): number {
  const gregorianDate = ethiopianToGregorian({ year, month, day: 1 });
  return gregorianDate.getDay();
}

// ============================================================================
// TIME OPERATIONS
// ============================================================================

/**
 * Convert standard time (24-hour) to Ethiopian time
 */
export function standardToEthiopianTime(standardHour: number, minute: number = 0): EthiopianTime {
  let ethHour = standardHour - ETHIOPIAN_TIME_OFFSET_HOURS;

  if (ethHour < 0) {
    ethHour += 24;
  } else if (ethHour >= 24) {
    ethHour -= 24;
  }

  const period: 'day' | 'night' = ethHour < 12 ? 'day' : 'night';
  const displayHour = ethHour % 12 || 12;
  const formatted = `${displayHour}:${String(minute).padStart(2, '0')}`;

  return { hour: displayHour, minute, period, formatted };
}

/**
 * Convert Ethiopian time to standard time (24-hour)
 */
export function ethiopianToStandardTime(
  ethHour: number,
  minute: number = 0,
  period: 'day' | 'night' = 'day'
): { hour: number; minute: number; formatted: string } {
  let eth24Hour = ethHour === 12 ? 0 : ethHour;
  if (period === 'night') eth24Hour += 12;

  let standardHour = eth24Hour + ETHIOPIAN_TIME_OFFSET_HOURS;
  if (standardHour >= 24) standardHour -= 24;

  const formatted = `${String(standardHour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  return { hour: standardHour, minute, formatted };
}

/**
 * Get current time in Ethiopian timezone
 */
export function getCurrentEthiopianTime(): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  totalMinutes: number;
} {
  const now = new Date();
  const { year, month, day, hour, minute } = parseToEthiopianTimezone(now);
  return { year, month, day, hour, minute, totalMinutes: hour * 60 + minute };
}

// ============================================================================
// FORMATTING
// ============================================================================

/**
 * Format Ethiopian date only (no time)
 * Example: "Meskerem 15, 2017" or "መስከረም 15, 2017"
 */
export function formatEthiopianDateOnly(isoString: string, language: 'en' | 'am' = 'en'): string {
  try {
    const { year, month, day } = parseToEthiopianTimezone(isoString);
    const ethiopianDate = toEC(year, month, day);
    const monthName = getMonthName(ethiopianDate.month - 1, language);
    return `${monthName} ${ethiopianDate.day}, ${ethiopianDate.year}`;
  } catch (error) {
    console.error('Error formatting Ethiopian date:', error);
    const d = new Date(isoString);
    return isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
  }
}

/**
 * Format Ethiopian date and time
 * Amharic: "መስከረም 15, 2017 በ 2:30 ከቀኑ"
 * English: "Meskerem 15, 2017 at 9:00 AM"
 */
export function formatEthiopianDateTime(isoString: string, language: 'en' | 'am' = 'en'): string {
  if (!isoString) return '—';
  try {
    const { year, month, day, hour, minute } = parseToEthiopianTimezone(isoString);

    // Convert to Ethiopian calendar
    const ethiopianDate = toEC(year, month, day);
    const monthName = getMonthName(ethiopianDate.month - 1, language);

    // Convert to Ethiopian time
    const ethTime = standardToEthiopianTime(hour, minute);

    if (language === 'am') {
      const periodLabel = getPeriodLabel(ethTime.period, language);
      return `${monthName} ${ethiopianDate.day}, ${ethiopianDate.year} በ ${ethTime.formatted} ${periodLabel}`;
    } else {
      // For English: Show standard 12-hour time
      const standardTime = ethiopianToStandardTime(ethTime.hour, ethTime.minute, ethTime.period);
      const timeFormatted = formatTo12Hour(standardTime.formatted);
      return `${monthName} ${ethiopianDate.day}, ${ethiopianDate.year} at ${timeFormatted}`;
    }
  } catch (error) {
    console.error('Error formatting Ethiopian datetime:', error);
    const fallback = new Date(isoString);
    return isNaN(fallback.getTime()) ? '—' : fallback.toLocaleString();
  }
}

/**
 * Format Ethiopian date and time with seconds (for live clocks)
 */
export function formatEthiopianDateTimeWithSeconds(isoString: string, language: 'en' | 'am' = 'en'): string {
  try {
    const { year, month, day, hour, minute, second } = parseToEthiopianTimezone(isoString);

    const ethiopianDate = toEC(year, month, day);
    const monthName = getMonthName(ethiopianDate.month - 1, language);

    if (language === 'am') {
      const ethTime = standardToEthiopianTime(hour, minute);
      const periodLabel = getPeriodLabel(ethTime.period, language);
      const timeWithSeconds = `${ethTime.formatted}:${String(second).padStart(2, '0')}`;
      return `${monthName} ${ethiopianDate.day}, ${ethiopianDate.year} በ ${timeWithSeconds} ${periodLabel}`;
    } else {
      // For English: Show standard 12-hour time with seconds
      const standardTime24 = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      const timeFormatted = formatTo12Hour(standardTime24);
      const timeWithSeconds = timeFormatted.replace(/(\d+:\d+)/, `$1:${String(second).padStart(2, '0')}`);
      return `${monthName} ${ethiopianDate.day}, ${ethiopianDate.year} at ${timeWithSeconds}`;
    }
  } catch (error) {
    console.error('Error formatting Ethiopian datetime with seconds:', error);
    return new Date(isoString).toLocaleString();
  }
}

/**
 * Format Ethiopian time with period label
 */
export function formatEthiopianTimeWithPeriod(
  hour: number,
  minute: number,
  period: 'day' | 'night',
  locale: string = 'en'
): string {
  if (locale === 'am') {
    // For Amharic: Show Ethiopian time with Amharic period labels
    const time = `${hour}:${String(minute).padStart(2, '0')}`;
    const periodText = period === 'day' ? 'ከቀኑ' : 'ከሌሊቱ';
    return `${time} ${periodText}`;
  } else {
    // For English: Convert to standard 12-hour format (more familiar)
    const standardTime = ethiopianToStandardTime(hour, minute, period);
    return formatTo12Hour(standardTime.formatted);
  }
}

/**
 * Convert 24-hour time string to 12-hour format with AM/PM
 * Examples: "09:00" → "9:00 AM", "20:00" → "8:00 PM", "00:00" → "12:00 AM"
 */
export function formatTo12Hour(time24: string): string {
  const [hourStr, minuteStr] = time24.split(':');
  const hour24 = parseInt(hourStr, 10);
  const minute = parseInt(minuteStr, 10);

  if (hour24 < 0 || hour24 > 23 || minute < 0 || minute > 59) {
    return time24; // Return original if invalid
  }

  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 === 0 ? 12 : hour24 > 12 ? hour24 - 12 : hour24;

  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`;
}

/**
 * Format standard time with both Ethiopian and 12-hour formats
 * Amharic: Shows both formats, e.g., "3:00 ከቀኑ (9:00 AM)"
 * English: Shows a standard format only, e.g., "9:00 AM"
 */
export function formatTimeWithBothFormats(
  standardTime: string,
  locale: string = 'en'
): string {
  const [hour, minute] = standardTime.split(':').map(Number);
  const ethTime = standardToEthiopianTime(hour, minute);
  
  if (locale === 'am') {
    // For Amharic: Show Ethiopian time with standard time in parentheses
    const ethiopianFormat = formatEthiopianTimeWithPeriod(
      ethTime.hour,
      ethTime.minute,
      ethTime.period,
      locale
    );
    const standardFormat = formatTo12Hour(standardTime);
    return `${ethiopianFormat} (${standardFormat})`;
  } else {
    // For English: Just show standard time (no duplication needed)
    return formatTo12Hour(standardTime);
  }
}

/**
 * Format Ethiopian date in YYYY-MM-DD format
 */
export function formatEthiopianDate(ethDate: EthiopianDate): string {
  const { year, month, day } = ethDate;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Parse Ethiopian date string (YYYY-MM-DD format)
 */
export function parseEthiopianDate(dateStr: string): EthiopianDate {
  const parts = dateStr.split('-');
  if (parts.length !== 3) {
    throw new Error('Invalid Ethiopian date format. Expected YYYY-MM-DD');
  }
  return {
    year: parseInt(parts[0], 10),
    month: parseInt(parts[1], 10),
    day: parseInt(parts[2], 10)
  };
}

// ============================================================================
// UTILITIES
// ============================================================================

/**
 * Generate Ethiopian time slots
 */
export function generateEthiopianTimeSlots(
  startHour: number,
  startMinute: number,
  endHour: number,
  endMinute: number,
  intervalMinutes: number
): Array<{
  standardTime: string;
  ethiopianTime: string;
  ethiopianHour: number;
  ethiopianMinute: number;
  period: 'day' | 'night';
}> {
  const slots = [];
  const startMinutes = startHour * 60 + startMinute;
  const endMinutes = endHour * 60 + endMinute;

  let currentMinutes = startMinutes;

  while (currentMinutes < endMinutes) {
    const hour = Math.floor(currentMinutes / 60);
    const minute = currentMinutes % 60;

    const standardTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    const ethTime = standardToEthiopianTime(hour, minute);

    slots.push({
      standardTime,
      ethiopianTime: ethTime.formatted,
      ethiopianHour: ethTime.hour,
      ethiopianMinute: ethTime.minute,
      period: ethTime.period
    });

    currentMinutes += intervalMinutes;
  }

  return slots;
}

/**
 * Create a Date object with Ethiopian timezone
 */
export function createEthiopianDateTime(dateStr: string, timeStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);

  // Create Date in UTC, adjusting for Ethiopian timezone (UTC+3)
  const date = new Date(Date.UTC(year, month - 1, day, hour - 3, minute, 0, 0));
  return date.toISOString();
}