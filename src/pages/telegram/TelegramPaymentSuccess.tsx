import { useTgLang } from '../../hooks/useTgLang';

/**
 * Chapa redirects here after payment (return_url for Telegram bookings).
 * Always opens in an external/in-app browser — no sessionStorage, no auth.
 * Shows a confirmation message with a deeplink back to the Telegram bot.
 */
export default function TelegramPaymentSuccess() {
    const { s, toggle } = useTgLang();

    const bg = 'var(--tg-theme-bg-color, #ffffff)';
    const text = 'var(--tg-theme-text-color, #000000)';
    const hint = 'var(--tg-theme-hint-color, #707579)';
    const btnColor = 'var(--tg-theme-button-color, #2481cc)';
    const btnTextColor = 'var(--tg-theme-button-text-color, #ffffff)';

    // Get bot username from environment variable
    const BOT_USERNAME = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || 'terayequeuebot';

    const handleReturnToTelegram = () => {
        // Try to close window first (works in some Telegram in-app browsers)
        window.close();
        
        // If window.close() didn't work, redirect to Telegram bot deeplink
        // This works in all browsers and mobile environments
        setTimeout(() => {
            // Telegram deeplink format: https://t.me/botusername
            window.location.href = `https://t.me/${BOT_USERNAME}`;
        }, 100);
    };

    const langBtnStyle: React.CSSProperties = {
        background: 'none', border: `1px solid ${hint}`, color: hint,
        borderRadius: 8, padding: '4px 10px', fontSize: 12, cursor: 'pointer',
    };

    return (
        <div style={{ minHeight: '100vh', backgroundColor: bg, color: text, fontFamily: 'system-ui, sans-serif', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 24px' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%', maxWidth: 380, marginBottom: 32 }}>
                <button style={langBtnStyle} onClick={toggle}>{s.langToggle}</button>
            </div>

            <div style={{ textAlign: 'center', maxWidth: 320 }}>
                <div style={{ fontSize: 72, marginBottom: 24 }}>✅</div>
                <h1 style={{ margin: '0 0 12px', fontSize: 22, fontWeight: 700 }}>{s.chapaReturnTitle}</h1>
                <p style={{ margin: '0 0 32px', color: hint, fontSize: 15, lineHeight: 1.6 }}>{s.chapaReturnBody}</p>
                <button
                    style={{ padding: '14px 40px', borderRadius: 12, border: 'none', backgroundColor: btnColor, color: btnTextColor, fontSize: 16, fontWeight: 600, cursor: 'pointer' }}
                    onClick={handleReturnToTelegram}
                >
                    {s.returnToTelegram}
                </button>
            </div>
        </div>
    );
}
