import { useState, useEffect } from 'react';
import { useTgLang } from '../../hooks/useTgLang';

/**
 * Chapa redirects here after payment (return_url for Telegram bookings).
 * Always opens in an external/in-app browser — no sessionStorage, no auth.
 * Shows a confirmation message, waits for webhook to process, then redirects to Telegram.
 */
export default function TelegramPaymentSuccess() {
    const { s, toggle } = useTgLang();
    const [countdown, setCountdown] = useState(3); // Reduced to 3 seconds
    const [isRedirecting, setIsRedirecting] = useState(false);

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
        
        // According to Telegram Web App docs: https://core.telegram.org/bots/webapps#initializing-mini-apps
        // For web apps: https://t.me/{bot_username}/{app_short_name}?startapp={start_parameter}
        // For bots with web apps: https://t.me/{bot_username}?startapp={start_parameter}
        
        // Check if we're inside Telegram Web App and use proper method
        const twa = (window as Window & { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;
        
        if (twa && typeof twa.openTelegramLink === 'function') {
            // Inside Telegram - use official openTelegramLink method (recommended by Telegram)
            const telegramUrl = `https://t.me/${cleanBotUsername}?startapp=${startParam}`;
            console.log(`Using Telegram WebApp.openTelegramLink: ${telegramUrl}`);
            
            try {
                twa.openTelegramLink(telegramUrl);
            } catch (error) {
                console.error('openTelegramLink failed:', error);
                // Fallback to window.location
                window.location.href = telegramUrl;
            }
        } else {
            // External browser or Telegram Web App not available - use standard URL
            const webAppUrl = `https://t.me/${cleanBotUsername}?startapp=${startParam}`;
            console.log(`External browser redirect: ${webAppUrl}`);
            window.location.href = webAppUrl;
        }
    };


    // Countdown timer
    useEffect(() => {
        if (countdown > 0 && !isRedirecting) {
            const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [countdown, isRedirecting]);

    // Auto-redirect when countdown reaches 0
    useEffect(() => {
        if (countdown === 0 && !isRedirecting) {
            // Use setTimeout to avoid synchronous setState in effect
            const redirectTimer = setTimeout(() => {
                setIsRedirecting(true);
                
                // Follow Telegram Web App documentation for proper redirects
                const twa = (window as Window & { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;
                
                if (twa && typeof twa.openTelegramLink === 'function') {
                    // Inside Telegram - use official openTelegramLink method (recommended by Telegram)
                    const telegramUrl = `https://t.me/${cleanBotUsername}?startapp=${startParam}`;
                    console.log(`Auto-redirect using Telegram WebApp.openTelegramLink: ${telegramUrl}`);
                    
                    try {
                        twa.openTelegramLink(telegramUrl);
                    } catch (error) {
                        console.error('Auto-redirect openTelegramLink failed:', error);
                        // Fallback to window.location
                        window.location.href = telegramUrl;
                    }
                } else {
                    // External browser or Telegram Web App not available - use standard URL
                    const webAppUrl = `https://t.me/${cleanBotUsername}?startapp=${startParam}`;
                    console.log(`Auto-redirect external browser: ${webAppUrl}`);
                    window.location.href = webAppUrl;
                }
            }, 100);
            
            return () => clearTimeout(redirectTimer);
        }
    }, [countdown, isRedirecting, cleanBotUsername]);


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
                        
                        {/* Auto-redirect info */}
                        <div style={{ 
                            padding: '12px 16px', 
                            backgroundColor: 'rgba(36, 129, 204, 0.1)', 
                            borderRadius: 8,
                            fontSize: 13,
                            color: hint,
                            textAlign: 'center'
                        }}>
                            {s.autoRedirect(countdown)}
                        </div>
                        
                        {/* Debug info for bot username */}
                        <div style={{ 
                            marginTop: 12,
                            padding: '8px 12px', 
                            backgroundColor: 'rgba(0, 0, 0, 0.05)', 
                            borderRadius: 6,
                            fontSize: 11,
                            color: hint,
                            textAlign: 'center'
                        }}>
                            Bot: @{cleanBotUsername}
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
