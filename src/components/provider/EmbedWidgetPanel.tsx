import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Trash2 } from 'lucide-react';
import axiosInstance from '../../api/axios';
import { Field } from '../ui/Field';

/*
 * Lets a provider put their live queue and a Book button on their own website.
 *
 * Framing is allow-listed per service, so this is where the list is kept. The
 * same shape the API enforces is checked here too — a bare scheme and host,
 * no path — so a mistyped domain is caught while the provider is looking at it
 * rather than coming back as a 400.
 *
 * Collapsed by default. A provider who has no website should not have to scroll
 * past this to reach the buttons they came for.
 */

const ORIGIN_SHAPE = /^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/;

/** Accepts what people actually paste — "example.com", a full URL with a path — and narrows it. */
function normalizeOrigin(input: string): { origin?: string; error?: string } {
    const raw = input.trim().toLowerCase();
    if (!raw) return { error: 'empty' };
    const withScheme = /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
    let parsed: URL;
    try {
        parsed = new URL(withScheme);
    } catch {
        return { error: 'invalid' };
    }
    const origin = `${parsed.protocol}//${parsed.host}`;
    if (!ORIGIN_SHAPE.test(origin)) return { error: 'invalid' };
    return { origin };
}

export default function EmbedWidgetPanel({
    serviceId,
    publicSlug,
    allowedOrigins,
    onSaved,
}: {
    serviceId: string;
    publicSlug: string;
    allowedOrigins: string[];
    onSaved: (origins: string[]) => void;
}) {
    const { t } = useTranslation();
    const [origins, setOrigins] = useState<string[]>(allowedOrigins);
    const [draft, setDraft] = useState('');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [copied, setCopied] = useState(false);
    const [theme, setTheme] = useState<'light' | 'dark' | 'auto'>('light');

    const apiBase = axiosInstance.defaults.baseURL?.replace(/\/+$/, '') ?? '';
    // Light unless they say otherwise: the widget should match their site, not
    // the visitor's operating system.
    const themeAttr = theme === 'light' ? '' : ` data-theme="${theme}"`;
    const snippet = `<script async${themeAttr} src="${apiBase}/embed/${publicSlug}/widget.js"></script>`;

    const persist = async (next: string[]) => {
        setSaving(true);
        setError('');
        try {
            await axiosInstance.patch(`/providers/me/services/${serviceId}`, {
                embedAllowedOrigins: next,
            });
            setOrigins(next);
            onSaved(next);
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
            setError(message || t('embed.saveFailed', 'Could not save. Please try again.'));
        } finally {
            setSaving(false);
        }
    };

    const add = async () => {
        const { origin, error: shapeError } = normalizeOrigin(draft);
        if (!origin) {
            setError(shapeError === 'empty'
                ? t('embed.enterDomain', 'Enter your website address first.')
                : t('embed.invalidDomain', 'That does not look like a website address. Use the form example.com'));
            return;
        }
        if (origins.includes(origin)) {
            setError(t('embed.alreadyAdded', 'That website is already on the list.'));
            return;
        }
        setDraft('');
        await persist([...origins, origin]);
    };

    const copySnippet = async () => {
        try {
            await navigator.clipboard.writeText(snippet);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch { /* clipboard blocked — the snippet is on screen to copy by hand */ }
    };

    return (
        <details className="mt-3 rounded-xl border border-gray-200 bg-gray-50/60 px-4 py-3">
            <summary className="cursor-pointer text-sm font-semibold text-gray-900">
                {t('embed.title', 'Put this on your website')}
                {origins.length > 0 && (
                    <span className="ml-2 font-normal text-xs text-emerald-700">
                        {t('embed.liveOnCount', { count: origins.length })}
                    </span>
                )}
            </summary>

            <div className="mt-4 space-y-4">
                <p className="text-xs text-gray-600 leading-relaxed">
                    {t('embed.explainer', 'Shows your live queue and a Book button on your own site. Only the websites you list below are allowed to display it.')}
                </p>

                {/* The allow-list. Empty means the widget is refused everywhere,
                    which is stated rather than left for them to discover. */}
                <div className="space-y-2">
                    {origins.length === 0 ? (
                        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                            {t('embed.noneYet', 'No websites allowed yet, so the widget will not display anywhere. Add your site below.')}
                        </p>
                    ) : (
                        <ul className="space-y-1.5">
                            {origins.map(origin => (
                                <li key={origin} className="flex items-center justify-between gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2">
                                    <span className="text-sm text-gray-800 truncate">{origin}</span>
                                    <button
                                        type="button"
                                        onClick={() => persist(origins.filter(o => o !== origin))}
                                        disabled={saving}
                                        aria-label={t('embed.remove', 'Remove {{origin}}', { origin })}
                                        className="text-gray-400 hover:text-red-600 transition-colors disabled:opacity-50"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="flex items-end gap-2">
                    <Field
                        className="flex-1"
                        label={t('embed.addLabel', 'Your website address')}
                        placeholder="example.com"
                        value={draft}
                        onChange={e => { setDraft(e.target.value); setError(''); }}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
                        inputMode="url"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck={false}
                        error={error || undefined}
                    />
                    <button
                        type="button"
                        onClick={add}
                        disabled={saving}
                        className="min-h-[46px] px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                    >
                        {t('embed.add', 'Add')}
                    </button>
                </div>

                <div>
                    <div className="text-sm font-medium text-gray-700 mb-1.5">
                        {t('embed.themeLabel', 'Match your site')}
                    </div>
                    <div className="flex gap-2 mb-4">
                        {([
                            ['light', t('embed.themeLight', 'Light')],
                            ['dark', t('embed.themeDark', 'Dark')],
                            ['auto', t('embed.themeAuto', 'Follow visitor')],
                        ] as const).map(([value, label]) => (
                            <button
                                key={value}
                                type="button"
                                aria-pressed={theme === value}
                                onClick={() => setTheme(value)}
                                className={`min-h-[38px] flex-1 px-3 rounded-lg text-xs font-medium border transition ${
                                    theme === value
                                        ? 'bg-blue-600 text-white border-blue-600'
                                        : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    <div className="text-sm font-medium text-gray-700 mb-1.5">
                        {t('embed.snippetLabel', 'Paste this into your page')}
                    </div>
                    <code className="block bg-gray-900 text-gray-100 text-[11px] leading-relaxed rounded-lg p-3 overflow-x-auto whitespace-pre">
                        {snippet}
                    </code>
                    <button
                        type="button"
                        onClick={copySnippet}
                        className={`mt-2 w-full min-h-[44px] px-4 rounded-lg text-sm font-semibold transition ${
                            copied
                                ? 'bg-green-600 text-white'
                                : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
                        }`}
                    >
                        {copied ? (
                            <span className="inline-flex items-center gap-1.5">
                                <Check className="w-4 h-4" aria-hidden="true" />
                                {t('embed.copied', 'Copied')}
                            </span>
                        ) : t('embed.copySnippet', 'Copy snippet')}
                    </button>
                </div>
            </div>
        </details>
    );
}
