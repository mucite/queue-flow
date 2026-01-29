/**
 * Ethiopian Calendar Utilities
 *
 * The Ethiopian calendar has 13 months:
 * - 12 months of 30 days each
 * - 1 month (Pagume) with 5 days (6 in leap years)
 *
 * Ethiopian calendar is approximately 7-8 years behind Gregorian calendar.
 * Ethiopian New Year (1 Meskerem) falls on September 11 (or 12 in leap years).
 */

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
 * Convert Gregorian date to Ethiopian date
 */
export function gregorianToEthiopian(gregorianDate: Date): EthiopianDate {
    const year = gregorianDate.getFullYear();
    const month = gregorianDate.getMonth() + 1; // JS months are 0-indexed
    const day = gregorianDate.getDate();

    // Calculate Julian Day Number
    const a = Math.floor((14 - month) / 12);
    const y = year + 4800 - a;
    const m = month + 12 * a - 3;

    let jdn = day + Math.floor((153 * m + 2) / 5) + 365 * y +
              Math.floor(y / 4) - Math.floor(y / 100) +
              Math.floor(y / 400) - 32045;

    // Ethiopian epoch (JDN of 1/1/1 ET)
    const JD_EPOCH_OFFSET_AMETE_MIHRET = 1724220.5;

    // Calculate Ethiopian date from JDN
    const r = (jdn - JD_EPOCH_OFFSET_AMETE_MIHRET) % 1461;
    const n = (r % 365) + 365 * Math.floor(r / 1460);

    const ethYear = 4 * Math.floor((jdn - JD_EPOCH_OFFSET_AMETE_MIHRET) / 1461) +
                    Math.floor(r / 365) -
                    Math.floor(r / 1460);

    const ethMonth = Math.floor(n / 30) + 1;
    const ethDay = (n % 30) + 1;

    return {
        year: ethYear,
        month: ethMonth,
        day: ethDay
    };
}

/**
 * Convert Ethiopian date to Gregorian date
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

    // Ethiopian epoch
    const JD_EPOCH_OFFSET_AMETE_MIHRET = 1724220.5;

    // Calculate Julian Day Number
    const jdn = JD_EPOCH_OFFSET_AMETE_MIHRET +
                365 * (year - 1) +
                Math.floor(year / 4) +
                30 * (month - 1) +
                day - 1;

    // Convert JDN to Gregorian
    const a = jdn + 32044;
    const b = Math.floor((4 * a + 3) / 146097);
    const c = a - Math.floor((146097 * b) / 4);
    const d = Math.floor((4 * c + 3) / 1461);
    const e = c - Math.floor((1461 * d) / 4);
    const m = Math.floor((5 * e + 2) / 153);

    const gregDay = e - Math.floor((153 * m + 2) / 5) + 1;
    const gregMonth = m + 3 - 12 * Math.floor(m / 10);
    const gregYear = 100 * b + d - 4800 + Math.floor(m / 10);

    return new Date(gregYear, gregMonth - 1, gregDay);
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