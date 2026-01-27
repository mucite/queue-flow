import { useState, useMemo, memo } from 'react';
import { useTranslation } from 'react-i18next';

interface CalendarProps {
    selectedDate: string;
    onDateSelect: (date: string) => void;
    serviceId: string;
    slotInterval: number;
    bookedSlotsByDate: Record<string, Record<string, number>>; // date string -> time -> count
    availableDays?: number[];
    startTime?: string;
    endTime?: string;
    deskCount?: number; // Capacity per time slot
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
    const locale = i18n.language === 'am' ? 'am-ET' : i18n.language || 'en-US';

    const today = useMemo(() => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        return d;
    }, []);

    const [viewDate, setViewDate] = useState(new Date(selectedDate || today));

    const maxDate = useMemo(() => {
        const d = new Date();
        d.setMonth(d.getMonth() + 3);
        return d;
    }, []);

    const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

    const currentYear = viewDate.getFullYear();
    const currentMonth = viewDate.getMonth();

    const prevMonth = () => {
        const d = new Date(currentYear, currentMonth - 1, 1);
        if (d >= new Date(today.getFullYear(), today.getMonth(), 1)) {
            setViewDate(d);
        }
    };

    const nextMonth = () => {
        const d = new Date(currentYear, currentMonth + 1, 1);
        if (d <= maxDate) {
            setViewDate(d);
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

        const now = new Date();
        const [y, m, d] = dateStr.split('-').map(Number);
        const dateObj = new Date(y, m - 1, d);
        const isToday = dateObj.getFullYear() === now.getFullYear() &&
                        dateObj.getMonth() === now.getMonth() &&
                        dateObj.getDate() === now.getDate();

        let availableSlotCount = 0;
        let currentMinutes = startMinutes;
        const nowMinutes = isToday ? (now.getHours() * 60 + now.getMinutes()) : -1;

        // Check each time slot
        while (currentMinutes <= endMinutes) {
            const hours = String(Math.floor(currentMinutes / 60)).padStart(2, '0');
            const minutes = String(currentMinutes % 60).padStart(2, '0');
            const timeStr = `${hours}:${minutes}`;

            // Skip past slots on today
            const isPast = isToday && currentMinutes < nowMinutes;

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
        const totalDays = daysInMonth(currentYear, currentMonth);
        const startDay = firstDayOfMonth(currentYear, currentMonth);

        // Padding for first week
        for (let i = 0; i < startDay; i++) {
            days.push(<div key={`empty-${i}`} className="p-2"></div>);
        }

        for (let day = 1; day <= totalDays; day++) {
            const date = new Date(currentYear, currentMonth, day);
            const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
            const isToday = date.getTime() === today.getTime();
            const isSelected = dateStr === selectedDate;
            const isPast = date < today;
            const isFutureLimit = date > maxDate;
            const fullyBooked = isFullyBooked(dateStr);
            const isAllowedDay = !availableDays || availableDays.length === 0 || availableDays.includes(date.getDay());
            const disabled = isPast || isFutureLimit || fullyBooked || !isAllowedDay;

            days.push(
                <button
                    key={day}
                    type="button"
                    disabled={disabled}
                    onClick={() => onDateSelect(dateStr)}
                    className={`p-2 rounded-full w-10 h-10 flex items-center justify-center text-sm transition-colors
                        ${isSelected ? 'bg-blue-600 text-white font-bold' : ''}
                        ${!isSelected && !disabled ? 'hover:bg-blue-100 text-gray-700' : ''}
                        ${isToday && !isSelected ? 'border border-blue-600 text-blue-600' : ''}
                        ${disabled ? 'text-gray-300 cursor-not-allowed' : ''}
                        ${fullyBooked ? 'bg-red-50' : ''}
                        ${!isAllowedDay ? 'opacity-40' : ''}
                    `}
                    title={fullyBooked ? t('calendar.fullyBooked') : ''}
                >
                    {day}
                </button>
            );
        }
        return days;
    };

    const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' })
        .format(new Date(currentYear, currentMonth, 1));

    return (
        <div className="border rounded-lg p-4 bg-white shadow-sm">
            <div className="flex justify-between items-center mb-4">
                <button 
                    type="button"
                    onClick={prevMonth} 
                    className="p-1 hover:bg-gray-100 rounded disabled:opacity-30"
                    disabled={currentYear === today.getFullYear() && currentMonth === today.getMonth()}
                >
                    &larr;
                </button>
                <h3 className="font-semibold text-gray-800">
                    {monthLabel}
                </h3>
                <button 
                    type="button"
                    onClick={nextMonth} 
                    className="p-1 hover:bg-gray-100 rounded disabled:opacity-30"
                    disabled={currentYear === maxDate.getFullYear() && currentMonth === maxDate.getMonth()}
                >
                    &rarr;
                </button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center mb-2">
                {Array.from({ length: 7 }, (_, index) => {
                    const base = new Date(2021, 7, 1 + index);
                    return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(base);
                }).map(label => (
                    <div key={label} className="text-xs font-medium text-gray-500 uppercase">{label}</div>
                ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
                {renderDays()}
            </div>
            <div className="mt-4 flex items-center space-x-4 text-xs">
                <div className="flex items-center">
                    <div className="w-3 h-3 bg-blue-600 rounded-full mr-1"></div>
                    <span>{t('calendar.selected')}</span>
                </div>
                <div className="flex items-center">
                    <div className="w-3 h-3 bg-red-50 border border-gray-200 rounded-full mr-1"></div>
                    <span>{t('calendar.full')}</span>
                </div>
                <div className="flex items-center text-gray-400">
                    <span>{t('calendar.maxAhead', { months: 3 })}</span>
                </div>
            </div>
        </div>
    );
});

Calendar.displayName = 'Calendar';

export default Calendar;
