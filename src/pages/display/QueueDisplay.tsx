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
 * Amharic leads every label, English sits under it smaller. Works for a
 * business with numbered counters and for one that just calls numbers in
 * order ("please come forward"). Counters are named the sector's way: a
 * clinic sends you to room 3, a salon to chair 3, a bank to window 3.
 */

const LANDSCAPE = { width: 1920, height: 1080 };
const PORTRAIT = { width: 1080, height: 1920 };
const SAFE_X = 64;           // side margin, clear of TV overscan
const HEADER_H = 136;
const MAX_WAITING = { landscape: 10, portrait: 8 }; // two columns that fit the panel
const WAITING_ROW_H = 112;
const MAX_SERVICE_BLOCKS = 4;
const CHIPS_PER_SERVICE = 3;
const MAX_RECENT = 4;

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const FETCH_TIMEOUT_MS = 5000;
const POLL_MS = 30_000;      // safety net only; SSE is the real-time path
const RECONNECT_MS = 5000;
const MAX_RECONNECTS = 10;
const RECENT_VISIBLE_MS = 2 * 60_000;
const ANNOUNCE_REPEAT_MS = 30_000;
const ANNOUNCE_STAGGER_MS = 4000;
const FLASH_MS = 8000;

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

function playAnnouncement() {
    new Audio('/announcement.mp3').play().catch(() => {});
}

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
    // calls (newest is the big one) and expires the smaller "recent" cards.
    const [calledAt, setCalledAt] = useState<Map<string, number>>(new Map());
    const [flashIds, setFlashIds] = useState<string[]>([]);
    const [error, setError] = useState('');
    const [now, setNow] = useState(Date.now);
    const [isFullScreen, setIsFullScreen] = useState(false);
    const [soundOn, setSoundOn] = useState(false);

    const prevQueueRef = useRef<QueuePayload | null>(null);
    const signatureRef = useRef('');
    const canPlaySoundRef = useRef(false);
    const timersRef = useRef(new Set<number>());
    const tRef = useRef(t);
    const isOnlineRef = useRef(isOnline);
    useEffect(() => { tRef.current = t; }, [t]);
    useEffect(() => { isOnlineRef.current = isOnline; }, [isOnline]);

    // setTimeout that is cancelled on unmount, for flashes and staggered announcements
    const schedule = useCallback((fn: () => void, delay: number) => {
        const id = window.setTimeout(() => { timersRef.current.delete(id); fn(); }, delay);
        timersRef.current.add(id);
    }, []);
    useEffect(() => {
        const timers = timersRef.current;
        return () => { timers.forEach(id => window.clearTimeout(id)); timers.clear(); };
    }, []);

    const announce = useCallback((times: number) => {
        if (!isKiosk || !canPlaySoundRef.current) return;
        for (let i = 0; i < times; i++) schedule(playAnnouncement, i * ANNOUNCE_STAGGER_MS);
    }, [schedule]);

    // Take in a new snapshot: highlight numbers that just joined, announce
    // numbers that were just called. The first snapshot is only a baseline,
    // or everything on screen would light up and ring when the page opens.
    const applyQueue = useCallback((next: QueuePayload) => {
        const signature = JSON.stringify(next);
        if (signature === signatureRef.current) return;
        signatureRef.current = signature;

        const prev = prevQueueRef.current;
        prevQueueRef.current = next;
        const stamp = Date.now();
        setQueue(next);
        setCalledAt(old => new Map(next.serving.map(p => [p._id, old.get(p._id) ?? stamp])));
        if (!prev) return;

        const seen = (list: QueuePerson[], id: string) => list.some(p => p._id === id);
        const joined = next.waiting.filter(p => !seen(prev.waiting, p._id)).map(p => p._id);
        if (joined.length) {
            setFlashIds(ids => [...ids, ...joined]);
            schedule(() => setFlashIds(ids => ids.filter(id => !joined.includes(id))), FLASH_MS);
        }
        announce(next.serving.filter(p => !seen(prev.serving, p._id)).length);
    }, [announce, schedule]);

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
            canPlaySoundRef.current = true;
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

    const toggleFullScreen = () => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen();
    };

    // Newest call first. The newest stays up for as long as it is being
    // served; the others show for a couple of minutes so someone who looked
    // away can still find their number.
    const called = [...queue.serving].sort((a, b) => (calledAt.get(b._id) ?? 0) - (calledAt.get(a._id) ?? 0));
    const current = called[0];
    const recent = called.slice(1)
        .filter(p => now - (calledAt.get(p._id) ?? 0) < RECENT_VISIBLE_MS)
        .slice(0, MAX_RECENT);
    const freshCalls = called.filter(p => now - (calledAt.get(p._id) ?? 0) < RECENT_VISIBLE_MS).length;

    // Repeat the chime while a call is fresh
    useEffect(() => {
        if (freshCalls === 0) return;
        const repeat = window.setInterval(() => announce(freshCalls), ANNOUNCE_REPEAT_MS);
        return () => window.clearInterval(repeat);
    }, [freshCalls, announce]);

    const clock = addisClock(now);
    const services = queue.services ?? [];
    const multiService = services.length > 1;
    const serviceOf = (id?: string) => services.find(sv => sv._id === String(id));
    const serviceName = (id?: string) => serviceOf(id)?.name ?? '';
    const pointFor = (p: QueuePerson) => callPoint(serviceOf(p.serviceId)?.category ?? services[0]?.category);
    const currentPoint = current && pointFor(current);
    const totalWaiting = queue.waiting.length;
    const portrait = stage.width < stage.height;
    const maxWaiting = portrait ? MAX_WAITING.portrait : MAX_WAITING.landscape;
    const waitingServices = services.filter(sv => sv.waitingCount > 0);
    const shownServices = waitingServices.length > MAX_SERVICE_BLOCKS
        ? waitingServices.slice(0, MAX_SERVICE_BLOCKS - 1)
        : waitingServices;
    const hiddenServices = waitingServices.length - shownServices.length;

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

                <main
                    className="flex-1 min-h-0 grid"
                    style={{
                        gap: 40,
                        padding: `40px ${SAFE_X}px`,
                        gridTemplateColumns: portrait ? '1fr' : '1.7fr 1fr',
                        gridTemplateRows: portrait ? '1.3fr 1fr' : '1fr',
                    }}
                >
                    {/* Now serving: the one thing everyone in the room is looking for */}
                    <section className="min-h-0 min-w-0 flex flex-col" style={{ gap: 24 }}>
                        <Label className="text-emerald-400 flex-shrink-0" am="አሁን የተጠራ ቁጥር" en="Now serving" amSize={44} enSize={26} />

                        {current ? (
                            <div
                                key={current._id}
                                className="flex-1 min-h-0 rounded-[40px] bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 ring-4 ring-emerald-400/60 flex flex-col items-center justify-center text-center px-12 animate-[pulse_1s_ease-in-out_3]"
                            >
                                <div className="font-black tabular-nums text-white" style={{ fontSize: portrait ? 300 : multiService ? 250 : 320, lineHeight: 1 }}>
                                    {formatTicket(current.queueNumber)}
                                </div>
                                {current.assignedDeskNumber && currentPoint ? (
                                    <Label
                                        className="mt-8"
                                        am={`ወደ ${currentPoint.am} ${current.assignedDeskNumber} ${currentPoint.amVerb}`}
                                        en={`Please go to ${currentPoint.en} ${current.assignedDeskNumber}`}
                                        amSize={68}
                                        enSize={36}
                                    />
                                ) : (
                                    <Label className="mt-8" am="እባክዎ ይቅረቡ" en="Please come forward" amSize={68} enSize={36} />
                                )}
                                {multiService && (
                                    <div className="mt-4 text-emerald-300 font-bold truncate max-w-full" style={{ fontSize: 36 }}>{serviceName(current.serviceId)}</div>
                                )}
                            </div>
                        ) : (
                            <div className="flex-1 min-h-0 rounded-[40px] bg-white/5 flex flex-col items-center justify-center text-center px-10">
                                <Label
                                    className="text-slate-200"
                                    am="እንኳን ደህና መጡ"
                                    en={totalWaiting > 0 ? 'Your number will appear here when it is called' : 'Welcome'}
                                    amSize={80}
                                    enSize={34}
                                />
                                {totalWaiting > 0 && (
                                    <div className="mt-4 text-slate-400 font-bold" style={{ fontSize: 40 }}>ቁጥርዎ ሲጠራ እዚህ ይታያል</div>
                                )}
                            </div>
                        )}

                        {recent.length > 0 && (
                            <div className="flex-shrink-0">
                                <div className="text-slate-400 font-bold" style={{ fontSize: 26, marginBottom: 12 }}>ቀደም ብለው የተጠሩ · Recently called</div>
                                <div className="grid" style={{ gap: 20, gridTemplateColumns: `repeat(${MAX_RECENT}, minmax(0, 1fr))` }}>
                                    {recent.map(person => (
                                        <div key={person._id} className="rounded-3xl bg-white/5 border-2 border-white/10 text-center min-w-0" style={{ padding: '16px 12px' }}>
                                            <div className="font-black tabular-nums" style={{ fontSize: 84, lineHeight: 1 }}>{formatTicket(person.queueNumber)}</div>
                                            {person.assignedDeskNumber ? (
                                                <Label
                                                    className="mt-2 text-slate-300 truncate"
                                                    am={`${pointFor(person).am} ${person.assignedDeskNumber}`}
                                                    en={`${capitalize(pointFor(person).en)} ${person.assignedDeskNumber}`}
                                                    amSize={30}
                                                    enSize={22}
                                                />
                                            ) : (
                                                <div className="mt-2 text-slate-300 font-semibold truncate" style={{ fontSize: 26 }}>
                                                    {multiService ? serviceName(person.serviceId) : 'ተጠርቷል · Called'}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </section>

                    {/* Up next */}
                    <aside className="min-h-0 min-w-0 rounded-[40px] bg-white/[0.04] border-2 border-white/10 flex flex-col overflow-hidden" style={{ padding: 36, gap: 24 }}>
                        <div className="flex items-start justify-between gap-4 flex-shrink-0">
                            <Label className="text-sky-300" am="ቀጣይ ተራ" en="Next in line" amSize={44} enSize={26} />
                            {totalWaiting > 0 && (
                                // Written out, never a bare number, so it can't be mistaken for a ticket
                                <div className="text-right text-slate-300 font-bold whitespace-nowrap" style={{ fontSize: 26, lineHeight: 1.3 }}>
                                    <div>{totalWaiting} ሰው ይጠብቃሉ</div>
                                    <div className="text-slate-400" style={{ fontSize: 24 }}>{totalWaiting} waiting</div>
                                </div>
                            )}
                        </div>

                        {totalWaiting === 0 ? (
                            <Label className="flex-1 flex flex-col items-center justify-center text-center text-slate-500" am="የሚጠብቅ የለም" en="No one waiting" amSize={40} enSize={26} />
                        ) : multiService ? (
                            // One block per service with its next few numbers; capped so the
                            // last block never runs off the panel.
                            <div className="flex-1 min-h-0 flex flex-col" style={{ gap: 16 }}>
                                {shownServices.map(sv => {
                                    const list = queue.waiting.filter(p => String(p.serviceId) === sv._id);
                                    return (
                                        <div key={sv._id} className="rounded-3xl bg-white/5" style={{ padding: '16px 22px' }}>
                                            <div className="font-bold text-slate-200 truncate" style={{ fontSize: 28 }}>{sv.name}</div>
                                            <div className="mt-3 flex items-center" style={{ gap: 12 }}>
                                                {list.slice(0, CHIPS_PER_SERVICE).map(p => (
                                                    <span
                                                        key={p._id}
                                                        className={`rounded-2xl font-black tabular-nums text-center ${flashIds.includes(p._id) ? 'bg-yellow-400 text-black' : 'bg-sky-500/15 text-sky-100'}`}
                                                        style={{ fontSize: 56, lineHeight: 1, padding: '10px 18px', minWidth: 124 }}
                                                    >
                                                        {formatTicket(p.queueNumber)}
                                                    </span>
                                                ))}
                                                {list.length > CHIPS_PER_SERVICE && (
                                                    <span className="text-slate-400 font-bold whitespace-nowrap" style={{ fontSize: 28 }}>+{list.length - CHIPS_PER_SERVICE}</span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                                {hiddenServices > 0 && (
                                    <div className="text-center text-slate-400 font-bold" style={{ fontSize: 26 }}>
                                        + {hiddenServices} ተጨማሪ አገልግሎት · more services
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="flex-1 min-h-0 grid grid-cols-2 content-start" style={{ gap: 16, gridAutoRows: WAITING_ROW_H }}>
                                {queue.waiting.slice(0, maxWaiting).map((p, i) => (
                                    <div
                                        key={p._id}
                                        className={`rounded-3xl flex items-center justify-center font-black tabular-nums ${
                                            flashIds.includes(p._id) ? 'bg-yellow-400 text-black' : i === 0 ? 'bg-sky-500/25 text-white ring-4 ring-sky-300/50' : 'bg-white/5 text-sky-100'
                                        }`}
                                        style={{ fontSize: 80, lineHeight: 1 }}
                                    >
                                        {formatTicket(p.queueNumber)}
                                    </div>
                                ))}
                                {totalWaiting > maxWaiting && (
                                    <div className="col-span-2 flex items-center justify-center text-slate-400 font-bold" style={{ fontSize: 26 }}>
                                        + {totalWaiting - maxWaiting} ተጨማሪ · more waiting
                                    </div>
                                )}
                            </div>
                        )}
                    </aside>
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
