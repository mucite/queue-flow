import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QueueCache, type QueuePayload, type QueuePerson } from '../../utils/queueCache';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { gregorianToEthiopian, getEthiopianMonthName, standardToEthiopianTime } from '../../utils/ethiopian';
import { Maximize, Minimize, Volume2 } from 'lucide-react';
import { formatTicket } from '../../utils/ticket';
import { callPoint } from '../../data/categories';

/*
 * The public TV screen in a waiting room.
 *
 * Laid out once on a fixed 1920×1080 canvas (1080×1920 on a portrait panel) and
 * scaled to fit, so a 32" Android TV reporting 960×540, a 1366×768 panel and a
 * 43" 4K set all show exactly the same picture. Sizes below are canvas pixels.
 *
 * One table: each called number and where to go, newest call on top. A
 * number leaves the table once it is served. One that has been called a
 * while and still sits on the board turns red, with a soft reminder chime.
 *
 * Amharic leads every label, English sits under it smaller. Works for a
 * business with numbered counters and for one that just calls numbers in
 * order ("please come forward"). Counters are named the sector's way: a
 * clinic sends you to room 3, a salon to chair 3, a bank to window 3.
 */

const LANDSCAPE = { width: 1920, height: 1080 };
const PORTRAIT = { width: 1080, height: 1920 };
const SAFE_X = 64;           // side margin, clear of TV overscan
const HEADER_H = 136;
const TABLE_HEAD_H = 72;
const ROW_H = 120;
const ROW_GAP = 14;
const MAX_ROWS = { landscape: 5, portrait: 11 }; // what fits the panel, with room for "+N more"

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const FETCH_TIMEOUT_MS = 5000;
const POLL_MS = 30_000;      // safety net only; SSE is the real-time path
const RECONNECT_MS = 5000;
const MAX_RECONNECTS = 10;
const NO_SHOW_MS = 90_000;         // called this long and still up: turn red
const REMIND_EVERY_MS = 60_000;   // at most one reminder chime a minute
const MAX_REMINDERS = 2;          // per number, so a slow service doesn't nag

const EMPTY_QUEUE: QueuePayload = { serving: [], waiting: [] };
const isKiosk = new URLSearchParams(window.location.search).get('kiosk') === '1';

/** Canvas size for the current orientation and the scale that fits it to the window. */
function useStage() {
    const measure = () => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const canvas = w < h ? PORTRAIT : LANDSCAPE;
        const scale = Math.min(w / canvas.width, h / canvas.height);
        // Whole-pixel offsets: a fractional one blurs every glyph on TV GPUs
        const left = Math.round((w - canvas.width * scale) / 2);
        const top = Math.round((h - canvas.height * scale) / 2);
        return { ...canvas, scale, left, top };
    };
    const [stage, setStage] = useState(measure);
    useEffect(() => {
        const onResize = () => setStage(measure());
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);
    return stage;
}

/** Ethiopian time (day starts at 6) and Ethiopian calendar date, in Addis. */
function addisClock(now: number) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Addis_Ababa',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(new Date(now));
    const part = (type: string) => parseInt(parts.find(p => p.type === type)?.value || '0', 10);
    const eth = gregorianToEthiopian(new Date(part('year'), part('month') - 1, part('day')));
    const time = standardToEthiopianTime(part('hour') % 24, part('minute'));
    return {
        time: `${time.formatted} ${time.period === 'day' ? 'ከቀኑ' : 'ከሌሊቱ'}`,
        date: `${getEthiopianMonthName(eth.month, 'am')} ${eth.day}, ${eth.year}`,
    };
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * A soft bell, synthesized so there is no loud recording to tame: sine
 * notes, quick fade in, long fade out, well under full volume.
 */
