// Recover from a failed chunk load instead of rendering nothing.
//
// A lazy route whose chunk 404s leaves the page blank. That happens whenever
// the loaded app shell is older than the current deploy. Reload once to pick up
// fresh HTML pointing at chunks that exist; the sessionStorage guard stops this
// becoming a reload loop if the chunk is genuinely unavailable.
const CHUNK_RELOAD_KEY = 'chunkReloadAttempted';

/** True when the error is a code file from an older deploy that no longer exists. */
export const isStaleChunkError = (error: unknown) =>
    /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i
        .test(error instanceof Error ? error.message : String(error));

/** Reloads once; returns false when it already tried, so the caller shows an error instead. */
export const recoverFromStaleChunk = (): boolean => {
    try {
        if (sessionStorage.getItem(CHUNK_RELOAD_KEY)) return false;
        sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
    } catch {
        return false; // no storage means no loop guard, so do not reload at all
    }
    window.location.reload();
    return true;
};

// Clear the guard only once the app has actually survived a while. Clearing it
// on load would re-arm the reload immediately, so a chunk that is genuinely gone
// would reload, clear, fail, and reload again without end.
export const armStaleChunkGuardReset = () => {
    window.addEventListener('load', () => {
        window.setTimeout(() => {
            try {
                sessionStorage.removeItem(CHUNK_RELOAD_KEY);
            } catch { /* nothing to clear */ }
        }, 10_000);
    });
};
