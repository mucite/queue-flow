import axios from 'axios';
import i18n from '../i18n';

/**
 * Prefer the API's Amharic copy when the app is in Amharic.
 *
 * Responses carry `messageAm` alongside `message` for user-facing errors, but
 * nothing read it, so those translations were written and thrown away — Amharic
 * users saw English for anything the server worded.
 */
export function localizedApiMessage(data: unknown): string {
    const payload = data as { message?: string; messageAm?: string } | undefined;
    if (i18n.language === 'am' && payload?.messageAm) return payload.messageAm;
    return payload?.message || '';
}

/**
 * Extract error message from various error types
 * Handles Axios errors, Error objects, and strings
 */
export function getErrorMessage(error: unknown, fallback: string = 'An error occurred'): string {
    if (axios.isAxiosError(error)) {
        return localizedApiMessage(error.response?.data) || error.message || fallback;
    }

    if (error instanceof Error) {
        return error.message || fallback;
    }

    if (typeof error === 'string') {
        return error;
    }

    return fallback;
}

/**
 * Login error handling with translation support
 * Returns both direct error message and optional translation key
 */
export interface LoginErrorResult {
    message: string;
    translationKey: string | null;
}

export function handleLoginError(error: unknown, fallbackTranslationKey?: string): LoginErrorResult {
    if (!axios.isAxiosError(error)) {
        return {
            message: getErrorMessage(error, 'Login failed'),
            translationKey: null
        };
    }

    const status = error.response?.status;
    const code = (error.response?.data as { error?: string } | undefined)?.error;

    // The API now distinguishes "no such account" from "wrong password". Both
    // used to arrive as a 401 and fall through to the generic invalidCredentials
    // fallback, which told someone who had never registered that their password
    // was wrong.
    if (code === 'NO_ACCOUNT' || code === 'WRONG_PASSWORD' || code === 'NO_PASSWORD_SET') {
        // Use the API's own wording here rather than a shared client-side key:
        // the customer and business endpoints word these differently on purpose
        // (one points at "create an account", the other at registering a
        // business), and both now carry Amharic alongside. Falls back to the
        // local key if the response somehow carries no message.
        const apiMessage = localizedApiMessage(error.response?.data);
        if (apiMessage) return { message: apiMessage, translationKey: null };
        return {
            message: '',
            translationKey: code === 'NO_ACCOUNT' ? 'login.noAccountFound' : 'login.wrongPassword'
        };
    }
    const backendMessage = localizedApiMessage(error.response?.data);

    // Rate limit error (429)
    if (status === 429) {
        return {
            message: backendMessage || 'Too many login attempts. Please try again later.',
            translationKey: null
        };
    }

    // Client errors (400, 403)
    if (status === 400 || status === 403) {
        // Check for specific error messages and map to translation keys
        if (
            backendMessage.includes('Providers must use the business login') ||
            backendMessage.includes('Use business login') ||
            backendMessage.includes('Wrong account type')
        ) {
            return {
                message: '',
                translationKey: 'adminLogin.wrongAccountType'
            };
        }

        if (backendMessage.includes('pending admin approval')) {
            return {
                message: '',
                translationKey: 'adminLogin.providerPendingApproval'
            };
        }

        // Return backend message as-is
        return {
            message: backendMessage,
            translationKey: null
        };
    }

    // Default error
    return {
        message: backendMessage || (fallbackTranslationKey ? '' : 'Invalid credentials'),
        translationKey: fallbackTranslationKey || 'login.invalidCredentials'
    };
}
