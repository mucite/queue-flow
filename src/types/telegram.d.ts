/**
 * Telegram Mini App (Web App) type declarations
 * https://core.telegram.org/bots/webapps
 */

interface TelegramWebAppUser {
    id: number;
    is_bot?: boolean;
    first_name: string;
    last_name?: string;
    username?: string;
    language_code?: string;
    is_premium?: boolean;
    photo_url?: string;
}

interface TelegramWebAppInitDataUnsafe {
    query_id?: string;
    user?: TelegramWebAppUser;
    receiver?: TelegramWebAppUser;
    chat?: {
        id: number;
        type: 'group' | 'supergroup' | 'channel';
        title: string;
        username?: string;
        photo_url?: string;
    };
    chat_type?: 'sender' | 'private' | 'group' | 'supergroup' | 'channel';
    start_param?: string;
    can_send_after?: number;
    auth_date: number;
    hash: string;
}

interface TelegramThemeParams {
    bg_color?: string;
    text_color?: string;
    hint_color?: string;
    link_color?: string;
    button_color?: string;
    button_text_color?: string;
    secondary_bg_color?: string;
    header_bg_color?: string;
    accent_text_color?: string;
    section_bg_color?: string;
    section_header_text_color?: string;
    subtitle_text_color?: string;
    destructive_text_color?: string;
}

interface TelegramWebAppButton {
    /** Current button text */
    text: string;
    /** Current button color */
    color: string;
    /** Current button text color */
    textColor: string;
    /** Whether the button is currently visible */
    isVisible: boolean;
    /** Whether the button is currently active */
    isActive: boolean;
    /** Whether the progress animation is currently shown */
    isProgressVisible: boolean;
    /** Set button text */
    setText(text: string): TelegramWebAppButton;
    /** Register a click handler. Replaces the previous handler. */
    onClick(callback: () => void): TelegramWebAppButton;
    /** Remove a click handler */
    offClick(callback: () => void): TelegramWebAppButton;
    /** Show the button */
    show(): TelegramWebAppButton;
    /** Hide the button */
    hide(): TelegramWebAppButton;
    /** Enable the button */
    enable(): TelegramWebAppButton;
    /** Disable the button (grayed out, unclickable) */
    disable(): TelegramWebAppButton;
    /** Show a loading indicator on the button */
    showProgress(leaveActive?: boolean): TelegramWebAppButton;
    /** Hide the loading indicator */
    hideProgress(): TelegramWebAppButton;
    /** Set button parameters */
    setParams(params: {
        text?: string;
        color?: string;
        text_color?: string;
        is_active?: boolean;
        is_visible?: boolean;
    }): TelegramWebAppButton;
}

interface TelegramBackButton {
    /** Whether the button is visible */
    isVisible: boolean;
    /** Show the native Telegram back button in the header */
    show(): TelegramBackButton;
    /** Hide the native back button */
    hide(): TelegramBackButton;
    /** Register a click handler */
    onClick(callback: () => void): TelegramBackButton;
    /** Remove a click handler */
    offClick(callback: () => void): TelegramBackButton;
}

interface TelegramHapticFeedback {
    /** Trigger an impact haptic (subtle physical interaction) */
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): TelegramHapticFeedback;
    /** Trigger a notification haptic (result of an operation) */
    notificationOccurred(type: 'error' | 'success' | 'warning'): TelegramHapticFeedback;
    /** Trigger a selection-changed haptic */
    selectionChanged(): TelegramHapticFeedback;
}

interface TelegramWebApp {
    /** Mini App init data (raw query string, server-validate this) */
    initData: string;
    /** Parsed init data (DO NOT trust client-side, always verify server-side) */
    initDataUnsafe: TelegramWebAppInitDataUnsafe;
    /** Telegram Bot API version */
    version: string;
    /** Platform name (android, ios, macos, tdesktop, webk, webz) */
    platform: string;
    /** Current color scheme */
    colorScheme: 'light' | 'dark';
    /** Current theme parameters */
    themeParams: TelegramThemeParams;
    /** Whether the Mini App is expanded to the maximum height */
    isExpanded: boolean;
    /** Current viewport height */
    viewportHeight: number;
    /** Stable viewport height (doesn't change when keyboard opens) */
    viewportStableHeight: number;
    /** Whether the closing confirmation dialog is enabled */
    isClosingConfirmationEnabled: boolean;
    /** The header color */
    headerColor: string;
    /** The background color */
    backgroundColor: string;

    /** Native bottom action button */
    MainButton: TelegramWebAppButton;
    /** Native header back button */
    BackButton: TelegramBackButton;
    /** Haptic feedback API */
    HapticFeedback: TelegramHapticFeedback;

    /** Call this to signal the Mini App is ready (hides the loading spinner) */
    ready(): void;
    /** Expand the Mini App to full height */
    expand(): void;
    /** Close the Mini App */
    close(): void;
    /** Check if the current version supports a feature */
    isVersionAtLeast(version: string): boolean;
    /** Open a URL externally */
    openLink(url: string, options?: { try_instant_view?: boolean }): void;
    /** Open a Telegram link */
    openTelegramLink(url: string): void;
    /** Subscribe to Mini App events */
    onEvent(eventType: string, callback: (...args: unknown[]) => void): void;
    /** Unsubscribe from Mini App events */
    offEvent(eventType: string, callback: (...args: unknown[]) => void): void;
    /** Show a native alert dialog */
    showAlert(message: string, callback?: () => void): void;
    /** Show a native confirm dialog */
    showConfirm(message: string, callback?: (confirmed: boolean) => void): void;
    /** Show a native popup */
    /**
     * Native "share your phone number" prompt (Bot API 6.9+, second callback
     * argument 7.x+). The response is a signed, urlencoded payload carrying the
     * contact — the server verifies it exactly like initData, so a number that
     * arrives this way needs no SMS to prove it.
     */
    requestContact?(callback?: (granted: boolean, response?: { req_id?: string; status?: string; response?: string }) => void): void;

    showPopup(params: {
        title?: string;
        message: string;
        buttons?: Array<{
            id?: string;
            type?: 'default' | 'ok' | 'close' | 'cancel' | 'destructive';
            text?: string;
        }>;
    }, callback?: (buttonId: string) => void): void;
    /** Enable the closing confirmation dialog */
    enableClosingConfirmation(): void;
    /** Disable the closing confirmation dialog */
    disableClosingConfirmation(): void;
    /** Set header color */
    setHeaderColor(color: string): void;
    /** Set background color */
    setBackgroundColor(color: string): void;
}

interface Window {
    Telegram?: {
        WebApp: TelegramWebApp;
    };
}
