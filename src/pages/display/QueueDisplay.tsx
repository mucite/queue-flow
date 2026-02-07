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
    const [showKioskPrompt, setShowKioskPrompt] = useState(false);
    const { isOnline } = useNetworkStatus();
    const isKiosk = useMemo(() => {
        if (typeof window === 'undefined') return false;
        const params = new URLSearchParams(window.location.search);
        return params.get('kiosk') === '1';
    }, []);
    const hasNews = newsItems.length > 0;

    const formatNumber = (value: number | undefined) => {
        if (value === undefined || value === null) return '—';
        return String(value); // Simple numbers: 1, 2, 3... not 001, 002, 003
    };

    const playAnnouncementSound = () => {
        console.log('[playAnnouncementSound] Called - canPlaySound:', canPlaySoundRef.current, 'isKiosk:', isKiosk);

        if (!canPlaySoundRef.current) {
            console.warn('[playAnnouncementSound] Blocked: canPlaySound is false');
            return;
        }

        if (!isKiosk) {
            console.warn('[playAnnouncementSound] Blocked: not in kiosk mode. Add ?kiosk=1 to URL');
            return;
        }

        try {
            console.log('[playAnnouncementSound] Creating and playing audio...');
            const audio = new Audio('/announcement.mp3');
            audio.volume = 1.0;
            audio.play()
                .then(() => {
                    console.log('[playAnnouncementSound] ✓ Audio playing successfully');
                })
                .catch(error => {
                    console.error('[playAnnouncementSound] ✗ Failed to play:', error);
                });
        } catch (error) {
            console.error('[playAnnouncementSound] ✗ Exception:', error);
        }
    };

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
            setQueue(queueData);
        } catch {
            const cachedData = QueueCache.load(slugParam);
            if (cachedData) {
                setQueue(cachedData);
                const cacheAge = QueueCache.getAge(slugParam);
                const ageMinutes = cacheAge ? Math.round(cacheAge / 1000 / 60) : 0;
                setError(t('queueDisplay.loadError') + ` (Cached ${ageMinutes}m ago)`);
            } else {
                setError(t('queueDisplay.loadError'));
            }
        }
    }, [slugParam, baseUrl, t]);

    useEffect(() => {
        loadQueue();
        // No polling here - SSE handles real-time updates (see below)
    }, [slugParam, loadQueue]);

    useEffect(() => {
        if (!slugParam) return;

        let events: EventSource | null = null;
        let reconnectAttempts = 0;
        let pollInterval: number | null = null;
        const MAX_RECONNECT_ATTEMPTS = 10;
        const RECONNECT_INTERVAL = 5000;

        // Always poll every 2 seconds for immediate updates (backup for SSE)
        const startPolling = () => {
            if (pollInterval) return;
            console.log('[QueueDisplay] Starting polling (2s interval)');
            pollInterval = setInterval(() => {
                if (isOnline) {
                    void loadQueue();
                }
            }, 2000); // Poll every 2 seconds for real-time feel
        };

        const stopPolling = () => {
            if (pollInterval) {
                clearInterval(pollInterval);
                pollInterval = null;
            }
        };

        const connect = () => {
            try {
                events = new EventSource(`${baseUrl}/public/queue/events?slug=${encodeURIComponent(slugParam)}`);

                events.addEventListener('queue-updated', (event) => {
                    console.log('[QueueDisplay] Queue update received via SSE', event);
                    reconnectAttempts = 0;
                    void loadQueue();
                });

                events.addEventListener('connected', () => {
                    console.log('[QueueDisplay] SSE connected event received');
                });

                events.addEventListener('open', () => {
                    console.log('[QueueDisplay] SSE connection opened');
                    reconnectAttempts = 0;
                });

                events.addEventListener('error', (err) => {
                    console.log('[QueueDisplay] SSE error:', err, 'attempt', reconnectAttempts + 1);
                    events?.close();

                    if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
                        reconnectAttempts++;
                        setTimeout(connect, RECONNECT_INTERVAL);
                    } else {
                        console.log('[QueueDisplay] SSE failed permanently, relying on polling');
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
            events?.close();
            stopPolling();
        };
    }, [slugParam, isOnline, baseUrl, loadQueue]);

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
                window.setTimeout(() => {
                    setFlashIds(prev => prev.filter(id => id !== item._id));
                }, 8000);
            });
        }
        prevWaitingIdsRef.current = currentIds;
    }, [queue.waiting]);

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
                setTimeout(() => {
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
    }, [queue.serving]);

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

            // Convert to Ethiopian time (day starts at 6 AM)
            const ethTime = standardToEthiopianTime(standardHour, minute);
            const periodLabel = displayLang === 'am'
                ? (ethTime.period === 'day' ? 'ቀን' : 'ሌሊት')
                : (ethTime.period === 'day' ? 'day' : 'night');

            // Format time with period as HH:MM:SS period
            const time = `${ethTime.formatted}:${String(second).padStart(2, '0')} ${periodLabel}`;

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

            setDisplayServing(filtered);
        };

        updateDisplayServing();

        // Update every second to remove people after 60 seconds
        const intervalId = setInterval(updateDisplayServing, 1000);

        return () => clearInterval(intervalId);
    }, [queue.serving]);

    // Repeat announcement every 30 seconds for displayed customers
    // Runs continuously, doesn't reset when serving list changes
    const queueServingRef = useRef(queue.serving);
    queueServingRef.current = queue.serving;

    useEffect(() => {
        if (!isKiosk) {
            console.log('[QueueDisplay] Not in kiosk mode, skipping announcement repeat');
            return;
        }

        console.log('[QueueDisplay] Setting up persistent announcement repeat interval (every 30s)');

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
                console.log('[QueueDisplay] ⏰ 30s timer fired! Repeating announcement for', currentDisplayed.length, 'customers');
                currentDisplayed.forEach((person, index) => {
                    setTimeout(() => {
                        console.log('[QueueDisplay] Playing announcement for queue', person.queueNumber);
                        playAnnouncementSound();
                    }, index * 4000); // Stagger if multiple
                });
            } else {
                console.log('[QueueDisplay] ⏰ 30s timer fired, but no customers to announce');
            }
        }, 30000); // Repeat every 30 seconds - NEVER cleared unless component unmounts

        return () => {
            console.log('[QueueDisplay] Component unmounting - clearing announcement interval');
            clearInterval(repeatInterval);
        };
    }, [isKiosk]); // Only setup once when component mounts (if in kiosk mode)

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

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white overflow-hidden">
            {/* Kiosk Mode Activation Prompt */}
            {showKioskPrompt && (
                <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center cursor-pointer backdrop-blur-sm">
                    <div className="text-center space-y-8 px-12">
                        <div className="text-9xl animate-pulse">
                            👆
                        </div>
                        <div className="text-6xl font-black text-emerald-400">
                            ስክሪኑን ይንኩ
                        </div>
                        <div className="text-4xl text-slate-300">
                            Tap anywhere to start
                        </div>
                    </div>
                </div>
            )}

            {/* Header - Clean and Minimal */}
            <div className="bg-slate-900/50 border-b border-slate-700 px-8 py-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-baseline gap-6">
                        <div className="text-7xl font-black text-emerald-400 tabular-nums tracking-tight">
                            {ethiopianDateTime.time}
                        </div>
                        <div className="text-4xl text-slate-300 font-bold">
                            {ethiopianDateTime.date}
                        </div>
                        {/* Live indicator */}
                        <div className="flex items-center gap-3 ml-4">
                            <div className="w-4 h-4 bg-red-500 rounded-full animate-pulse"></div>
                            <span className="text-2xl font-bold text-red-500">LIVE</span>
                        </div>
                    </div>
                    {!isKiosk && (
                        <button
                            type="button"
                            onClick={toggleFullScreen}
                            className="rounded-xl bg-slate-800 hover:bg-slate-700 px-6 py-3 text-lg font-bold text-slate-300"
                        >
                            {isFullScreen ? '✕' : '⛶'}
                        </button>
                    )}
                </div>
            </div>

            {error && (
                <div className="mx-8 mt-6 bg-red-950/80 border-2 border-red-700 text-red-200 px-6 py-4 rounded-2xl text-lg font-bold flex items-center gap-3">
                    <svg className="w-6 h-6 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                    {error}
                </div>
            )}

            {/* Main Content - Compact spacing when both sections exist */}
            <div className={`px-8 ${hasServing && hasWaiting ? 'py-3 space-y-3' : 'py-6 space-y-6'}`}>
                {/* NOW SERVING - Grid Display for handling many simultaneous calls */}
                {hasServing ? (
                    <div className={hasServing && hasWaiting ? 'space-y-3' : 'space-y-6'}>
                        <h2 className={`text-center font-black text-emerald-400 ${hasServing && hasWaiting ? 'text-5xl' : 'text-7xl'}`}>
                            ተጠርተዋል • NOW SERVING
                        </h2>

                        {/* Header showing what numbers mean - ALWAYS VISIBLE */}
                        <div className={`flex justify-center items-center gap-8 font-black ${hasServing && hasWaiting ? 'text-2xl' : 'text-4xl'}`}>
                            <div className="bg-white text-black px-6 py-3 rounded-xl">
                                ወረፋ ቁጥር<br />Your Number
                            </div>
                            <div className={`text-emerald-400 ${hasServing && hasWaiting ? 'text-4xl' : 'text-6xl'}`}>→</div>
                            <div className="bg-emerald-400 text-black px-6 py-3 rounded-xl">
                                መስኮት<br />Window
                            </div>
                        </div>

                        {/* Responsive Grid for Multiple Serving Customers */}
                        <div className={`rounded-3xl bg-slate-800/50 border-4 border-emerald-500 ${hasServing && hasWaiting ? 'p-4' : 'p-8'}`}>
                            <div className={`grid ${
                                displayServing.length <= 2 ? 'grid-cols-1 gap-10' :
                                displayServing.length <= 4 ? 'grid-cols-2 gap-8' :
                                displayServing.length <= 6 ? 'grid-cols-2 lg:grid-cols-3 gap-6' :
                                displayServing.length <= 12 ? 'grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4' :
                                'grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3'
                            }`}>
                                {displayServing.slice(0, 20).map((person) => {
                                    // Dynamic sizing based on count AND whether both sections exist
                                    const servingCount = displayServing.length;
                                    const getServingCardSize = () => {
                                        // More compact when both sections exist
                                        if (hasServing && hasWaiting) {
                                            if (servingCount <= 2) return { number: 'text-[7rem]', arrow: 'text-6xl', padding: 'py-5 px-4' };
                                            if (servingCount <= 4) return { number: 'text-[6rem]', arrow: 'text-5xl', padding: 'py-4 px-3' };
                                            if (servingCount <= 6) return { number: 'text-[5rem]', arrow: 'text-4xl', padding: 'py-3 px-3' };
                                            if (servingCount <= 12) return { number: 'text-[4rem]', arrow: 'text-3xl', padding: 'py-3 px-2' };
                                            return { number: 'text-[3rem]', arrow: 'text-2xl', padding: 'py-2 px-2' };
                                        }
                                        // Larger when only serving (no waiting)
                                        if (servingCount <= 2) return { number: 'text-[10rem]', arrow: 'text-8xl', padding: 'py-8 px-6' };
                                        if (servingCount <= 4) return { number: 'text-[8rem]', arrow: 'text-7xl', padding: 'py-6 px-5' };
                                        if (servingCount <= 6) return { number: 'text-[7rem]', arrow: 'text-6xl', padding: 'py-5 px-4' };
                                        if (servingCount <= 12) return { number: 'text-[5rem]', arrow: 'text-5xl', padding: 'py-4 px-3' };
                                        return { number: 'text-[4rem]', arrow: 'text-4xl', padding: 'py-3 px-2' };
                                    };
                                    const cardSize = getServingCardSize();

                                    return (
                                        <div
                                            key={person._id}
                                            className={`rounded-3xl ${cardSize.padding} bg-red-600 animate-pulse border-4 border-emerald-400 flex flex-col items-center justify-center`}
                                        >
                                            {/* Queue Number - Large and prominent */}
                                            <div className={`${cardSize.number} leading-none font-black text-white drop-shadow-2xl tabular-nums`}>
                                                {formatNumber(person.queueNumber)}
                                            </div>

                                            {/* Arrow - Visual separator */}
                                            <div className={`${cardSize.arrow} font-black text-emerald-400 my-2`}>
                                                →
                                            </div>

                                            {/* Window/Counter Number - Clear and visible */}
                                            <div className={`${cardSize.number} leading-none font-black text-emerald-400 drop-shadow-2xl tabular-nums`}>
                                                {formatNumber(person.assignedDeskNumber)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="rounded-3xl bg-slate-800/50 p-20 text-center">
                        <div className="text-9xl mb-8">⏳</div>
                        <div className="text-7xl font-black text-slate-300">
                            እንኳን ደህና መጡ
                        </div>
                    </div>
                )}

                {/* Waiting Queue - Smart Display */}
                {hasWaiting && (
                    <div className={hasServing && hasWaiting ? 'space-y-3' : 'space-y-8'}>
                        <div className="space-y-2">
                            <div className="flex items-center justify-center gap-4">
                                <h2 className={`text-center font-black text-blue-400 ${hasServing && hasWaiting ? 'text-4xl' : 'text-6xl'}`}>
                                    በመጠባበቅ ላይ • WAITING
                                </h2>
                                {totalWaiting > 0 && (
                                    <span className={`bg-blue-500 text-white font-black px-4 py-2 rounded-full ${hasServing && hasWaiting ? 'text-2xl' : 'text-4xl'}`}>
                                        {totalWaiting}
                                    </span>
                                )}
                            </div>
                            <p className={`text-center font-bold text-slate-400 ${hasServing && hasWaiting ? 'text-xl' : 'text-3xl'}`}>
                                {hiddenCount > 0
                                    ? `እስከ • Up to ${formatNumber(upNext[upNext.length - 1]?.queueNumber)} (${hiddenCount} ተጨማሪ • more waiting)`
                                    : 'ወረፋ ቁጥሮች • Queue Numbers'
                                }
                            </p>
                        </div>
                        <div className={`rounded-3xl bg-slate-800/50 ${hasServing && hasWaiting ? 'p-5' : 'p-10'}`}>
                            <div className={`grid ${layout.cols} gap-4`}>
                                {upNext.map(person => {
                                    const shouldFlash = flashIds.includes(person._id);
                                    return (
                                        <div
                                            key={person._id}
                                            className={`rounded-2xl ${layout.padding} text-center transition-all ${
                                                shouldFlash
                                                    ? 'bg-yellow-500 scale-110 animate-pulse'
                                                    : 'bg-slate-700'
                                            }`}
                                        >
                                            <div className={`${layout.size} font-black ${
                                                shouldFlash ? 'text-black' : 'text-white'
                                            }`}>
                                                {formatNumber(person.queueNumber)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Show indicator when there are more waiting */}
                            {hiddenCount > 0 && (
                                <div className={`mt-6 text-center ${hasServing && hasWaiting ? 'text-2xl' : 'text-4xl'} font-black text-slate-400`}>
                                    ⬇ + {hiddenCount} ተጨማሪ • more ⬇
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Footer - News Ticker (keeps original language) */}
            <div className="fixed bottom-0 left-0 right-0 bg-slate-900 border-t-4 border-slate-700 px-10 py-6">
                <div className="flex items-center gap-8">
                    <div className="text-4xl font-black text-slate-400 flex-shrink-0">
                        📢
                    </div>
                    <div className="flex-1 text-3xl text-white font-semibold">
                        {hasNews ? newsItems[newsIndex] : 'Welcome - እንኳን ደህና መጡ'}
                    </div>
                </div>
            </div>
        </div>
    );
}