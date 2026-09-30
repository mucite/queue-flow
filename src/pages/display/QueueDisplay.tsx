import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NO_SHOW_MS, QueueCache, localCallTime, serverClockOffset, type QueuePayload, type QueuePerson } from '../../utils/queueCache';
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
 * number leaves the table once it is served. One called a while ago that
 * staff haven't marked as arrived turns red, with a soft reminder chime.
 *
 * Amharic leads every label, English sits under it smaller. Works for a
 * business with numbered counters and for one that just calls numbers in
 * order ("please come forward"). Counters are named the sector's way: a
 * clinic sends you to room 3, a salon to chair 3, a bank to window 3.
 */

const LANDSCAPE = { width: 1920, height: 1080 };
const PORTRAIT = { width: 1080, height: 1920 };
const SAFE_X = 64;           // side margin, clear of TV overscan
const HEADER_H = 96;         // one slim bar: date and time, nothing else
const MAIN_PAD_Y = 32;
const TABLE_HEAD_H = { landscape: 56, portrait: 96 }; // portrait puts the waiting count on its own line
const NEWEST_ROW_H = 220;    // the latest call, the one everyone is looking for
const ROW_H = 88;
const NEWEST_BADGE_W = 260;  // "Waiting for you" beside the newest call
const ROW_GAP = 14;
// Older calls under the newest one. Worked out on the fixed canvas, so any
// TV shows the same: landscape has room for 5 rows under the newest (with
// the "+N more" line), and splits them into two columns when there are more,
// so up to 11 numbers show at once; portrait is too narrow to split and
// stacks 13 under the newest, 14 in all.
const OLDER_PER_COLUMN = { landscape: 5, portrait: 13 };

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const FETCH_TIMEOUT_MS = 5000;
const POLL_MS = 30_000;      // safety net only; SSE is the real-time path
const RECONNECT_MS = 5000;
const MAX_RECONNECTS = 10;
const REMIND_EVERY_MS = 60_000;   // at most one reminder chime a minute
const MAX_REMINDERS = 2;          // per number, so a slow service doesn't nag

const EMPTY_QUEUE: QueuePayload = { serving: [], waiting: [] };
const isKiosk = new URLSearchParams(window.location.search).get('kiosk') === '1';

/**
 * The one-time setting that lets this browser play the call sound without a
 * key press on every load. Shown on the screen while sound is held back, for
 * whoever set the TV up.
 */
function autoplaySteps(ua: string): { am: string; en: string } {
    // TVs first: their browsers call themselves Chrome or Safari too.
    // Menu names stay in English: that is how the device shows them.
    if (/Tizen|Web0S|webOS|VIDAA|SMART-TV|SmartTV/i.test(ua)) return {
        am: 'የዚህ ቲቪ ብራውዘር አይፈቅድም፤ Android TV ስቲክ ከ Fully Kiosk Browser ጋር ይጠቀሙ (Autoplay Videos ያብሩ)',
        en: "this TV's browser can't allow it; use an Android TV stick with Fully Kiosk Browser, Autoplay Videos on",
    };
    if (/Android/.test(ua) && (/; wv\)|\bTV\b|AFT|BRAVIA|GoogleTV|AndroidTV/i.test(ua) || !/Chrome\//.test(ua))) return {
        am: 'Fully Kiosk Browser ይጠቀሙ፦ Settings → Web Content Settings → Autoplay Videos ያብሩ',
        en: 'use Fully Kiosk Browser: Settings → Web Content Settings → Autoplay Videos on',
    };
    if (/Android/.test(ua)) return {
        am: 'Chrome ሜኑ ⋮ → Add to Home screen፣ ከዚያ ከመነሻ ገጹ ይክፈቱት',
        en: 'Chrome menu ⋮ → Add to Home screen, then open it from the home screen',
    };
    if (/Edg\//.test(ua)) return {
        am: 'Edge Settings → Cookies and site permissions → Media autoplay → Allow ይምረጡ',
        en: 'Edge Settings → Cookies and site permissions → Media autoplay → Allow',
    };
    if (/Firefox\//.test(ua)) return {
        am: 'ከአድራሻው አጠገብ ያለውን የቁልፍ ምልክት ይጫኑ → Autoplay → Allow Audio and Video',
        en: 'click the lock by the address → Autoplay → Allow Audio and Video',
    };
    if (/OPR\/|SamsungBrowser/.test(ua)) return {
        am: 'በብራውዘሩ ቅንብሮች ውስጥ ለዚህ ገጽ ድምፅ ያለው autoplay ይፍቀዱ',
        en: "allow autoplay with sound for this site in the browser's settings",
    };
    if (/Chrome\//.test(ua)) return {
        am: 'Chrome ሜኑ ⋮ → Cast, save and share → Install page as app፣ ከዚያ ከመተግበሪያው ይክፈቱት',
        en: 'Chrome menu ⋮ → Cast, save and share → Install page as app, then open it from the app',
    };
    if (/Safari\//.test(ua)) return {
        am: 'Safari → Settings for this website → Auto-Play → Allow All Auto-Play ይምረጡ',
        en: 'Safari → Settings for this website → Auto-Play → Allow All Auto-Play',
    };
    return {
        am: 'በብራውዘሩ ቅንብሮች ለዚህ ገጽ ድምፅ ያለው autoplay ይፍቀዱ፣ ወይም autoplay የበራ የኪዮስክ ብራውዘር ይጠቀሙ',
        en: "allow autoplay with sound for this site in the browser's settings, or use a kiosk browser with autoplay on",
    };
}
const AUTOPLAY_STEPS = autoplaySteps(navigator.userAgent);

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

