import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QueueCache } from '../../utils/queueCache';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { formatEthiopianDateTimeWithSeconds } from '../../utils/ethiopian';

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

interface WindowWithWebkit extends Window {
    webkitAudioContext?: typeof AudioContext;
}

export default function QueueDisplay() {
    const { t, i18n } = useTranslation();
    const { serviceId: slugParam } = useParams<{ serviceId: string }>();
    const [queue, setQueue] = useState<QueuePayload>({ serving: [], waiting: [] });
    const [error, setError] = useState('');
    const [isFullScreen, setIsFullScreen] = useState(false);
    const [flashIds, setFlashIds] = useState<string[]>([]);
    const [currentTime, setCurrentTime] = useState(() => new Date().toISOString());
    const [recentCalls, setRecentCalls] = useState<Array<{
        id: string;
        queueNumber: number;
        assignedDeskNumber?: number;
        calledAt: number;
    }>>([]);
    const [newsIndex, setNewsIndex] = useState(0);
    const [newsItems, setNewsItems] = useState<string[]>([]);
    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    const prevWaitingIdsRef = useRef<Set<string>>(new Set());
    const hasInitializedRef = useRef(false);
    const prevServingIdsRef = useRef<Set<string>>(new Set());
    const audioContextRef = useRef<AudioContext | null>(null);
    const canPlaySoundRef = useRef(false);
    const { isOnline } = useNetworkStatus();
    const isKiosk = useMemo(() => {
        if (typeof window === 'undefined') return false;
        const params = new URLSearchParams(window.location.search);
        return params.get('kiosk') === '1';
    }, []);
    const DELAYED_MINUTES = 10;
    const hasNews = newsItems.length > 0;

    const formatNumber = (value: number | undefined) => {
        if (value === undefined || value === null) return '—';
        return String(value);
    };

    const playChime = () => {
        if (!canPlaySoundRef.current) return;
        try {
            const AudioContextClass = window.AudioContext || (window as WindowWithWebkit).webkitAudioContext;
            if (!AudioContextClass) return;
            const context = audioContextRef.current || new AudioContextClass();
            audioContextRef.current = context;
            if (context.state === 'suspended') {
                context.resume().catch(() => {});
            }
            const playTone = (frequency: number, startOffset: number) => {
                const oscillator = context.createOscillator();
                const gain = context.createGain();
                const start = context.currentTime + startOffset;
                const end = start + 0.28;
                oscillator.type = 'triangle';
                oscillator.frequency.value = frequency;
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.exponentialRampToValueAtTime(0.18, start + 0.05);
                gain.gain.exponentialRampToValueAtTime(0.0001, end);
                oscillator.connect(gain);
                gain.connect(context.destination);
                oscillator.start(start);
                oscillator.stop(end + 0.02);
            };
            playTone(880, 0);
            playTone(660, 0.32);
        } catch {
            // Ignore audio errors.
        }
    };

    const loadQueue = async () => {
        if (!slugParam) return;

        try {
            // Try to fetch from network
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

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

            // Save to cache for offline use
            QueueCache.save(slugParam, queueData);

            setError('');
            setQueue(queueData);

            console.log('[QueueDisplay] Loaded queue from network');
        } catch (err) {
            console.error('[QueueDisplay] Network failed, trying cache:', err);

            // Try to load from cache
            const cachedData = QueueCache.load(slugParam);

            if (cachedData) {
                setQueue(cachedData);
                const cacheAge = QueueCache.getAge(slugParam);
                const ageMinutes = cacheAge ? Math.round(cacheAge / 1000 / 60) : 0;
                setError(t('queueDisplay.loadError') + ` (Using cached data from ${ageMinutes} min ago)`);
                console.log('[QueueDisplay] Using cached data');
            } else {
                setError(t('queueDisplay.loadError'));
                console.error('[QueueDisplay] No cached data available');
            }
        }
    };

    useEffect(() => {
        loadQueue();
    }, [slugParam]);

    useEffect(() => {
        if (!slugParam) return;

        let events: EventSource | null = null;
        let reconnectAttempts = 0;
        const MAX_RECONNECT_ATTEMPTS = 10;
        const RECONNECT_INTERVAL = 5000; // 5 seconds

        const connect = () => {
            try {
                console.log('[QueueDisplay] Connecting to SSE...');
                events = new EventSource(`${baseUrl}/public/queue/events?slug=${encodeURIComponent(slugParam)}`);

                events.addEventListener('queue-updated', () => {
                    console.log('[QueueDisplay] Queue updated event received');
                    reconnectAttempts = 0; // Reset on successful message
                    loadQueue();
                });

                events.addEventListener('open', () => {
                    console.log('[QueueDisplay] SSE connection established');
                    reconnectAttempts = 0;
                });

                events.addEventListener('error', (e) => {
                    console.error('[QueueDisplay] SSE error:', e);
                    events?.close();

                    // Try to reconnect if not at max attempts
                    if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
                        reconnectAttempts++;
                        console.log(`[QueueDisplay] Reconnecting... (attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);
                        setTimeout(connect, RECONNECT_INTERVAL);
                    } else {
                        console.log('[QueueDisplay] Max reconnect attempts reached. Falling back to polling.');
                        // Fall back to polling every 30 seconds
                        const pollInterval = setInterval(() => {
                            if (isOnline) {
                                loadQueue();
                            }
                        }, 30000);

                        return () => clearInterval(pollInterval);
                    }
                });
            } catch (error) {
                console.error('[QueueDisplay] Failed to create SSE connection:', error);
            }
        };

        connect();

        return () => {
            console.log('[QueueDisplay] Closing SSE connection');
            events?.close();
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
        const enableAudio = () => {
            canPlaySoundRef.current = true;
            if (audioContextRef.current?.state === 'suspended') {
                audioContextRef.current.resume().catch(() => {});
            }
        };
        window.addEventListener('click', enableAudio, { once: true });
        window.addEventListener('touchstart', enableAudio, { once: true });
        return () => {
            window.removeEventListener('click', enableAudio);
            window.removeEventListener('touchstart', enableAudio);
        };
    }, []);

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
                }, 6000);
            });
            playChime();
        }
        prevWaitingIdsRef.current = currentIds;
    }, [queue.waiting]);

    useEffect(() => {
        const currentServingIds = new Set(queue.serving.map(item => item._id));
        if (!hasInitializedRef.current) {
            prevServingIdsRef.current = currentServingIds;
            return;
        }
        const newServing = queue.serving.filter(item => !prevServingIdsRef.current.has(item._id));
        if (newServing.length > 0) {
            setRecentCalls(prev => {
                const next = prev.filter(item => !currentServingIds.has(item.id));
                return [
                    ...newServing.map(item => ({
                        id: item._id,
                        queueNumber: item.queueNumber || 0,
                        assignedDeskNumber: item.assignedDeskNumber,
                        calledAt: Date.now()
                    })),
                    ...next
                ].slice(0, 6);
            });
            playChime();
        }
        prevServingIdsRef.current = currentServingIds;
    }, [queue.serving]);

    useEffect(() => {
        const intervalId = window.setInterval(() => {
            setRecentCalls(prev => prev.filter(item => Date.now() - item.calledAt <= 2 * 60 * 1000));
        }, 15000);
        return () => window.clearInterval(intervalId);
    }, []);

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
                    setNewsItems(data.items.filter((item: string) => typeof item === 'string'));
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

    return (
        <div
            className={`min-h-screen ${isKiosk ? 'bg-slate-950' : 'bg-slate-900'} text-slate-100`}
        >
            <div className={`w-full px-6 ${isKiosk ? 'py-6' : 'py-10'}`}>
                {!isKiosk && (
                    <div className="flex justify-end">
                        <button
                            type="button"
                            onClick={toggleFullScreen}
                            className="rounded-full border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-100 hover:border-slate-500"
                        >
                            {isFullScreen ? t('queueDisplay.exitTvMode') : t('queueDisplay.tvMode')}
                        </button>
                    </div>
                )}

                {isKiosk && (
                    <div className="flex justify-between items-start mb-6">
                        <div className="flex-1">
                            <div className="text-5xl md:text-6xl font-extrabold text-emerald-400 tracking-tight">
                                {formatEthiopianDateTimeWithSeconds(currentTime, i18n.language as 'en' | 'am')}
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={toggleFullScreen}
                            className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-200"
                        >
                            {isFullScreen ? t('queueDisplay.exitFullscreen') : t('queueDisplay.fullscreen')}
                        </button>
                    </div>
                )}

                {error && (
                    <div className="mt-4 bg-red-950/70 border border-red-800 text-red-200 px-4 py-3 rounded-xl text-sm font-medium">
                        {error}
                    </div>
                )}

                {recentCalls.length > 0 && (
                    <div className="mt-8 rounded-3xl border border-slate-700 bg-slate-900/60 px-6 py-6 shadow-sm">
                        <div className="text-4xl font-extrabold tracking-wide text-slate-100">{t('queueDisplay.nowCalling')}</div>
                        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {recentCalls.map(call => {
                                const ageMs = Date.now() - call.calledAt;
                                const isNew = ageMs < 20000;
                                const isLate = ageMs > 2 * 60 * 1000;
                                return (
                                    <div
                                        key={call.id}
                                        className={`rounded-2xl border overflow-hidden ${
                                            isLate ? 'border-red-700 bg-red-950/60' : 'border-slate-700 bg-slate-900'
                                        }`}
                                    >
                                        <div className="grid grid-cols-2">
                                            <div className="px-5 py-4 text-center">
                                                <div className="text-sm uppercase tracking-wider text-slate-400">{t('queueDisplay.queue')}</div>
                                                <div className="mt-3 text-7xl font-black text-slate-100">
                                                    {formatNumber(call.queueNumber)}
                                                </div>
                                            </div>
                                            <div className="px-5 py-4 text-center border-l border-slate-700">
                                                <div className="text-sm uppercase tracking-wider text-slate-400">{t('queueDisplay.counter')}</div>
                                                <div className="mt-3 text-7xl font-black text-emerald-300">
                                                    {formatNumber(call.assignedDeskNumber)}
                                                </div>
                                            </div>
                                        </div>
                                        <div className={`px-4 py-3 text-center text-base font-semibold ${
                                            isLate ? 'text-red-300' : 'text-slate-300'
                                        }`}>
                                            {t('queueDisplay.nowCalling')}
                                        </div>
                                        {isNew && (
                                            <div className="pb-3 text-center text-xs font-semibold text-amber-300">{t('queueDisplay.new')}</div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {(() => {
                    const now = Date.now();
                    const windowEnd = now + 60 * 60 * 1000;
                    const merged = [
                        ...queue.waiting,
                        ...queue.serving
                    ];
                    const byId = new Map(merged.map(item => [item._id, item]));
                    const displayItems = Array.from(byId.values()).filter(item => {
                        const time = new Date(item.appointmentDate).getTime();
                        return Number.isFinite(time) && time <= windowEnd;
                    });
                    if (displayItems.length === 0) {
                        return (
                            <div className="mt-6 rounded-3xl border border-slate-800 bg-slate-950/70 shadow-sm px-6 py-10 text-center">
                                <div className="text-5xl font-black text-slate-100">{t('queueDisplay.welcome')}</div>
                                <div className="mt-4 text-3xl text-slate-200">{t('queueDisplay.pleaseWait')}</div>
                                {hasNews && (
                                    <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/60 px-8 py-6">
                                        <div className="text-sm uppercase tracking-widest text-slate-400">{t('queueDisplay.news')}</div>
                                        <div className="mt-4 text-3xl font-semibold text-slate-100">{newsItems[newsIndex]}</div>
                                    </div>
                                )}
                            </div>
                        );
                    }
                    return (
                        <div className="mt-6 rounded-3xl border border-slate-800 bg-slate-950/70 shadow-sm overflow-hidden">
                            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
                                <div className="text-4xl font-bold tracking-wide">{t('queueDisplay.nextHour')}</div>
                                <div className="text-2xl font-semibold text-slate-300">{displayItems.length}</div>
                            </div>
                            <div className="grid grid-cols-2 gap-0 text-lg font-semibold text-slate-300 uppercase tracking-wider">
                                <div className="px-6 py-5 border-b border-slate-800">{t('queueDisplay.queue')}</div>
                                <div className="px-6 py-5 border-b border-l border-slate-800">{t('queueDisplay.counter')}</div>
                            </div>
                            <div className="divide-y divide-slate-800">
                                {displayItems.map(person => {
                                    const appointmentTime = new Date(person.appointmentDate).getTime();
                                    const isDelayed = Number.isFinite(appointmentTime)
                                        ? Date.now() - appointmentTime > DELAYED_MINUTES * 60 * 1000
                                        : false;
                                    const shouldFlash = flashIds.includes(person._id);
                                    return (
                                        <div
                                            key={person._id}
                                            className={`grid grid-cols-2 items-center ${
                                                isDelayed ? 'bg-red-950/50' : 'bg-transparent'
                                            } ${shouldFlash ? 'ring-2 ring-amber-300' : ''}`}
                                        >
                                            <div className="px-6 py-6 text-6xl font-black text-slate-100">
                                                {formatNumber(person.queueNumber)}
                                            </div>
                                            <div className="px-6 py-6 text-6xl font-black text-emerald-300 border-l border-slate-800">
                                                {formatNumber(person.assignedDeskNumber)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })()}
            </div>
        </div>
    );
}
