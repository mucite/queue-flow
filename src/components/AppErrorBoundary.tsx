import { Component, type ErrorInfo, type ReactNode } from 'react';
import i18n from '../i18n';
import { isStaleChunkError, recoverFromStaleChunk } from '../utils/staleChunk';

/**
 * A crash anywhere in the app used to leave a blank white page. Show what
 * happened and a way out instead; a crash from a file of an older deploy
 * reloads on its own, since that is all it needs.
 */
export default class AppErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
    state = { error: null as Error | null };

    static getDerivedStateFromError(error: Error) {
        return { error };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('[App crash]', error, info.componentStack);
        if (isStaleChunkError(error)) recoverFromStaleChunk();
    }

    render() {
        if (!this.state.error) return this.props.children;
        const t = i18n.t.bind(i18n);
        return (
            <div className="min-h-screen flex items-center justify-center bg-subtle p-6">
                <div className="max-w-sm w-full bg-white border border-line rounded-lg p-6 text-center space-y-4">
                    <h1 className="text-xl text-ink">{t('appError.title', 'This page could not open')}</h1>
                    <p className="text-sm text-body">{t('appError.body', 'Reloading usually fixes it. Your queue and bookings are safe.')}</p>
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="inline-flex items-center justify-center rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5"
                    >
                        {t('appError.reload', 'Reload')}
                    </button>
                </div>
            </div>
        );
    }
}