/** Roughly how wide a line of the bold display font is, in em: Ethiopic is wide, spaces narrow. */
const textEm = (text: string) =>
    [...text].reduce((em, ch) => em + (/[\u1200-\u139F]/.test(ch) ? 0.9 : ch === ' ' ? 0.3 : 0.6), 0) * 1.05;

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
const CALL_SOUND_URL = '/announce.mp3';
const CALL_SOUND_WAIT_MS = 4000;     // how long a call waits for the recording to load
const CALL_VOLUME = 1;                // full; the TV's own volume sets how loud the room hears it
const CALL_CHIME = [659.25, 523.25];  // E5 → C5, if the recording can't load
const REMIND_CHIME = [523.25];        // one soft lower note

/** Amharic line with its English under it. */
function Label({ am, en, amSize, enSize, className = '' }: { am: ReactNode; en: ReactNode; amSize: number; enSize: number; className?: string }) {
    return (
        <div className={className}>
            {/* A long service name ends in "…" rather than being cut mid-letter */}
            <div className="font-black truncate" style={{ fontSize: amSize, lineHeight: 1.2 }}>{am}</div>
            <div className="font-semibold text-slate-300 truncate" style={{ fontSize: enSize, lineHeight: 1.2 }}>{en}</div>
        </div>
    );
}

