import { Check, Copy } from 'lucide-react';

/*
 * A URL you can copy, as one control.
 *
 * This replaced three: the URL text was itself a button, a "Copy" pill sat next
 * to it doing exactly the same thing, and success was announced twice over — in
 * the pill and again in a floating badge above it. Four controls and two
 * confirmations for one action.
 *
 * Now the whole row is the button and the state is shown once, at the right
 * hand end where the eye already is after reading the URL.
 */

export default function CopyableUrl({
    label,
    url,
    copied,
    onCopy,
    copyLabel,
    copiedLabel,
}: {
    label: string;
    url: string;
    copied: boolean;
    onCopy: () => void;
    copyLabel: string;
    copiedLabel: string;
}) {
    return (
        <div>
            <div className="text-sm font-medium text-gray-700 mb-1">{label}</div>
            <button
                type="button"
                onClick={onCopy}
                aria-label={`${copyLabel}: ${url}`}
                className={`group w-full flex items-center gap-3 text-left rounded-xl border px-3 py-2.5 transition ${
                    copied
                        ? 'bg-emerald-50 border-emerald-200'
                        : 'bg-white border-gray-200 hover:border-blue-300 hover:bg-blue-50/40'
                }`}
            >
                <span className="flex-1 text-sm text-gray-700 break-all">{url}</span>
                <span className={`flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                    copied ? 'text-emerald-700' : 'text-blue-700'
                }`}>
                    {copied
                        ? <><Check className="w-4 h-4" aria-hidden="true" />{copiedLabel}</>
                        : <><Copy className="w-4 h-4" aria-hidden="true" />{copyLabel}</>}
                </span>
            </button>
        </div>
    );
}
