import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NO_SHOW_MS, QueueCache, localCallTime, serverClockOffset, type QueuePayload, type QueuePerson } from '../../utils/queueCache';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { useWakeLock } from '../../hooks/useWakeLock';
import { callClips, loadAmharicClips, placeOf, playClips, type Clips } from '../../utils/amharicVoice';
import { gregorianToEthiopian, getEthiopianMonthName, standardToEthiopianTime } from '../../utils/ethiopian';
import { Maximize, Minimize, Volume2 } from 'lucide-react';
import { formatTicket } from '../../utils/ticket';
import { callPoint, deskName } from '../../data/categories';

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
const TABLE_HEAD_H = 64;
// One board: every call gets the same row, newest on top, like a departures
// board. Sized so a landscape TV shows 6 rows a column (12 in two columns)
// and a portrait one 13, read from across a waiting room.
const ROW_H = 112;
// Ticket and place read as one line of the board, so they share a size
const ROW = { number: 80, place: 80, sub: 26, badge: 24 };
const BADGE_W = 250;         // the "Waiting for you" pill at the row's end
const NUMBER_HEAD_W = 300;   // the "ቁጥር · Number" heading
const CELL_X = 40;           // side padding inside the board
const COLUMN_GAP = 28;       // between the two boards of a split screen
const MAX_ROW_SCALE = 2.2;   // how far rows grow when few numbers are up
const MORE_LINE_H = 40;      // under the table: how many wait, "+N more called"
const SOUND_CARD_H = 100;    // the "press OK for sound" card, while it shows

const API_URL = import.meta.env.VITE_API_URL || '/api';
const FETCH_TIMEOUT_MS = 5000;
const POLL_MS = 30_000;      // safety net only; SSE is the real-time path
const RECONNECT_MS = 5000;
const MAX_RECONNECTS = 10;
const REMIND_EVERY_MS = 60_000;   // at most one reminder chime a minute
const MAX_REMINDERS = 2;          // per number, so a slow service doesn't nag

const EMPTY_QUEUE: QueuePayload = { serving: [], waiting: [] };
const isKiosk = new URLSearchParams(window.location.search).get('kiosk') === '1';
// Spoken calls ride on the board's sound. Amharic by default; ?voice=both
// adds English after it (a clinic with foreign patients), ?voice=en is
// English only, and ?voice=0 keeps just the chime
const voiceMode = new URLSearchParams(window.location.search).get('voice') ?? 'am';
const speaks = voiceMode !== '0';
const speakAmharic = voiceMode !== 'en';
const speakEnglish = voiceMode === 'both' || voiceMode === 'en';
const hasSynth = typeof window !== 'undefined' && 'speechSynthesis' in window;
const SPEAK_AFTER_MS = 1800;      // after the call sound, not over it
// Chrome fills the voice list in the background; asking early has it ready
if (speaks && hasSynth) window.speechSynthesis.getVoices();

/**
 * Say each new call out loud: the number and where to go, in Amharic when
 * the device has an Amharic voice (Android TV with Google's speech does;
 * many browsers don't) and in English after it. A waiting room where people
 * aren't watching the screen, or can't read it, still hears its number.
 */
// Every announcement goes through one queue, so two windows calling at once
// are said one after the other instead of over each other
let speechQueue: Promise<void> = Promise.resolve();

