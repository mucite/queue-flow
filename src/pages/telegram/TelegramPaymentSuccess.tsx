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
    
    const handleReturnToTelegram = () => {
        if (isRedirecting) return; // Prevent multiple clicks
        
        setIsRedirecting(true);
        
        // When coming from external browser (payment redirect), we need different approach
        const twa = (window as Window & { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;
        const isInTelegram = !!twa;
        
        console.log(`Environment: ${isInTelegram ? 'Inside Telegram Web App' : 'External Browser'}`);
        console.log(`Bot username: ${cleanBotUsername}`);
        
        if (isInTelegram && typeof twa.openTelegramLink === 'function') {
            // Inside Telegram - use official method
            const telegramUrl = `https://t.me/${cleanBotUsername}?startapp=${startParam}`;
            console.log(`Using Telegram WebApp.openTelegramLink: ${telegramUrl}`);
            
            try {
                twa.openTelegramLink(telegramUrl);
            } catch (error) {
                console.error('openTelegramLink failed:', error);
                window.location.href = telegramUrl;
            }
        } else {
            // External browser - need user interaction for app redirects
            // Try multiple URL formats that work better from browser to app
            const urls = [
                `tg://resolve?domain=${cleanBotUsername}&start=${startParam}`, // Deep link
                `https://t.me/${cleanBotUsername}?start=${startParam}`, // Web link with start param
                `https://t.me/${cleanBotUsername}`, // Simple bot link
            ];
            
            console.log(`External browser - trying URLs:`, urls);
            
            // Try deep link first (works better for installed Telegram)
            try {
                window.location.href = urls[0];
                
                // Fallback to web URL after short delay if deep link doesn't work
                setTimeout(() => {
                    console.log(`Deep link timeout, trying web URL: ${urls[1]}`);
                    window.location.href = urls[1];
                }, 2000);
                
            } catch (error) {
                console.error('Deep link failed, using web URL:', error);
                window.location.href = urls[1];
            }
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
                
                // Handle browser-to-Telegram-app redirect properly
                const twa = (window as Window & { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;
                const isInTelegram = !!twa;
                
                console.log(`Auto-redirect - Environment: ${isInTelegram ? 'Inside Telegram' : 'External Browser'}`);
                
                if (isInTelegram && typeof twa.openTelegramLink === 'function') {
                    // Inside Telegram - use official method
                    const telegramUrl = `https://t.me/${cleanBotUsername}?startapp=${startParam}`;
                    console.log(`Auto-redirect using Telegram WebApp: ${telegramUrl}`);
                    
                    try {
                        twa.openTelegramLink(telegramUrl);
                    } catch (error) {
                        console.error('Auto-redirect openTelegramLink failed:', error);
                        window.location.href = telegramUrl;
                    }
                } else {
                    // External browser - use deep link for better app opening
                    const deepLink = `tg://resolve?domain=${cleanBotUsername}&start=${startParam}`;
                    console.log(`Auto-redirect from browser using deep link: ${deepLink}`);
                    window.location.href = deepLink;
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
                <p style={{ margin: '0 0 16px', color: hint, fontSize: 15, lineHeight: 1.6 }}>{s.chapaReturnBody}</p>
                
                {/* Browser-to-app redirect explanation */}
                <div style={{
                    margin: '0 0 24px',
                    padding: '12px',
                    backgroundColor: 'rgba(255, 193, 7, 0.1)',
                    borderRadius: 8,
                    fontSize: 13,
                    color: '#856404',
                    lineHeight: 1.4
                }}>
                    ℹ️ <strong>Coming from browser:</strong> You'll be redirected to open Telegram app. 
                    If you see "user doesn't exist" briefly, it's normal - the app is loading your session.
                </div>
                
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
