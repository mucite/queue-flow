/**
 * Ethiopian Time Utilities
 *
 * Ethiopian time starts at dawn (6:00 AM standard time).
 * - 12:00 ET (Ethiopian Time) = 6:00 AM standard time (start of day)
 * - 1:00 ET = 7:00 AM standard
 * - 6:00 ET = 12:00 PM (noon) standard
 * - 12:00 ET (second occurrence) = 6:00 PM standard
 * - 1:00 ET (night) = 7:00 PM standard
 *
 * Ethiopia uses Africa/Addis_Ababa timezone (UTC+3)
 */

import { toEC, monthNames } from 'kenat';

const ETHIOPIAN_TIME_OFFSET_HOURS = 6;
const ETHIOPIAN_TIMEZONE = 'Africa/Addis_Ababa';

/**
 * Parse ISO date string to Ethiopian timezone components
 * @internal
 */
function parseToEthiopianTimezone(isoString: string): {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
} {
    const date = new Date(isoString);
    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: ETHIOPIAN_TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    });

    const parts = formatter.formatToParts(date);
    return {
        year: parseInt(parts.find(p => p.type === 'year')?.value || '0', 10),
        month: parseInt(parts.find(p => p.type === 'month')?.value || '0', 10),
        day: parseInt(parts.find(p => p.type === 'day')?.value || '0', 10),
        hour: parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10),
        minute: parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10)
    };
}

/**
 * Get localized month name
 * @internal
 */
function getMonthName(monthIndex: number, language: 'en' | 'am'): string {
    return language === 'am'
        ? monthNames.amharic[monthIndex]
        : monthNames.english[monthIndex];
}

/**
 * Get localized period label (day/night)
 * @internal
 */
function getPeriodLabel(period: 'day' | 'night', language: 'en' | 'am'): string {
    return language === 'am'
        ? (period === 'day' ? 'ቀን' : 'ሌሊት')
        : (period === 'day' ? 'day' : 'night');
}

/**
 * Convert standard time (24-hour format) to Ethiopian time
 * @param standardHour - Hour in 24-hour format (0-23)
 * @param minute - Minute (0-59)
 * @returns Ethiopian time in 12-hour format with period
 */
export function standardToEthiopianTime(standardHour: number, minute: number = 0): {
    hour: number;
    minute: number;
    period: 'day' | 'night';
    formatted: string;
} {
    // Adjust for Ethiopian time offset
    let ethHour = standardHour - ETHIOPIAN_TIME_OFFSET_HOURS;

    // Handle day boundaries
    if (ethHour < 0) {
        ethHour += 24;
    } else if (ethHour >= 24) {
        ethHour -= 24;
    }

    // Determine period (day: 0-11, night: 12-23)
    const period: 'day' | 'night' = ethHour < 12 ? 'day' : 'night';

    // Convert to 12-hour format
    const displayHour = ethHour % 12 || 12;

    const formatted = `${displayHour}:${String(minute).padStart(2, '0')}`;

    return {
        hour: displayHour,
        minute,
        period,
        formatted
    };
}

/**
 * Convert Ethiopian time to standard time (24-hour format)
 * @param ethHour - Ethiopian hour (1-12)
 * @param minute - Minute (0-59)
 * @param period - 'day' or 'night'
 * @returns Standard time in 24-hour format
 */
