import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QueueCache } from '../../utils/queueCache';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { gregorianToEthiopian, getEthiopianMonthName, standardToEthiopianTime } from '../../utils/ethiopian';
import { Hand, Hourglass, Maximize, Megaphone, Minimize } from 'lucide-react';
import { formatTicket } from '../../utils/ticket';

interface QueuePerson {
    _id: string;
    queueNumber: number;
    appointmentDate: string;
    status: 'WAITING' | 'SERVING';
    userId?: { firstName?: string; fatherName?: string };
    assignedDeskNumber?: number;
}

interface QueuePayload {
    serving: QueuePerson[];
    waiting: QueuePerson[];
}

// Beyond ten simultaneous calls the numbers are too small to read from the back
// of a waiting room, which defeats the point of the board.
const MAX_SERVING_SHOWN = 10;

export default function QueueDisplay() {
    const { t } = useTranslation();
    const displayLang = 'am'; // Force Amharic for display (news stays in original language)
    const { serviceId: slugParam } = useParams<{ serviceId: string }>();
    const [queue, setQueue] = useState<QueuePayload>({ serving: [], waiting: [] });
    const [error, setError] = useState('');
    const [isFullScreen, setIsFullScreen] = useState(false);
    const [flashIds, setFlashIds] = useState<string[]>([]);
    const [currentTime, setCurrentTime] = useState(() => new Date().toISOString());
    const [newsIndex, setNewsIndex] = useState(0);
    const [newsItems, setNewsItems] = useState<string[]>([]);
    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    const prevWaitingIdsRef = useRef<Set<string>>(new Set());
    const hasInitializedRef = useRef(false);
    const prevServingIdsRef = useRef<Set<string>>(new Set());
    const audioContextRef = useRef<AudioContext | null>(null);
    const canPlaySoundRef = useRef(false);
    const servingTimestampsRef = useRef<Map<string, number>>(new Map());
    // Timers scheduled from data-change effects (flash highlights, staggered
    // announcements). Tracked so they can be cancelled on unmount instead of
    // firing against a torn-down component.
    const pendingTimersRef = useRef<Set<number>>(new Set());
    const queueSignatureRef = useRef<string>('');
    const { isOnline } = useNetworkStatus();
    const isKiosk = useMemo(() => {
        if (typeof window === 'undefined') return false;
        const params = new URLSearchParams(window.location.search);
        return params.get('kiosk') === '1';
    }, []);
    // Show prompt for kiosk mode
    const [showKioskPrompt, setShowKioskPrompt] = useState(isKiosk);
    const hasNews = newsItems.length > 0;
    // The 20s rotation below only wraps newsIndex on its next tick, so a shrunk
    // news list would be read past the end. Clamp at the point of use.
    const safeNewsIndex = hasNews ? newsIndex % newsItems.length : 0;

    // setTimeout that deregisters itself and can be cancelled wholesale on unmount.
    const schedule = useCallback((fn: () => void, delay: number) => {
        const id = window.setTimeout(() => {
            pendingTimersRef.current.delete(id);
            fn();
        }, delay);
        pendingTimersRef.current.add(id);
    }, []);

    useEffect(() => {
        const timers = pendingTimersRef.current;
        return () => {
            timers.forEach(id => window.clearTimeout(id));
            timers.clear();
        };
    }, []);

    const formatNumber = (value: number | undefined) => {
        if (value === undefined || value === null) return ', ';
        return String(value); // Simple numbers: 1, 2, 3... not 001, 002, 003
    };

    const playAnnouncementSound = useCallback(() => {
        if (!canPlaySoundRef.current || !isKiosk) return;

        try {
            const audio = new Audio('/announcement.mp3');
            audio.volume = 1.0;
            audio.play().catch(error => {
                console.error('[QueueDisplay] Failed to play announcement:', error);
            });
        } catch (error) {
            console.error('[QueueDisplay] Announcement exception:', error);
        }
    }, [isKiosk]);

    // `t` changes identity on every language switch. Reading it through a ref
    // keeps loadQueue stable, so the SSE connection and poll below are not torn
    // down and rebuilt whenever the language changes.
    const tRef = useRef(t);
    useEffect(() => { tRef.current = t; }, [t]);

    const loadQueue = useCallback(async () => {
        if (!slugParam) return;

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);

            const res = await fetch(`${baseUrl}/public/queue?slug=${encodeURIComponent(slugParam)}`, {
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!res.ok) throw new Error('Failed to load queue');

            const data = await res.json();
            const serving = Array.isArray(data.serving)
                ? data.serving
                : data.serving ? [data.serving] : [];
            const queueData: QueuePayload = { serving, waiting: data.waiting || [] };

            QueueCache.save(slugParam, queueData);
            setError('');
            // The poll below is a safety net that usually returns unchanged data.
            // Skip the state update in that case so the tree does not re-render.
            const signature = JSON.stringify(queueData);
            if (signature !== queueSignatureRef.current) {
                queueSignatureRef.current = signature;
                setQueue(queueData);
            }
        } catch {
            const cachedData = QueueCache.load(slugParam);
            if (cachedData) {
                setQueue(cachedData);
                const cacheAge = QueueCache.getAge(slugParam);
                const ageMinutes = cacheAge ? Math.round(cacheAge / 1000 / 60) : 0;
                setError(tRef.current('queueDisplay.loadError') + ` (Cached ${ageMinutes}m ago)`);
            } else {
                setError(tRef.current('queueDisplay.loadError'));
            }
        }
    }, [slugParam, baseUrl]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch; loadQueue only sets state after its request settles and is shared with the SSE and poll paths
        loadQueue();
        // No polling here - SSE handles real-time updates (see below)
    }, [slugParam, loadQueue]);

    // `isOnline` is read inside the poll callback rather than being an effect
    // dependency: making it a dependency tore down and rebuilt the SSE
    // connection on every network-status flap.
    const isOnlineRef = useRef(isOnline);
    useEffect(() => { isOnlineRef.current = isOnline; }, [isOnline]);

    useEffect(() => {
        if (!slugParam) return;

        let events: EventSource | null = null;
        let reconnectAttempts = 0;
        let reconnectTimer: number | null = null;
        let pollInterval: number | null = null;
        let destroyed = false;
        const MAX_RECONNECT_ATTEMPTS = 10;
        const RECONNECT_INTERVAL = 5000;
        // SSE (`queue-updated`) is the real-time path. This poll only covers the
        // case where SSE is silently dead, so it runs at a low frequency —
        // it used to fire every 2s, which meant 30 requests/minute per screen.
        const POLL_INTERVAL = 30000;

        const startPolling = () => {
            if (pollInterval) return;
            pollInterval = window.setInterval(() => {
                if (isOnlineRef.current) {
                    void loadQueue();
                }
            }, POLL_INTERVAL);
        };

        const stopPolling = () => {
            if (pollInterval) {
                window.clearInterval(pollInterval);
                pollInterval = null;
            }
        };

        const connect = () => {
            if (destroyed) return;
            try {
                events = new EventSource(`${baseUrl}/public/queue/events?slug=${encodeURIComponent(slugParam)}`);

                events.addEventListener('queue-updated', () => {
                    reconnectAttempts = 0;
                    void loadQueue();
                });

                events.addEventListener('open', () => {
                    reconnectAttempts = 0;
                });

                events.addEventListener('error', () => {
                    events?.close();
                    events = null;

                    if (!destroyed && reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
                        reconnectAttempts++;
                        reconnectTimer = window.setTimeout(connect, RECONNECT_INTERVAL);
                    }
                });
            } catch (error) {
                console.error('[QueueDisplay] Failed to create SSE connection:', error);
            }
        };

        // Start both SSE and polling
        connect();
        startPolling();

        return () => {
            // `destroyed` and clearing the reconnect timer are both required:
            // without them a pending reconnect fires after cleanup and opens an
            // EventSource this cleanup can no longer reach, leaking one
            // connection per teardown on a display left running for days.
            destroyed = true;
            if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
            events?.close();
            stopPolling();
        };
    }, [slugParam, baseUrl, loadQueue]);

    useEffect(() => {
        const onFullScreenChange = () => {
            setIsFullScreen(Boolean(document.fullscreenElement));
        };
        document.addEventListener('fullscreenchange', onFullScreenChange);
        return () => document.removeEventListener('fullscreenchange', onFullScreenChange);
    }, []);

    useEffect(() => {
        if (!isKiosk) return;
        const refreshId = window.setInterval(() => {
            window.location.reload();
        }, 10 * 60 * 1000);
        return () => window.clearInterval(refreshId);
    }, [isKiosk]);

    useEffect(() => {
        if (!isKiosk) return;
        let wakeLock: WakeLockSentinel | null = null;

        const requestWakeLock = async () => {
            try {
                if ('wakeLock' in navigator) {
                    wakeLock = await navigator.wakeLock.request('screen');
                }
            } catch {
                // If unsupported or denied, kiosk still works without it.
            }
        };

        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                requestWakeLock();
            }
        };

        requestWakeLock();
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            document.removeEventListener('visibilitychange', onVisibilityChange);
            if (wakeLock) {
                wakeLock.release().catch(() => {});
            }
        };
    }, [isKiosk]);

    useEffect(() => {
        const enableAudioAndFullscreen = async () => {
            canPlaySoundRef.current = true;
            setShowKioskPrompt(false);

            if (audioContextRef.current?.state === 'suspended') {
                audioContextRef.current.resume().catch(() => {});
            }

            // Also enter fullscreen for kiosk mode on first interaction
            if (isKiosk && !document.fullscreenElement) {
                try {
                    await document.documentElement.requestFullscreen();
                } catch (error) {
                    console.error('Failed to enter fullscreen:', error);
                }
            }
        };
        window.addEventListener('click', enableAudioAndFullscreen, { once: true });
        window.addEventListener('touchstart', enableAudioAndFullscreen, { once: true });
        return () => {
            window.removeEventListener('click', enableAudioAndFullscreen);
            window.removeEventListener('touchstart', enableAudioAndFullscreen);
        };
    }, [isKiosk]);

    useEffect(() => {
        const currentIds = new Set(queue.waiting.map(item => item._id));
        if (!hasInitializedRef.current) {
            hasInitializedRef.current = true;
            prevWaitingIdsRef.current = currentIds;
            return;
        }
        const newEntries = queue.waiting.filter(item => !prevWaitingIdsRef.current.has(item._id));
        if (newEntries.length > 0) {
            newEntries.forEach(item => {
                setFlashIds(prev => (prev.includes(item._id) ? prev : [...prev, item._id]));
                schedule(() => {
                    setFlashIds(prev => prev.filter(id => id !== item._id));
                }, 8000);
            });
        }
        prevWaitingIdsRef.current = currentIds;
    }, [queue.waiting, schedule]);

    useEffect(() => {
        const currentServingIds = new Set(queue.serving.map(item => item._id));
        const now = Date.now();

        if (!hasInitializedRef.current) {
            prevServingIdsRef.current = currentServingIds;
            // Initialize timestamps for existing serving
            queue.serving.forEach(item => {
                servingTimestampsRef.current.set(item._id, now);
            });
            return;
        }

        const newServing = queue.serving.filter(item => !prevServingIdsRef.current.has(item._id));

        // Track timestamps for newly called customers
        if (newServing.length > 0) {
            newServing.forEach(person => {
                servingTimestampsRef.current.set(person._id, now);
            });

            // Play announcement sound for each newly called customer
            newServing.forEach((_person, index) => {
                schedule(() => {
                    playAnnouncementSound();
                }, index * 4000); // Stagger announcements by 4 seconds if multiple
            });
        }

        // Clean up timestamps for customers no longer serving
        const removedIds = Array.from(prevServingIdsRef.current).filter(id => !currentServingIds.has(id));
        removedIds.forEach(id => {
            servingTimestampsRef.current.delete(id);
        });

        prevServingIdsRef.current = currentServingIds;
    }, [queue.serving, schedule, playAnnouncementSound]);

    useEffect(() => {
        const rotateId = window.setInterval(() => {
            setNewsIndex(prev => (newsItems.length === 0 ? 0 : (prev + 1) % newsItems.length));
        }, 20000);
        return () => window.clearInterval(rotateId);
    }, [newsItems.length]);

    useEffect(() => {
        const tickId = window.setInterval(() => {
            setCurrentTime(new Date().toISOString());
        }, 1000);
        return () => window.clearInterval(tickId);
    }, []);

    useEffect(() => {
        const loadNews = async () => {
            try {
                const res = await fetch(`${baseUrl}/public/news`);
                if (!res.ok) return;
                const data = await res.json();
                if (Array.isArray(data.items)) {
                    setNewsItems(data.items.filter(() => true));
                }
            } catch {
                // Ignore news errors.
            }
        };
        loadNews();
        const refreshId = window.setInterval(loadNews, 5 * 60 * 1000);
        return () => window.clearInterval(refreshId);
    }, [baseUrl]);

    const toggleFullScreen = async () => {
        if (document.fullscreenElement) {
            await document.exitFullscreen();
            return;
        }
        await document.documentElement.requestFullscreen();
    };

    // Format Ethiopian date and time using Ethiopian timezone (UTC+3)
    const getEthiopianDateTime = () => {
        try {
            const now = new Date(currentTime);

            // Get time components in Ethiopian timezone (Africa/Addis_Ababa, UTC+3)
            const formatter = new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Africa/Addis_Ababa',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false
            });

            const parts = formatter.formatToParts(now);
            const year = parseInt(parts.find(p => p.type === 'year')?.value || '0', 10);
            const month = parseInt(parts.find(p => p.type === 'month')?.value || '0', 10);
            const day = parseInt(parts.find(p => p.type === 'day')?.value || '0', 10);
            const standardHour = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10);
            const minute = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
            const second = parseInt(parts.find(p => p.type === 'second')?.value || '0', 10);

            // Convert the Ethiopian timezone date to Ethiopian calendar
            const addisDate = new Date(year, month - 1, day);
            const ethiopianDate = gregorianToEthiopian(addisDate);
            const monthName = getEthiopianMonthName(ethiopianDate.month, displayLang);

            // Format time based on language
            let time: string;
            if (displayLang === 'am') {
                // For Amharic: Show Ethiopian time (day starts at 6 AM)
                const ethTime = standardToEthiopianTime(standardHour, minute);
                const periodLabel = ethTime.period === 'day' ? 'ከቀኑ' : 'ከሌሊቱ';
                time = `${ethTime.formatted}:${String(second).padStart(2, '0')} ${periodLabel}`;
            } else {
                // For English: Show standard 12-hour time (familiar format)
                const period = standardHour >= 12 ? 'PM' : 'AM';
                const hour12 = standardHour === 0 ? 12 : standardHour > 12 ? standardHour - 12 : standardHour;
                time = `${hour12}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')} ${period}`;
            }

            // Format date as YYYY Month DD
            const date = `${ethiopianDate.year} ${monthName} ${ethiopianDate.day}`;

            return { time, date };
        } catch {
            return { time: '--:--:--', date: '' };
        }
    };

    // Filter serving list to only show people called within last 2 minutes
    const [displayServing, setDisplayServing] = useState<QueuePerson[]>([]);

    useEffect(() => {
        const updateDisplayServing = () => {
            const now = Date.now();
            const DISPLAY_DURATION = 120000; // 2 minutes (120 seconds)

            const filtered = queue.serving.filter(person => {
                const calledTime = servingTimestampsRef.current.get(person._id);
                if (!calledTime) return false;
                return (now - calledTime) < DISPLAY_DURATION;
            });

            // This runs once a second purely to expire entries past the 2-minute
            // window. Replacing the array unconditionally re-rendered the whole
            // display every second; only commit when the membership changed.
            setDisplayServing(prev => {
                if (prev.length === filtered.length && prev.every((p, i) => p._id === filtered[i]._id)) {
                    return prev;
                }
                return filtered;
            });
        };

        updateDisplayServing();

        // Update every second to expire entries once their 2-minute window ends
        const intervalId = setInterval(updateDisplayServing, 1000);

        return () => clearInterval(intervalId);
    }, [queue.serving]);

    // Repeat announcement every 30 seconds for displayed customers
    // Runs continuously, doesn't reset when serving list changes
    const queueServingRef = useRef(queue.serving);
    useEffect(() => { queueServingRef.current = queue.serving; }, [queue.serving]);

    useEffect(() => {
        if (!isKiosk) return;

        const repeatInterval = setInterval(() => {
            const now = Date.now();
            const DISPLAY_DURATION = 120000; // 2 minutes

            // Get current serving customers within display window
            const currentDisplayed = queueServingRef.current.filter(person => {
                const calledTime = servingTimestampsRef.current.get(person._id);
                if (!calledTime) return false;
                return (now - calledTime) < DISPLAY_DURATION;
            });

            if (currentDisplayed.length > 0) {
                currentDisplayed.forEach((_, index) => {
                    schedule(playAnnouncementSound, index * 4000);
                });
            }
        }, 30000); // Repeat every 30 seconds - NEVER cleared unless component unmounts

        return () => { clearInterval(repeatInterval); };
    }, [isKiosk, schedule, playAnnouncementSound]); // Only setup once when component mounts (if in kiosk mode)

    const ethiopianDateTime = getEthiopianDateTime();
    const hasServing = displayServing.length > 0;
    const hasWaiting = queue.waiting.length > 0;

    // Smart waiting display: Show most relevant numbers
    // If serving, show fewer to fit both on screen
    // Two rows of chips when calls are on screen, more when they are not. The
    // grid stretches them to fill the band, so the section does not leave a dead
    // strip above the ticker.
    const maxWaitingToShow = hasServing ? 16 : 24;
    const totalWaiting = queue.waiting.length;
    const upNext = queue.waiting.slice(0, maxWaitingToShow);
    const hiddenCount = totalWaiting - upNext.length;

    // Dynamic grid and sizing - MORE COMPACT when both sections exist
    const getResponsiveLayout = (count: number, bothSectionsExist: boolean) => {
        // If both sections exist, use more compact sizing
        if (bothSectionsExist) {
            if (count === 0) return { cols: 'grid-cols-1', size: 'text-6xl', padding: 'p-4' };
            if (count <= 6) return { cols: 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6', size: 'text-5xl', padding: 'p-3' };
            if (count <= 10) return { cols: 'grid-cols-4 sm:grid-cols-5 lg:grid-cols-8 xl:grid-cols-10', size: 'text-4xl', padding: 'p-2' };
            return { cols: 'grid-cols-5 sm:grid-cols-6 lg:grid-cols-10 xl:grid-cols-12', size: 'text-3xl', padding: 'p-2' };
        }
        // If only waiting (no serving), use larger sizes
        if (count === 0) return { cols: 'grid-cols-1', size: 'text-8xl', padding: 'p-6' };
        if (count <= 6) return { cols: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6', size: 'text-8xl', padding: 'p-6' };
        if (count <= 12) return { cols: 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8', size: 'text-7xl', padding: 'p-5' };
        if (count <= 15) return { cols: 'grid-cols-4 sm:grid-cols-5 lg:grid-cols-8 xl:grid-cols-10', size: 'text-6xl', padding: 'p-4' };
        return { cols: 'grid-cols-5 sm:grid-cols-6 lg:grid-cols-10 xl:grid-cols-12', size: 'text-5xl', padding: 'p-3' };
    };

    const layout = getResponsiveLayout(upNext.length, hasServing && hasWaiting);

    // Serving card sizes — horizontal layout, optimised for 1–6 simultaneous counters

    // Grid shape for the calls on screen. Kept close to square so cells stay
    // legible from across a room on a wide TV and on a portrait panel alike.
    const servingGrid = (n: number) => {
        if (n <= 1) return { cols: 1, rows: 1 };
        if (n === 2) return { cols: 2, rows: 1 };
        if (n <= 4) return { cols: 2, rows: 2 };
        if (n <= 6) return { cols: 3, rows: 2 };
        if (n <= 8) return { cols: 4, rows: 2 };
        return { cols: 5, rows: 2 };
    };

    // Type scales off the cell the number has to live in rather than a fixed
    // step per count, so the same board fills a 1080p TV, a 4:3 lobby panel and
    // a portrait screen without anything clipping or swimming in space.
    // widthShare is the share of the viewport one cell may use, divided by how
    // many character widths have to fit across it. A card carries a three-digit
    // queue number, an arrow and a desk number — roughly 3.4em all told — so the
    // per-column budget is far smaller than the cell itself. Sizing off the cell
    // width alone clipped the leading digit at five columns.
    const fitFont = (cols: number, rows: number, widthShare: number, heightShare: number) =>
        `min(${(widthShare / cols).toFixed(2)}vw, ${(heightShare / rows).toFixed(1)}vh)`;

    return (
        <div className="h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white flex flex-col overflow-hidden">
            {/* Kiosk Mode Activation Prompt */}
            {showKioskPrompt && (
                <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center cursor-pointer backdrop-blur-sm">
                    <div className="text-center space-y-8 px-12">
                        <Hand className="w-40 h-40 mx-auto text-white animate-pulse" aria-hidden="true" />
                        <div className="text-6xl font-black text-emerald-400">ስክሪኑን ይንኩ</div>
                        <div className="text-4xl text-slate-300">Tap anywhere to start</div>
                    </div>
                </div>
            )}

            {/* Header - Compact */}
            <div className="bg-slate-900/70 border-b border-slate-700/60 px-6 py-3 flex items-center justify-between flex-shrink-0">
                <div className="flex items-baseline gap-5">
                    <span className="text-5xl font-black text-emerald-400 tabular-nums tracking-tight">
                        {ethiopianDateTime.time}
                    </span>
                    <span className="text-2xl text-slate-300 font-bold">{ethiopianDateTime.date}</span>
                    <div className="flex items-center gap-2 ml-3">
                        <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
                        <span className="text-lg font-bold text-red-400">LIVE</span>
                    </div>
                </div>
                {!isKiosk && (
                    <button
                        type="button"
                        onClick={toggleFullScreen}
                        className="rounded-xl bg-slate-800 hover:bg-slate-700 px-5 py-2 text-base font-bold text-slate-300"
                    >
                        {isFullScreen
                            ? <Minimize className="w-5 h-5" aria-hidden="true" />
                            : <Maximize className="w-5 h-5" aria-hidden="true" />}
                    </button>
                )}
            </div>

            {error && (
                <div className="mx-6 mt-3 bg-red-950/80 border-2 border-red-700 text-red-200 px-5 py-3 rounded-2xl text-base font-bold flex items-center gap-3 flex-shrink-0">
                    <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                    {error}
                </div>
            )}

            {/* Main Content — fills remaining height */}
            <div className="flex-1 flex flex-col min-h-0 px-6 py-4 gap-4">

                {/* NOW SERVING */}
                {hasServing ? (
                    <div className={`flex flex-col gap-3 ${hasWaiting ? 'flex-[0_0_48%]' : 'flex-1 min-h-0'}`}>
                        <h2 className={`text-center font-black text-emerald-400 flex-shrink-0 ${hasWaiting ? 'text-4xl' : 'text-6xl'}`}>
                            ተጠርተዋል &nbsp;•&nbsp; NOW SERVING
                        </h2>
                        {(() => {
                            // Ten is the ceiling: past that the numbers stop being
                            // readable from the back of a waiting room, which is the
                            // only thing this screen exists to do.
                            const shown = displayServing.slice(0, MAX_SERVING_SHOWN);
                            const overflow = displayServing.length - shown.length;
                            const { cols, rows } = servingGrid(shown.length);
                            const heightShare = hasWaiting ? 34 : 62;
                            const numFont = fitFont(cols, rows, 22, heightShare);
                            const labelFont = fitFont(cols, rows, 7, heightShare * 0.2);
                            return (
                                <div className={`rounded-3xl bg-slate-900/80 border-2 border-slate-700 p-4 flex flex-col min-h-0 ${!hasWaiting ? 'flex-1' : 'flex-1'}`}>
                                    <div
                                        className="grid gap-4 flex-1 min-h-0"
                                        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                                    >
                                        {shown.map((person, index) => (
                                            <div
                                                key={person._id}
                                                className={`rounded-2xl bg-slate-950 flex flex-col items-center justify-center gap-1 relative overflow-hidden ${
                                                    // The most recent call is the one people are
                                                    // looking for, so it is the one that stands out.
                                                    index === 0
                                                        ? 'border-4 border-yellow-400 shadow-[0_0_40px_-8px] shadow-yellow-400/60'
                                                        : 'border-2 border-yellow-400/30'
                                                }`}
                                            >
                                                {/* Only the newest call is marked, and with a dot
                                                    rather than a word: the section heading already
                                                    says these are being called, and the text badge
                                                    overlapped the desk number on smaller cells. */}
                                                {index === 0 && (
                                                    <span className="absolute top-3 left-3 flex h-3 w-3">
                                                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-yellow-400 opacity-75" />
                                                        <span className="relative inline-flex h-3 w-3 rounded-full bg-yellow-400" />
                                                    </span>
                                                )}
                                                <div className="flex items-center justify-center gap-[0.35em] px-[0.25em]">
                                                    <div className="flex flex-col items-center">
                                                        <div
                                                            className="leading-none font-black text-yellow-300 tabular-nums"
                                                            style={{ fontSize: numFont }}
                                                        >
                                                            {formatTicket(person.queueNumber)}
                                                        </div>
                                                        <div className="font-bold text-slate-500" style={{ fontSize: labelFont }}>ወረፋ</div>
                                                    </div>
                                                    {/* No window (one chair, one desk): just call the number */}
                                                    {person.assignedDeskNumber ? (
                                                        <>
                                                            <div
                                                                className="font-black text-slate-600 flex-shrink-0 leading-none"
                                                                style={{ fontSize: `calc(${numFont} * 0.45)` }}
                                                            >
                                                                →
                                                            </div>
                                                            <div className="flex flex-col items-center">
                                                                <div
                                                                    className="leading-none font-black text-white tabular-nums"
                                                                    style={{ fontSize: numFont }}
                                                                >
                                                                    {formatNumber(person.assignedDeskNumber)}
                                                                </div>
                                                                <div className="font-bold text-slate-500" style={{ fontSize: labelFont }}>መስኮት</div>
                                                            </div>
                                                        </>
                                                    ) : null}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    {overflow > 0 && (
                                        <div className="mt-3 text-center font-black text-slate-400 flex-shrink-0" style={{ fontSize: labelFont }}>
                                            + {overflow} ተጨማሪ እየተስተናገዱ ነው &nbsp;•&nbsp; more being served
                                        </div>
                                    )}
                                </div>
                            );
                        })()}
                    </div>
                ) : (
                    <div className="flex-1 rounded-3xl bg-slate-800/50 flex flex-col items-center justify-center gap-6">
                        <Hourglass className="w-32 h-32 text-slate-400" aria-hidden="true" />
                        <div className="text-7xl font-black text-slate-300">እንኳን ደህና መጡ</div>
                    </div>
                )}

                {/* WAITING */}
                {hasWaiting && (
                    <div className="flex-1 flex flex-col min-h-0 gap-3">
                        <div className="flex items-center justify-center gap-4 flex-shrink-0">
                            <h2 className={`font-black text-blue-400 ${hasServing ? 'text-4xl' : 'text-6xl'}`}>
                                በመጠባበቅ ላይ &nbsp;•&nbsp; WAITING
                            </h2>
                            <span className={`bg-blue-500 text-white font-black px-4 py-1 rounded-full ${hasServing ? 'text-2xl' : 'text-4xl'}`}>
                                {totalWaiting}
                            </span>
                        </div>

                        <div className="flex-1 rounded-3xl bg-slate-800/50 p-5 overflow-hidden flex flex-col">
                            {/* Columns follow the available width rather than a fixed
                                count, so a portrait panel stacks into more rows instead
                                of squeezing ten columns into 1080px. Rows still stretch
                                to fill the band, but each chip is capped so it cannot
                                grow into a tall ribbon when there are only two rows. */}
                            <div
                                className="grid gap-3 flex-1 min-h-0 auto-rows-min content-center"
                                style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(clamp(88px, 7.5vw, 190px), 1fr))' }}
                            >
                                {upNext.map(person => {
                                    const shouldFlash = flashIds.includes(person._id);
                                    return (
                                        <div
                                            key={person._id}
                                            // A steady proportion rather than stretching to
                                            // fill: rows that stretch turn into tall ribbons on
                                            // a portrait panel. Leftover space is centred, so
                                            // the band reads as deliberate either way.
                                            style={{ aspectRatio: '5 / 2' }}
                                            className={`rounded-2xl ${layout.padding} text-center transition-all flex items-center justify-center ${
                                                shouldFlash
                                                    ? 'bg-yellow-500 scale-105 animate-pulse'
                                                    : 'bg-slate-700'
                                            }`}
                                        >
                                            <div className={`${layout.size} font-black tabular-nums leading-none ${shouldFlash ? 'text-black' : 'text-white'}`}
                                                 style={{ fontSize: `min(4.5vw, ${upNext.length > 12 ? '7' : '9'}vh)` }}>
                                                {formatTicket(person.queueNumber)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                            {hiddenCount > 0 && (
                                <div className={`mt-4 text-center font-black text-slate-400 ${hasServing ? 'text-2xl' : 'text-3xl'}`}>
                                    + {hiddenCount} ተጨማሪ &nbsp;•&nbsp; more waiting
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Footer — News Ticker */}
            <div className="bg-slate-900/90 border-t-2 border-slate-700/60 px-8 py-4 flex-shrink-0 flex items-center gap-6">
                <Megaphone className="w-8 h-8 flex-shrink-0 text-emerald-400" aria-hidden="true" />
                <span className="flex-1 text-2xl text-white font-semibold">
                    {hasNews ? newsItems[safeNewsIndex] : 'Welcome, እንኳን ደህና መጡ'}
                </span>
            </div>
        </div>
    );
}