function chime(ctx: AudioContext, notes: number[], volume: number) {
    const start = ctx.currentTime + 0.05;
    notes.forEach((freq, i) => {
        const at = start + i * 0.4;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(volume, at + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.6);
        osc.connect(gain).connect(ctx.destination);
        osc.start(at);
        osc.stop(at + 1.7);
    });
}
const CALL_CHIME = [659.25, 523.25];  // E5 → C5, "ding-dong"
const REMIND_CHIME = [523.25];        // one lower note

/** Amharic line with its English under it. */
function Label({ am, en, amSize, enSize, className = '' }: { am: ReactNode; en: ReactNode; amSize: number; enSize: number; className?: string }) {
    return (
        <div className={className}>
            <div className="font-black" style={{ fontSize: amSize, lineHeight: 1.2 }}>{am}</div>
            <div className="font-semibold text-slate-300" style={{ fontSize: enSize, lineHeight: 1.2 }}>{en}</div>
        </div>
    );
}

export default function QueueDisplay() {
    const { t } = useTranslation();
    const { serviceId: slug } = useParams<{ serviceId: string }>();
    const { isOnline } = useNetworkStatus();
    const stage = useStage();

    const [queue, setQueue] = useState<QueuePayload>(EMPTY_QUEUE);
    // When each number now being served was first seen as called. Orders the
    // table (newest on top) and tells when a number has gone unanswered.
    const [calledAt, setCalledAt] = useState<Map<string, number>>(new Map());
    const [error, setError] = useState('');
    const [now, setNow] = useState(Date.now);
    const [isFullScreen, setIsFullScreen] = useState(false);
    const [soundOn, setSoundOn] = useState(false);

    const prevQueueRef = useRef<QueuePayload | null>(null);
    const signatureRef = useRef('');
    const audioRef = useRef<AudioContext | null>(null);
    const remindersRef = useRef(new Map<string, number>());
    const lastReminderRef = useRef(0);
    const tRef = useRef(t);
    const isOnlineRef = useRef(isOnline);
    useEffect(() => { tRef.current = t; }, [t]);
    useEffect(() => { isOnlineRef.current = isOnline; }, [isOnline]);

    const play = useCallback((notes: number[], volume: number) => {
        const ctx = audioRef.current;
        if (!isKiosk || !ctx) return;
        void ctx.resume().then(() => chime(ctx, notes, volume)).catch(() => {});
    }, []);

    // Take in a new snapshot and chime once if anything was just called,
    // however many. The first snapshot is only a baseline, or the screen
    // would ring for everything already up when the page opens.
    const applyQueue = useCallback((next: QueuePayload) => {
        const signature = JSON.stringify(next);
        if (signature === signatureRef.current) return;
        signatureRef.current = signature;

        const prev = prevQueueRef.current;
        prevQueueRef.current = next;
        const stamp = Date.now();
        setQueue(next);
        setCalledAt(old => new Map(next.serving.map(p => [p._id, old.get(p._id) ?? stamp])));
        const reminders = remindersRef.current;
        reminders.forEach((_, id) => { if (!next.serving.some(p => p._id === id)) reminders.delete(id); });
        if (prev && next.serving.some(p => !prev.serving.some(q => q._id === p._id))) play(CALL_CHIME, 0.18);
    }, [play]);

    const loadQueue = useCallback(async () => {
        if (!slug) return;
        try {
            const res = await fetch(`${API_URL}/public/queue?slug=${encodeURIComponent(slug)}`, {
                signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            });
            if (!res.ok) throw new Error('Failed to load queue');
            const data = await res.json();
            const next: QueuePayload = {
                serving: Array.isArray(data.serving) ? data.serving : data.serving ? [data.serving] : [],
                waiting: data.waiting || [],
                services: data.services || [],
                business: data.business || '',
            };
            QueueCache.save(slug, next);
            setError('');
            applyQueue(next);
        } catch {
            const cached = QueueCache.load(slug);
            const message = tRef.current('queueDisplay.loadError');
            if (cached) {
                applyQueue(cached);
                const minutes = Math.round((QueueCache.getAge(slug) ?? 0) / 60_000);
                setError(`${message} (Cached ${minutes}m ago)`);
            } else {
                setError(message);
            }
        }
    }, [slug, applyQueue]);

    // Live updates over SSE, with a slow poll in case SSE dies silently
    useEffect(() => {
        if (!slug) return;
        let events: EventSource | null = null;
        let reconnects = 0;
        let reconnectTimer: number | undefined;
        let destroyed = false;

        const connect = () => {
            if (destroyed) return;
            events = new EventSource(`${API_URL}/public/queue/events?slug=${encodeURIComponent(slug)}`);
            events.addEventListener('open', () => { reconnects = 0; });
            events.addEventListener('queue-updated', () => { reconnects = 0; void loadQueue(); });
            events.addEventListener('error', () => {
                events?.close();
                events = null;
                if (!destroyed && reconnects < MAX_RECONNECTS) {
                    reconnects++;
                    reconnectTimer = window.setTimeout(connect, RECONNECT_MS);
                }
            });
        };

        // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch; state is only set after the request settles
        void loadQueue();
        connect();
        const poll = window.setInterval(() => { if (isOnlineRef.current) void loadQueue(); }, POLL_MS);
        return () => {
            // Without `destroyed` a pending reconnect would open an EventSource
            // this cleanup can no longer reach, leaking one per teardown.
            destroyed = true;
            window.clearTimeout(reconnectTimer);
            window.clearInterval(poll);
            events?.close();
        };
    }, [slug, loadQueue]);

    useEffect(() => {
        const tick = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(tick);
    }, []);

    useEffect(() => {
        const onChange = () => setIsFullScreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', onChange);
        return () => document.removeEventListener('fullscreenchange', onChange);
    }, []);

    // Browsers only allow sound after a user gesture, and forget it on every
    // page load, so the kiosk never reloads itself. A TV remote's OK button
    // arrives as a key press, not a click; both count. Kiosk also goes full
    // screen on it.
    useEffect(() => {
        const events = ['click', 'touchstart', 'keydown'] as const;
        const unlock = () => {
            try {
                audioRef.current ??= new AudioContext();
                void audioRef.current.resume().catch(() => {});
            } catch { /* no Web Audio: stay silent */ }
            setSoundOn(true);
            if (isKiosk && !document.fullscreenElement) {
                document.documentElement.requestFullscreen?.().catch(() => {});
            }
            events.forEach(e => window.removeEventListener(e, unlock));
        };
        events.forEach(e => window.addEventListener(e, unlock));
        return () => events.forEach(e => window.removeEventListener(e, unlock));
    }, []);

    // Kiosk: the wake lock keeps the TV from sleeping
    useEffect(() => {
        if (!isKiosk) return;
        let wakeLock: WakeLockSentinel | null = null;
        const requestWakeLock = () => {
            navigator.wakeLock?.request('screen').then(lock => { wakeLock = lock; }).catch(() => {});
        };
        const onVisible = () => { if (document.visibilityState === 'visible') requestWakeLock(); };
        requestWakeLock();
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            document.removeEventListener('visibilitychange', onVisible);
            wakeLock?.release().catch(() => {});
        };
    }, []);

    useEffect(() => () => { void audioRef.current?.close().catch(() => {}); }, []);

    const toggleFullScreen = () => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen();
    };

    // Newest call on top; each stays until staff finish with it
    const called = [...queue.serving].sort((a, b) => (calledAt.get(b._id) ?? 0) - (calledAt.get(a._id) ?? 0));
    const isOverdue = (p: QueuePerson) => now - (calledAt.get(p._id) ?? now) >= NO_SHOW_MS;
    const overdueKey = called.filter(isOverdue).map(p => p._id).join();

    // Nudge the room about numbers that haven't come up: one soft note, at
    // most once a minute, a couple of times per number.
    useEffect(() => {
        if (!overdueKey || now - lastReminderRef.current < REMIND_EVERY_MS) return;
        const reminders = remindersRef.current;
        const due = overdueKey.split(',').filter(id => (reminders.get(id) ?? 0) < MAX_REMINDERS);
        if (!due.length) return;
        due.forEach(id => reminders.set(id, (reminders.get(id) ?? 0) + 1));
        lastReminderRef.current = now;
        play(REMIND_CHIME, 0.12);
    }, [overdueKey, now, play]);

    const clock = addisClock(now);
    const services = queue.services ?? [];
    const multiService = services.length > 1;
    const serviceOf = (id?: string) => services.find(sv => sv._id === String(id));
    const pointFor = (p: QueuePerson) => callPoint(serviceOf(p.serviceId)?.category ?? services[0]?.category);
    const totalWaiting = queue.waiting.length;
    const portrait = stage.width < stage.height;
    const maxRows = portrait ? MAX_ROWS.portrait : MAX_ROWS.landscape;
    const rows = called.slice(0, maxRows);

    return (
        <div className="fixed inset-0 overflow-hidden bg-[#0b1220]">
            <div
                className="absolute bg-[#0b1220] text-white flex flex-col overflow-hidden"
                style={{
                    left: stage.left,
                    top: stage.top,
                    width: stage.width,
                    height: stage.height,
                    transform: `scale(${stage.scale})`,
                    transformOrigin: '0 0',
                    fontFeatureSettings: '"tnum"',
                    lineHeight: 1.25,
                }}
            >
                <header className="flex items-center justify-between gap-10 border-b-2 border-white/10 flex-shrink-0" style={{ height: HEADER_H, padding: `0 ${SAFE_X}px` }}>
                    <div className="min-w-0 font-black tracking-tight truncate" style={{ fontSize: 56, lineHeight: 1.15 }}>
                        {queue.business || 'Teraye'}
                    </div>
                    <div className="flex items-center gap-8 flex-shrink-0">
                        {/* The chime can't play until someone presses a key. Say so without covering the queue. */}
                        {isKiosk && !soundOn && (
                            <div className="flex items-center gap-3 bg-white/5 border-2 border-white/15 text-slate-200 rounded-full font-bold whitespace-nowrap" style={{ padding: '8px 24px', fontSize: 22, lineHeight: 1.25 }}>
                                <Volume2 className="w-7 h-7 flex-shrink-0 text-emerald-400" aria-hidden="true" />
                                <div>
                                    <div>ድምፅ ለማብራት OK ይጫኑ</div>
                                    <div className="text-slate-400" style={{ fontSize: 18 }}>Press OK to turn on sound</div>
                                </div>
                            </div>
                        )}
                        <div className="text-right whitespace-nowrap">
                            <div className="font-black tabular-nums text-emerald-400" style={{ fontSize: 56, lineHeight: 1.1 }}>{clock.time}</div>
                            <div className="text-slate-400 font-semibold" style={{ fontSize: 28 }}>{clock.date}</div>
                        </div>
                        {!isKiosk && (
                            <button
                                type="button"
                                onClick={toggleFullScreen}
                                aria-label={isFullScreen ? 'Exit full screen' : 'Full screen'}
                                className="rounded-2xl bg-white/5 hover:bg-white/10 p-4 text-slate-300"
                            >
                                {isFullScreen ? <Minimize className="w-8 h-8" aria-hidden="true" /> : <Maximize className="w-8 h-8" aria-hidden="true" />}
                            </button>
                        )}
                    </div>
                </header>

                <main className="flex-1 min-h-0 flex flex-col" style={{ padding: `40px ${SAFE_X}px` }}>
                    {rows.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-center">
                            <Label className="text-slate-200" am="እንኳን ደህና መጡ" en="Welcome" amSize={88} enSize={40} />
                            {totalWaiting > 0 && (
                                <Label
                                    className="mt-8 text-slate-400"
                                    am="ቁጥርዎ ሲጠራ እዚህ ይታያል"
                                    en="Your number will appear here when it is called"
                                    amSize={40}
                                    enSize={28}
                                />
                            )}
                        </div>
                    ) : (
                        <div className="flex flex-col" style={{ gap: ROW_GAP }}>
                            <div
                                className="grid items-end text-slate-400 font-bold border-b-2 border-white/10"
                                style={{ height: TABLE_HEAD_H, gridTemplateColumns: '1fr 1.6fr', padding: '0 40px 12px' }}
                            >
                                <div style={{ fontSize: 30 }}>ቁጥር <span className="text-slate-500" style={{ fontSize: 24 }}>· Number</span></div>
                                <div className="flex items-end justify-between gap-6">
                                    <div style={{ fontSize: 30 }}>ወደ <span className="text-slate-500" style={{ fontSize: 24 }}>· Go to</span></div>
                                    {totalWaiting > 0 && (
                                        // Written out, never a bare number, so it can't be mistaken for a ticket
                                        <div className="whitespace-nowrap" style={{ fontSize: 24 }}>{totalWaiting} ሰው ይጠብቃሉ · {totalWaiting} waiting</div>
                                    )}
                                </div>
                            </div>

                            {rows.map((person, i) => {
                                const point = pointFor(person);
                                const desk = person.assignedDeskNumber;
                                const overdue = isOverdue(person);
                                const service = multiService ? serviceOf(person.serviceId)?.name : '';
                                return (
                                    <div
                                        key={person._id}
                                        className={`grid items-center rounded-3xl border-2 ${
                                            overdue
                                                ? 'bg-red-600/25 border-red-500 text-red-50 animate-[pulse_2.5s_ease-in-out_infinite]'
                                                : i === 0
                                                    ? 'bg-emerald-500/15 border-emerald-400/70 animate-[pulse_1s_ease-in-out_3]'
                                                    : 'bg-white/[0.04] border-white/10 animate-[pulse_1s_ease-in-out_3]'
                                        }`}
                                        style={{ height: ROW_H, gridTemplateColumns: '1fr 1.6fr', padding: '0 40px' }}
                                    >
                                        <div className={`font-black tabular-nums ${overdue ? 'text-red-100' : 'text-white'}`} style={{ fontSize: 96, lineHeight: 1 }}>
                                            {formatTicket(person.queueNumber)}
                                        </div>
                                        <div className="flex items-center justify-between gap-6 min-w-0">
                                            {desk ? (
                                                <Label
                                                    className="min-w-0 truncate"
                                                    am={`${point.am} ${desk}`}
                                                    en={[`${capitalize(point.en)} ${desk}`, service].filter(Boolean).join(' · ')}
                                                    amSize={56}
                                                    enSize={28}
                                                />
                                            ) : (
                                                <Label
                                                    className="min-w-0 truncate"
                                                    am="እባክዎ ይቅረቡ"
                                                    en={['Please come forward', service].filter(Boolean).join(' · ')}
                                                    amSize={56}
                                                    enSize={28}
                                                />
                                            )}
                                            {overdue && (
                                                <div className="flex-shrink-0 text-right font-bold text-red-200" style={{ fontSize: 26, lineHeight: 1.25 }}>
                                                    <div>እየጠበቅንዎ ነው</div>
                                                    <div className="text-red-300" style={{ fontSize: 22 }}>Waiting for you</div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}

                            {called.length > maxRows && (
                                <div className="text-center text-slate-400 font-bold" style={{ fontSize: 26 }}>
                                    + {called.length - maxRows} ተጨማሪ · more called
                                </div>
                            )}
                        </div>
                    )}
                </main>

                {/* Overlaid rather than in the flow, so a dropped connection doesn't shift the layout */}
                {error && (
                    <div className="absolute left-1/2 -translate-x-1/2 bg-red-950/90 border-2 border-red-700 text-red-200 rounded-3xl font-bold whitespace-nowrap z-40" style={{ bottom: 24, padding: '12px 32px', fontSize: 26 }}>
                        {error}
                    </div>
                )}
            </div>
        </div>
    );
}
