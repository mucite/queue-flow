import type { CSSProperties } from 'react';

/*
 * Telegram's theme, as values.
 *
 * Kept apart from the components so that file exports components only — mixing
 * the two breaks fast refresh for everything that imports it.
 *
 * These are Telegram's own custom properties, not fixed colours. The client
 * sets them and they change with the user's chosen theme, so anything drawn
 * with a literal colour is right in one theme and wrong in the other.
 */

export const TG = {
    bg: 'var(--tg-theme-bg-color, #ffffff)',
    text: 'var(--tg-theme-text-color, #0f172a)',
    hint: 'var(--tg-theme-hint-color, #64748b)',
    card: 'var(--tg-theme-secondary-bg-color, #f4f4f5)',
    accent: '#059669',
    danger: '#e53935',
} as const;

/** Borders derive from the hint colour so they track the theme. */
export const tgControlStyle = (invalid = false): CSSProperties => ({
    width: '100%',
    boxSizing: 'border-box',
    padding: '13px 14px',
    borderRadius: 12,
    // The hint colour at 40% was barely there. Telegram gives no border token,
    // so this leans on the hint colour at full strength, which tracks the theme
    // and is actually visible in both.
    border: `1px solid ${invalid ? TG.danger : TG.hint}`,
    backgroundColor: TG.card,
    color: TG.text,
    // At least 16px: below that, iOS zooms the Mini App when a field focuses.
    fontSize: 16,
    outline: 'none',
});