export default function QueueDisplay() {
    const { t } = useTranslation();
    const { serviceId: slug } = useParams<{ serviceId: string }>();
    const { isOnline } = useNetworkStatus();
    const stage = useStage();

    const [queue, setQueue] = useState<QueuePayload>(EMPTY_QUEUE);
    // When each number was called, on the TV's own clock (which may not agree
    // with the server's). Times the red "not here yet".
    const [calledAt, setCalledAt] = useState<Map<string, number>>(new Map());
    const [error, setError] = useState('');
    const [now, setNow] = useState(Date.now);
    const [isFullScreen, setIsFullScreen] = useState(false);
    const [soundOn, setSoundOn] = useState(false);

    const prevQueueRef = useRef<QueuePayload | null>(null);
    // Server clock minus this TV's, so "not here yet" counts from the call
    // itself even when the TV opened late or keeps the wrong time
    const clockOffsetRef = useRef<number | null>(null);
    const signatureRef = useRef('');
    const audioRef = useRef<AudioContext | null>(null);
    const callSoundRef = useRef<Promise<AudioBuffer | null>>(Promise.resolve(null));
    const remindersRef = useRef(new Map<string, number>());
    const lastReminderRef = useRef(0);
    const tRef = useRef(t);
    const isOnlineRef = useRef(isOnline);
    useEffect(() => { tRef.current = t; }, [t]);
    useEffect(() => { isOnlineRef.current = isOnline; }, [isOnline]);

    // Sound only while the browser lets it out. A call made while the screen
    // is still waiting for its first key press is dropped, not queued: a
    // queued sound would ring on that key press, long after the call.
    const play = useCallback((notes: number[], volume: number) => {
        const ctx = audioRef.current;
        if (!isKiosk || !ctx || ctx.state !== 'running') return;
        chime(ctx, notes, volume);
    }, []);

    // The call recording, through the same unlocked audio context as the chime.
    // A call right after the page opens can beat the download, so wait for it
    // (briefly) rather than chime; the chime is for when it can't load at all.
    const playCall = useCallback(() => {
        const ctx = audioRef.current;
        if (!isKiosk || !ctx || ctx.state !== 'running') return;
        const giveUp = new Promise<null>(resolve => window.setTimeout(() => resolve(null), CALL_SOUND_WAIT_MS));
        void Promise.race([callSoundRef.current, giveUp]).then(buffer => {
            if (ctx.state !== 'running') return;
            if (!buffer) { chime(ctx, CALL_CHIME, 0.18); return; }
            const source = ctx.createBufferSource();
            const gain = ctx.createGain();
            source.buffer = buffer;
            gain.gain.value = CALL_VOLUME;
            source.connect(gain).connect(ctx.destination);
            source.start();
        });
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
        const offset = clockOffsetRef.current;
        setCalledAt(old => new Map(next.serving.map(p => [p._id, localCallTime(p.calledAt, offset, old.get(p._id) ?? stamp)])));
        const reminders = remindersRef.current;
        reminders.forEach((_, id) => { if (!next.serving.some(p => p._id === id)) reminders.delete(id); });
        if (prev && next.serving.some(p => !prev.serving.some(q => q._id === p._id))) playCall();
    }, [playCall]);

    const loadQueue = useCallback(async () => {
        if (!slug) return;
        try {
            const res = await fetch(`${API_URL}/public/queue?slug=${encodeURIComponent(slug)}`, {
                signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            });
            if (!res.ok) throw new Error('Failed to load queue');
            clockOffsetRef.current = serverClockOffset(res.headers.get('X-Server-Time')) ?? clockOffsetRef.current;
            const data = await res.json();
            const next: QueuePayload = {
                serving: Array.isArray(data.serving) ? data.serving : data.serving ? [data.serving] : [],
                waiting: data.waiting || [],
                services: data.services || [],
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

    // Sound starts on its own where the browser allows it: a kiosk browser
    // set to allow autoplay, Chrome started with
    // --autoplay-policy=no-user-gesture-required, or the app installed from
    // the browser menu. Anywhere else browsers hold sound back until someone
    // presses a key, and forget that on every page load, which is why the
    // kiosk never reloads itself. A TV remote's OK arrives as a key press,
    // not a click; both count, and the kiosk also goes full screen on it.
    useEffect(() => {
        let ctx: AudioContext;
        try {
            ctx = new AudioContext();
        } catch {
            return; // no Web Audio: stay silent
        }
        audioRef.current = ctx;
        const onState = () => setSoundOn(ctx.state === 'running');
        ctx.addEventListener('statechange', onState);
        onState();
        callSoundRef.current = fetch(CALL_SOUND_URL)
            .then(res => res.arrayBuffer())
            .then(data => ctx.decodeAudioData(data))
            .catch(() => null); // chime instead

        const events = ['click', 'touchstart', 'keydown'] as const;
        const unlock = () => {
            void ctx.resume().catch(() => {});
            if (isKiosk && !document.fullscreenElement) {
                document.documentElement.requestFullscreen?.().catch(() => {});
            }
            events.forEach(e => window.removeEventListener(e, unlock));
        };
        events.forEach(e => window.addEventListener(e, unlock));
        return () => {
            events.forEach(e => window.removeEventListener(e, unlock));
            ctx.removeEventListener('statechange', onState);
            void ctx.close().catch(() => {});
        };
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

    // Newest call on top, by the server's call time so the order survives a
    // reload; numbers called before the server recorded it fall back to when
    // this screen saw them.
    const callOrder = (p: QueuePerson) => (p.calledAt ? Date.parse(p.calledAt) : calledAt.get(p._id) ?? 0);
    const called = [...queue.serving].sort((a, b) => callOrder(b) - callOrder(a));
    const isOverdue = (p: QueuePerson) => !p.arrivedAt && now - (calledAt.get(p._id) ?? now) >= NO_SHOW_MS;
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
    // The "press OK for sound" card floats at the bottom; keep a row clear
    // for it until sound is on
    const soundHint = isKiosk && !soundOn;
    const perColumn = (portrait ? OLDER_PER_COLUMN.portrait : OLDER_PER_COLUMN.landscape) - (soundHint ? 1 : 0);
    const older = called.slice(1);
    const twoColumns = !portrait && older.length > perColumn;
    // When they don't all fit, the ones still expected keep their place: a
    // person who has already come up is at the counter and doesn't need the
    // screen, so arrived calls give way first. Shown ones stay newest first.
    const capacity = twoColumns ? perColumn * 2 : perColumn;
    const keep = new Set([...older.filter(p => !p.arrivedAt), ...older.filter(p => p.arrivedAt)].slice(0, capacity).map(p => p._id));
    const shownOlder = older.filter(p => keep.has(p._id));
    const hiddenCount = older.length - shownOlder.length;
    const olderRows = twoColumns ? Math.ceil(shownOlder.length / 2) : shownOlder.length;

    // Number, an arrow, then where to go, close together so the eye goes
    // straight from a ticket to its room. The newest call is big with the
    // English under the Amharic; older ones fit on one line.
    const renderRow = (person: QueuePerson, newest: boolean) => {
        const point = pointFor(person);
        const desk = person.assignedDeskNumber;
        const overdue = isOverdue(person);
        const service = multiService ? serviceOf(person.serviceId)?.name : '';
        const size = newest
            // Portrait's narrower screen fits three digits at 150
            ? { row: NEWEST_ROW_H, number: portrait ? 150 : 180, am: 112, en: 44, badgeAm: 34, badgeEn: 28 }
            : { row: ROW_H, number: 72, am: 58, en: 30, badgeAm: 26, badgeEn: 22 };
        const am = desk ? `${point.am} ${desk}` : 'እባክዎ ይቅረቡ';
        const en = [desk ? `${capitalize(point.en)} ${desk}` : 'Please come forward', service].filter(Boolean).join(' · ');
        if (newest) {
            // The newest call's place is the one line people must read in
            // full, so it shrinks to fit rather than end in "…" (portrait
            // is narrow). What's left once the number, the arrow (1.1em),
            // any "Waiting for you" badge, the padding and border are taken.
            const room = stage.width - SAFE_X * 2 - 36 * 2 - 4 * 2 - Math.round(size.number * 2.1) - (overdue ? NEWEST_BADGE_W : 0);
            size.am = Math.min(size.am, Math.floor(room / (textEm(am) + 1.1)));
            size.en = Math.min(size.en, Math.round(size.am * 0.4));
        }
        return (
            <div
                key={person._id}
                className={`grid items-center rounded-3xl ${
                    overdue
                        ? 'bg-red-600/25 border-2 border-red-500 text-red-50 animate-[pulse_2.5s_ease-in-out_infinite]'
                        : newest
                            ? 'bg-emerald-500/20 border-4 border-emerald-400 animate-[pulse_1s_ease-in-out_3]'
                            : 'bg-white/[0.04] border-2 border-white/10 animate-[pulse_1s_ease-in-out_3]'
                }`}
                // Number column wide enough for three digits, then the arrow, then the place
                style={{ height: size.row, gridTemplateColumns: `${Math.round(size.number * 2.1)}px ${Math.round(size.am * 1.1)}px minmax(0, 1fr) auto`, padding: '0 36px' }}
            >
                <div className={`font-black tabular-nums ${overdue ? 'text-red-100' : 'text-white'}`} style={{ fontSize: size.number, lineHeight: 1 }}>
                    {formatTicket(person.queueNumber)}
                </div>
                <div className={overdue ? 'text-red-300' : newest ? 'text-emerald-300' : 'text-slate-300'} style={{ fontSize: size.am * 0.8, lineHeight: 1 }} aria-hidden="true">→</div>
                {newest ? (
                    <Label className="min-w-0" am={am} en={en} amSize={size.am} enSize={size.en} />
                ) : (
                    <div className="min-w-0 truncate whitespace-nowrap" style={{ lineHeight: 1.2 }}>
                        <span className="font-black" style={{ fontSize: size.am }}>{am}</span>
                        <span className="font-semibold text-slate-300" style={{ fontSize: size.en }}> · {en}</span>
                    </div>
                )}
                {overdue ? (
                    <div className="text-right font-bold text-red-200 pl-4" style={{ fontSize: size.badgeAm, lineHeight: 1.25 }}>
                        <div>እየጠበቅንዎ ነው</div>
                        <div className="text-red-300" style={{ fontSize: size.badgeEn }}>Waiting for you</div>
                    </div>
                ) : <div />}
            </div>
        );
    };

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
                {/* One slim bar: the date and the time, clear but not shouting. The
                    queue itself is what the room reads. */}
                <header className="flex items-center justify-between gap-8 border-b-2 border-white/10 flex-shrink-0" style={{ height: HEADER_H, padding: `0 ${SAFE_X}px` }}>
                    <div className="text-slate-200 font-bold whitespace-nowrap" style={{ fontSize: 36, lineHeight: 1.1 }}>{clock.date}</div>
                    <div className="flex items-center gap-6 flex-shrink-0">
                        <div className="font-black tabular-nums text-emerald-300 whitespace-nowrap" style={{ fontSize: 64, lineHeight: 1 }}>{clock.time}</div>
                        {!isKiosk && (
                            <button
                                type="button"
                                onClick={toggleFullScreen}
                                aria-label={isFullScreen ? 'Exit full screen' : 'Full screen'}
                                className="rounded-2xl bg-white/5 hover:bg-white/10 p-3 text-slate-300"
                            >
                                {isFullScreen ? <Minimize className="w-7 h-7" aria-hidden="true" /> : <Maximize className="w-7 h-7" aria-hidden="true" />}
                            </button>
                        )}
                    </div>
                </header>

                <main className="flex-1 min-h-0 flex flex-col overflow-hidden" style={{ padding: `${MAIN_PAD_Y}px ${SAFE_X}px` }}>
                    {called.length === 0 ? (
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
                                className={`flex font-black border-b-2 border-white/20 ${portrait ? 'flex-col-reverse justify-start items-stretch' : 'items-end justify-between gap-6'}`}
                                style={{ height: portrait ? TABLE_HEAD_H.portrait : TABLE_HEAD_H.landscape, padding: '0 40px 8px', lineHeight: 1.2 }}
                            >
                                <div className="text-slate-50 whitespace-nowrap" style={{ fontSize: 36 }}>
                                    ቁጥር <span className="text-slate-300 font-bold" style={{ fontSize: 28 }}>· Number</span>
                                    <span className="text-emerald-300 mx-5">→</span>
                                    ወደ <span className="text-slate-300 font-bold" style={{ fontSize: 28 }}>· Go to</span>
                                </div>
                                {totalWaiting > 0 && (
                                    // Written out, never a bare number, so it can't be mistaken for a ticket
                                    <div className={`text-slate-200 font-bold whitespace-nowrap ${portrait ? 'text-right mb-2' : ''}`} style={{ fontSize: 28 }}>{totalWaiting} ሰው ይጠብቃሉ · {totalWaiting} waiting</div>
                                )}
                            </div>

                            {renderRow(called[0], true)}
                            {shownOlder.length > 0 && (
                                // Column by column, so the order still reads top to bottom
                                <div
                                    className="grid"
                                    style={{
                                        gap: ROW_GAP,
                                        gridTemplateColumns: twoColumns ? '1fr 1fr' : '1fr',
                                        gridTemplateRows: `repeat(${olderRows}, ${ROW_H}px)`,
                                        gridAutoFlow: 'column',
                                    }}
                                >
                                    {shownOlder.map(person => renderRow(person, false))}
                                </div>
                            )}
                            {hiddenCount > 0 && (
                                <div className="text-center text-slate-400 font-bold" style={{ fontSize: 26 }}>
                                    + {hiddenCount} ተጨማሪ · more called
                                </div>
                            )}
                        </div>
                    )}
                </main>

                {/* Sound can't play until someone presses a key, and the browser
                    forgets on every load. Say so, and say how whoever set up
                    this screen makes it automatic. A row is kept free for it. */}
                {soundHint && (
                    <div
                        className="absolute left-1/2 -translate-x-1/2 flex items-center gap-4 bg-[#141c2e] border-2 border-white/15 text-slate-200 rounded-3xl z-30"
                        style={{ bottom: 24, padding: '10px 28px', maxWidth: stage.width - SAFE_X * 2, lineHeight: 1.25 }}
                    >
                        <Volume2 className="w-8 h-8 flex-shrink-0 text-emerald-400" aria-hidden="true" />
                        <div className="min-w-0">
                            <div className="font-bold whitespace-nowrap" style={{ fontSize: 22 }}>
                                ድምፅ ለማብራት OK ይጫኑ <span className="text-slate-400">· Press OK to turn on sound</span>
                            </div>
                            <div className="text-slate-300 truncate" style={{ fontSize: 17 }}>
                                <span className="font-bold">ራስ-ሰር ለማድረግ፦</span> {AUTOPLAY_STEPS.am}
                            </div>
                            <div className="text-slate-400 truncate" style={{ fontSize: 15 }}>
                                <span className="font-bold">Make it automatic:</span> {AUTOPLAY_STEPS.en}
                            </div>
                        </div>
                    </div>
                )}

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
