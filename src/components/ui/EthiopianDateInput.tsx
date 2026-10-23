import { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getHolidaysInMonth } from 'kenat';
import { getTodayEthiopian, getEthiopianMonthName, ethiopianToGregorian, gregorianToEthiopian, getDaysInEthiopianMonth } from '../../utils/ethiopian';

// Official Ethiopian public holidays — keys must match kenat library exactly
const OFFICIAL_HOLIDAY_KEYS: Record<string, string> = {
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

// Shape of the entries returned by kenat's getHolidaysInMonth (typed as any[] upstream)
interface KenatHoliday {
    key: string;
    name?: string;
    ethiopian?: { year: number; month: number; day: number };
}

interface EthiopianDateInputProps {
    value: string; // Gregorian date string (YYYY-MM-DD)
    onChange: (gregorianDate: string) => void;
    label?: string;
    placeholder?: string;
    shouldDisableDate?: (gregorianDate: string) => boolean;
    yearRange?: number[]; // Optional custom year range; default = [today, today+1, today+2] in EC
    allowHolidaySelection?: boolean; // Allow selecting holidays (for filters, not booking)
}

export default function EthiopianDateInput({ value, onChange, label, placeholder, shouldDisableDate, yearRange: yearRangeProp, allowHolidaySelection = false }: EthiopianDateInputProps) {
    const { i18n } = useTranslation();
    const currentLanguage = i18n.language as 'en' | 'am';
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const todayEth = getTodayEthiopian();

    // Selected date derived from Gregorian value prop (single source of truth)
    const selectedEthDate = useMemo(() => {
        if (!value) return null;
        try {
            const [y, m, d] = value.split('-').map(Number);
            return gregorianToEthiopian(new Date(y, m - 1, d, 12, 0, 0));
        } catch {
            return null;
        }
    }, [value]);

    // View state — tracks which month/year the calendar is showing (navigation only)
    const [viewYear, setViewYear] = useState(() => selectedEthDate?.year ?? todayEth.year);
    const [viewMonth, setViewMonth] = useState(() => selectedEthDate?.month ?? todayEth.month);

    // Sync view to selected date whenever value changes from outside
    const selectedMonthKey = selectedEthDate ? `${selectedEthDate.year}-${selectedEthDate.month}` : null;
    const [syncedMonthKey, setSyncedMonthKey] = useState(selectedMonthKey);
    if (syncedMonthKey !== selectedMonthKey) {
        setSyncedMonthKey(selectedMonthKey);
        if (selectedEthDate) {
            setViewYear(selectedEthDate.year);
            setViewMonth(selectedEthDate.month);
        }
    }

    // When calendar opens, jump to selected date's month (or today if nothing selected)
    const toggleOpen = () => {
        if (!isOpen) {
            if (selectedEthDate) {
                setViewYear(selectedEthDate.year);
                setViewMonth(selectedEthDate.month);
            } else {
                setViewYear(todayEth.year);
                setViewMonth(todayEth.month);
            }
        }
        setIsOpen(!isOpen);
    };

    // Display text reacts to both value and language changes
    const displayText = useMemo(() => {
        if (!selectedEthDate) return '';
        const monthName = getEthiopianMonthName(selectedEthDate.month, currentLanguage);
        return `${monthName} ${selectedEthDate.day}, ${selectedEthDate.year}`;
    }, [selectedEthDate, currentLanguage]);

    const toGregorianStr = (year: number, month: number, day: number): string => {
        const g = ethiopianToGregorian({ year, month, day });
        return `${g.getFullYear()}-${String(g.getMonth() + 1).padStart(2, '0')}-${String(g.getDate()).padStart(2, '0')}`;
    };

    const handleDateSelect = (year: number, month: number, day: number) => {
        try {
            onChange(toGregorianStr(year, month, day));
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

    // Build a map of Ethiopian day → holiday name for the current view month
    const holidayMap = useMemo(() => {
        const map: Record<number, string> = {};
        try {
            const monthHolidays = getHolidaysInMonth(viewYear, viewMonth);
            monthHolidays.forEach((h: KenatHoliday) => {
                if (h.key in OFFICIAL_HOLIDAY_KEYS && h.ethiopian?.day) {
                    map[h.ethiopian.day] = currentLanguage === 'am'
                        ? (h.name || OFFICIAL_HOLIDAY_KEYS[h.key])
                        : OFFICIAL_HOLIDAY_KEYS[h.key];
                }
            });
        } catch {
            // kenat error — proceed without holidays
        }
        return map;
    }, [viewYear, viewMonth, currentLanguage]);

    const daysInMonth = getDaysInEthiopianMonth(viewYear, viewMonth);
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const firstDayOfWeek = ethiopianToGregorian({ year: viewYear, month: viewMonth, day: 1 }).getDay();

    const months = [
        { num: 1,  name: currentLanguage === 'am' ? 'መስከረም' : 'Meskerem' },
        { num: 2,  name: currentLanguage === 'am' ? 'ጥቅምት'  : 'Tikimt'   },
        { num: 3,  name: currentLanguage === 'am' ? 'ኅዳር'    : 'Hidar'    },
        { num: 4,  name: currentLanguage === 'am' ? 'ታህሣሥ'  : 'Tahsas'   },
        { num: 5,  name: currentLanguage === 'am' ? 'ጥር'     : 'Tir'      },
        { num: 6,  name: currentLanguage === 'am' ? 'የካቲት'  : 'Yekatit'  },
        { num: 7,  name: currentLanguage === 'am' ? 'መጋቢት'  : 'Megabit'  },
        { num: 8,  name: currentLanguage === 'am' ? 'ሚያዝያ'  : 'Miazia'   },
        { num: 9,  name: currentLanguage === 'am' ? 'ግንቦት'  : 'Ginbot'   },
        { num: 10, name: currentLanguage === 'am' ? 'ሰኔ'     : 'Sene'     },
        { num: 11, name: currentLanguage === 'am' ? 'ሐምሌ'   : 'Hamle'    },
        { num: 12, name: currentLanguage === 'am' ? 'ነሐሴ'   : 'Nehase'   },
        { num: 13, name: currentLanguage === 'am' ? 'ጳጉሜ'   : 'Pagume'   },
    ];

    const yearRange = yearRangeProp ?? Array.from({ length: 3 }, (_, i) => todayEth.year + i);

    const todayGregorianStr = toGregorianStr(todayEth.year, todayEth.month, todayEth.day);
    const isTodayDisabled = !!shouldDisableDate && shouldDisableDate(todayGregorianStr);

    return (
        <div className="relative" ref={dropdownRef}>
            {label && (
                <label className="block text-sm font-medium text-ink mb-1.5">
                    {label}
                </label>
            )}

            <button
                type="button"
                onClick={toggleOpen}
                className="w-full min-h-[46px] border border-gray-500 rounded-lg px-3.5 py-2.5 text-left text-base bg-white hover:border-gray-600 focus:outline-hidden focus:border-brand focus:ring-2 focus:ring-emerald-100"
            >
                <span className={displayText ? 'text-ink' : 'text-gray-400'}>
                    {displayText || placeholder || 'Select date'}
                </span>
            </button>

            {isOpen && (
                <div className="absolute z-50 mt-1 w-80 bg-white border border-line rounded-lg shadow-xs p-4">
                    {/* Year and Month Selectors */}
                    <div className="grid grid-cols-2 gap-2 mb-3">
                        <select
                            value={viewYear}
                            onChange={(e) => setViewYear(Number(e.target.value))}
                            className="border border-gray-500 rounded-md px-2 py-1 text-sm text-ink bg-white"
                        >
                            {yearRange.map(year => (
                                <option key={year} value={year}>{year}</option>
                            ))}
                        </select>

                        <select
                            value={viewMonth}
                            onChange={(e) => setViewMonth(Number(e.target.value))}
                            className="border border-gray-500 rounded-md px-2 py-1 text-sm text-ink bg-white"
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
                            <div key={idx} className="text-center text-xs font-medium text-muted py-1">
                                {dayLabel}
                            </div>
                        ))}
                    </div>

                    {/* Days Grid */}
                    <div className="grid grid-cols-7 gap-1">
                        {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                            <div key={`empty-${i}`} />
                        ))}

                        {days.map(day => {
                            const holidayName = holidayMap[day];
                            const isHoliday = !!holidayName;
                            const holidayBlocks = isHoliday && !allowHolidaySelection;
                            let isDisabled = holidayBlocks;
                            try {
                                const gregStr = toGregorianStr(viewYear, viewMonth, day);
                                isDisabled = holidayBlocks || (!!shouldDisableDate && shouldDisableDate(gregStr));
                            } catch {
                                isDisabled = true;
                            }

                            const isSelected = !!selectedEthDate
                                && day === selectedEthDate.day
                                && viewMonth === selectedEthDate.month
                                && viewYear === selectedEthDate.year;

                            const isToday = viewYear === todayEth.year
                                && viewMonth === todayEth.month
                                && day === todayEth.day;

                            return (
                                <button
                                    key={day}
                                    type="button"
                                    onClick={() => !isDisabled && handleDateSelect(viewYear, viewMonth, day)}
                                    disabled={isDisabled}
                                    title={isHoliday ? holidayName : undefined}
                                    className={`
                                        relative p-2 text-sm rounded-md transition-colors font-medium
                                        ${holidayBlocks
                                            ? 'bg-amber-50 text-amber-400 cursor-not-allowed'
                                            : isDisabled
                                                ? 'text-gray-300 cursor-not-allowed'
                                                : isSelected
                                                    ? 'bg-brand text-white hover:bg-brand-dark'
                                                    : isHoliday
                                                        ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                                                        : isToday
                                                            ? 'border border-brand text-brand hover:bg-emerald-50'
                                                            : 'text-body hover:bg-emerald-50'
                                        }
                                    `}
                                >
                                    {day}
                                    {isHoliday && (
                                        <span className="absolute top-0.5 right-0.5 w-1 h-1 bg-amber-500 rounded-full" />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Today Button */}
                    <button
                        type="button"
                        onClick={() => !isTodayDisabled && handleDateSelect(todayEth.year, todayEth.month, todayEth.day)}
                        disabled={isTodayDisabled}
                        className="w-full mt-3 px-3 py-1.5 text-sm font-medium text-ink border border-line bg-white hover:bg-subtle disabled:opacity-40 disabled:cursor-not-allowed rounded-full transition-colors"
                    >
                        {currentLanguage === 'am' ? 'ዛሬ' : 'Today'}
                    </button>
                </div>
            )}
        </div>
    );
}