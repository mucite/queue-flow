import { useTranslation } from 'react-i18next';
import { standardToEthiopianTime } from '../utils/ethiopianTime';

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

    const periodLabel = i18n.language === 'am'
        ? (ethTime.period === 'day' ? 'ቀን' : 'ሌሊት')
        : (ethTime.period === 'day' ? 'Day' : 'Night');

    return (
        <div className={className}>
            <div className="flex items-baseline justify-between mb-2">
                <label className="text-xs font-semibold text-gray-500">
                    {label} *
                </label>
                <span className="text-xs text-blue-600 font-semibold">
                    {ethTime.formatted} {periodLabel}
                </span>
            </div>
            <input
                className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                type="time"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                required={required}
            />
        </div>
    );
}