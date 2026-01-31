import { useState, useMemo } from 'react';
import {
  getTodayEthiopian,
  ethiopianToGregorian,
  gregorianToEthiopian,
  getEthiopianMonthName,
  getDaysInEthiopianMonth
} from '../../utils/ethiopian';

interface EthiopianCalendarMiniProps {
  selectedDate: string; // Gregorian YYYY-MM-DD
  onDateSelect: (date: string) => void; // Returns Gregorian YYYY-MM-DD
}

export default function EthiopianCalendarMini({ selectedDate, onDateSelect }: EthiopianCalendarMiniProps) {
  const todayEthiopian = useMemo(() => getTodayEthiopian(), []);

  // Initialize with selected date or today
  const initialEthiopian = useMemo(() => {
    if (selectedDate) {
      const [year, month, day] = selectedDate.split('-').map(Number);
      return gregorianToEthiopian(new Date(year, month - 1, day));
    }
    return todayEthiopian;
  }, [selectedDate, todayEthiopian]);

  const [viewEthiopian, setViewEthiopian] = useState(initialEthiopian);

  // Max date: 3 months ahead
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

  const compareEthiopianDates = (
    date1: { year: number; month: number; day: number },
    date2: { year: number; month: number; day: number }
  ) => {
    if (date1.year !== date2.year) return date1.year - date2.year;
    if (date1.month !== date2.month) return date1.month - date2.month;
    return date1.day - date2.day;
  };

  const prevMonth = () => {
    const newMonth = viewEthiopian.month === 1 ? 13 : viewEthiopian.month - 1;
    const newYear = viewEthiopian.month === 1 ? viewEthiopian.year - 1 : viewEthiopian.year;
    const newDate = { year: newYear, month: newMonth, day: 1 };

    const todayMonthStart = { ...todayEthiopian, day: 1 };
    if (compareEthiopianDates(newDate, todayMonthStart) >= 0) {
      setViewEthiopian(newDate);
    }
  };

  const nextMonth = () => {
    const newMonth = viewEthiopian.month === 13 ? 1 : viewEthiopian.month + 1;
    const newYear = viewEthiopian.month === 13 ? viewEthiopian.year + 1 : viewEthiopian.year;
    const newDate = { year: newYear, month: newMonth, day: 1 };

    const maxMonthStart = { ...maxEthiopian, day: 1 };
    if (compareEthiopianDates(newDate, maxMonthStart) <= 0) {
      setViewEthiopian(newDate);
    }
  };

  const renderDays = () => {
    const days = [];
    const totalDays = getDaysInEthiopianMonth(viewEthiopian.year, viewEthiopian.month);

    // Get first day of month to calculate offset
    const firstDayGC = ethiopianToGregorian({ year: viewEthiopian.year, month: viewEthiopian.month, day: 1 });
    const startDay = new Date(firstDayGC.getFullYear(), firstDayGC.getMonth(), firstDayGC.getDate()).getDay();

    // Padding for first week
    for (let i = 0; i < startDay; i++) {
      days.push(<div key={`empty-${i}`} className="p-2"></div>);
    }

    // Render days
    for (let day = 1; day <= totalDays; day++) {
      const ethDate = { year: viewEthiopian.year, month: viewEthiopian.month, day };
      const gregDate = ethiopianToGregorian(ethDate);
      const dateStr = `${gregDate.getFullYear()}-${String(gregDate.getMonth() + 1).padStart(2, '0')}-${String(gregDate.getDate()).padStart(2, '0')}`;

      const isToday = compareEthiopianDates(ethDate, todayEthiopian) === 0;
      const isSelected = dateStr === selectedDate;
      const isPast = compareEthiopianDates(ethDate, todayEthiopian) < 0;
      const isFutureLimit = compareEthiopianDates(ethDate, maxEthiopian) > 0;
      const disabled = isPast || isFutureLimit;

      days.push(
        <button
          key={day}
          type="button"
          disabled={disabled}
          onClick={() => !disabled && onDateSelect(dateStr)}
          className={`p-2 rounded-lg w-full h-10 flex items-center justify-center text-sm font-medium transition-all
            ${isSelected ? 'bg-green-600 text-white shadow-lg scale-105' : ''}
            ${!isSelected && !disabled ? 'bg-[var(--tg-theme-bg-color)] border border-[var(--tg-theme-hint-color)] hover:bg-[var(--tg-theme-button-color)]/10' : ''}
            ${isToday && !isSelected ? 'border-2 border-green-600 text-green-600 font-bold' : ''}
            ${disabled ? 'opacity-30 cursor-not-allowed' : ''}
          `}
        >
          {day}
        </button>
      );
    }

    return days;
  };

  // Weekday labels (short)
  const weekdays = ['እሑ', 'ሰኞ', 'ማክ', 'ረቡ', 'ሐሙ', 'አርብ', 'ቅዳ']; // Sun-Sat in Amharic

  const monthLabel = getEthiopianMonthName(viewEthiopian.month, 'am');

  // Check navigation boundaries
  const todayMonthStart = { ...todayEthiopian, day: 1 };
  const maxMonthStart = { ...maxEthiopian, day: 1 };
  const canGoPrev = compareEthiopianDates(
    { year: viewEthiopian.year, month: viewEthiopian.month, day: 1 },
    todayMonthStart
  ) > 0;
  const canGoNext = compareEthiopianDates(
    { year: viewEthiopian.year, month: viewEthiopian.month, day: 1 },
    maxMonthStart
  ) < 0;

  return (
    <div className="bg-[var(--tg-theme-secondary-bg-color)] rounded-2xl p-4 border border-[var(--tg-theme-hint-color)]/20">
      {/* Header */}
      <div className="flex justify-between items-center mb-4">
        <button
          type="button"
          onClick={prevMonth}
          disabled={!canGoPrev}
          className="p-2 rounded-lg hover:bg-[var(--tg-theme-button-color)]/10 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="text-center">
          <h3 className="font-bold text-base">{monthLabel}</h3>
          <p className="text-xs opacity-70">{viewEthiopian.year}</p>
        </div>
        <button
          type="button"
          onClick={nextMonth}
          disabled={!canGoNext}
          className="p-2 rounded-lg hover:bg-[var(--tg-theme-button-color)]/10 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* Weekday labels */}
      <div className="grid grid-cols-7 gap-1 mb-2">
        {weekdays.map((day, idx) => (
          <div key={idx} className="text-xs font-bold text-center opacity-60">
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1">
        {renderDays()}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 mt-4 pt-3 border-t border-[var(--tg-theme-hint-color)]/20 text-xs">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 bg-green-600 rounded"></div>
          <span className="opacity-70">ተመርጧል</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 border-2 border-green-600 rounded"></div>
          <span className="opacity-70">ዛሬ</span>
        </div>
      </div>
    </div>
  );
}