const speakCalls = (
    people: QueuePerson[],
    services: QueuePayload['services'],
    ctx: AudioContext | null,
    clipsRef: { current: Promise<Clips> },
    delayMs = SPEAK_AFTER_MS,
) => {
    if (!speaks || people.length === 0) return;
    const synth = hasSynth ? window.speechSynthesis : null;
    const voices = synth?.getVoices() ?? [];
    const amVoice = voices.find(v => v.lang.toLowerCase().startsWith('am'));
    const enVoice = voices.find(v => v.lang.toLowerCase().startsWith('en'));
    // Resolves when the sentence is over, so the next call never talks over it
    const say = (text: string, lang: string, voice?: SpeechSynthesisVoice) => new Promise<void>(resolve => {
        if (!synth) return resolve();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang;
        if (voice) u.voice = voice;
        u.rate = 0.9;
        const done = () => resolve();
        u.onend = done;
        u.onerror = done;
        window.setTimeout(done, 8000); // a browser that never reports the end
        synth.speak(u);
    });
    speechQueue = speechQueue.then(() => new Promise<void>(resolve => window.setTimeout(resolve, delayMs))).then(async () => {
        let clips = await clipsRef.current.catch(() => new Map() as Clips);
        // The clips didn't all arrive (a bad connection when the board
        // opened): fetch them again rather than fall silent for the day
        if (ctx && speakAmharic && clips.size < 30) {
            clipsRef.current = loadAmharicClips(ctx);
            clips = await clipsRef.current.catch(() => new Map() as Clips);
        }
        for (const p of people) {
            const service = services?.find(sv => sv._id === String(p.serviceId));
            const point = callPoint(service?.category);
            const desk = p.assignedDeskNumber ? deskName(service?.deskLabels, p.assignedDeskNumber) : '';
            // An own name ("Window 2", "Dr. Hana") is said as it is; a bare
            // number gets the sector's word, "room 2"
            const named = Boolean(p.assignedDeskNumber && service?.deskLabels?.[p.assignedDeskNumber - 1]?.trim());
            const n = formatTicket(p.queueNumber);
            // Amharic from the recorded clips when they cover this call, else
            // the device's own Amharic voice if it has one
            const seq = speakAmharic && ctx && ctx.state === 'running'
                ? callClips(
                    clips,
                    p.queueNumber,
                    p.assignedDeskNumber ? placeOf(point.en, service?.deskLabels?.[p.assignedDeskNumber - 1], p.assignedDeskNumber) : null,
                    point.en,
                )
                : null;
            let saidAmharic = false;
            if (seq && ctx) {
                await playClips(ctx, clips, seq);
                saidAmharic = true;
            } else if (speakAmharic && amVoice) {
                await say(!desk ? `ቁጥር ${n}። ወደ ${point.amThe} ${point.amVerb}።` : `ቁጥር ${n}። ወደ ${named ? desk : `${point.am} ${desk}`} ${point.amVerb}።`, 'am-ET', amVoice);
                saidAmharic = true;
            }
            // English when asked for, or as the last resort so a call is never
            // silent (a number past the recordings on a device with no
            // Amharic voice)
            if (speakEnglish || !saidAmharic) {
                await say(!desk ? `Number ${n}. Please come in.` : `Number ${n}. Please go to ${named ? desk : `${point.en} ${desk}`}.`, 'en-US', enVoice);
            }
        }
    }).catch(() => {});
};

// After the reminder's single note, not on top of it
const REPEAT_AFTER_MS = 800;


/**
 * The one-time setting that lets this browser play the call sound without a
 * key press on every load. Shown on the screen while sound is held back, for
 * whoever set the TV up.
 */
