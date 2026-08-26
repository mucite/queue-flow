import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QueueCache } from '../../utils/queueCache';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { gregorianToEthiopian, getEthiopianMonthName, standardToEthiopianTime } from '../../utils/ethiopian';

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
    const [showKioskPrompt, setShowKioskPrompt] = useState(false);
    const { isOnline } = useNetworkStatus();
    const isKiosk = useMemo(() => {
        if (typeof window === 'undefined') return false;
        const params = new URLSearchParams(window.location.search);
        return params.get('kiosk') === '1';
    }, []);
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
        if (value === undefined || value === null) return '—';
        return String(value); // Simple numbers: 1, 2, 3... not 001, 002, 003
    };

    const playAnnouncementSound = () => {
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
    };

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
        // Show prompt for kiosk mode
        if (isKiosk) {
            setShowKioskPrompt(true);
        }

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
    }, [queue.serving, schedule]);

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
    queueServingRef.current = queue.serving;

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
    }, [isKiosk, schedule]); // Only setup once when component mounts (if in kiosk mode)

    const ethiopianDateTime = getEthiopianDateTime();
    const hasServing = displayServing.length > 0;
    const hasWaiting = queue.waiting.length > 0;

    // Smart waiting display: Show most relevant numbers
    // If serving, show fewer to fit both on screen
    const maxWaitingToShow = hasServing ? 12 : 20;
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
    const getServingCardStyle = (servingCount: number, bothExist: boolean) => {
        if (bothExist) {
            // Screen split ~50/50 with waiting; keep numbers big but not huge
            if (servingCount <= 2) return { num: 'text-[5rem]',   arrow: 'text-4xl', label: 'text-lg',  pad: 'px-6 py-5' };
            if (servingCount <= 3) return { num: 'text-[4.5rem]', arrow: 'text-4xl', label: 'text-base', pad: 'px-5 py-4' };
            if (servingCount <= 4) return { num: 'text-[4rem]',   arrow: 'text-3xl', label: 'text-sm',  pad: 'px-4 py-4' };
            if (servingCount <= 6) return { num: 'text-[3.5rem]', arrow: 'text-3xl', label: 'text-sm',  pad: 'px-4 py-3' };
            if (servingCount <= 9) return { num: 'text-[2.8rem]', arrow: 'text-2xl', label: 'text-xs',  pad: 'px-3 py-3' };
            return                        { num: 'text-[2.2rem]', arrow: 'text-xl',  label: 'text-xs',  pad: 'px-2 py-2' };
        }
        // Full screen: numbers as large as possible
        if (servingCount <= 1) return { num: 'text-[10rem]', arrow: 'text-8xl', label: 'text-3xl', pad: 'px-12 py-10' };
        if (servingCount <= 2) return { num: 'text-[8rem]',  arrow: 'text-7xl', label: 'text-2xl', pad: 'px-10 py-8' };
        if (servingCount <= 3) return { num: 'text-[7rem]',  arrow: 'text-6xl', label: 'text-2xl', pad: 'px-8 py-6' };
        if (servingCount <= 4) return { num: 'text-[6rem]',  arrow: 'text-5xl', label: 'text-xl',  pad: 'px-7 py-5' };
        if (servingCount <= 6) return { num: 'text-[5rem]',  arrow: 'text-4xl', label: 'text-lg',  pad: 'px-6 py-5' };
        if (servingCount <= 9) return { num: 'text-[4rem]',  arrow: 'text-3xl', label: 'text-base', pad: 'px-5 py-4' };
        return                        { num: 'text-[3rem]',  arrow: 'text-2xl', label: 'text-sm',  pad: 'px-4 py-3' };
    };

    return (
        <div className="h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white flex flex-col overflow-hidden">
            {/* Kiosk Mode Activation Prompt */}
            {showKioskPrompt && (
                <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center cursor-pointer backdrop-blur-sm">
                    <div className="text-center space-y-8 px-12">
                        <div className="text-9xl animate-pulse">👆</div>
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
                        {isFullScreen ? '✕' : '⛶'}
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
                        <div className={`rounded-3xl bg-slate-900/80 border-2 border-slate-700 p-4 ${!hasWaiting ? 'flex-1' : ''}`}>
                            <div className={`grid h-full gap-4 ${
                                displayServing.length <= 1 ? 'grid-cols-1' :
                                displayServing.length <= 2 ? 'grid-cols-2' :
                                displayServing.length <= 3 ? 'grid-cols-3' :
                                displayServing.length <= 4 ? 'grid-cols-2' :
                                displayServing.length <= 6 ? 'grid-cols-3' :
                                displayServing.length <= 9 ? 'grid-cols-3' :
                                'grid-cols-4'
                            }`}>
                                {displayServing.slice(0, 20).map((person) => {
                                    const cardStyle = getServingCardStyle(displayServing.length, hasWaiting);
                                    return (
                                        <div
                                            key={person._id}
                                            className={`rounded-2xl ${cardStyle.pad} bg-slate-950 border-2 border-yellow-400/60 flex flex-col items-center justify-center gap-1 relative`}
                                        >
                                            {/* Pulsing "CALLING" badge — only the dot animates, not the numbers */}
                                            <div className="absolute top-2 right-3 flex items-center gap-1.5">
                                                <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                                                <span className={`${cardStyle.label} font-bold text-red-400 tracking-widest uppercase`}>ተጠርቷል</span>
                                            </div>
                                            {/* Number → Window side by side */}
                                            <div className="flex items-center gap-3 mt-3">
                                                <div className="flex flex-col items-center">
                                                    <div className={`${cardStyle.num} leading-none font-black text-yellow-300 tabular-nums`}>
                                                        {formatNumber(person.queueNumber)}
                                                    </div>
                                                    <div className={`${cardStyle.label} font-bold text-slate-500 mt-0.5`}>ወረፋ</div>
                                                </div>
                                                <div className={`${cardStyle.arrow} font-black text-slate-500 flex-shrink-0`}>→</div>
                                                <div className="flex flex-col items-center">
                                                    <div className={`${cardStyle.num} leading-none font-black text-emerald-400 tabular-nums`}>
                                                        {formatNumber(person.assignedDeskNumber)}
                                                    </div>
                                                    <div className={`${cardStyle.label} font-bold text-slate-500 mt-0.5`}>መስኮት</div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="flex-1 rounded-3xl bg-slate-800/50 flex flex-col items-center justify-center gap-6">
                        <div className="text-9xl">⏳</div>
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
                            <div className={`grid ${layout.cols} gap-3`}>
                                {upNext.map(person => {
                                    const shouldFlash = flashIds.includes(person._id);
                                    return (
                                        <div
                                            key={person._id}
                                            className={`rounded-2xl ${layout.padding} text-center transition-all ${
                                                shouldFlash
                                                    ? 'bg-yellow-500 scale-105 animate-pulse'
                                                    : 'bg-slate-700'
                                            }`}
                                        >
                                            <div className={`${layout.size} font-black tabular-nums ${shouldFlash ? 'text-black' : 'text-white'}`}>
                                                {formatNumber(person.queueNumber)}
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
                <span className="text-3xl flex-shrink-0">📢</span>
                <span className="flex-1 text-2xl text-white font-semibold">
                    {hasNews ? newsItems[safeNewsIndex] : 'Welcome — እንኳን ደህና መጡ'}
                </span>
            </div>
        </div>
    );
}