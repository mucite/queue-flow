import { useState, useMemo, memo } from 'react';
import { useTranslation } from 'react-i18next';
import { toEC, toGC, monthNames, getHolidaysForYear } from 'kenat';
import { getCurrentEthiopianTime, getTodayEthiopian } from '../../utils/ethiopian';

interface CalendarProps {
    selectedDate: string; // Gregorian date string for compatibility
    onDateSelect: (date: string) => void; // Returns Gregorian date string
    serviceId: string;
    slotInterval: number;
    bookedSlotsByDate: Record<string, Record<string, number>>; // date string -> time -> count
    availableDays?: number[];
    startTime?: string;
    endTime?: string;
    deskCount?: number; // Capacity per time slot
}

// Shape of the entries returned by kenat's getHolidaysForYear (typed as any[] upstream)
interface KenatHoliday {
    key: string;
    name?: string;
    tags?: string[];
    ethiopian?: { year: number; month: number; day: number };
}

const parseTimeToMinutes = (value?: string) => {
    if (!value) return null;
    const match = value.match(/^(\d{2}):(\d{2})$/);
    if (!match) return null;
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
    return hours * 60 + minutes;
};

const Calendar = memo(({ selectedDate, onDateSelect, serviceId, slotInterval, bookedSlotsByDate, availableDays, startTime, endTime, deskCount }: CalendarProps) => {
    const { t, i18n } = useTranslation();

    // Get today's Ethiopian date in Africa/Addis_Ababa timezone
    const todayEthiopian = useMemo(() => {
        return getTodayEthiopian();
    }, []);

    // Initialize view with selected date or today
    const initialEthiopianDate = useMemo(() => {
        if (selectedDate) {
            try {
                const parts = selectedDate.split('-').map(Number);
                const ethDate = toEC(parts[0], parts[1], parts[2]);
                return ethDate;
            } catch {
                return todayEthiopian;
            }
        }
        return todayEthiopian;
    }, [selectedDate, todayEthiopian]);

    const [viewEthiopian, setViewEthiopian] = useState(initialEthiopianDate);

    // Calculate max date (3 months from today in Ethiopian calendar)
    const maxEthiopian = useMemo(() => {
        const maxMonth = todayEthiopian.month + 3;
        let year = todayEthiopian.year;
        let month = maxMonth;

        if (maxMonth > 13) {
            year += Math.floor((maxMonth - 1) / 13);
            month = ((maxMonth - 1) % 13) + 1;
        }

        return { year, month, day: todayEthiopian.day };
    }, [todayEthiopian]);

    const currentYear = viewEthiopian.year;
    const currentMonth = viewEthiopian.month;

    // Get all Ethiopian holidays for the current year (cached)
    const yearHolidays = useMemo(() => {
        try {
            return getHolidaysForYear(currentYear);
        } catch (error) {
            console.error('[Calendar] Error loading holidays for year:', error);
            return [];
        }
    }, [currentYear]);

    // Filter holidays for current month
    const holidays = useMemo(() => {
        const holidayMap: Record<number, { name: string; tags: string[] }> = {};

        // Official Ethiopian public holidays — keys must match kenat library exactly
        const officialHolidayKeys: Record<string, string> = {
            'enkutatash':     'Ethiopian New Year',
            'meskel':         'Finding of the True Cross',
            'gena':           'Ethiopian Christmas',
            'timket':         'Epiphany',
            'adwa':           'Victory of Adwa',
            'fasika':         'Easter',
            'eidFitr':        'Eid al-Fitr',
            'eidAdha':        'Eid al-Adha',
            'moulid':         'Mawlid al-Nabi',
            'labour':         "Workers' Day",
            'patriots':       "Patriots' Victory Day",
            'beherbehereseb': 'Nations & Nationalities Day',
        };

        yearHolidays.forEach((holiday: KenatHoliday) => {
            // Only include official public holidays in the current month
            if (holiday.ethiopian &&
                holiday.ethiopian.month === currentMonth &&
                holiday.key in officialHolidayKeys) {

                // holiday.name is a plain Amharic string from kenat
                holidayMap[holiday.ethiopian.day] = {
                    name: i18n.language === 'am'
                        ? (holiday.name || officialHolidayKeys[holiday.key])
                        : officialHolidayKeys[holiday.key],
                    tags: holiday.tags || []
                };
            }
        });

        return holidayMap;
    }, [yearHolidays, currentMonth, i18n.language]);

    const compareEthiopianDates = (date1: { year: number; month: number; day: number }, date2: { year: number; month: number; day: number }) => {
        if (date1.year !== date2.year) return date1.year - date2.year;
        if (date1.month !== date2.month) return date1.month - date2.month;
        return date1.day - date2.day;
    };

    const prevMonth = () => {
        const newMonth = currentMonth === 1 ? 13 : currentMonth - 1;
        const newYear = currentMonth === 1 ? currentYear - 1 : currentYear;
        const newDate = { year: newYear, month: newMonth, day: 1 };

        // Check if we can go back (not before today's month)
        const todayMonthStart = { ...todayEthiopian, day: 1 };
        if (compareEthiopianDates(newDate, todayMonthStart) >= 0) {
            setViewEthiopian(newDate);
        }
    };

    const nextMonth = () => {
        const newMonth = currentMonth === 13 ? 1 : currentMonth + 1;
        const newYear = currentMonth === 13 ? currentYear + 1 : currentYear;
        const newDate = { year: newYear, month: newMonth, day: 1 };

        // Check if we can go forward (not past max date's month)
        const maxMonthStart = { ...maxEthiopian, day: 1 };
        if (compareEthiopianDates(newDate, maxMonthStart) <= 0) {
            setViewEthiopian(newDate);
        }
    };

    const isFullyBooked = (dateStr: string) => {
        if (!serviceId || !slotInterval) return false;

        const capacity = deskCount || 1;
        const bookedByTime = bookedSlotsByDate[dateStr] || {};
        const startMinutes = parseTimeToMinutes(startTime || '08:00');
        const endMinutes = parseTimeToMinutes(endTime || '17:00');
        if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) {
            return false;
        }

        // Get current time in Ethiopian timezone (Africa/Addis_Ababa)
        const ethiopianNow = getCurrentEthiopianTime();
        const [y, m, d] = dateStr.split('-').map(Number);
        const isToday = y === ethiopianNow.year && m === ethiopianNow.month && d === ethiopianNow.day;

        let availableSlotCount = 0;
        let currentMinutes = startMinutes;
        const nowMinutes = isToday ? ethiopianNow.totalMinutes : -1;

        // Check each time slot
        while (currentMinutes <= endMinutes) {
            const hours = String(Math.floor(currentMinutes / 60)).padStart(2, '0');
            const minutes = String(currentMinutes % 60).padStart(2, '0');
            const timeStr = `${hours}:${minutes}`;

            // Skip past slots on today (including current time)
            const isPast = isToday && currentMinutes <= nowMinutes;

            // Check if this slot has capacity
            const bookedCount = bookedByTime[timeStr] || 0;
            if (!isPast && bookedCount < capacity) {
                availableSlotCount++;
            }

            currentMinutes += slotInterval;
        }

        return availableSlotCount === 0; // Day is full if no slots available
    };

    const renderDays = () => {
        const days = [];

        // Determine number of days in the Ethiopian month
        const totalDays = currentMonth === 13
            ? ((currentYear % 4 === 3) ? 6 : 5)  // Pagume has 5 or 6 days
            : 30; // All other months have 30 days

        // Get the first day of the month using kenat
        const firstDayGC = toGC(currentYear, currentMonth, 1);
        const firstDayDate = new Date(firstDayGC.year, firstDayGC.month - 1, firstDayGC.day);
        const startDay = firstDayDate.getDay(); // 0 = Sunday, 6 = Saturday

        // Padding for first week
        for (let i = 0; i < startDay; i++) {
            days.push(<div key={`empty-${i}`} className="p-2"></div>);
        }

        for (let day = 1; day <= totalDays; day++) {
            const ethDate = { year: currentYear, month: currentMonth, day };

            // Convert Ethiopian date to Gregorian using kenat
            const gregDate = toGC(currentYear, currentMonth, day);

            // Convert to Gregorian date string for backend compatibility
            const dateStr = `${gregDate.year}-${String(gregDate.month).padStart(2, '0')}-${String(gregDate.day).padStart(2, '0')}`;

            const isToday = compareEthiopianDates(ethDate, todayEthiopian) === 0;
            const isSelected = dateStr === selectedDate;
            const isPast = compareEthiopianDates(ethDate, todayEthiopian) < 0;
            const isFutureLimit = compareEthiopianDates(ethDate, maxEthiopian) > 0;
            const fullyBooked = isFullyBooked(dateStr);

            // Check if this day is a holiday
            const holiday = holidays[day];
            const isHoliday = !!holiday;

            // Check if day of week is allowed (convert to Gregorian day of week)
            const gregDateObj = new Date(gregDate.year, gregDate.month - 1, gregDate.day);
            const gregDayOfWeek = gregDateObj.getDay();
            const isAllowedDay = !availableDays || availableDays.length === 0 || availableDays.includes(gregDayOfWeek);

            // Disable booking on holidays, past dates, future limit, fully booked days, or not allowed days
            const disabled = isPast || isFutureLimit || fullyBooked || !isAllowedDay || isHoliday;

            // Build title/tooltip text
            let title = '';
            if (isHoliday) {
                title = `${holiday.name} - ${t('calendar.holiday', 'Holiday')}`;
            } else if (fullyBooked) {
                title = t('calendar.fullyBooked', 'Fully Booked');
            }

            days.push(
                <button
                    key={day}
                    type="button"
                    disabled={disabled}
                    onClick={() => onDateSelect(dateStr)}
                    className={`relative p-2 rounded-full w-10 h-10 flex items-center justify-center text-sm transition-colors
                        ${isSelected ? 'bg-emerald-600 text-white font-bold shadow-sm' : ''}
                        ${!isSelected && !disabled ? 'hover:bg-emerald-50 text-gray-700' : ''}
                        ${isToday && !isSelected ? 'border-2 border-emerald-600 text-emerald-600 font-semibold' : ''}
                        ${disabled ? 'text-gray-300 cursor-not-allowed' : ''}
                        ${fullyBooked && !isHoliday ? 'bg-red-50' : ''}
                        ${isHoliday ? 'bg-amber-50 text-amber-700 font-medium' : ''}
                        ${!isAllowedDay && !isHoliday ? 'opacity-40' : ''}
                    `}
                    title={title}
                >
                    {day}
                    {isHoliday && (
                        <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 bg-amber-500 rounded-full"></span>
                    )}
                </button>
            );
        }
        return days;
    };

    // Get Ethiopian month name from kenat
    const monthLabel = i18n.language === 'am'
        ? monthNames.amharic[currentMonth - 1]
        : monthNames.english[currentMonth - 1];

    // Get weekday labels
    const weekdayLabels = useMemo(() => {
        return Array.from({ length: 7 }, (_, index) => {
            const base = new Date(2021, 7, 1 + index); // Sunday = 0
            return new Intl.DateTimeFormat(i18n.language === 'am' ? 'am-ET' : 'en-US', { weekday: 'short' }).format(base);
        });
    }, [i18n.language]);

    // Check if we're at the boundary months
    const todayMonthStart = { ...todayEthiopian, day: 1 };
    const maxMonthStart = { ...maxEthiopian, day: 1 };
    const canGoPrev = compareEthiopianDates({ year: currentYear, month: currentMonth, day: 1 }, todayMonthStart) > 0;
    const canGoNext = compareEthiopianDates({ year: currentYear, month: currentMonth, day: 1 }, maxMonthStart) < 0;

    return (
        <div className="bg-gradient-to-br from-white to-emerald-50/30 rounded-2xl p-6 shadow-sm border border-emerald-100/50">
            {/* Header with navigation */}
            <div className="flex justify-between items-center mb-6">
                <button
                    type="button"
                    onClick={prevMonth}
                    className="p-2 hover:bg-emerald-100 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                    disabled={!canGoPrev}
                    aria-label="Previous month"
                >
                    <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                </button>
                <div className="text-center">
                    <h3 className="font-bold text-lg text-gray-900">
                        {monthLabel}
                    </h3>
                    <p className="text-sm text-gray-500 font-medium">{currentYear}</p>
                </div>
                <button
                    type="button"
                    onClick={nextMonth}
                    className="p-2 hover:bg-emerald-100 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                    disabled={!canGoNext}
                    aria-label="Next month"
                >
                    <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                </button>
            </div>

            {/* Weekday labels */}
            <div className="grid grid-cols-7 gap-1 text-center mb-3">
                {weekdayLabels.map((label, idx) => (
                    <div key={idx} className="text-xs font-bold text-gray-500 uppercase tracking-wide">
                        {label}
                    </div>
                ))}
            </div>

            {/* Calendar grid */}
            <div className="grid grid-cols-7 gap-1.5 mb-6">
                {renderDays()}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs border-t border-emerald-100 pt-4">
                <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 bg-emerald-600 rounded-full shadow-sm"></div>
                    <span className="text-gray-600 font-medium">{t('calendar.selected', 'Selected')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 border-2 border-emerald-600 rounded-full"></div>
                    <span className="text-gray-600 font-medium">{t('calendar.today', 'Today')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="relative w-3 h-3 bg-amber-50 border border-amber-300 rounded-full">
                        <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-amber-500 rounded-full"></span>
                    </div>
                    <span className="text-gray-600 font-medium">{t('calendar.holiday', 'Holiday')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 bg-red-50 border border-red-200 rounded-full"></div>
                    <span className="text-gray-600 font-medium">{t('calendar.full', 'Full')}</span>
                </div>
                <div className="flex items-center gap-1.5 text-gray-400">
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                    </svg>
                    <span className="font-medium">{t('calendar.maxAhead', '3 months ahead', { months: 3 })}</span>
                </div>
            </div>
        </div>
    );
});

Calendar.displayName = 'Calendar';

export default Calendar;