export function ethiopianToStandardTime(
    ethHour: number,
    minute: number = 0,
    period: 'day' | 'night' = 'day'
): {
    hour: number;
    minute: number;
    formatted: string;
} {
    // Convert 12-hour to 24-hour Ethiopian time
    let eth24Hour = ethHour === 12 ? 0 : ethHour;
    if (period === 'night') {
        eth24Hour += 12;
    }

    // Convert to standard time
    let standardHour = eth24Hour + ETHIOPIAN_TIME_OFFSET_HOURS;

    // Handle day boundaries
    if (standardHour >= 24) {
        standardHour -= 24;
    }

    const formatted = `${String(standardHour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

    return {
        hour: standardHour,
        minute,
        formatted
    };
}

/**
 * Create a Date object with Ethiopian timezone for a given date and time
 * @param dateStr - Date string in YYYY-MM-DD format (Gregorian)
 * @param timeStr - Time string in HH:MM format (24-hour standard time)
 * @returns ISO string representing the date/time in Ethiopian timezone
 */
export function createEthiopianDateTime(dateStr: string, timeStr: string): string {
    const [year, month, day] = dateStr.split('-').map(Number);
    const [hour, minute] = timeStr.split(':').map(Number);

    // Create a Date object assuming the input time is in Ethiopian timezone (UTC+3)
    // We need to subtract 3 hours to convert to UTC
    const date = new Date(Date.UTC(year, month - 1, day, hour - 3, minute, 0, 0));

    return date.toISOString();
}

/**
 * Format ISO datetime string for display with Ethiopian calendar and time
 * Example output: "Meskerem 15, 2017 at 2:30 day" (en) or "መስከረም 15, 2017 በ 2:30 ቀን" (am)
 */
export function formatEthiopianDateTime(isoString: string, language: 'en' | 'am' = 'en'): string {
    try {
        const { year, month, day, hour, minute } = parseToEthiopianTimezone(isoString);

        // Convert to Ethiopian calendar
        const ethiopianDate = toEC(year, month, day);
        const monthName = getMonthName(ethiopianDate.month - 1, language);

        // Convert to Ethiopian time
        const ethTime = standardToEthiopianTime(hour, minute);
        const periodLabel = getPeriodLabel(ethTime.period, language);

        // Format the output
        if (language === 'am') {
            return `${monthName} ${ethiopianDate.day}, ${ethiopianDate.year} በ ${ethTime.formatted} ${periodLabel}`;
        } else {
            return `${monthName} ${ethiopianDate.day}, ${ethiopianDate.year} at ${ethTime.formatted} ${periodLabel}`;
        }
    } catch (error) {
        console.error('Error formatting Ethiopian datetime:', error);
        return new Date(isoString).toLocaleString();
    }
}

/**
 * Format Ethiopian time with period label
 * @param hour - Ethiopian hour (1-12)
 * @param minute - Minute (0-59)
 * @param period - 'day' or 'night'
 * @param locale - Language code ('en' or 'am')
 * @returns Formatted time string with period
 */
export function formatEthiopianTimeWithPeriod(
    hour: number,
    minute: number,
    period: 'day' | 'night',
    locale: string = 'en'
): string {
    const time = `${hour}:${String(minute).padStart(2, '0')}`;
    const periodText = locale === 'am'
        ? (period === 'day' ? 'ቀን' : 'ሌሊት')
        : (period === 'day' ? 'Day' : 'Night');

    return `${time} ${periodText}`;
}

/**
 * Format current Ethiopian date and time with seconds for live clock display
 * Example: "Tir 21, 2018 at 11:42:35 day" (en) or "ጥር 21, 2018 በ 11:42:35 ቀን" (am)
 */
export function formatEthiopianDateTimeWithSeconds(isoString: string, language: 'en' | 'am' = 'en'): string {
    try {
        const date = new Date(isoString);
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

        const parts = formatter.formatToParts(date);
        const year = parseInt(parts.find(p => p.type === 'year')?.value || '0', 10);
        const month = parseInt(parts.find(p => p.type === 'month')?.value || '0', 10);
        const day = parseInt(parts.find(p => p.type === 'day')?.value || '0', 10);
        const hour = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10);
        const minute = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
        const second = parseInt(parts.find(p => p.type === 'second')?.value || '0', 10);

        // Convert to Ethiopian calendar
        const ethiopianDate = toEC(year, month, day);
        const monthName = getMonthName(ethiopianDate.month - 1, language);

        // Convert to Ethiopian time
        const ethTime = standardToEthiopianTime(hour, minute);
        const periodLabel = getPeriodLabel(ethTime.period, language);
        const timeWithSeconds = `${ethTime.formatted}:${String(second).padStart(2, '0')}`;

        // Format the output
        if (language === 'am') {
            return `${monthName} ${ethiopianDate.day}, ${ethiopianDate.year} በ ${timeWithSeconds} ${periodLabel}`;
        } else {
            return `${monthName} ${ethiopianDate.day}, ${ethiopianDate.year} at ${timeWithSeconds} ${periodLabel}`;
        }
    } catch (error) {
        console.error('Error formatting Ethiopian datetime with seconds:', error);
        return new Date(isoString).toLocaleString();
    }
}

/**
 * Format Ethiopian date only (no time)
 * Example: "Meskerem 15, 2017" (en) or "መስከረም 15, 2017" (am)
 */
export function formatEthiopianDateOnly(isoString: string, language: 'en' | 'am' = 'en'): string {
    try {
        const date = new Date(isoString);
        const formatter = new Intl.DateTimeFormat('en-CA', {
            timeZone: ETHIOPIAN_TIMEZONE,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });

        const parts = formatter.formatToParts(date);
        const year = parseInt(parts.find(p => p.type === 'year')?.value || '0', 10);
        const month = parseInt(parts.find(p => p.type === 'month')?.value || '0', 10);
        const day = parseInt(parts.find(p => p.type === 'day')?.value || '0', 10);

        const ethiopianDate = toEC(year, month, day);
        const monthName = getMonthName(ethiopianDate.month - 1, language);

        return `${monthName} ${ethiopianDate.day}, ${ethiopianDate.year}`;
    } catch (error) {
        console.error('Error formatting Ethiopian date:', error);
        return new Date(isoString).toLocaleDateString();
    }
}

/**
 * Generate Ethiopian time slots
 * @param startHour - Start hour in standard time (24-hour)
 * @param startMinute - Start minute
 * @param endHour - End hour in standard time (24-hour)
 * @param endMinute - End minute
 * @param intervalMinutes - Interval in minutes
 * @returns Array of time slot objects with both standard and Ethiopian time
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

    while (currentMinutes <= endMinutes) {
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
 * Get current time in Ethiopian timezone (Africa/Addis_Ababa)
 * This ensures time filtering works correctly regardless of server/browser timezone
 * @returns Current date and time in Ethiopian timezone
 */
export function getCurrentEthiopianTimezoneTime(): {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    totalMinutes: number;
} {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: ETHIOPIAN_TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    });

    const parts = formatter.formatToParts(now);
    const year = parseInt(parts.find(p => p.type === 'year')?.value || '0', 10);
    const month = parseInt(parts.find(p => p.type === 'month')?.value || '0', 10);
    const day = parseInt(parts.find(p => p.type === 'day')?.value || '0', 10);
    const hour = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10);
    const minute = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
    const totalMinutes = hour * 60 + minute;

    return { year, month, day, hour, minute, totalMinutes };
}