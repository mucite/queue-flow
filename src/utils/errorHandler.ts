import axios from 'axios';

/**
 * Extract error message from various error types
 * Handles Axios errors, Error objects, and strings
 */
export function getErrorMessage(error: unknown, fallback: string = 'An error occurred'): string {
    if (axios.isAxiosError(error)) {
        return error.response?.data?.message || error.message || fallback;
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
    const backendMessage = error.response?.data?.message || '';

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
