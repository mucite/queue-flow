import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import { standardToEthiopianTime, formatEthiopianTimeWithPeriod, formatEthiopianDateOnly } from '../../utils/ethiopian';
import { formatTicket } from '../../utils/ticket';
import { canvasToEscPos, drawReceipt, hasPrintBridge, sendToPrinter, type ReceiptLine } from '../../utils/escpos';

/*
 * The ticket machine at the door. Someone taps their service and gets a
 * printed number with roughly when it will be called; no name, no phone, no
 * SMS. They wait and watch the TV. When the day is full nothing is printed
 * and the screen says so, so nobody waits for a number that won't be served.
 *
 * Printing: the kiosk launcher (Share > Ticket kiosk) opens this page in
 * Chrome with --kiosk --kiosk-printing and starts a print helper on the PC.
 * The ticket goes through the helper to the Ethernet or USB receipt printer
 * as ESC/POS, and the printer cuts it. If the helper isn't running, the page
 * below prints through the default printer with no dialog; it's sized to the
 * ticket, so a driver with "cut at end of page" on still cuts right under it.
 */

type Refusal = 'KIOSK_DISABLED' | 'UNAVAILABLE' | 'CLOSED_TODAY' | 'DAY_FULL' | 'QUOTA_REACHED' | 'COME_BACK_LATER';

interface KioskService {
    _id: string;
    name: string;
    branch?: string;
    available: boolean;
    reason?: Refusal;
    // With COME_BACK_LATER: when numbers start again (HH:MM)
    retryAt?: string;
    nextTime?: string;
    waiting?: number;
}

interface Ticket {
    queueNumber: number;
    time: string;
    ahead: number;
    service: { name: string; branch?: string };
    businessName?: string;
    issuedAt: string;
}

type Screen =
    | { kind: 'HOME' }
    | { kind: 'TICKET'; ticket: Ticket }
    | { kind: 'REFUSED'; reason: Refusal | 'BUSY' | 'ERROR'; serviceName?: string; retryAt?: string };

const REFRESH_MS = 30_000;
const TICKET_SCREEN_MS = 12_000;
const MESSAGE_SCREEN_MS = 8_000;
// Blank paper under the last line, so the cutter never slices through text
const CUT_FEED_MM = 4;
const PX_TO_MM = 25.4 / 96;

const timeLabel = (hhmm: string, lang: 'am' | 'en') => {
    const [h, m] = hhmm.split(':').map(Number);
    const eth = standardToEthiopianTime(h, m);
    return formatEthiopianTimeWithPeriod(eth.hour, eth.minute, eth.period, lang);
};

