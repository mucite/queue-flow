/**
 * The one way a ticket number is written anywhere in the app: the plain
 * 5-digit number (23456). No "#", no zero padding.
 */
export const formatTicket = (n: number | string | null | undefined): string =>
    n === null || n === undefined || n === '' ? '—' : String(n);
