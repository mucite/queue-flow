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
    serviceId?: string;
}

interface QueueService {
    _id: string;
    name: string;
    waitingCount: number;
}

interface QueuePayload {
    serving: QueuePerson[];
    waiting: QueuePerson[];
    services?: QueueService[];
    business?: string;
}

// Placeholder before the first load. The "new number" highlight takes its
// baseline from the first real data, not from this, or every number on
// screen would light up as new when the page opens.
const EMPTY_QUEUE: QueuePayload = { serving: [], waiting: [] };

export default function QueueDisplay() {
    const { t } = useTranslation();
    const displayLang = 'am'; // Force Amharic for display (news stays in original language)
    const { serviceId: slugParam } = useParams<{ serviceId: string }>();
    const [queue, setQueue] = useState<QueuePayload>(EMPTY_QUEUE);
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
            const queueData: QueuePayload = { serving, waiting: data.waiting || [], services: data.services || [], business: data.business || '' };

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
        if (queue.waiting === EMPTY_QUEUE.waiting) return;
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
    const services = queue.services ?? [];
    // Numbers are unique across a business's services, but on a screen that
    // shows several the service name still tells people where to go.
    const multiService = services.length > 1;
    const serviceName = (id?: string) => services.find(sv => sv._id === String(id))?.name ?? '';
    const current = displayServing[0];
    const recent = displayServing.slice(1, 5);
    const waitingFor = (id: string) => queue.waiting.filter(p => String(p.serviceId) === id);
    const totalWaiting = queue.waiting.length;

    const windowLabel = (desk?: number) => (desk ? (
        <span className="whitespace-nowrap">
            <span className="text-slate-400">መስኮት · Window</span>{' '}
            <span className="text-white">{desk}</span>
        </span>
    ) : null);

    return (
        <div className="h-screen bg-[#0b1220] text-white flex flex-col overflow-hidden" style={{ fontFeatureSettings: '"tnum"' }}>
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

            {/* Header: who this screen belongs to, and the time */}
            <header className="flex items-center justify-between gap-6 px-[3vw] py-[2vh] border-b border-white/10 flex-shrink-0">
                <div className="min-w-0">
                    <div className="font-black tracking-tight truncate" style={{ fontSize: 'clamp(22px, 3.2vh, 48px)' }}>
                        {queue.business || 'Teraye'}
                    </div>
                    {multiService && (
                        <div className="text-slate-400 truncate" style={{ fontSize: 'clamp(13px, 1.8vh, 26px)' }}>
                            {services.map(sv => sv.name).join(' · ')}
                        </div>
                    )}
                </div>
                <div className="flex items-center gap-5 flex-shrink-0">
                    <div className="text-right">
                        <div className="font-black tabular-nums text-emerald-400" style={{ fontSize: 'clamp(22px, 3.4vh, 52px)' }}>{ethiopianDateTime.time}</div>
                        <div className="text-slate-400 font-semibold" style={{ fontSize: 'clamp(12px, 1.7vh, 24px)' }}>{ethiopianDateTime.date}</div>
                    </div>
                    {!isKiosk && (
                        <button
                            type="button"
                            onClick={toggleFullScreen}
                            aria-label={isFullScreen ? 'Exit full screen' : 'Full screen'}
                            className="rounded-xl bg-white/5 hover:bg-white/10 p-3 text-slate-300"
                        >
                            {isFullScreen ? <Minimize className="w-5 h-5" aria-hidden="true" /> : <Maximize className="w-5 h-5" aria-hidden="true" />}
                        </button>
                    )}
                </div>
            </header>

            {error && (
                <div className="mx-[3vw] mt-3 bg-red-950/80 border border-red-700 text-red-200 px-5 py-3 rounded-2xl text-base font-bold flex-shrink-0">
                    {error}
                </div>
            )}

            {/* Now serving (left, the thing people look for) and up next (right).
                Stacks on a portrait panel. */}
            <main className="flex-1 min-h-0 grid gap-[2vw] p-[3vw] grid-cols-1 landscape:grid-cols-[1.7fr_1fr] grid-rows-[auto_1fr] landscape:grid-rows-1">
                <section className="min-h-0 flex flex-col gap-[2vh]">
                    <div className="font-black tracking-wide text-emerald-400 uppercase" style={{ fontSize: 'clamp(16px, 2.4vh, 36px)' }}>
                        ተጠርተዋል · Now serving
                    </div>

                    {current ? (
                        <div
                            key={current._id}
                            className="flex-1 min-h-0 rounded-[2rem] bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 ring-2 ring-emerald-400/60 flex flex-col items-center justify-center text-center px-[3vw] animate-[pulse_1s_ease-in-out_3]"
                        >
                            <div className="font-black leading-none tabular-nums text-white" style={{ fontSize: 'clamp(72px, min(20vh, 13vw), 360px)' }}>
                                {formatTicket(current.queueNumber)}
                            </div>
                            <div className="mt-[2vh] flex flex-wrap items-center justify-center gap-x-[2vw] gap-y-1 font-bold" style={{ fontSize: 'clamp(18px, 3.6vh, 56px)' }}>
                                {windowLabel(current.assignedDeskNumber)}
                                {multiService && <span className="text-emerald-300">{serviceName(current.serviceId)}</span>}
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 min-h-0 rounded-[2rem] bg-white/5 flex flex-col items-center justify-center text-center gap-4 px-6">
                            <Hourglass className="w-[8vh] h-[8vh] text-slate-500" aria-hidden="true" />
                            <div className="font-black text-slate-200" style={{ fontSize: 'clamp(24px, 5vh, 72px)' }}>እንኳን ደህና መጡ</div>
                            <div className="text-slate-400" style={{ fontSize: 'clamp(14px, 2.4vh, 32px)' }}>
                                {totalWaiting > 0 ? 'Please wait, your number will be called here' : 'Welcome'}
                            </div>
                        </div>
                    )}

                    {/* The last few calls, so someone who looked away can still find theirs */}
                    {recent.length > 0 && (
                        <div className="grid gap-[1.2vw]" style={{ gridTemplateColumns: `repeat(${Math.max(recent.length, 2)}, minmax(0, 1fr))` }}>
                            {recent.map(person => (
                                <div key={person._id} className="rounded-2xl bg-white/5 border border-white/10 px-[1.2vw] py-[1.4vh] text-center min-w-0">
                                    <div className="font-black tabular-nums leading-none" style={{ fontSize: 'clamp(24px, 5vh, 80px)' }}>{formatTicket(person.queueNumber)}</div>
                                    <div className="mt-1 text-slate-400 truncate" style={{ fontSize: 'clamp(11px, 1.6vh, 22px)' }}>
                                        {[person.assignedDeskNumber ? `Window ${person.assignedDeskNumber}` : '', multiService ? serviceName(person.serviceId) : ''].filter(Boolean).join(' · ') || 'ተጠርቷል · Called'}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <aside className="min-h-0 rounded-[2rem] bg-white/[0.04] border border-white/10 p-[2vw] flex flex-col gap-[2vh] overflow-hidden">
                    <div className="flex items-center justify-between gap-3">
                        <div className="font-black tracking-wide text-sky-300 uppercase" style={{ fontSize: 'clamp(16px, 2.4vh, 36px)' }}>
                            ቀጣይ · Up next
                        </div>
                        <span className="rounded-full bg-sky-500/20 text-sky-200 font-black px-4 py-1 tabular-nums" style={{ fontSize: 'clamp(14px, 2.2vh, 32px)' }}>
                            {totalWaiting}
                        </span>
                    </div>

                    {totalWaiting === 0 ? (
                        <div className="flex-1 flex items-center justify-center text-slate-500 text-center" style={{ fontSize: 'clamp(14px, 2.4vh, 32px)' }}>
                            የሚጠብቅ የለም · No one waiting
                        </div>
                    ) : multiService ? (
                        // One block per service: its next numbers and how many are waiting
                        <div className="flex-1 min-h-0 flex flex-col gap-[1.6vh] overflow-hidden">
                            {services.filter(sv => sv.waitingCount > 0).map(sv => {
                                const list = waitingFor(sv._id);
                                return (
                                    <div key={sv._id} className="rounded-2xl bg-white/5 px-[1.4vw] py-[1.4vh]">
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="font-bold text-white truncate" style={{ fontSize: 'clamp(14px, 2.2vh, 30px)' }}>{sv.name}</span>
                                            <span className="text-slate-400 whitespace-nowrap tabular-nums" style={{ fontSize: 'clamp(12px, 1.8vh, 24px)' }}>{sv.waitingCount} waiting</span>
                                        </div>
                                        <div className="mt-[1vh] flex flex-wrap gap-[0.8vw]">
                                            {list.slice(0, 4).map(p => (
                                                <span key={p._id} className={`rounded-xl px-[0.9vw] py-[0.6vh] font-black tabular-nums ${flashIds.includes(p._id) ? 'bg-yellow-400 text-black' : 'bg-sky-500/15 text-sky-100'}`} style={{ fontSize: 'clamp(16px, 3vh, 44px)' }}>
                                                    {formatTicket(p.queueNumber)}
                                                </span>
                                            ))}
                                            {list.length > 4 && (
                                                <span className="self-center text-slate-400" style={{ fontSize: 'clamp(12px, 1.8vh, 24px)' }}>+{list.length - 4}</span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex-1 min-h-0 grid grid-cols-2 gap-[1vw] content-start overflow-hidden">
                            {queue.waiting.slice(0, 10).map((p, i) => (
                                <div key={p._id} className={`rounded-2xl px-[1vw] py-[1.4vh] text-center font-black tabular-nums ${
                                    flashIds.includes(p._id) ? 'bg-yellow-400 text-black' : i === 0 ? 'bg-sky-500/25 text-white ring-1 ring-sky-300/50' : 'bg-white/5 text-sky-100'
                                }`} style={{ fontSize: 'clamp(20px, 4vh, 64px)' }}>
                                    {formatTicket(p.queueNumber)}
                                </div>
                            ))}
                            {totalWaiting > 10 && (
                                <div className="col-span-2 text-center text-slate-400" style={{ fontSize: 'clamp(12px, 1.8vh, 24px)' }}>
                                    + {totalWaiting - 10} ተጨማሪ · more waiting
                                </div>
                            )}
                        </div>
                    )}
                </aside>
            </main>

            {/* News ticker */}
            <footer className="border-t border-white/10 px-[3vw] py-[1.6vh] flex-shrink-0 flex items-center gap-5 bg-black/20">
                <Megaphone className="w-7 h-7 flex-shrink-0 text-emerald-400" aria-hidden="true" />
                <span className="flex-1 text-white/90 font-semibold truncate" style={{ fontSize: 'clamp(14px, 2.4vh, 32px)' }}>
                    {hasNews ? newsItems[safeNewsIndex] : 'Welcome, እንኳን ደህና መጡ'}
                </span>
                <span className="text-slate-500 text-sm whitespace-nowrap">Teraye</span>
            </footer>
        </div>
    );
}
