import { useTranslation } from 'react-i18next';
import { standardToEthiopianTime, formatTo12Hour } from '../../utils/ethiopian';

interface EthiopianTimeInputProps {
    value: string; // Standard time in HH:MM format (24-hour)
    onChange: (standardTime: string) => void;
    label: string;
    className?: string;
    required?: boolean;
}

export default function EthiopianTimeInput({ value, onChange, label, className, required }: EthiopianTimeInputProps) {
    const { i18n } = useTranslation();

    // Convert standard time to Ethiopian time for display
    const [hour, minute] = value.split(':').map(Number);
    const ethTime = standardToEthiopianTime(hour, minute);
    const time12Hour = formatTo12Hour(value);

    return (
        <div className={className}>
            <label className="text-xs font-semibold text-gray-500 mb-2 block">
                {label} {required && '*'}
            </label>

            {/* Time display - different based on language */}
            <div className="bg-gradient-to-r from-blue-50 to-emerald-50 border border-blue-200 rounded-xl p-3 mb-2">
                {i18n.language === 'am' ? (
                    // Amharic: Show both Ethiopian and Standard time
                    <div className="flex items-center justify-center gap-2 text-sm">
                        <div className="text-center">
                            <div className="text-xs text-gray-500 mb-0.5">ኢትዮጵያ</div>
                            <div className="font-bold text-blue-700">
                                {ethTime.formatted} {ethTime.period === 'day' ? 'ከቀኑ' : 'ከሌሊቱ'}
                            </div>
                        </div>
                        <div className="text-gray-400 font-bold text-lg">↔</div>
                        <div className="text-center">
                            <div className="text-xs text-gray-500 mb-0.5">መደበኛ</div>
                            <div className="font-bold text-emerald-700">{time12Hour}</div>
                        </div>
                    </div>
                ) : (
                    // English: Just show standard time (no confusion)
                    <div className="text-center">
                        <div className="text-xs text-gray-500 mb-0.5">Time</div>
                        <div className="font-bold text-blue-700 text-lg">{time12Hour}</div>
                    </div>
                )}
            </div>

            {/* HTML time input for selection */}
            <input
                className="w-full border border-gray-500 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                type="time"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                required={required}
            />
        </div>
    );
}