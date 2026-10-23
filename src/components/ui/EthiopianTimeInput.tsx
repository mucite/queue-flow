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
            <label className="text-sm font-medium text-ink mb-1.5 block">
                {label} {required && '*'}
            </label>

            {/* Amharic readers get the Ethiopian clock next to the standard one. In
                English the time input below already shows the time, so no preview. */}
            {i18n.language === 'am' && (
                <div className="bg-subtle border border-line rounded-lg p-3 mb-2">
                    <div className="flex items-center justify-center gap-2 text-sm">
                        <div className="text-center">
                            <div className="text-xs text-muted mb-0.5">ኢትዮጵያ</div>
                            <div className="font-semibold text-ink">
                                {ethTime.formatted} {ethTime.period === 'day' ? 'ከቀኑ' : 'ከሌሊቱ'}
                            </div>
                        </div>
                        <div className="text-gray-400 text-lg" aria-hidden="true">↔</div>
                        <div className="text-center">
                            <div className="text-xs text-muted mb-0.5">መደበኛ</div>
                            <div className="font-semibold text-ink">{time12Hour}</div>
                        </div>
                    </div>
                </div>
            )}

            {/* HTML time input for selection */}
            <input
                className="w-full min-h-[46px] border border-gray-500 bg-white px-3.5 py-2.5 rounded-lg text-base text-ink focus:border-brand focus:ring-2 focus:ring-emerald-100 outline-hidden"
                type="time"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                required={required}
            />
        </div>
    );
}