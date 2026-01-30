/**
 * Ethiopian Calendar Utilities using kenat package
 *
 * The Ethiopian calendar has 13 months:
 * - 12 months of 30 days each
 * - 1 month (Pagume) with 5 days (6 in leap years)
 *
 * Ethiopian calendar is approximately 7-8 years behind Gregorian calendar.
 * Ethiopian New Year (1 Meskerem) falls on September 11 (or 12 in leap years).
 */

import { toEC, toGC } from 'kenat';

export interface EthiopianDate {
    year: number;
    month: number; // 1-13
    day: number;
}

// Ethiopian month names
export const ETHIOPIAN_MONTHS = [
    'Meskerem',  // 1
    'Tikimt',    // 2
    'Hidar',     // 3
    'Tahsas',    // 4
    'Tir',       // 5
    'Yekatit',   // 6
    'Megabit',   // 7
    'Miazia',    // 8
    'Ginbot',    // 9
    'Sene',      // 10
    'Hamle',     // 11
    'Nehase',    // 12
    'Pagume'     // 13
] as const;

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
        // Pagume has 5 or 6 days
        return isEthiopianLeapYear(year) ? 6 : 5;
    }

    return 30; // All other months have 30 days
}

/**
 * Convert Gregorian date to Ethiopian date using kenat
 */
export function gregorianToEthiopian(gregorianDate: Date): EthiopianDate {
    const year = gregorianDate.getFullYear();
    const month = gregorianDate.getMonth() + 1; // JS months are 0-indexed
    const day = gregorianDate.getDate();

    // Use kenat's toEC to convert Gregorian to Ethiopian Calendar
    const result = toEC(year, month, day);

    return {
        year: result.year,
        month: result.month,
        day: result.day
    };
}

/**
 * Convert Ethiopian date to Gregorian date using kenat
 */
export function ethiopianToGregorian(ethiopianDate: EthiopianDate): Date {
    const { year, month, day } = ethiopianDate;

    // Validate Ethiopian date
    if (month < 1 || month > 13) {
        throw new Error('Invalid Ethiopian month');
    }

    const maxDays = getDaysInEthiopianMonth(year, month);
    if (day < 1 || day > maxDays) {
        throw new Error(`Invalid Ethiopian day for month ${month}`);
    }

    // Use kenat's toGC to convert Ethiopian to Gregorian Calendar
    const result = toGC(year, month, day);

    // Return as JavaScript Date object
    return new Date(result.year, result.month - 1, result.day);
}

/**
 * Get Ethiopian date string in YYYY-MM-DD format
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

/**
 * Get the first day of the week (0-6, where 0 is Sunday) for an Ethiopian month
 */
export function getFirstDayOfEthiopianMonth(year: number, month: number): number {
    const gregorianDate = ethiopianToGregorian({ year, month, day: 1 });
    return gregorianDate.getDay();
}

/**
 * Get localized Ethiopian month name
 */
export function getEthiopianMonthName(month: number): string {
    if (month < 1 || month > 13) {
        throw new Error('Invalid Ethiopian month');
    }

    // Return the English name
    return ETHIOPIAN_MONTHS[month - 1];
}

/**
 * Get today's Ethiopian date
 */
export function getTodayEthiopian(): EthiopianDate {
    const now = new Date();

    // Get the current date in Addis Ababa timezone
    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Addis_Ababa',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    });

    const parts = formatter.formatToParts(now);
    const year = parseInt(parts.find(p => p.type === 'year')?.value || '0', 10);
    const month = parseInt(parts.find(p => p.type === 'month')?.value || '0', 10);
    const day = parseInt(parts.find(p => p.type === 'day')?.value || '0', 10);

    // Create a date object representing today in Addis Ababa timezone
    const addisDate = new Date(year, month - 1, day);

    return gregorianToEthiopian(addisDate);
}

/**
 * Compare two Ethiopian dates
 * Returns: -1 if date1 < date2, 0 if equal, 1 if date1 > date2
 */
export function compareEthiopianDates(date1: EthiopianDate, date2: EthiopianDate): number {
    if (date1.year !== date2.year) {
        return date1.year < date2.year ? -1 : 1;
    }
    if (date1.month !== date2.month) {
        return date1.month < date2.month ? -1 : 1;
    }
    if (date1.day !== date2.day) {
        return date1.day < date2.day ? -1 : 1;
    }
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