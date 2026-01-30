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
