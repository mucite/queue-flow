import type { CSSProperties } from 'react';

/**
 * Shared look for the Telegram Mini App screens.
 *
 * Surfaces and text follow Telegram's theme variables so the app sits inside
 * whatever client it is opened in, light or dark. Actions and selected states
 * use Teraye's green rather than Telegram's default blue: the mini app is the
 * same product as the site, and a booking flow that looks like a generic
 * Telegram form looks like nobody's product in particular.
 *
 * Each screen used to declare these separately, which is how they drifted.
 */

export const ACCENT = '#059669';
export const ACCENT_DEEP = '#047857';
export const ACCENT_SOFT = 'rgba(5,150,105,0.12)';
export const DANGER = '#dc2626';
export const WARN = '#b45309';

export const surface = 'var(--tg-theme-bg-color, #ffffff)';
export const ink = 'var(--tg-theme-text-color, #0f172a)';
export const muted = 'var(--tg-theme-hint-color, #64748b)';
export const card = 'var(--tg-theme-secondary-bg-color, #f4f4f5)';
export const hairline = 'rgba(100,116,139,0.28)';

export const page: CSSProperties = {
    minHeight: '100vh',
    backgroundColor: surface,
    color: ink,
    fontFamily: 'system-ui, -apple-system, sans-serif',
    padding: '20px 20px 120px',
};

/** A tappable row. Selected rows carry the accent rather than a flat fill. */
export const rowStyle = (selected = false): CSSProperties => ({
    padding: '15px 16px',
    borderRadius: 14,
    backgroundColor: selected ? ACCENT : card,
    color: selected ? '#ffffff' : ink,
    border: selected ? `1px solid ${ACCENT}` : '1px solid transparent',
    cursor: 'pointer',
    marginBottom: 9,
    transition: 'background-color 0.15s, border-color 0.15s',
});

/** Only drawn outside Telegram; inside it, MainButton is the primary action. */
export const primaryButton = (disabled = false): CSSProperties => ({
    width: '100%',
    padding: 15,
    borderRadius: 14,
    border: 'none',
    backgroundColor: ACCENT,
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 700,
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.55 : 1,
    marginTop: 12,
});

export const quietButton: CSSProperties = {
    background: 'none',
    border: 'none',
    color: ACCENT,
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    padding: 8,
};

export const pill: CSSProperties = {
    background: 'none',
    border: `1px solid ${hairline}`,
    color: muted,
    borderRadius: 999,
    padding: '6px 14px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
};

export const inputStyle: CSSProperties = {
    width: '100%',
    padding: '15px 16px',
    borderRadius: 14,
    border: 'none',
    backgroundColor: card,
    color: ink,
    fontSize: 17,
    outline: 'none',
    boxSizing: 'border-box',
};

export const sheet: CSSProperties = {
    backgroundColor: surface,
    borderRadius: 18,
    padding: 24,
    maxWidth: 330,
    width: '100%',
};

export const overlay: CSSProperties = {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 200,
    padding: 20,
};
