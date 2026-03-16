import { useState, useEffect } from 'react';
import { useTgLang } from '../../hooks/useTgLang';

/**
 * Chapa redirects here after payment (return_url for Telegram bookings).
 * Always opens in an external/in-app browser — no sessionStorage, no auth.
 * Shows a confirmation message, waits for webhook to process, then redirects to Telegram.
 */
export default function TelegramPaymentSuccess() {
    const { s, toggle } = useTgLang();
    const [countdown, setCountdown] = useState(10); // Increased to 10 seconds
    const [isRedirecting, setIsRedirecting] = useState(false);
    const [autoRedirectPaused, setAutoRedirectPaused] = useState(false); // Add pause option

    const bg = 'var(--tg-theme-bg-color, #ffffff)';
    const text = 'var(--tg-theme-text-color, #000000)';
    const hint = 'var(--tg-theme-hint-color, #707579)';
    const btnColor = 'var(--tg-theme-button-color, #2481cc)';

    // Get bot username from environment variable with validation
    const BOT_USERNAME = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || 'terayequeubot';
    
    // Validate bot username format (should not have @ symbol for URLs)
    const cleanBotUsername = BOT_USERNAME.startsWith('@') ? BOT_USERNAME.slice(1) : BOT_USERNAME;
    
    // Start parameter must comply with Telegram requirements:
    // - Only Latin letters (a-z, A-Z), digits (0-9), underscores and hyphens allowed
    // - Maximum 64 characters
    const startParam = 'payment_success';
    
    // Test different bot username variations to find the correct one
    const possibleBotUsernames = [
        cleanBotUsername, // Current from env
        'terayequeubot',  // Without 'e'
        'terayequeuebot', // With 'e'
        'TerayeQueueBot', // Capitalized
        'teraye_queue_bot' // With underscores
    ];
    
    const handleReturnToTelegram = () => {
        if (isRedirecting) return; // Prevent multiple clicks
        
        setIsRedirecting(true);
        
        // Debug: Test with simple bot URL first to verify bot exists
        const simpleBotUrl = `https://t.me/${cleanBotUsername}`;
        const webAppUrl = `https://t.me/${cleanBotUsername}?startapp=${startParam}`;
        
        console.log(`Bot username: ${cleanBotUsername}`);
        console.log(`Simple bot URL: ${simpleBotUrl}`);
        console.log(`WebApp URL: ${webAppUrl}`);
        
        // Check if we're inside Telegram Web App and use proper method
        const twa = (window as Window & { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;
        
        if (twa && typeof twa.openTelegramLink === 'function') {
            // Inside Telegram - try simple bot URL first for debugging
            console.log(`Using Telegram WebApp.openTelegramLink: ${simpleBotUrl}`);
            
            try {
                twa.openTelegramLink(simpleBotUrl);
            } catch (error) {
                console.error('openTelegramLink failed:', error);
                // Fallback to window.location
                window.location.href = simpleBotUrl;
            }
        } else {
            // External browser - try simple bot URL first
            console.log(`External browser redirect: ${simpleBotUrl}`);
            window.location.href = simpleBotUrl;
        }
    };


    // Countdown timer
    useEffect(() => {
        if (countdown > 0 && !isRedirecting && !autoRedirectPaused) {
            const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [countdown, isRedirecting, autoRedirectPaused]);

    // Auto-redirect when countdown reaches 0
    useEffect(() => {
        if (countdown === 0 && !isRedirecting && !autoRedirectPaused) {
            // Use setTimeout to avoid synchronous setState in effect
            const redirectTimer = setTimeout(() => {
                setIsRedirecting(true);
                
                // Follow Telegram Web App documentation for proper redirects
                const twa = (window as Window & { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;
                
                // Debug: Use simple bot URL first to test if bot exists
                const simpleBotUrl = `https://t.me/${cleanBotUsername}`;
                
                if (twa && typeof twa.openTelegramLink === 'function') {
                    console.log(`Auto-redirect using Telegram WebApp.openTelegramLink: ${simpleBotUrl}`);
                    
                    try {
                        twa.openTelegramLink(simpleBotUrl);
                    } catch (error) {
                        console.error('Auto-redirect openTelegramLink failed:', error);
                        window.location.href = simpleBotUrl;
                    }
                } else {
                    console.log(`Auto-redirect external browser: ${simpleBotUrl}`);
                    window.location.href = simpleBotUrl;
                }
            }, 100);
            
            return () => clearTimeout(redirectTimer);
        }
    }, [countdown, isRedirecting, cleanBotUsername, autoRedirectPaused]);


    const langBtnStyle: React.CSSProperties = {
        background: 'none', border: `1px solid ${hint}`, color: hint,
        borderRadius: 8, padding: '4px 10px', fontSize: 12, cursor: 'pointer',
    };

    return (
        <div style={{ minHeight: '100vh', backgroundColor: bg, color: text, fontFamily: 'system-ui, sans-serif', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 24px' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%', maxWidth: 380, marginBottom: 32 }}>
                <button style={langBtnStyle} onClick={toggle}>{s.langToggle}</button>
            </div>

            <div style={{ textAlign: 'center', maxWidth: 360 }}>
                <div style={{ fontSize: 72, marginBottom: 24 }}>✅</div>
                <h1 style={{ margin: '0 0 12px', fontSize: 22, fontWeight: 700 }}>{s.chapaReturnTitle}</h1>
                <p style={{ margin: '0 0 24px', color: hint, fontSize: 15, lineHeight: 1.6 }}>{s.chapaReturnBody}</p>
                
                {!isRedirecting ? (
                    <>
                        {/* Primary action - Return to Telegram button */}
                        <button
                            onClick={handleReturnToTelegram}
                            style={{
                                width: '100%',
                                padding: '16px 24px',
                                backgroundColor: btnColor,
                                color: 'white',
                                border: 'none',
                                borderRadius: 12,
                                fontSize: 16,
                                fontWeight: 600,
                                cursor: 'pointer',
                                marginBottom: 16,
                                transition: 'all 0.2s ease'
                            }}
                        >
                            {s.returnToTelegram || 'Return to Telegram'}
                        </button>
                        
                        {/* Auto-redirect info with pause controls */}
                        <div style={{ 
                            padding: '12px 16px', 
                            backgroundColor: autoRedirectPaused ? 'rgba(255, 165, 0, 0.1)' : 'rgba(36, 129, 204, 0.1)', 
                            borderRadius: 8,
                            fontSize: 13,
                            color: hint,
                            textAlign: 'center'
                        }}>
                            {autoRedirectPaused ? 
                                'Auto-redirect paused. Click Resume to continue.' : 
                                s.autoRedirect(countdown)
                            }
                            <div style={{ marginTop: 8, display: 'flex', gap: 8, justifyContent: 'center' }}>
                                <button
                                    onClick={() => setAutoRedirectPaused(!autoRedirectPaused)}
                                    style={{
                                        padding: '4px 8px',
                                        fontSize: 11,
                                        backgroundColor: autoRedirectPaused ? '#28a745' : '#ffc107',
                                        color: autoRedirectPaused ? 'white' : 'black',
                                        border: 'none',
                                        borderRadius: 4,
                                        cursor: 'pointer'
                                    }}
                                >
                                    {autoRedirectPaused ? 'Resume' : 'Pause'}
                                </button>
                                <button
                                    onClick={() => {setCountdown(10); setAutoRedirectPaused(false);}}
                                    style={{
                                        padding: '4px 8px',
                                        fontSize: 11,
                                        backgroundColor: 'rgba(0,0,0,0.1)',
                                        color: hint,
                                        border: 'none',
                                        borderRadius: 4,
                                        cursor: 'pointer'
                                    }}
                                >
                                    Reset (10s)
                                </button>
                            </div>
                        </div>
                        
                        {/* Debug info and test buttons for different bot usernames */}
                        <div style={{ 
                            marginTop: 12,
                            padding: '12px', 
                            backgroundColor: 'rgba(0, 0, 0, 0.05)', 
                            borderRadius: 8,
                            fontSize: 11,
                            color: hint
                        }}>
                            <div style={{ marginBottom: 8, fontWeight: 600 }}>Current Bot: @{cleanBotUsername}</div>
                            <div style={{ marginBottom: 8, fontSize: 10 }}>Test different bot usernames (auto-pauses on click):</div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                {possibleBotUsernames.map((botName, index) => (
                                    <button
                                        key={index}
                                        onClick={() => {
                                            // Auto-pause countdown when testing
                                            setAutoRedirectPaused(true);
                                            
                                            const testUrl = `https://t.me/${botName}`;
                                            console.log(`Testing bot: ${botName} -> ${testUrl}`);
                                            window.open(testUrl, '_blank');
                                        }}
                                        style={{
                                            padding: '6px 10px',
                                            fontSize: 11,
                                            backgroundColor: botName === cleanBotUsername ? btnColor : 'rgba(0,0,0,0.1)',
                                            color: botName === cleanBotUsername ? 'white' : hint,
                                            border: 'none',
                                            borderRadius: 4,
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            transition: 'all 0.2s ease'
                                        }}
                                    >
                                        🔗 @{botName} {botName === cleanBotUsername ? '(current)' : ''}
                                    </button>
                                ))}
                            </div>
                            <div style={{ marginTop: 8, fontSize: 9, opacity: 0.7 }}>
                                💡 Click any bot name to test it in a new tab. If it works without "chat doesn't exist" error, that's the correct username!
                            </div>
                        </div>
                    </>
                ) : (
                    <div style={{ 
                        padding: '16px', 
                        backgroundColor: 'rgba(36, 129, 204, 0.1)', 
                        borderRadius: 12,
                        fontSize: 14,
                        color: btnColor,
                        fontWeight: 600
                    }}>
                        {s.redirecting}
                    </div>
                )}
            </div>
        </div>
    );
}