export default function TicketKiosk() {
    const { token = '' } = useParams();
    const { i18n } = useTranslation();
    // Amharic first, for everyone who walks up. Kept apart from the site's
    // saved language, and back to Amharic after each customer.
    const [lang, setLang] = useState<'am' | 'en'>('am');
    const t = i18n.getFixedT(lang);
    const [businessName, setBusinessName] = useState('');
    const [services, setServices] = useState<KioskService[] | null>(null);
    const [invalid, setInvalid] = useState(false);
    const [offline, setOffline] = useState(false);
    const [busy, setBusy] = useState<string | null>(null);
    const [screen, setScreen] = useState<Screen>({ kind: 'HOME' });
    const backTimer = useRef<number | undefined>(undefined);
    const printRef = useRef<HTMLDivElement>(null);
    const [pageMm, setPageMm] = useState(120);

    const load = useCallback(async () => {
        try {
            const res = await axiosInstance.get(`/kiosk/${encodeURIComponent(token)}`, { silent: true });
            setBusinessName(res.data.businessName ?? '');
            setServices(res.data.services ?? []);
            setInvalid(false);
            setOffline(false);
        } catch (err) {
            if (axios.isAxiosError(err) && err.response?.status === 404) setInvalid(true);
            else setOffline(true);
        }
    }, [token]);

    useEffect(() => {
        const first = window.setTimeout(() => void load(), 0);
        const id = window.setInterval(() => void load(), REFRESH_MS);
        return () => { window.clearTimeout(first); window.clearInterval(id); };
    }, [load]);

    // Keep the screen on all day
    useEffect(() => {
        let lock: { release: () => Promise<void> } | null = null;
        const acquire = async () => {
            try {
                const nav = navigator as Navigator & { wakeLock?: { request: (k: 'screen') => Promise<{ release: () => Promise<void> }> } };
                lock = (await nav.wakeLock?.request('screen')) ?? null;
            } catch { /* not supported or not allowed: the screen may dim */ }
        };
        void acquire();
        const onVisible = () => { if (document.visibilityState === 'visible') void acquire(); };
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            document.removeEventListener('visibilitychange', onVisible);
            void lock?.release().catch(() => undefined);
        };
    }, []);

    const goHome = useCallback(() => {
        window.clearTimeout(backTimer.current);
        setScreen({ kind: 'HOME' });
        setLang('am');
    }, []);

    const backHome = useCallback((afterMs: number) => {
        window.clearTimeout(backTimer.current);
        backTimer.current = window.setTimeout(goHome, afterMs);
    }, [goHome]);
    useEffect(() => () => window.clearTimeout(backTimer.current), []);

    // Measure the paper ticket so the printed page ends exactly where it does
    const printedTicket = screen.kind === 'TICKET' ? screen.ticket : null;
    useLayoutEffect(() => {
        const el = printRef.current;
        if (el) setPageMm(Math.ceil(el.getBoundingClientRect().height * PX_TO_MM) + CUT_FEED_MM);
    }, [printedTicket, businessName]);

    const amT = i18n.getFixedT('am');
    const enT = i18n.getFixedT('en');

    const issuedLabel = (tk: Ticket) =>
        `${formatEthiopianDateOnly(tk.issuedAt, 'am')} · ${timeLabel(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Addis_Ababa', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(tk.issuedAt)), 'am')}`;
    const aheadLabel = (tk: Ticket, tr: typeof t) => (tk.ahead > 0 ? tr('kiosk.ahead', { count: tk.ahead }) : tr('kiosk.noneAhead'));

    // Same content as the paper fallback below, drawn for the printer
    const receiptLines = (tk: Ticket): ReceiptLine[] => [
        { text: tk.businessName || businessName, size: 32, bold: true },
        { text: tk.service.name, size: 28 },
        { text: `${amT('kiosk.yourNumber')} / ${enT('kiosk.yourNumber')}`, size: 24, gapBefore: 10 },
        { text: formatTicket(tk.queueNumber), size: 170, bold: true },
        { text: amT('kiosk.calledAround', { time: timeLabel(tk.time, 'am') }), size: 28, bold: true, gapBefore: 6 },
        { text: enT('kiosk.calledAround', { time: timeLabel(tk.time, 'en') }), size: 26 },
        { text: `${aheadLabel(tk, amT)} / ${aheadLabel(tk, enT)}`, size: 24, gapBefore: 8 },
        { text: amT('kiosk.paperNote'), size: 22, gapBefore: 12 },
        { text: enT('kiosk.paperNote'), size: 22 },
        { text: issuedLabel(tk), size: 20, gapBefore: 10 },
    ];

    const printTicket = async (tk: Ticket) => {
        if (await hasPrintBridge()) {
            try {
                await sendToPrinter(canvasToEscPos(await drawReceipt(receiptLines(tk))));
                return;
            } catch { /* printer off or out of paper: fall back to the browser */ }
        }
        // Let the ticket render before the print snapshot is taken
        window.setTimeout(() => window.print(), 300);
    };

    const take = async (sv: KioskService) => {
        if (busy) return;
        if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined);
        setBusy(sv._id);
        try {
            const res = await axiosInstance.post(`/kiosk/${encodeURIComponent(token)}/tickets`, { serviceId: sv._id }, { silent: true });
            setScreen({ kind: 'TICKET', ticket: res.data });
            void printTicket(res.data);
            backHome(TICKET_SCREEN_MS);
        } catch (err) {
            const status = axios.isAxiosError(err) ? err.response?.status : undefined;
            const data = axios.isAxiosError<{ error?: string; retryAt?: string }>(err) ? err.response?.data : undefined;
            const code = status === 429 ? 'BUSY' : data?.error;
            const known: (Refusal | 'BUSY')[] = ['KIOSK_DISABLED', 'UNAVAILABLE', 'CLOSED_TODAY', 'DAY_FULL', 'QUOTA_REACHED', 'COME_BACK_LATER', 'BUSY'];
            setScreen({ kind: 'REFUSED', reason: known.includes(code as Refusal) ? (code as Refusal | 'BUSY') : 'ERROR', serviceName: sv.name, retryAt: data?.retryAt });
            backHome(MESSAGE_SCREEN_MS);
        } finally {
            setBusy(null);
            void load();
        }
    };

    const refusalText = (reason: Refusal | 'BUSY' | 'ERROR', retryAt?: string) => {
        switch (reason) {
            case 'COME_BACK_LATER':
                return retryAt ? t('kiosk.comeBackAt', { time: timeLabel(retryAt, lang) }) : t('kiosk.comeBackLater');
            case 'BUSY':
                return t('kiosk.busy');
            case 'DAY_FULL':
            case 'QUOTA_REACHED':
                return t('kiosk.full');
            case 'CLOSED_TODAY':
                return t('kiosk.closedToday');
            case 'KIOSK_DISABLED':
                return t('kiosk.askReception');
            case 'UNAVAILABLE':
                return t('kiosk.unavailable');
            default:
                return t('kiosk.error');
        }
    };

    const langSwitch = (
        <div className="flex gap-2">
            {(['am', 'en'] as const).map(l => (
                <button
                    key={l}
                    type="button"
                    onClick={() => setLang(l)}
                    className={`px-4 py-2 rounded-xl text-lg font-bold border-2 ${lang === l ? 'bg-white text-slate-900 border-white' : 'border-white/30 text-white'}`}
                >
                    {l === 'am' ? 'አማርኛ' : 'English'}
                </button>
            ))}
        </div>
    );

    let body;
    if (invalid) {
        body = <Message title={t('kiosk.invalidTitle')} text={t('kiosk.invalidText')} />;
    } else if (services === null) {
        body = <Message title={offline ? t('kiosk.offline') : t('common.loading', 'Loading…')} />;
    } else if (screen.kind === 'TICKET') {
        const tk = screen.ticket;
        body = (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-6 px-6">
                <div className="text-2xl text-slate-300">{tk.service.name}</div>
                <div className="text-2xl font-semibold">{t('kiosk.yourNumber')}</div>
                <div className="font-black tabular-nums tracking-tighter leading-none text-[clamp(120px,28vw,280px)]">{formatTicket(tk.queueNumber)}</div>
                <div className="text-3xl font-bold">{t('kiosk.calledAround', { time: timeLabel(tk.time, lang) })}</div>
                <div className="text-xl text-slate-300">
                    {tk.ahead > 0 ? t('kiosk.ahead', { count: tk.ahead }) : t('kiosk.noneAhead')}
                </div>
                <div className="text-xl text-emerald-300 max-w-2xl">{t('kiosk.takeTicket')}</div>
                <button type="button" onClick={goHome} className="mt-4 px-10 py-4 rounded-2xl bg-white/10 text-2xl font-bold">
                    {t('kiosk.done')}
                </button>
            </div>
        );
    } else if (screen.kind === 'REFUSED') {
        body = (
            <Message
                title={screen.serviceName}
                text={refusalText(screen.reason, screen.retryAt)}
                action={<button type="button" onClick={goHome} className="mt-6 px-10 py-4 rounded-2xl bg-white/10 text-2xl font-bold">{t('kiosk.back')}</button>}
            />
        );
    } else if (services.length === 0 || services.every(sv => !sv.available)) {
        const reasons = services.map(sv => sv.reason);
        const text = services.length > 0 && reasons.every(r => r === 'CLOSED_TODAY')
            ? t('kiosk.closedToday')
            : services.length > 0 && reasons.every(r => r === 'DAY_FULL' || r === 'QUOTA_REACHED')
                ? t('kiosk.full')
                : services.length > 0 && reasons.every(r => r === 'COME_BACK_LATER')
                    // The soonest any service hands out numbers again
                    ? refusalText('COME_BACK_LATER', services.map(sv => sv.retryAt ?? '').filter(Boolean).sort()[0])
                    : t('kiosk.askReception');
        body = <Message title={t('kiosk.noTickets')} text={text} />;
    } else {
        body = (
            <div className="flex-1 flex flex-col gap-6 px-6 pb-8">
                <h1 className="text-center text-4xl sm:text-5xl font-black">{t('kiosk.chooseService')}</h1>
                <div className="grid gap-4 sm:grid-cols-2 max-w-5xl w-full mx-auto">
                    {services.map(sv => (
                        <button
                            key={sv._id}
                            type="button"
                            disabled={!sv.available || !!busy}
                            onClick={() => void take(sv)}
                            className="min-h-[140px] rounded-3xl p-6 text-left bg-emerald-500 text-slate-950 active:scale-[0.98] transition disabled:bg-white/10 disabled:text-slate-400"
                        >
                            <div className="text-3xl font-black wrap-break-word">{sv.name}</div>
                            {sv.branch && <div className="text-lg font-semibold opacity-80">{sv.branch}</div>}
                            <div className="mt-2 text-xl font-semibold">
                                {busy === sv._id
                                    ? t('kiosk.printing')
                                    : sv.available && sv.nextTime
                                        ? t('kiosk.nextAround', { time: timeLabel(sv.nextTime, lang), count: sv.waiting ?? 0 })
                                        : refusalText(sv.reason ?? 'UNAVAILABLE', sv.retryAt)}
                            </div>
                        </button>
                    ))}
                </div>
                {offline && <p className="text-center text-amber-300 text-lg">{t('kiosk.offline')}</p>}
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-900 text-white flex flex-col select-none">
            <style>{`
                .kiosk-print { width: 72mm; padding: 4mm; color: #000; background: #fff; }
                @media screen { .kiosk-print { position: fixed; left: -10000px; top: 0; } }
                @media print {
                    @page { size: 80mm ${pageMm}mm; margin: 0; }
                    html, body { margin: 0 !important; padding: 0 !important; height: auto !important; min-height: 0 !important; background: #fff !important; }
                    body > *:not(.kiosk-print) { display: none !important; }
                    .kiosk-print { position: static; break-inside: avoid; }
                }
            `}</style>

            <header className="flex items-center justify-between gap-4 px-6 py-5">
                <div className="text-2xl font-bold truncate">{businessName}</div>
                {langSwitch}
            </header>

            {body}

            {/* What goes on paper: both languages, so it reads for anyone.
                Rendered straight into <body> so printing can hide everything else
                and the page is only as tall as the ticket. */}
            {screen.kind === 'TICKET' && createPortal(
                <div ref={printRef} className="kiosk-print" aria-hidden="true" style={{ fontFamily: 'sans-serif', textAlign: 'center' }}>
                    <div style={{ fontSize: 16, fontWeight: 700 }}>{screen.ticket.businessName || businessName}</div>
                    <div style={{ fontSize: 14 }}>{screen.ticket.service.name}</div>
                    <div style={{ fontSize: 12, marginTop: 6 }}>{amT('kiosk.yourNumber')} / {enT('kiosk.yourNumber')}</div>
                    <div style={{ fontSize: 72, fontWeight: 900, lineHeight: 1 }}>{formatTicket(screen.ticket.queueNumber)}</div>
                    <div style={{ fontSize: 14, fontWeight: 700, marginTop: 6 }}>{amT('kiosk.calledAround', { time: timeLabel(screen.ticket.time, 'am') })}</div>
                    <div style={{ fontSize: 13 }}>{enT('kiosk.calledAround', { time: timeLabel(screen.ticket.time, 'en') })}</div>
                    <div style={{ fontSize: 12, marginTop: 6 }}>{aheadLabel(screen.ticket, amT)} / {aheadLabel(screen.ticket, enT)}</div>
                    <div style={{ fontSize: 11, marginTop: 8 }}>{amT('kiosk.paperNote')}</div>
                    <div style={{ fontSize: 11 }}>{enT('kiosk.paperNote')}</div>
                    <div style={{ fontSize: 10, marginTop: 6 }}>{issuedLabel(screen.ticket)}</div>
                </div>,
                document.body,
            )}
        </div>
    );
}

function Message({ title, text, action }: { title?: string; text?: string; action?: React.ReactNode }) {
    return (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 px-6">
            {title && <div className="text-4xl font-black">{title}</div>}
            {text && <div className="text-2xl text-slate-200 max-w-3xl">{text}</div>}
            {action}
        </div>
    );
}
