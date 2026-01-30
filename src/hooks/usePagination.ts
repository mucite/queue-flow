import { useState, useCallback } from 'react';

export interface PaginationState {
    page: number;
    limit: number;
    total: number;
}

export interface PaginationControls {
    page: number;
    limit: number;
    totalPages: number;
    setPage: (page: number) => void;
    setLimit: (limit: number) => void;
    setTotal: (total: number) => void;
    nextPage: () => void;
    prevPage: () => void;
    canGoNext: boolean;
    canGoPrev: boolean;
}

/**
 * Custom hook for pagination state management
 * @param initialPage - Initial page number (default: 1)
 * @param initialLimit - Initial items per page (default: 10)
 * @returns Pagination state and controls
 */
export function usePagination(
    initialPage: number = 1,
    initialLimit: number = 10
): PaginationControls {
    const [page, setPageState] = useState(initialPage);
    const [limit, setLimitState] = useState(initialLimit);
    const [total, setTotal] = useState(0);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    const setPage = useCallback((newPage: number) => {
        setPageState(Math.max(1, Math.min(newPage, totalPages)));
    }, [totalPages]);

    const setLimit = useCallback((newLimit: number) => {
        setLimitState(newLimit);
        setPageState(1); // Reset to first page when limit changes
    }, []);

    const nextPage = useCallback(() => {
        setPage(page + 1);
    }, [page, setPage]);

    const prevPage = useCallback(() => {
        setPage(page - 1);
    }, [page, setPage]);

    const canGoNext = page < totalPages;
    const canGoPrev = page > 1;

    return {
        page,
        limit,
        totalPages,
        setPage,
        setLimit,
        setTotal,
        nextPage,
        prevPage,
        canGoNext,
        canGoPrev
    };
}
