import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Download, Globe, Link2, Monitor, Printer } from 'lucide-react';
import axiosInstance from '../../api/axios';
import EmbedWidgetPanel from './EmbedWidgetPanel';
import { copyText } from '../../utils/clipboard';
import { buildKioskLauncher } from '../../utils/kiosk/launcher';

interface ShareService {
    _id: string;
    name: string;
    branch?: string;
    publicSlug?: string;
    status?: string;
    embedAllowedOrigins?: string[];
}

/*
 * Everything a business shares, in one place: the TV screen, the website box
 * and the booking links. It used to be repeated on every service card, so a
 * salon with three services had three of each and no obvious way to show
 * them together.
 *
 * Only approved services can be shared; the rest are not bookable yet.
 */
export default function ShareQueuePanel({
    services,
    onOriginsSaved,
}: {
    services: ShareService[];
    onOriginsSaved: (serviceId: string, origins: string[]) => void;
}) {
    const { t } = useTranslation();
    const shareable = services.filter(sv => sv.status === 'ACTIVE' && sv.publicSlug);
    // Everything shown together by default; unticking narrows it
    const [excluded, setExcluded] = useState<string[]>([]);
    const chosen = shareable.filter(sv => !excluded.includes(sv._id));
    const [open, setOpen] = useState<'TV' | 'TICKETS' | 'WEB' | 'LINKS' | null>(null);
    const [kioskToken, setKioskToken] = useState('');
    const [kioskError, setKioskError] = useState(false);
    const [copied, setCopied] = useState('');
    // Remembered on this browser so the next download has it already
    const [kioskPrinter, setKioskPrinter] = useState(() => localStorage.getItem('kioskPrinter') ?? '');

    if (shareable.length === 0) {
        return (
            <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-xs text-sm text-gray-500">
                {t('share.noneApproved', 'Once a service is approved you can show its queue on a TV, add it to your website and share a booking link here.')}
            </div>
        );
    }

    const origin = window.location.origin;
    const slugPath = chosen.map(sv => sv.publicSlug).join(',');
    const tvLink = `${origin}/display/${slugPath}`;
    const kioskLink = `${tvLink}?kiosk=1`;
    // One ticket machine per business: it lists every service, so the TV
    // choice above doesn't apply. The link's secret is made on first open.
    const ticketLink = kioskToken ? `${origin}/ticket/${kioskToken}` : '';
    const loadKiosk = async () => {
        if (kioskToken) return;
        try {
            const res = await axiosInstance.get('/providers/me/ticket-kiosk');
            setKioskToken(res.data.token);
            setKioskError(false);
        } catch {
            setKioskError(true);
        }
    };
    const rotateKiosk = async () => {
        if (!window.confirm(t('share.ticketsRotateConfirm', 'Make a new link? The kiosk on the old link stops printing until you open the new one on it.'))) return;
        try {
            const res = await axiosInstance.post('/providers/me/ticket-kiosk/rotate');
            setKioskToken(res.data.token);
        } catch {
            setKioskError(true);
        }
    };
    const downloadLauncher = () => {
        localStorage.setItem('kioskPrinter', kioskPrinter.trim());
        const bat = buildKioskLauncher({ url: ticketLink, origin, printer: kioskPrinter });
        const url = URL.createObjectURL(new Blob([bat], { type: 'application/octet-stream' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'teraye-kiosk.bat';
        a.click();
        URL.revokeObjectURL(url);
    };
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
        { key: 'TICKETS' as const, icon: Printer, title: t('share.ticketsTitle', 'Ticket kiosk at the door'), hint: t('share.ticketsHint', 'Walk-in customers take a printed number for today, until the day is full.') },
        { key: 'WEB' as const, icon: Globe, title: t('share.webTitle', 'Box on your website'), hint: t('share.webHint', 'Live queue and a Book button on your own site.') },
        { key: 'LINKS' as const, icon: Link2, title: t('share.linksTitle', 'Booking links'), hint: t('share.linksHint', 'For Facebook, Instagram, Telegram, WhatsApp or a flyer.') },
    ];

    return (
        <section className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
            <div>
                <h3 className="text-lg font-bold text-gray-900">{t('share.title', 'Share your queue')}</h3>
                {shareable.length > 1 && (
                    <p className="text-sm text-gray-500 mt-0.5">
                        {t('share.chooseHint', 'Your TV screen and website box show the services ticked here.')}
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
                            onClick={() => {
                                if (sec.key === 'TICKETS' && open !== 'TICKETS') void loadKiosk();
                                setOpen(o => (o === sec.key ? null : sec.key));
                            }}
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

                        {open === sec.key && sec.key === 'TICKETS' && (
                            <div className="px-4 pb-4 space-y-3">
                                {kioskError && <p className="text-sm text-red-600">{t('share.ticketsError', 'Could not load the kiosk link. Try again.')}</p>}
                                {ticketLink && (
                                    <>
                                        <div className="flex gap-2">
                                            <code className="flex-1 min-w-0 truncate bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-800">{ticketLink}</code>
                                            {copyButton('tickets', ticketLink, t('embed.copyLink', 'Copy link'))}
                                        </div>
                                        <label className="block text-sm">
                                            <span className="block font-semibold text-gray-800">{t('share.ticketsPrinter', 'Receipt printer')}</span>
                                            <input
                                                type="text"
                                                value={kioskPrinter}
                                                onChange={e => setKioskPrinter(e.target.value)}
                                                placeholder={t('share.ticketsPrinterPlaceholder', 'IP like 192.168.1.50, or the USB printer\'s Windows name')}
                                                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                            />
                                            <span className="block text-xs text-gray-500 mt-1">{t('share.ticketsPrinterHint', 'Ethernet printer: its IP address. USB printer: its name in Windows Printers, or leave empty if it is the default printer.')}</span>
                                        </label>
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                                            <button type="button" onClick={downloadLauncher} className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-800">
                                                <Download className="w-4 h-4" aria-hidden="true" />
                                                {t('share.ticketsLauncher', 'Download kiosk launcher (Windows)')}
                                            </button>
                                            <a href={ticketLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-600 hover:text-blue-800">
                                                {t('share.ticketsOpen', 'Open the kiosk')}
                                            </a>
                                            <button type="button" onClick={() => void rotateKiosk()} className="font-semibold text-red-600 hover:text-red-800">
                                                {t('share.ticketsRotate', 'Make a new link')}
                                            </button>
                                        </div>
                                    </>
                                )}
                                <ul className="text-xs text-gray-500 list-disc pl-4 space-y-1">
                                    <li>{t('share.ticketsHowPrinter', 'Use a Windows PC with Chrome and an 80 mm Ethernet or USB receipt printer with a cutter.')}</li>
                                    <li>{t('share.ticketsHowSilent', 'On the kiosk PC, run the downloaded launcher: it opens this link full screen in Chrome (--kiosk --kiosk-printing), and the printer prints and cuts each ticket with no dialog. To start it with the PC, put a shortcut to it in shell:startup.')}</li>
                                    <li>{t('share.ticketsHowCut', 'If Chrome asks to allow access to devices on your network the first time, allow it: that is how the ticket reaches the printer.')}</li>
                                    <li>{t('share.ticketsHowQuota', 'A ticket takes a free time today, shared with online bookings. When no time is left before closing, or the daily ticket limit set on the service is reached, the kiosk prints nothing and says so.')}</li>
                                    <li>{t('share.ticketsHowSecret', 'Anyone with this link can print tickets: keep it on the kiosk only. Make a new link if it leaks.')}</li>
                                </ul>
                            </div>
                        )}

                        {open === sec.key && sec.key === 'WEB' && (
                            <div className="px-4 pb-4">
                                <EmbedWidgetPanel
                                    // Remount when the choice changes so the preview and code follow it
                                    key={slugPath}
                                    slugs={chosen.map(sv => sv.publicSlug as string)}
                                    limitTo={chosen.length === 1 ? {
                                        serviceId: chosen[0]._id,
                                        allowedOrigins: chosen[0].embedAllowedOrigins ?? [],
                                        onSaved: origins => onOriginsSaved(chosen[0]._id, origins),
                                    } : undefined}
                                />
                            </div>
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
