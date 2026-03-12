import { useState, useEffect } from 'react';
import { useTgLang } from '../../hooks/useTgLang';

/**
 * Chapa redirects here after payment (return_url for Telegram bookings).
 * Always opens in an external/in-app browser — no sessionStorage, no auth.
 * Shows a confirmation message, waits for webhook to process, then redirects to Telegram.
 */
export default function TelegramPaymentSuccess() {
    const { s, toggle } = useTgLang();
    const [countdown, setCountdown] = useState(5); // 5 second delay for webhook processing
    const [isRedirecting, setIsRedirecting] = useState(false);

    const bg = 'var(--tg-theme-bg-color, #ffffff)';
    const text = 'var(--tg-theme-text-color, #000000)';
    const hint = 'var(--tg-theme-hint-color, #707579)';
    const btnColor = 'var(--tg-theme-button-color, #2481cc)';

    // Get bot username from environment variable with validation
    const BOT_USERNAME = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || 'terayequeuebot';
    
    // Validate bot username format (should not have @ symbol for URLs)
    const cleanBotUsername = BOT_USERNAME.startsWith('@') ? BOT_USERNAME.slice(1) : BOT_USERNAME;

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
                
                // URLs to try - focusing on opening webapp within Telegram to show confirmation
                const urlsToTry = [
                    `https://t.me/${cleanBotUsername}?startapp`, // Opens webapp within Telegram
                    `https://t.me/${cleanBotUsername}?startapp=payment_success`, // Opens webapp with start parameter
                    `tg://resolve?domain=${cleanBotUsername}&startapp`, // Deep link to webapp
                    `https://t.me/${cleanBotUsername}` // Fallback to bot (user can manually open webapp)
                ];
                
                const tryRedirect = (index = 0) => {
                    if (index >= urlsToTry.length) {
                        console.error('All redirect methods failed');
                        return;
                    }
                    
                    const url = urlsToTry[index];
                    console.log(`Trying redirect to: ${url}`);
                    
                    try {
                        window.location.href = url;
                    } catch (error) {
                        console.error(`Redirect failed for ${url}:`, error);
                        // Try next URL after a short delay
                        setTimeout(() => tryRedirect(index + 1), 1000);
                    }
                };
                
                tryRedirect();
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
                <p style={{ margin: '0 0 16px', color: hint, fontSize: 15, lineHeight: 1.6 }}>{s.chapaReturnBody}</p>
                
                {countdown > 0 && !isRedirecting ? (
                    <div style={{ 
                        margin: '0 0 24px', 
                        padding: '16px', 
                        backgroundColor: 'rgba(36, 129, 204, 0.1)', 
                        borderRadius: 12,
                        fontSize: 14,
                        color: hint
                    }}>
                        {s.processingPayment}
                        <div style={{ fontSize: 28, fontWeight: 700, color: btnColor, marginTop: 8 }}>
                            {countdown}
                        </div>
                    </div>
                ) : isRedirecting ? (
                    <>
                        <div style={{ 
                            padding: '16px', 
                            backgroundColor: 'rgba(36, 129, 204, 0.1)', 
                            borderRadius: 12,
                            fontSize: 14,
                            color: btnColor,
                            fontWeight: 600,
                            marginBottom: 16
                        }}>
                            {s.redirecting}
                        </div>
                        
                        {/* Debug/fallback options */}
                        <div style={{ 
                            padding: '12px', 
                            backgroundColor: 'rgba(0, 0, 0, 0.05)', 
                            borderRadius: 8,
                            fontSize: 12,
                            color: hint,
                            marginBottom: 16
                        }}>
                            <div style={{ marginBottom: 8 }}>Bot: {cleanBotUsername}</div>
                            <div style={{ marginBottom: 8, color: BOT_USERNAME !== cleanBotUsername ? '#e53935' : hint }}>
                                {BOT_USERNAME !== cleanBotUsername 
                                    ? 'Note: Removed @ symbol from bot username' 
                                    : 'If redirect fails, try these manually:'
                                }
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                <button
                                    style={{ 
                                        padding: '4px 8px', 
                                        fontSize: 11, 
                                        backgroundColor: btnColor, 
                                        color: 'white', 
                                        border: 'none', 
                                        borderRadius: 4,
                                        cursor: 'pointer'
                                    }}
                                    onClick={() => window.location.href = `https://t.me/${cleanBotUsername}?startapp`}
                                >
                                    Open WebApp
                                </button>
                                <button
                                    style={{ 
                                        padding: '4px 8px', 
                                        fontSize: 11, 
                                        backgroundColor: btnColor, 
                                        color: 'white', 
                                        border: 'none', 
                                        borderRadius: 4,
                                        cursor: 'pointer'
                                    }}
                                    onClick={() => window.location.href = `https://t.me/${cleanBotUsername}?startapp=payment_success`}
                                >
                                    WebApp + Param
                                </button>
                                <button
                                    style={{ 
                                        padding: '4px 8px', 
                                        fontSize: 11, 
                                        backgroundColor: btnColor, 
                                        color: 'white', 
                                        border: 'none', 
                                        borderRadius: 4,
                                        cursor: 'pointer'
                                    }}
                                    onClick={() => window.location.href = `https://t.me/${cleanBotUsername}`}
                                >
                                    Bot Chat
                                </button>
                            </div>
                        </div>
                    </>
                ) : null}
            </div>
        </div>
    );
}
