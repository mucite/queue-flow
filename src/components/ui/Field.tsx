import { useId, useState, forwardRef } from 'react';
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/*
 * One field, one look, everywhere.
 *
 * Before this, each form drew its own input: four different label styles, some
 * labels only in the placeholder (so the question disappeared the moment you
 * started answering it), a shadow on every box, and 14px semibold value text
 * that iOS zooms into on focus. A long form built that way reads as a wall and
 * has to be re-parsed field by field.
 *
 * The rules here are deliberate:
 *  - The label is always a real <label>, always visible, sentence case. The
 *    placeholder is only ever an example, never the question.
 *  - Value text is 16px — below that, mobile Safari zooms the page on focus and
 *    the person has to pinch back out between every field.
 *  - Required is the norm, so only the exceptions are marked ("optional"). An
 *    asterisk on twelve of fourteen fields tells no one anything.
 *  - Errors sit under the field they belong to, not in a banner at the top of
 *    the page that leaves the person hunting for which box was wrong.
 *  - One border, one focus ring, no per-field shadow. Chrome is what makes a
 *    fourteen-field form tiring to look at.
 */

const CONTROL_BASE =
    'w-full min-h-[46px] rounded-xl border bg-white px-3.5 py-2.5 text-base text-gray-900 ' +
    'placeholder:text-gray-400 placeholder:font-normal outline-none transition-colors ' +
    'disabled:bg-gray-50 disabled:text-gray-500 disabled:border-gray-300';

/*
 * gray-500, not gray-200.
 *
 * The resting border was #e5e7eb, which is 1.24:1 against white. WCAG 1.4.11
 * asks for 3:1 on the boundary of a control you are meant to find and click,
 * and nothing lighter than gray-500 (4.83:1) clears it — gray-300 is 1.47:1 and
 * gray-400 is 2.54:1, so both still fail. At 1px it reads as a normal outlined
 * input rather than a heavy one.
 */
const CONTROL_QUIET = 'border-gray-500 hover:border-gray-600 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100';
const CONTROL_INVALID = 'border-red-300 focus:border-red-500 focus:ring-2 focus:ring-red-100';

/** Shared label + hint + error shell. Wrap any control, including Select or Calendar. */
export function FieldShell({
    label,
    htmlFor,
    hint,
    error,
    optional,
    className = '',
    children,
}: {
    label: string;
    htmlFor?: string;
    hint?: string;
    error?: string;
    optional?: boolean;
    className?: string;
    children: ReactNode;
}) {
    const { t } = useTranslation();
    return (
        <div className={`space-y-1.5 ${className}`}>
            <div className="flex items-baseline justify-between gap-2">
                <label htmlFor={htmlFor} className="text-sm font-medium text-gray-700">
                    {label}
                </label>
                {optional && (
                    <span className="text-xs text-gray-400">{t('form.optional', 'optional')}</span>
                )}
            </div>
            {hint && <p className="text-xs text-gray-500">{hint}</p>}
            {children}
            {error && (
                <p role="alert" className="text-sm text-red-600">
                    {error}
                </p>
            )}
        </div>
    );
}

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
    label: string;
    hint?: string;
    error?: string;
    optional?: boolean;
    /** Wrapper class — for grid spans like `sm:col-span-2`. */
    className?: string;
    /** Appended to the control itself, for one-off cases like a spaced-out OTP box. */
    inputClassName?: string;
}

/**
 * Labeled text input. `type="password"` gets a reveal toggle for free, because
 * a password typed blind on a phone keyboard is the single most common reason
 * someone abandons a sign-up.
 */
export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
    { label, hint, error, optional, className = '', inputClassName = '', type = 'text', id, ...inputProps },
    ref
) {
    const { t } = useTranslation();
    const autoId = useId();
    const fieldId = id ?? autoId;
    const hintId = hint ? `${fieldId}-hint` : undefined;
    const errorId = error ? `${fieldId}-error` : undefined;
    const [revealed, setRevealed] = useState(false);
    const isPassword = type === 'password';
    const resolvedType = isPassword && revealed ? 'text' : type;

    return (
        <FieldShell
            label={label}
            htmlFor={fieldId}
            hint={hint}
            error={error}
            optional={optional}
            className={className}
        >
            <div className={isPassword ? 'relative' : undefined}>
                <input
                    {...inputProps}
                    ref={ref}
                    id={fieldId}
                    type={resolvedType}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
                    className={`${CONTROL_BASE} ${error ? CONTROL_INVALID : CONTROL_QUIET} ${isPassword ? 'pr-12' : ''} ${inputClassName}`}
                />
                {isPassword && (
                    <button
                        type="button"
                        onClick={() => setRevealed(v => !v)}
                        tabIndex={-1}
                        aria-label={revealed
                            ? t('form.hidePassword', 'Hide password')
                            : t('form.showPassword', 'Show password')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                    >
                        {revealed ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                )}
            </div>
        </FieldShell>
    );
});

export interface TextAreaFieldProps
    extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> {
    label: string;
    hint?: string;
    error?: string;
    optional?: boolean;
    className?: string;
}

export function TextAreaField({
    label,
    hint,
    error,
    optional,
    className = '',
    id,
    rows = 3,
    ...textareaProps
}: TextAreaFieldProps) {
    const autoId = useId();
    const fieldId = id ?? autoId;
    const hintId = hint ? `${fieldId}-hint` : undefined;
    const errorId = error ? `${fieldId}-error` : undefined;

    return (
        <FieldShell
            label={label}
            htmlFor={fieldId}
            hint={hint}
            error={error}
            optional={optional}
            className={className}
        >
            <textarea
                {...textareaProps}
                id={fieldId}
                rows={rows}
                aria-invalid={error ? true : undefined}
                aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
                className={`${CONTROL_BASE} ${error ? CONTROL_INVALID : CONTROL_QUIET} resize-y`}
            />
        </FieldShell>
    );
}

/**
 * A fact, not a field.
 *
 * Values the person cannot change — a license number, a name fixed at
 * registration — were being rendered as disabled inputs. A box that looks like
 * an input invites a tap and then does nothing, and a screenful of greyed boxes
 * reads as a form that is somehow broken. Showing the value as text says the
 * same thing without pretending to be editable.
 */
export function StaticValue({
    label,
    value,
    className = '',
}: {
    label: string;
    value?: string | null;
    className?: string;
}) {
    return (
        <div className={`space-y-1 ${className}`}>
            <div className="text-sm font-medium text-gray-500">{label}</div>
            <div className="text-base text-gray-900 break-words">{value?.trim() ? value : ', '}</div>
        </div>
    );
}

/**
 * A titled group of fields. Sections give a long form a skimmable spine, so the
 * eye can jump to the part it cares about instead of reading every box.
 */
export function Fieldset({
    legend,
    hint,
    className = '',
    children,
}: {
    legend: string;
    hint?: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <fieldset className={`space-y-3 ${className}`}>
            <legend className="text-sm font-semibold text-gray-900">{legend}</legend>
            {hint && <p className="text-xs text-gray-500 -mt-1">{hint}</p>}
            {children}
        </fieldset>
    );
}
