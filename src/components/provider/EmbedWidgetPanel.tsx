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

    const [copiedLink, setCopiedLink] = useState(false);

    // The snippet goes on someone else's website, so it needs a full address.
    // In production the API base is the relative "/api", which on their site
    // would point at their own server and load nothing.
    const rawBase = axiosInstance.defaults.baseURL?.replace(/\/+$/, '') ?? '';
    const apiBase = /^https?:\/\//.test(rawBase) ? rawBase : `${window.location.origin}${rawBase}`;
    // Light unless they say otherwise: the widget should match their site, not
    // the visitor's operating system.
    const themeAttr = theme === 'light' ? '' : ` data-theme="${theme}"`;
    // Where the box goes: in the page where the code is pasted (optionally
    // stretched to the space), or a floating button in a bottom corner
    const [placement, setPlacement] = useState<'inline' | 'bottom-right' | 'bottom-left'>('inline');
    const [fullWidth, setFullWidth] = useState(false);
    const placementAttr = placement === 'inline' ? (fullWidth ? ' data-width="full"' : '') : ` data-position="${placement}"`;
    const snippet = `<script async${themeAttr}${placementAttr} src="${apiBase}/embed/${publicSlug}/widget.js"></script>`;
    const previewSrc = `${apiBase}/embed/${publicSlug}?theme=${theme}`;
    // For places that do not accept code (Facebook, Instagram, Telegram)
    const bookingLink = `${window.location.origin}/p/${publicSlug}`;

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

    const copyText = async (text: string, done: (v: boolean) => void) => {
        try {
            await navigator.clipboard.writeText(text);
            done(true);
            setTimeout(() => done(false), 2000);
        } catch { /* clipboard blocked, the text is on screen to copy by hand */ }
    };

    const platforms: Array<[string, string]> = [
        ['WordPress', t('embed.howWordpress', 'Edit the page, add a "Custom HTML" block, paste, then Update.')],
        ['Wix', t('embed.howWix', 'Add (+) → Embed code → Embed HTML → Enter code, paste, then Publish.')],
        ['Squarespace', t('embed.howSquarespace', 'Edit the page, add a "Code" block, paste, then Save.')],
        ['Google Sites', t('embed.howGoogleSites', 'Insert → Embed → Embed code, paste, then Publish.')],
        [t('embed.howOtherName', 'Your own HTML'), t('embed.howOther', 'Paste it into the page where the box should appear.')],
    ];

    const stepTitle = (n: number, text: string) => (
        <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
            <span className="inline-flex w-5 h-5 items-center justify-center rounded-full bg-blue-600 text-white text-xs">{n}</span>
            {text}
        </div>
    );

    return (
        <details className="mt-3 rounded-xl border border-gray-200 bg-gray-50/60 px-4 py-3">
            <summary className="cursor-pointer text-sm font-semibold text-gray-900">
                {t('embed.title', 'Put this on your website')}
            </summary>

            <div className="mt-4 space-y-5">
                <p className="text-xs text-gray-600 leading-relaxed">
                    {t('embed.explainerSimple', 'A small box with your live queue and a "Book your turn" button, shown on your own website.')}
                </p>

                {/* What they are about to add, before any instructions */}
                <iframe
                    title={t('embed.previewTitle', 'Preview')}
                    src={previewSrc}
                    className="w-full max-w-[340px] h-[210px] border-0 rounded-xl bg-white"
                />

                <div className="space-y-2">
                    {stepTitle(1, t('embed.step1', 'Copy this code'))}
                    <div className="text-xs font-semibold text-gray-700">{t('embed.whereLabel', 'Where should it appear?')}</div>
                    <div className="grid grid-cols-3 gap-2">
                        {([
                            ['inline', t('embed.placeInline', 'In the page')],
                            ['bottom-right', t('embed.placeRight', 'Button, bottom right')],
                            ['bottom-left', t('embed.placeLeft', 'Button, bottom left')],
                        ] as const).map(([value, label]) => (
                            <button
                                key={value}
                                type="button"
                                aria-pressed={placement === value}
                                onClick={() => setPlacement(value)}
                                className={`min-h-[38px] px-2 rounded-lg text-xs font-medium border transition ${
                                    placement === value
                                        ? 'bg-blue-600 text-white border-blue-600'
                                        : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                    <p className="text-xs text-gray-500">
                        {placement === 'inline'
                            ? t('embed.inlineHelp', 'The box appears exactly where you paste the code and shrinks to fit phones.')
                            : t('embed.floatingHelp', 'A "Book your turn" button floats in the corner of every page it is on; tapping it opens the box.')}
                    </p>
                    {placement === 'inline' && (
                        <label className="flex items-center gap-2 text-xs text-gray-700">
                            <input type="checkbox" checked={fullWidth} onChange={e => setFullWidth(e.target.checked)} className="h-4 w-4 rounded border-gray-300" />
                            {t('embed.fullWidth', 'Stretch to fill the space (for wide sections)')}
                        </label>
                    )}
                    <div className="flex gap-2">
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
                                className={`min-h-[34px] flex-1 px-3 rounded-lg text-xs font-medium border transition ${
                                    theme === value
                                        ? 'bg-blue-600 text-white border-blue-600'
                                        : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                    <code className="block bg-gray-900 text-gray-100 text-[11px] leading-relaxed rounded-lg p-3 overflow-x-auto whitespace-pre">
                        {snippet}
                    </code>
                    <button
                        type="button"
                        onClick={() => copyText(snippet, setCopied)}
                        className={`w-full min-h-[44px] px-4 rounded-lg text-sm font-bold transition ${
                            copied ? 'bg-green-600 text-white' : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                    >
                        {copied ? (
                            <span className="inline-flex items-center gap-1.5">
                                <Check className="w-4 h-4" aria-hidden="true" />
                                {t('embed.copied', 'Copied')}
                            </span>
                        ) : t('embed.copyCode', 'Copy code')}
                    </button>
                </div>

                <div className="space-y-2">
                    {stepTitle(2, t('embed.step2', 'Paste it on your website where the box should show'))}
                    <ul className="space-y-1.5 text-xs text-gray-700">
                        {platforms.map(([name, how]) => (
                            <li key={name}><span className="font-semibold text-gray-900">{name}:</span> {how}</li>
                        ))}
                    </ul>
                    <p className="text-xs text-gray-500">
                        {t('embed.helpNote', 'Someone else looks after your website? Send them this code; it is all they need.')}
                    </p>
                    {placement === 'inline' && (
                        <p className="text-xs text-gray-500">
                            {t('embed.targetTip', 'Your site only allows code in the header or footer? Put {{div}} where the box should go and add {{attr}} to the code.', {
                                div: '<div id="teraye-booking"></div>',
                                attr: 'data-target="#teraye-booking"',
                            })}
                        </p>
                    )}
                </div>

                <div className="space-y-2">
                    {stepTitle(3, t('embed.step3', 'No website? Share your booking link'))}
                    <p className="text-xs text-gray-600">
                        {t('embed.linkHelp', 'For Facebook, Instagram, Telegram or a flyer. It opens your booking page.')}
                    </p>
                    <div className="flex gap-2">
                        <code className="flex-1 min-w-0 truncate bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-800">{bookingLink}</code>
                        <button
                            type="button"
                            onClick={() => copyText(bookingLink, setCopiedLink)}
                            className="shrink-0 px-3 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50"
                        >
                            {copiedLink ? t('embed.copied', 'Copied') : t('embed.copyLink', 'Copy link')}
                        </button>
                    </div>
                </div>

                {/* Optional: most businesses never need this */}
                <details className="rounded-lg border border-gray-200 bg-white px-3 py-2">
                    <summary className="cursor-pointer text-xs font-semibold text-gray-700">
                        {t('embed.advanced', 'Advanced: only allow my own websites')}
                        {origins.length > 0 && (
                            <span className="ml-2 font-normal text-emerald-700">{t('embed.liveOnCount', { count: origins.length })}</span>
                        )}
                    </summary>
                    <div className="mt-3 space-y-2">
                        <p className="text-xs text-gray-600">
                            {origins.length === 0
                                ? t('embed.openToAll', 'Right now the box works on any website. Add your site here to stop others from showing it.')
                                : t('embed.limited', 'The box only shows on these websites.')}
                        </p>
                        {origins.length > 0 && (
                            <ul className="space-y-1.5">
                                {origins.map(origin => (
                                    <li key={origin} className="flex items-center justify-between gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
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
                                className="min-h-[46px] px-4 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 disabled:opacity-50"
                            >
                                {t('embed.add', 'Add')}
                            </button>
                        </div>
                    </div>
                </details>
            </div>
        </details>
    );
}
