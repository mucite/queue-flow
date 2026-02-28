import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { getTodayEthiopian, getEthiopianMonthName, ethiopianToGregorian, gregorianToEthiopian, getDaysInEthiopianMonth } from '../../utils/ethiopian';

interface EthiopianDateInputProps {
    value: string; // Gregorian date string (YYYY-MM-DD)
    onChange: (gregorianDate: string) => void;
    label?: string;
    placeholder?: string;
    shouldDisableDate?: (gregorianDate: string) => boolean; // Function to check if a date should be disabled
}

export default function EthiopianDateInput({ value, onChange, label, placeholder, shouldDisableDate }: EthiopianDateInputProps) {
    const { i18n } = useTranslation();
    const currentLanguage = i18n.language as 'en' | 'am';
    const [isOpen, setIsOpen] = useState(false);
    const [displayText, setDisplayText] = useState('');
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Current Ethiopian date for defaults
    const todayEth = getTodayEthiopian();

    // Selected Ethiopian date (derived from Gregorian value)
    const [selectedYear, setSelectedYear] = useState(todayEth.year);
    const [selectedMonth, setSelectedMonth] = useState(todayEth.month);
    const [selectedDay, setSelectedDay] = useState(todayEth.day);

    // Initialize from Gregorian value
    useEffect(() => {
        if (value) {
            try {
                // Parse as local date to avoid timezone issues
                const [year, month, day] = value.split('-').map(Number);
                const gregDate = new Date(year, month - 1, day, 12, 0, 0); // Noon to avoid timezone edge cases
                const ethDate = gregorianToEthiopian(gregDate);
                setSelectedYear(ethDate.year);
                setSelectedMonth(ethDate.month);
                setSelectedDay(ethDate.day);
                updateDisplayText(ethDate.year, ethDate.month, ethDate.day);
            } catch (error) {
                console.error('Error parsing date:', error);
            }
        }
    }, [value]);

    const updateDisplayText = (year: number, month: number, day: number) => {
        const monthName = getEthiopianMonthName(month);
        const text = currentLanguage === 'am'
            ? `${monthName} ${day}, ${year}`
            : `${monthName} ${day}, ${year}`;
        setDisplayText(text);
    };

    const handleDateSelect = (year: number, month: number, day: number) => {
        setSelectedYear(year);
        setSelectedMonth(month);
        setSelectedDay(day);
        updateDisplayText(year, month, day);

        // Convert to Gregorian and call onChange
        try {
            const gregDate = ethiopianToGregorian({ year, month, day });
            // Format as YYYY-MM-DD in local timezone to avoid UTC conversion issues
            const y = gregDate.getFullYear();
            const m = String(gregDate.getMonth() + 1).padStart(2, '0');
            const d = String(gregDate.getDate()).padStart(2, '0');
            const gregorianStr = `${y}-${m}-${d}`;
            onChange(gregorianStr);
        } catch (error) {
            console.error('Error converting date:', error);
        }

        setIsOpen(false);
    };

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

    // Generate days for selected month
    const daysInMonth = getDaysInEthiopianMonth(selectedYear, selectedMonth);
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    // Calculate the day of week for the 1st of the month (for proper alignment)
    const firstDayOfMonth = ethiopianToGregorian({ year: selectedYear, month: selectedMonth, day: 1 });
    const firstDayOfWeek = firstDayOfMonth.getDay(); // 0=Sunday, 1=Monday, etc.

    // Derive the confirmed selected Ethiopian date from the value prop (for correct highlight)
    const confirmedEthDate = value ? (() => {
        try {
            const [y, m, d] = value.split('-').map(Number);
            return gregorianToEthiopian(new Date(y, m - 1, d, 12, 0, 0));
        } catch (_) { return null; }
    })() : null;

    // Ethiopian months
    const months = [
        { num: 1, name: currentLanguage === 'am' ? 'መስከረም' : 'Meskerem' },
        { num: 2, name: currentLanguage === 'am' ? 'ጥቅምት' : 'Tikimt' },
        { num: 3, name: currentLanguage === 'am' ? 'ኅዳር' : 'Hidar' },
        { num: 4, name: currentLanguage === 'am' ? 'ታህሣሥ' : 'Tahsas' },
        { num: 5, name: currentLanguage === 'am' ? 'ጥር' : 'Tir' },
        { num: 6, name: currentLanguage === 'am' ? 'የካቲት' : 'Yekatit' },
        { num: 7, name: currentLanguage === 'am' ? 'መጋቢት' : 'Megabit' },
        { num: 8, name: currentLanguage === 'am' ? 'ሚያዝያ' : 'Miazia' },
        { num: 9, name: currentLanguage === 'am' ? 'ግንቦት' : 'Ginbot' },
        { num: 10, name: currentLanguage === 'am' ? 'ሰኔ' : 'Sene' },
        { num: 11, name: currentLanguage === 'am' ? 'ሐምሌ' : 'Hamle' },
        { num: 12, name: currentLanguage === 'am' ? 'ነሐሴ' : 'Nehase' },
        { num: 13, name: currentLanguage === 'am' ? 'ጳጉሜ' : 'Pagume' }
    ];

    // Year range (current year ± 10)
    const yearRange = Array.from({ length: 21 }, (_, i) => todayEth.year - 10 + i);

    return (
        <div className="relative" ref={dropdownRef}>
            {label && (
                <label className="block text-sm font-medium text-gray-700 mb-2">
                    {label}
                </label>
            )}

            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-left bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
                <span className={displayText ? 'text-gray-900' : 'text-gray-400'}>
                    {displayText || placeholder || 'Select date'}
                </span>
            </button>

            {isOpen && (
                <div className="absolute z-50 mt-1 w-80 bg-white border border-gray-200 rounded-lg shadow-lg p-4">
                    {/* Year and Month Selectors */}
                    <div className="grid grid-cols-2 gap-2 mb-3">
                        <select
                            value={selectedYear}
                            onChange={(e) => setSelectedYear(Number(e.target.value))}
                            className="border border-gray-300 rounded px-2 py-1 text-sm"
                        >
                            {yearRange.map(year => (
                                <option key={year} value={year}>{year}</option>
                            ))}
                        </select>

                        <select
                            value={selectedMonth}
                            onChange={(e) => setSelectedMonth(Number(e.target.value))}
                            className="border border-gray-300 rounded px-2 py-1 text-sm"
                        >
                            {months.map(month => (
                                <option key={month.num} value={month.num}>{month.name}</option>
                            ))}
                        </select>
                    </div>

                    {/* Day Labels */}
                    <div className="grid grid-cols-7 gap-1 mb-2">
                        {(currentLanguage === 'am'
                            ? ['እሁድ', 'ሰኞ', 'ማክሰ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ']
                            : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                        ).map((dayLabel, idx) => (
                            <div key={idx} className="text-center text-xs font-semibold text-gray-600 py-1">
                                {dayLabel}
                            </div>
                        ))}
                    </div>

                    {/* Days Grid */}
                    <div className="grid grid-cols-7 gap-1">
                        {/* Empty cells before the first day of the month */}
                        {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                            <div key={`empty-${i}`} />
                        ))}

                        {/* Actual days */}
                        {days.map(day => {
                            // Check if this date should be disabled
                            let isDisabled = false;
                            if (shouldDisableDate) {
                                try {
                                    const gregDate = ethiopianToGregorian({ year: selectedYear, month: selectedMonth, day });
                                    const y = gregDate.getFullYear();
                                    const m = String(gregDate.getMonth() + 1).padStart(2, '0');
                                    const d = String(gregDate.getDate()).padStart(2, '0');
                                    const gregorianDateStr = `${y}-${m}-${d}`;
                                    isDisabled = shouldDisableDate(gregorianDateStr);
                                } catch (e) {
                                    // If conversion fails, don't disable
                                    isDisabled = false;
                                }
                            }

                            const isSelected = !!confirmedEthDate
                                && day === confirmedEthDate.day
                                && selectedMonth === confirmedEthDate.month
                                && selectedYear === confirmedEthDate.year;

                            return (
                                <button
                                    key={day}
                                    type="button"
                                    onClick={() => !isDisabled && handleDateSelect(selectedYear, selectedMonth, day)}
                                    disabled={isDisabled}
                                    className={`
                                        p-2 text-sm rounded transition
                                        ${isDisabled
                                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                            : isSelected
                                                ? 'bg-blue-600 text-white hover:bg-blue-700'
                                                : 'text-gray-700 hover:bg-blue-100'
                                        }
                                    `}
                                >
                                    {day}
                                </button>
                            );
                        })}
                    </div>

                    {/* Today Button */}
                    <button
                        type="button"
                        onClick={() => handleDateSelect(todayEth.year, todayEth.month, todayEth.day)}
                        className="w-full mt-3 px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded transition"
                    >
                        {currentLanguage === 'am' ? 'ዛሬ' : 'Today'}
                    </button>
                </div>
            )}
        </div>
    );
}