function autoplaySteps(ua: string): string {
    // TVs first: their browsers call themselves Chrome or Safari too.
    // Just the menu path, in the device's own (English) words.
    if (/Tizen|Web0S|webOS|VIDAA|SMART-TV|SmartTV/i.test(ua)) return 'Android TV stick + Fully Kiosk → Autoplay Videos';
    if (/Android/.test(ua) && (/; wv\)|\bTV\b|AFT|BRAVIA|GoogleTV|AndroidTV/i.test(ua) || !/Chrome\//.test(ua))) return 'Fully Kiosk → Web Content Settings → Autoplay Videos';
    if (/Android/.test(ua)) return 'Chrome ⋮ → Add to Home screen';
    if (/Edg\//.test(ua)) return 'Edge Settings → Media autoplay → Allow';
    if (/Firefox\//.test(ua)) return 'lock icon → Autoplay → Allow Audio and Video';
    if (/OPR\/|SamsungBrowser/.test(ua)) return 'browser settings → allow autoplay for this site';
    if (/Chrome\//.test(ua)) return 'Chrome ⋮ → Cast, save and share → Install page as app';
    if (/Safari\//.test(ua)) return 'Safari → Settings for this website → Auto-Play → Allow All';
    return 'browser settings → allow autoplay for this site';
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
    const amClipsRef = useRef<Promise<Clips>>(Promise.resolve(new Map()));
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
        if (!ctx || ctx.state !== 'running') return;
        chime(ctx, notes, volume);
    }, []);

    // The call recording, through the same unlocked audio context as the chime.
    // A call right after the page opens can beat the download, so wait for it
    // (briefly) rather than chime; the chime is for when it can't load at all.
    const playCall = useCallback(() => {
        const ctx = audioRef.current;
        if (!ctx || ctx.state !== 'running') return;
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
        const called = prev ? next.serving.filter(p => !prev.serving.some(q => q._id === p._id)) : [];
        if (called.length > 0) {
            playCall();
            speakCalls(called, next.services, audioRef.current, amClipsRef);
        }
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
        amClipsRef.current = loadAmharicClips(ctx);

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

    // A TV board is never meant to sleep, kiosk mode or not
    useWakeLock(true);


    const toggleFullScreen = () => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen();
    };

    // Newest call on top, by the server's call time so the order survives a
    // reload; numbers called before the server recorded it fall back to when
    // this screen saw them. Someone who has come up is at the counter and no
    // longer needs the screen, so once staff mark them arrived they leave it.
    const callOrder = (p: QueuePerson) => (p.calledAt ? Date.parse(p.calledAt) : calledAt.get(p._id) ?? 0);
    const called = queue.serving.filter(p => !p.arrivedAt).sort((a, b) => callOrder(b) - callOrder(a));
    const isOverdue = (p: QueuePerson) => !p.arrivedAt && now - (calledAt.get(p._id) ?? now) >= NO_SHOW_MS;
    const overdueKey = called.filter(isOverdue).map(p => p._id).join();

    // Nudge the room about numbers that haven't come up: one soft note and
    // the call said again, at most once a minute, a couple of times per number.
    useEffect(() => {
        if (!overdueKey || now - lastReminderRef.current < REMIND_EVERY_MS) return;
        const reminders = remindersRef.current;
        const due = overdueKey.split(',').filter(id => (reminders.get(id) ?? 0) < MAX_REMINDERS);
        if (!due.length) return;
        due.forEach(id => reminders.set(id, (reminders.get(id) ?? 0) + 1));
        lastReminderRef.current = now;
        play(REMIND_CHIME, 0.12);
        const ctx = audioRef.current;
        if (ctx && ctx.state === 'running') {
            speakCalls(queue.serving.filter(p => due.includes(p._id)), queue.services, ctx, amClipsRef, REPEAT_AFTER_MS);
        }
    }, [overdueKey, now, play, queue.serving, queue.services]);

    const clock = addisClock(now);
    const services = queue.services ?? [];
    const multiService = services.length > 1;
    const serviceOf = (id?: string) => services.find(sv => sv._id === String(id));
    const pointFor = (p: QueuePerson) => callPoint(serviceOf(p.serviceId)?.category ?? services[0]?.category);
    const totalWaiting = queue.waiting.length;
    const portrait = stage.width < stage.height;
    // The "press OK for sound" card floats at the bottom; keep a row clear
    // for it until sound is on
    // Any board, not only the kiosk link: the plain TV link stayed silent
    // and never said why
    const soundHint = !soundOn;
    // How many rows fit in a board, worked out on the fixed canvas so every
    // TV shows the same; landscape splits into two boards when there are more
    const tableH = stage.height - HEADER_H - MAIN_PAD_Y * 2 - TABLE_HEAD_H - MORE_LINE_H - (soundHint ? SOUND_CARD_H : 0);
    const perColumn = Math.max(1, Math.floor(tableH / ROW_H));
    const twoColumns = !portrait && called.length > perColumn;
    const shown = called.slice(0, twoColumns ? perColumn * 2 : perColumn);
    const hiddenCount = called.length - shown.length;
    const columnsOfRows = twoColumns ? [shown.slice(0, perColumn), shown.slice(perColumn)] : [shown];
    // With only a few calls the rows grow to fill the screen, all alike,
    // and read from further away; they shrink back as more are called
    const rowsTall = twoColumns ? perColumn : Math.max(1, shown.length);
    const scale = Math.min(MAX_ROW_SCALE, Math.max(1, Math.floor(tableH / rowsTall) / ROW_H));
    const row = {
        height: Math.round(ROW_H * scale),
        number: Math.round(ROW.number * scale),
        place: Math.round(ROW.place * scale),
        sub: Math.round(ROW.sub * scale),
        // The pill barely grows: it is a status, and the place needs the room
        badge: Math.round(ROW.badge * Math.min(scale, 1.2)),
        badgeW: Math.round(BADGE_W * Math.min(scale, 1.2)),
    };
    // When every service is one sector the heading names the place ("ክፍል ·
    // Room") and each row needs only which one: "1", "204 · Dr. Abebe"
    const sectors = new Set(services.map(sv => sv.category ?? 'OTHER'));
    const boardPoint = sectors.size <= 1 ? callPoint(services[0]?.category) : null;
    // Columns: the number as wide as the longest ticket on screen (never
    // narrower than its heading, except on a split screen, where the heading
    // stacks), then the place
    const digits = Math.max(1, ...shown.map(p => formatTicket(p.queueNumber).length));
    const numberW = Math.max(twoColumns ? 0 : NUMBER_HEAD_W, Math.round(row.number * (0.62 * digits + 0.6)));
    const gridColumns = `${numberW}px minmax(0, 1fr) auto`;
    const columnWidth = twoColumns ? (stage.width - SAFE_X * 2 - COLUMN_GAP) / 2 : stage.width - SAFE_X * 2;
    // Written out, never a bare number, so it can't be mistaken for a ticket
    const waitingText = `${totalWaiting} ሰው ይጠብቃሉ · ${totalWaiting} waiting`;

    // A row: the ticket, then where to go, in Amharic with the English under it
    const renderRow = (person: QueuePerson, index: number) => {
        const point = pointFor(person);
        const desk = person.assignedDeskNumber ? deskName(serviceOf(person.serviceId)?.deskLabels, person.assignedDeskNumber) : '';
        const overdue = isOverdue(person);
        const service = multiService ? serviceOf(person.serviceId)?.name : '';
        // No number when the place has one desk (or none was picked): still
        // say where, in the sector's word, "go to the room"
        const main = !desk ? `ወደ ${point.amThe} ${point.amVerb}` : boardPoint ? desk : `${point.am} ${desk}`;
        const sub = [!desk ? `Please go to the ${point.en}` : boardPoint ? '' : `${capitalize(point.en)} ${desk}`, service].filter(Boolean).join(' · ');
        // A place is never cut: it shrinks a little to fit on one line, and
        // failing that wraps onto two, smaller, with the English making way
        const placeRoom = columnWidth - CELL_X * 2 - numberW - (overdue ? row.badgeW : 0);
        const oneLine = Math.min(row.place, Math.floor(placeRoom / textEm(main)));
        const wraps = oneLine < Math.round(ROW.place * 0.75);
        // Two wrapped lines must fit in the row's height as well as its width
        const twoLinesMax = Math.floor((row.height - 12) / (2 * 1.1));
        // A word can't break, so a wrapped place is also sized for its longest
        // word: otherwise "Window" ran into the "Waiting for you" badge
        const longestWord = Math.max(...main.split(' ').map(textEm));
        const placeSize = wraps ? Math.max(24, Math.min(Math.round(row.place * 0.77), twoLinesMax, Math.floor((2 * placeRoom) / (textEm(main) * 1.15)), Math.floor(placeRoom / longestWord))) : oneLine;
        // The English / service line shrinks to fit the width rather than
        // vanishing (a phone held upright), down to a size still readable
        const subSize = sub && !wraps ? Math.min(row.sub, Math.floor(placeRoom / textEm(sub))) : 0;
        const subFits = subSize >= 16;
        // Both lines must fit in the row's height: sized for the place alone,
        // the second line overflowed it, pushing the place up past the number
        // and clipping the service name off the bottom of the board
        const placeFinal = subFits ? Math.min(placeSize, Math.floor((row.height - 16 - subSize * 1.25) / 1.15)) : placeSize;
        return (
            <div
                key={person._id}
                // A new call glows as it arrives; a late one stays red
                className={`grid items-center border-t border-white/10 ${
                    overdue ? 'bg-red-600/20 text-red-50' : index % 2 ? 'bg-white/2.5' : ''
                } animate-[pulse_1s_ease-in-out_3]`}
                style={{ height: row.height, gridTemplateColumns: gridColumns, padding: `0 ${CELL_X}px` }}
            >
                <div className={`font-black tabular-nums ${overdue ? 'text-red-200' : 'text-white'}`} style={{ fontSize: row.number, lineHeight: 1 }}>
                    {formatTicket(person.queueNumber)}
                </div>
                <div className="min-w-0">
                    <div className={`font-black ${wraps ? '' : 'whitespace-nowrap'} ${overdue ? 'text-red-50' : 'text-emerald-300'}`} style={{ fontSize: placeFinal, lineHeight: wraps ? 1.1 : 1.15 }}>{main}</div>
                    {subFits && <div className="font-semibold text-slate-400 whitespace-nowrap" style={{ fontSize: subSize, lineHeight: 1.25 }}>{sub}</div>}
                </div>
                {overdue ? (
                    <div className="rounded-full bg-red-600 text-white font-bold text-center whitespace-nowrap" style={{ fontSize: row.badge, lineHeight: 1.2, padding: '8px 22px' }}>
                        <div>እየጠበቅንዎ ነው</div>
                        <div className="font-semibold text-red-100" style={{ fontSize: Math.round(row.badge * 0.8) }}>Waiting for you</div>
                    </div>
                ) : <div />}
            </div>
        );
    };

    // The board's heading, on the rows' own columns; one per board
    const headLabel = (am: string, en: string) => twoColumns ? (
        <div className="whitespace-nowrap" style={{ fontSize: 26, lineHeight: 1.05 }}>
            {am}<div className="text-slate-400 font-bold" style={{ fontSize: 20 }}>{en}</div>
        </div>
    ) : (
        <div className="whitespace-nowrap" style={{ fontSize: 32 }}>
            {am} <span className="text-slate-400 font-bold" style={{ fontSize: 24 }}>· {en}</span>
        </div>
    );
    const renderHead = () => (
        <div
            className="grid items-center font-black text-slate-100 bg-white/6"
            style={{ height: TABLE_HEAD_H, gridTemplateColumns: gridColumns, padding: `0 ${CELL_X}px` }}
        >
            {headLabel('ቁጥር', 'Number')}
            {boardPoint ? headLabel(boardPoint.am, capitalize(boardPoint.en)) : headLabel('ወደ', 'Go to')}
            <div />
        </div>
    );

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
                <header className="flex items-center justify-between gap-8 border-b-2 border-white/10 shrink-0" style={{ height: HEADER_H, padding: `0 ${SAFE_X}px` }}>
                    <div className="text-slate-200 font-bold whitespace-nowrap" style={{ fontSize: 36, lineHeight: 1.1 }}>{clock.date}</div>
                    <div className="flex items-center gap-6 shrink-0">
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
                        <div className="flex flex-col" style={{ gap: 16 }}>
                            {/* Newest first, top to bottom, then down the second board */}
                            <div className="grid items-start" style={{ gridTemplateColumns: twoColumns ? '1fr 1fr' : '1fr', columnGap: COLUMN_GAP }}>
                                {columnsOfRows.map((rows, c) => (
                                    <div key={c} className="min-w-0 rounded-3xl border-2 border-white/10 bg-white/3 overflow-hidden">
                                        {renderHead()}
                                        {rows.map(renderRow)}
                                    </div>
                                ))}
                            </div>
                            {/* Under the table, never in it: how many wait, and how many calls didn't fit */}
                            {(totalWaiting > 0 || hiddenCount > 0) && (
                                <div className="flex justify-center gap-10 text-slate-300 font-bold whitespace-nowrap" style={{ fontSize: 26 }}>
                                    {totalWaiting > 0 && <span>{waitingText}</span>}
                                    {hiddenCount > 0 && <span className="text-slate-400">+ {hiddenCount} ተጨማሪ · more called</span>}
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
                        <Volume2 className="w-8 h-8 shrink-0 text-emerald-400" aria-hidden="true" />
                        <div className="min-w-0">
                            <div className="font-bold whitespace-nowrap" style={{ fontSize: 22 }}>
                                ድምፅ ለማብራት ማያውን ይንኩ ወይም OK ይጫኑ <span className="text-slate-400">· Tap the screen or press OK to turn on sound</span>
                            </div>
                            <div className="text-slate-400 truncate" style={{ fontSize: 17 }}>
                                <span className="font-bold text-slate-300">ራስ-ሰር ድምፅ · Automatic sound:</span> {AUTOPLAY_STEPS}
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
