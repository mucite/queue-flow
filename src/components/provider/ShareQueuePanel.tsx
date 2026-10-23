import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Link2, Monitor, QrCode } from 'lucide-react';
import { copyText } from '../../utils/clipboard';

interface ShareService {
    _id: string;
    name: string;
    branch?: string;
    publicSlug?: string;
    status?: string;
}

/*
 * Everything a clinic shares, in one place: the TV screen, the reception
 * poster and the booking links. It used to be repeated on every service card, so a
 * clinic with three services had three of each and no obvious way to show
 * them together.
 *
 * Only approved services can be shared; the rest are not bookable yet.
 */
export default function ShareQueuePanel({ services }: { services: ShareService[] }) {
    const { t } = useTranslation();
    const shareable = services.filter(sv => sv.status === 'ACTIVE' && sv.publicSlug);
    // Everything shown together by default; unticking narrows it
    const [excluded, setExcluded] = useState<string[]>([]);
    const chosen = shareable.filter(sv => !excluded.includes(sv._id));
    const [open, setOpen] = useState<'TV' | 'POSTER' | 'LINKS' | null>(null);
    const [copied, setCopied] = useState('');

    if (shareable.length === 0) {
        return (
            <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-xs text-sm text-gray-500">
                {t('share.noneApproved', 'Once a service is approved you can show its queue on a TV, print a QR poster for reception and share a booking link here.')}
            </div>
        );
    }

    const origin = window.location.origin;
    const slugPath = chosen.map(sv => sv.publicSlug).join(',');
    const tvLink = `${origin}/display/${slugPath}`;
    const kioskLink = `${tvLink}?kiosk=1`;
    const label = (sv: ShareService) => (sv.branch ? `${sv.name} · ${sv.branch}` : sv.name);

    const copy = async (key: string, text: string) => {
        // On failure the link is still on screen to copy by hand
        if (!(await copyText(text))) return;
        setCopied(key);
        window.setTimeout(() => setCopied(c => (c === key ? '' : c)), 2000);
    };
    const copyButton = (key: string, text: string, labelText: string) => (
        <button
            type="button"
            onClick={() => copy(key, text)}
            className={`shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                copied === key ? 'bg-green-600 border-green-600 text-white' : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
        >
            {copied === key && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
            {copied === key ? t('embed.copied', 'Copied') : labelText}
        </button>
    );

    const sections = [
        { key: 'TV' as const, icon: Monitor, title: t('share.tvTitle', 'TV screen at your place'), hint: t('share.tvHint', 'Shows who is being called, for a TV or tablet in your waiting area.') },
        { key: 'POSTER' as const, icon: QrCode, title: t('share.posterTitle', 'QR poster for reception'), hint: t('share.posterHint', 'Patients scan it to book or follow their turn. Print on A4.') },
        { key: 'LINKS' as const, icon: Link2, title: t('share.linksTitle', 'Booking links'), hint: t('share.linksHint', 'For Facebook, Instagram, Telegram, WhatsApp or a flyer.') },
    ];

    return (
        <section className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
            <div>
                <h3 className="text-lg font-bold text-gray-900">{t('share.title', 'Share your queue')}</h3>
                {shareable.length > 1 && (
                    <p className="text-sm text-gray-500 mt-0.5">
                        {t('share.chooseHint', 'Your TV screen shows the services ticked here.')}
                    </p>
                )}
            </div>

            {shareable.length > 1 && (
                <div className="flex flex-wrap gap-2">
                    {shareable.map(sv => {
                        const on = !excluded.includes(sv._id);
                        return (
                            <button
                                key={sv._id}
                                type="button"
                                aria-pressed={on}
                                // At least one stays chosen
                                onClick={() => setExcluded(ex => on ? (chosen.length > 1 ? [...ex, sv._id] : ex) : ex.filter(id => id !== sv._id))}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold border transition ${
                                    on ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-gray-200 text-gray-600 hover:border-blue-300'
                                }`}
                            >
                                {on && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                                {label(sv)}
                            </button>
                        );
                    })}
                </div>
            )}

            <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl">
                {sections.map(sec => (
                    <div key={sec.key}>
                        <button
                            type="button"
                            onClick={() => setOpen(o => (o === sec.key ? null : sec.key))}
                            aria-expanded={open === sec.key}
                            className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50"
                        >
                            <sec.icon className="w-5 h-5 text-gray-500 shrink-0" aria-hidden="true" />
                            <span className="min-w-0 flex-1">
                                <span className="block text-sm font-bold text-gray-900">{sec.title}</span>
                                <span className="block text-xs text-gray-500">{sec.hint}</span>
                            </span>
                            <span className="text-gray-400 text-lg leading-none" aria-hidden="true">{open === sec.key ? '−' : '+'}</span>
                        </button>

                        {open === sec.key && sec.key === 'TV' && (
                            <div className="px-4 pb-4 space-y-3">
                                <div className="flex gap-2">
                                    <code className="flex-1 min-w-0 truncate bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-800">{tvLink}</code>
                                    {copyButton('tv', tvLink, t('embed.copyLink', 'Copy link'))}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                                    <a href={tvLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-600 hover:text-blue-800">
                                        {t('share.openScreen', 'Open the screen')}
                                    </a>
                                    <button type="button" onClick={() => copy('kiosk', kioskLink)} className="font-semibold text-blue-600 hover:text-blue-800">
                                        {copied === 'kiosk' ? t('embed.copied', 'Copied') : t('share.copyKiosk', 'Copy full-screen (kiosk) link')}
                                    </button>
                                </div>
                                <p className="text-xs text-gray-500">{t('share.tvHow', 'Open the link on the TV or tablet browser and leave it running; it updates by itself.')}</p>
                            </div>
                        )}

                        {open === sec.key && sec.key === 'POSTER' && (
                            <ul className="px-4 pb-4 space-y-2">
                                {shareable.map(sv => (
                                    <li key={sv._id} className="flex items-center gap-2">
                                        <div className="min-w-0 flex-1 text-sm font-semibold text-gray-900 truncate">{label(sv)}</div>
                                        <a
                                            href={`/poster/${sv.publicSlug}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="shrink-0 inline-flex items-center px-3 py-2 rounded-lg text-xs font-semibold border bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                                        >
                                            {t('share.openPoster', 'Open poster to print')}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        )}

                        {open === sec.key && sec.key === 'LINKS' && (
                            <ul className="px-4 pb-4 space-y-2">
                                {shareable.map(sv => {
                                    const link = `${origin}/p/${sv.publicSlug}`;
                                    return (
                                        <li key={sv._id} className="flex items-center gap-2">
                                            <div className="min-w-0 flex-1">
                                                <div className="text-sm font-semibold text-gray-900 truncate">{label(sv)}</div>
                                                <div className="text-xs text-gray-500 truncate">{link}</div>
                                            </div>
                                            {copyButton(`link-${sv._id}`, link, t('embed.copyLink', 'Copy link'))}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>
                ))}
            </div>
        </section>
    );
}
