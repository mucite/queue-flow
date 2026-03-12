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

    // Get bot username from environment variable
    const BOT_USERNAME = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || 'terayequeuebot';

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
                
                // Get the current domain for WebApp URL
                const currentDomain = window.location.origin;
                
                // Try different redirect approaches in order
                const webAppUrl = `https://t.me/${BOT_USERNAME}/app?startapp=payment_success`;
                const deepLinkWithApp = `tg://resolve?domain=${BOT_USERNAME}&appname=app&startapp=payment_success`;
                const fallbackUrl = `${currentDomain}/tg/status`;
                
                // First attempt: Direct WebApp deep link  
                try {
                    window.location.href = deepLinkWithApp;
                    
                    // If deeplink doesn't work, try WebApp URL after a short delay
                    setTimeout(() => {
                        if (document.hasFocus()) {
                            window.location.href = webAppUrl;
                        }
                    }, 1000);
                    
                    // Ultimate fallback: direct to WebApp in browser
                    setTimeout(() => {
                        if (document.hasFocus()) {
                            window.location.href = fallbackUrl;
                        }
                    }, 3000);
                } catch {
                    // If all fails, redirect to WebApp URL
                    window.location.href = webAppUrl;
                }
            }, 0);
            return () => clearTimeout(redirectTimer);
        }
    }, [countdown, isRedirecting, BOT_USERNAME]);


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
