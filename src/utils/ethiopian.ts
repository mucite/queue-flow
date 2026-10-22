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

const ETHIOPIAN_TIMEZONE = 'Africa/Addis_Ababa';
const ETHIOPIAN_TIME_OFFSET_HOURS = 6;

// Month names (from kenat)
const ETHIOPIAN_MONTHS_EN = monthNames.english;
const ETHIOPIAN_MONTHS_AM = monthNames.amharic;

// ============================================================================
// TYPES
// ============================================================================

export interface EthiopianDate {
  year: number;
  month: number; // 1-13
  day: number;
}

interface EthiopianTime {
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
function isEthiopianLeapYear(year: number): boolean {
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
 * Get Ethiopian month name
 */
export function getEthiopianMonthName(month: number, language: 'en' | 'am' = 'en'): string {
  if (month < 1 || month > 13) {
    throw new Error('Invalid Ethiopian month');
  }
  return getMonthName(month - 1, language);
}

// ============================================================================
// TIME OPERATIONS
// ============================================================================

/**
 * Convert standard time (24-hour) to Ethiopian time
 */
export function standardToEthiopianTime(standardHour: number, minute: number = 0): EthiopianTime {
  const hour = ((standardHour % 24) + 24) % 24;

  // Day hours 1-12 run 07:00-18:59 and night hours 19:00-06:59, so 18:00 is
  // the twelfth hour of the day ("12 ከቀኑ") and 06:00 of the night. Splitting
  // at the Ethiopian 12 had those two hours the wrong way round.
  const period: 'day' | 'night' = hour >= 7 && hour < 19 ? 'day' : 'night';
  const displayHour = (hour + 12 - ETHIOPIAN_TIME_OFFSET_HOURS) % 12 || 12;
  const formatted = `${displayHour}:${String(minute).padStart(2, '0')}`;

  return { hour: displayHour, minute, period, formatted };
}

/**
 * Convert Ethiopian time to standard time (24-hour); the inverse of
 * standardToEthiopianTime.
 */
function ethiopianToStandardTime(
  ethHour: number,
  minute: number = 0,
  period: 'day' | 'night' = 'day'
): { hour: number; minute: number; formatted: string } {
  // Day 1..12 -> 07..18, night 1..12 -> 19..23, 00..06
  const standardHour = period === 'day'
    ? ethHour + ETHIOPIAN_TIME_OFFSET_HOURS
    : (ethHour + ETHIOPIAN_TIME_OFFSET_HOURS + 12) % 24;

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
 * Time of day only, in the same style as formatEthiopianDateTime
 * Amharic: "2:30 ከቀኑ"   English: "8:30 AM"
 */
export function formatEthiopianTimeOnly(isoString: string, language: 'en' | 'am' = 'en'): string {
  if (!isoString) return '—';
  try {
    const { hour, minute } = parseToEthiopianTimezone(isoString);
    const ethTime = standardToEthiopianTime(hour, minute);
    return formatEthiopianTimeWithPeriod(ethTime.hour, ethTime.minute, ethTime.period, language);
  } catch {
    return '—';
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