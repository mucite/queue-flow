import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QueueCache } from '../../utils/queueCache';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { gregorianToEthiopian, getEthiopianMonthName } from '../../utils/ethiopian';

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
                const end = start + 0.35;
                oscillator.type = 'sine';
                oscillator.frequency.value = frequency;
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.exponentialRampToValueAtTime(0.25, start + 0.05);
                gain.gain.exponentialRampToValueAtTime(0.0001, end);
                oscillator.connect(gain);
                gain.connect(context.destination);
                oscillator.start(start);
                oscillator.stop(end + 0.02);
            };
            playTone(880, 0);
            playTone(1174.66, 0.4);
            playTone(1318.51, 0.8);
        } catch {
            // Ignore audio errors.
        }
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
        } catch (err) {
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
            newServing.forEach((person, index) => {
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
            const ethiopianHour = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10);
            const minute = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
            const second = parseInt(parts.find(p => p.type === 'second')?.value || '0', 10);

            // Convert the Ethiopian timezone date to Ethiopian calendar
            const addisDate = new Date(year, month - 1, day);
            const ethiopianDate = gregorianToEthiopian(addisDate);
            const monthName = getEthiopianMonthName(ethiopianDate.month, displayLang);

            // Format time as HH:MM:SS
            const time = `${String(ethiopianHour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;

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
    const upNext = queue.waiting.slice(0, 10);
    const hasServing = displayServing.length > 0;
    const hasWaiting = upNext.length > 0;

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

            {/* Main Content */}
            <div className="px-8 py-6 space-y-6">
                {/* NOW SERVING - Table Display */}
                {hasServing ? (
                    <div className="space-y-8">
                        <h2 className="text-center text-7xl font-black text-emerald-400 mb-8">
                            ተጠርተዋል • NOW SERVING
                        </h2>

                        {/* Table Format for Multiple Windows */}
                        <div className="rounded-3xl bg-slate-800/50 border-4 border-emerald-500 overflow-hidden">
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-emerald-600">
                                        <th className="text-6xl font-black text-white py-8 px-6 text-left border-r-4 border-emerald-700">
                                            ወረፋ ቁጥር
                                            <div className="text-3xl font-bold text-white/80 mt-2">QUEUE</div>
                                        </th>
                                        <th className="text-6xl font-black text-white py-8 px-6 text-center">

                                        </th>
                                        <th className="text-6xl font-black text-white py-8 px-6 text-right border-l-4 border-emerald-700">
                                            መስኮት
                                            <div className="text-3xl font-bold text-white/80 mt-2">WINDOW</div>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {displayServing.slice(0, 10).map(person => {
                                        // Highlight ALL displayed customers (being called)
                                        return (
                                            <tr
                                                key={person._id}
                                                className="border-b-4 border-slate-700 transition-all duration-500 bg-red-600 animate-pulse"
                                            >
                                                {/* Queue Number */}
                                                <td className="py-10 px-6 text-left border-r-4 border-slate-700">
                                                    <div className="text-[12rem] leading-none font-black text-white drop-shadow-2xl tabular-nums">
                                                        {formatNumber(person.queueNumber)}
                                                    </div>
                                                </td>

                                                {/* Arrow */}
                                                <td className="py-10 px-6 text-center">
                                                    <svg className="w-40 h-40 mx-auto text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                                                    </svg>
                                                </td>

                                                {/* Window Number */}
                                                <td className="py-10 px-6 text-right border-l-4 border-slate-700">
                                                    <div className="text-[12rem] leading-none font-black text-emerald-400 drop-shadow-2xl tabular-nums">
                                                        {formatNumber(person.assignedDeskNumber)}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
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

                {/* Waiting Queue - Clean List */}
                {hasWaiting && (
                    <div className="space-y-8">
                        <h2 className="text-center text-6xl font-black text-blue-400">
                            በመጠባበቅ ላይ
                        </h2>
                        <div className="rounded-3xl bg-slate-800/50 p-10">
                            <div className="grid grid-cols-5 md:grid-cols-10 gap-6">
                                {upNext.map(person => {
                                    const shouldFlash = flashIds.includes(person._id);
                                    return (
                                        <div
                                            key={person._id}
                                            className={`rounded-2xl p-6 text-center transition-all ${
                                                shouldFlash
                                                    ? 'bg-yellow-500 scale-110 animate-pulse'
                                                    : 'bg-slate-700'
                                            }`}
                                        >
                                            <div className={`text-8xl font-black ${
                                                shouldFlash ? 'text-black' : 'text-white'
                                            }`}>
                                                {formatNumber(person.queueNumber)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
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