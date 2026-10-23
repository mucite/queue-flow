import { useId } from 'react';
import type { KeyboardEvent, ClipboardEvent } from 'react';

/*
 * The six-box code entry, drawn once.
 *
 * Both places that ask for a code already shared their behaviour through
 * useTOTPInput; only the markup was copied, and the copies had drifted to
 * different sizes and accent colours. More importantly, neither had a label of
 * any kind: six unlabelled single-character boxes tell a screen reader nothing
 * about what is being asked, and the group is announced as six separate fields.
 *
 * The group gets one accessible name, each box says which digit it is, and the
 * boxes are wide enough to stay tappable at 44px.
 */

export default function OtpInput({
    digits,
    onChange,
    onKeyDown,
    onPaste,
    inputRefs,
    disabled = false,
    accent = 'emerald',
    label,
}: {
    digits: string[];
    onChange: (index: number, value: string) => void;
    onKeyDown: (index: number, e: KeyboardEvent<HTMLInputElement>) => void;
    onPaste: (e: ClipboardEvent<HTMLInputElement>) => void;
    inputRefs: React.MutableRefObject<(HTMLInputElement | null)[]>;
    disabled?: boolean;
    accent?: 'emerald' | 'purple';
    /** Names the whole group, e.g. "Six digit verification code". */
    label: string;
}) {
    const groupId = useId();
    const accentClass = accent === 'purple'
        ? 'border-gray-500 focus:border-brand focus:ring-emerald-100'
        : 'border-gray-500 focus:border-brand focus:ring-emerald-100';

    return (
        <div role="group" aria-labelledby={groupId} className="flex gap-2 sm:gap-3 justify-center">
            <span id={groupId} className="sr-only">{label}</span>
            {digits.map((digit, index) => (
                <input
                    key={index}
                    ref={el => { inputRefs.current[index] = el; }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    aria-label={`${label}, ${index + 1}`}
                    maxLength={1}
                    value={digit}
                    onChange={e => onChange(index, e.target.value)}
                    onKeyDown={e => onKeyDown(index, e)}
                    onPaste={index === 0 ? onPaste : undefined}
                    disabled={disabled}
                    className={`w-11 h-14 sm:w-12 text-center text-2xl font-semibold text-ink tabular-nums bg-white border rounded-lg outline-hidden transition-colors focus:ring-2 disabled:bg-subtle disabled:text-gray-400 ${accentClass}`}
                />
            ))}
        </div>
    );
}
