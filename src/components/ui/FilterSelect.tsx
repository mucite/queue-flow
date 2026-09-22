import Select from './Select';
import type { SelectOption } from './Select';

/*
 * A filter dropdown.
 *
 * The admin screens had seven native <select> elements for filtering, styled
 * by hand and looking nothing like the Select the rest of the app uses — so the
 * same control appeared two different ways depending on which tab you were on.
 * None had an accessible name either: the first option ("All roles") doubles as
 * the label visually, which a screen reader cannot infer.
 *
 * No visible label, because a row of filters with headings above each one costs
 * more vertical space than it earns. The name goes to assistive tech instead.
 */

export default function FilterSelect({
    value,
    onChange,
    options,
    label,
    allLabel,
    className = '',
}: {
    value: string;
    onChange: (value: string) => void;
    /** Choices, excluding the "all" entry — that is prepended from `allLabel`. */
    options: SelectOption[];
    /** Accessible name, e.g. "Filter by role". */
    label: string;
    /** The no-filter choice, e.g. "All roles". Also the placeholder. */
    allLabel: string;
    className?: string;
}) {
    return (
        <div className={className} aria-label={label} role="group">
            <Select
                value={value}
                onChange={onChange}
                options={[{ value: '', label: allLabel }, ...options]}
                placeholder={allLabel}
            />
        </div>
    );
}
