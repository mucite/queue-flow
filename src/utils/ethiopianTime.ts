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

const ETHIOPIAN_TIME_OFFSET_HOURS = 6;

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

    // Determine period (day: 12:00-11:59, night: 12:00-11:59)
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
    let eth24Hour = ethHour;
    if (ethHour === 12) {
        eth24Hour = 0;
    }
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
 * Parse time string in HH:MM format and convert to Ethiopian time
 */
export function parseAndConvertToEthiopian(timeStr: string): {
    hour: number;
    minute: number;
    period: 'day' | 'night';
    formatted: string;
} {
    const [hourStr, minuteStr] = timeStr.split(':');
    const hour = parseInt(hourStr, 10);
    const minute = parseInt(minuteStr || '0', 10);

    if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
        throw new Error('Invalid time format');
    }

    return standardToEthiopianTime(hour, minute);
}

/**
 * Format Ethiopian time with period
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
 * Get current Ethiopian time
 */
export function getCurrentEthiopianTime(): {
    hour: number;
    minute: number;
    period: 'day' | 'night';
    formatted: string;
} {
    const now = new Date();
    // Get time in Addis Ababa timezone
    const addisTime = new Date(now.toLocaleString('en-US', { timeZone: 'Africa/Addis_Ababa' }));

    return standardToEthiopianTime(addisTime.getHours(), addisTime.getMinutes());
}

/**
 * Create a Date object with Ethiopian timezone for a given date and time
 * @param dateStr - Date string in YYYY-MM-DD format (Gregorian)
 * @param timeStr - Time string in HH:MM format (24-hour standard time)
 * @returns ISO string representing the date/time in Ethiopian timezone
 */
export function createEthiopianDateTime(dateStr: string, timeStr: string): string {
    // Ethiopian timezone is UTC+3
    // We need to create an ISO string that represents this time in Ethiopian timezone
    // For example: if user selects "2024-01-15" and "14:00" (2:00 PM Ethiopian time)
    // We want the ISO string to represent 2:00 PM in Addis Ababa time

    const [year, month, day] = dateStr.split('-').map(Number);
    const [hour, minute] = timeStr.split(':').map(Number);

    // Create a date string in ISO format without timezone (assumes Ethiopian timezone)
    // The backend expects ISO strings and interprets them using Ethiopian timezone functions
    const isoString = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00.000Z`;

    return isoString;
}

/**
 * Parse ISO date string and return time in Ethiopian timezone
 */
export function parseEthiopianDateTime(isoString: string): {
    date: string;
    time: string;
    ethiopianTime: {
        hour: number;
        minute: number;
        period: 'day' | 'night';
        formatted: string;
    };
} {
    const date = new Date(isoString);

    // Get date/time in Ethiopian timezone
    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Addis_Ababa',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    });

    const parts = formatter.formatToParts(date);
    const dateStr = `${parts.find(p => p.type === 'year')?.value}-${parts.find(p => p.type === 'month')?.value}-${parts.find(p => p.type === 'day')?.value}`;
    const hour = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10);
    const minute = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
    const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

    const ethiopianTime = standardToEthiopianTime(hour, minute);

    return {
        date: dateStr,
        time: timeStr,
        ethiopianTime
    };
}

/**
 * Generate Ethiopian time slots
 * @param startHour - Start hour in standard time (24-hour)
 * @param startMinute
 * @param endHour - End hour in standard time (24-hour)
 * @param endMinute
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
    const slots: Array<{
        standardTime: string;
        ethiopianTime: string;
        ethiopianHour: number;
        ethiopianMinute: number;
        period: 'day' | 'night';
    }> = [];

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