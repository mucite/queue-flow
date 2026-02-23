import { useTgLang } from '../../hooks/useTgLang';

/**
 * Chapa redirects here after payment (return_url for Telegram bookings).
 * Always opens in an external/in-app browser — no sessionStorage, no auth.
 * Just shows a confirmation message. The button tries window.close(); if the
 * browser blocks it (most do), nothing else happens — user reads the body text
 * which instructs them to return to Telegram manually.
 */
export default function TelegramPaymentSuccess() {
    const { s, toggle } = useTgLang();

    const bg = 'var(--tg-theme-bg-color, #ffffff)';
    const text = 'var(--tg-theme-text-color, #000000)';
    const hint = 'var(--tg-theme-hint-color, #707579)';
    const btnColor = 'var(--tg-theme-button-color, #2481cc)';
    const btnTextColor = 'var(--tg-theme-button-text-color, #ffffff)';

    const handleClose = () => {
        // Try to close this browser tab/window.
        // Works when Telegram's in-app browser opened it programmatically.
        // In a regular browser this silently fails — user must close manually.
        window.close();
        // Do NOT navigate to any /tg/* routes here: those routes need
        // sessionStorage auth (tg_token) which is not available in this tab.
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
                    onClick={handleClose}
                >
                    {s.closeWindow}
                </button>
            </div>
        </div>
    );
}
