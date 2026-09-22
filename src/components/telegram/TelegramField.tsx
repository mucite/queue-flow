import { useId } from 'react';
import type { CSSProperties, InputHTMLAttributes, ReactNode } from 'react';
import { TG, tgControlStyle } from './tgTheme';

/*
 * The Field primitive, for inside Telegram.
 *
 * The Mini App cannot use the Tailwind Field: it has to follow Telegram's own
 * theme, which arrives as --tg-theme-* custom properties and changes with the
 * user's client. Hard-coded colours look fine in the light theme and wrong in
 * the dark one — which is exactly what had happened. The ID inputs on the
 * booking screen were drawn with `1px solid rgba(0,0,0,0.1)`, a black border
 * that simply vanishes against a dark background.
 *
 * Two other things this fixes, both of which the copies got wrong:
 *  - Inputs were 14px. Under 16px, iOS zooms the page when the field takes
 *    focus, and inside a Mini App the result is a viewport the person has to
 *    fight back into place. Everything here is at least 16px.
 *  - Labels were <div>s sitting above unlabelled inputs, so nothing tied the
 *    two together. These are real <label htmlFor>.
 */

const labelStyle: CSSProperties = {
    display: 'block',
    fontSize: 13,
    fontWeight: 600,
    color: TG.hint,
    marginBottom: 6,
};

export interface TelegramFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'style'> {
    label: string;
    /** Sits to the right of the label — a counter, or a format reminder. */
    labelAside?: ReactNode;
    hint?: string;
    error?: string;
    inputStyle?: CSSProperties;
}

export default function TelegramField({
    label,
    labelAside,
    hint,
    error,
    inputStyle,
    id,
    ...inputProps
}: TelegramFieldProps) {
    const autoId = useId();
    const fieldId = id ?? autoId;
    const describedBy = [hint ? `${fieldId}-hint` : null, error ? `${fieldId}-error` : null]
        .filter(Boolean).join(' ') || undefined;

    return (
        <div style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                <label htmlFor={fieldId} style={labelStyle}>{label}</label>
                {labelAside}
            </div>
            {hint && (
                <p id={`${fieldId}-hint`} style={{ margin: '0 0 6px', fontSize: 12, color: TG.hint }}>
                    {hint}
                </p>
            )}
            <input
                {...inputProps}
                id={fieldId}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                style={{ ...tgControlStyle(Boolean(error)), ...inputStyle }}
            />
            {error && (
                <p id={`${fieldId}-error`} role="alert" style={{ margin: '6px 0 0', fontSize: 13, color: TG.danger }}>
                    {error}
                </p>
            )}
        </div>
    );
}

/**
 * A search box inside Telegram. Like the web one, the placeholder is genuinely
 * the label, so the name goes to assistive tech rather than on screen.
 */
export function TelegramSearch({
    value,
    onChange,
    placeholder,
    label,
    marginBottom = 12,
}: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    label: string;
    marginBottom?: number;
}) {
    return (
        <input
            type="search"
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={placeholder}
            aria-label={label}
            style={{ ...tgControlStyle(), padding: '11px 14px', marginBottom }}
        />
    );
}
