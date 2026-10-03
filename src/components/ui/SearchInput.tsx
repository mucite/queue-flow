import { Search } from 'lucide-react';

/*
 * A search box.
 *
 * Deliberately not a Field: a search input is the one case where the
 * placeholder genuinely is the label, and a visible "Search" heading above a
 * box with a magnifier in it is noise. What it did need is an accessible name —
 * both admin screens shipped a bare <input> with nothing but a placeholder, so
 * a screen reader announced an unlabelled text box.
 */

export default function SearchInput({
    value,
    onChange,
    placeholder,
    label,
    className = '',
}: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    /** The accessible name. Falls back to the placeholder text. */
    label?: string;
    className?: string;
}) {
    return (
        <div className={`relative ${className}`}>
            <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none"
                aria-hidden="true"
            />
            <input
                type="search"
                value={value}
                onChange={e => onChange(e.target.value)}
                placeholder={placeholder}
                aria-label={label ?? placeholder}
                className="w-full min-h-[44px] rounded-xl border border-gray-500 bg-white pl-9 pr-3 py-2 text-base text-gray-900 placeholder:text-gray-400 outline-hidden transition-colors focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
        </div>
    );
}
