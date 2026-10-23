import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, MoreHorizontal } from 'lucide-react';
import { toDateObject, type BackendDateResponse } from '../../utils/dateResponse';
import { NO_SHOW_MS, localCallTime } from '../../utils/queueCache';

/*
 * What a staff member can do to one person in the queue. One set of rules
 * for which action is allowed when, shown two ways:
 * - 'row':  a waiting person in the list. One main action (Call, or "Back"
 *           for someone who stepped away) and the rest behind "More", so the
 *           list is not a wall of coloured buttons.
 * - 'hero': the person being served. One big button, always the next step
 *           and always in the same place: "Customer arrived", then
 *           "Complete" (which calls the next number when auto-next is on).
 *           Once a call has gone unanswered as long as the TV takes to turn
 *           it red, "Not here" joins it: the number steps aside (no penalty,
 *           one tap to call back) and the next is called.
 *           Under it at most two quiet buttons: "Away · call back later"
 *           (sent for a test; the same as Not here, so hidden once that
 *           shows) and "More" for the rare ones: complete without arrival,
 *           no-show, release, cancel.
 */
interface QueueRowAppointment {
    _id: string;
    status: string;
    arrivedAt?: string | BackendDateResponse;   // only presence matters
    calledAt?: string | BackendDateResponse;
    onHoldSince?: string | BackendDateResponse; // stepped away, coming back
    userId?: { firstName?: string; fatherName?: string };
    serviceId?: { name?: string };
}

export default function QueueRowActions({
    appointment: a,
    isViewingToday,
    canCancel,
    layout,
    onServe,
    onMiss,
    onRelease,
    onComplete,
    onArrived,
    onHold,
    onReturn,
    onCancel,
    nextNumber,
    windowBusy,
    dueLabel,
    noShowAllowed = true,
    clockOffset = null,
    onDetails,
}: {
    appointment: QueueRowAppointment;
    isViewingToday: boolean;
    canCancel: boolean;
    layout: 'row' | 'hero';
    onServe: (id: string) => void;
    onMiss: (id: string) => void;
    onRelease: (id: string) => void;
    onComplete: (id: string) => void;
    onArrived: (id: string) => void;
    onHold: (id: string) => void;
    /** Back from stepping away, into the line (they hold the lowest numbers, so next) */
    onReturn: (id: string) => void;
    onCancel: (id: string, label: string) => void;
    /** Ticket that Complete / Not here will call next, when auto-next is on */
    nextNumber?: string;
    /** Someone is being served at this window, so a returning person goes next in line */
    windowBusy?: boolean;
    /** Booked time, when it hasn't come yet: they can't be called before it */
    dueLabel?: string;
    /** Past the grace period after the booked time, so a no-show can be recorded */
    noShowAllowed?: boolean;
    /** Server clock minus this device's, from the last queue fetch */
    clockOffset?: number | null;
    /** Opens the patient's details: send on, priority, card number */
    onDetails?: () => void;
}) {
    const { t } = useTranslation();
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!menuOpen) return;
        const onDown = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
        };
        document.addEventListener('mousedown', onDown);
        return () => document.removeEventListener('mousedown', onDown);
    }, [menuOpen]);

    // Seconds since the call, for the hero while nobody has come up. Timed
    // from the server's call time moved onto this PC's clock, like the TV, so
    // a reload doesn't restart it and a PC with a wrong clock still agrees.
    // Until the server's time is known, from when this card first showed it
    // (the parent keys the hero by appointment).
    const [shownAt] = useState(Date.now);
    const [now, setNow] = useState(Date.now);
    const waitingForArrival = layout === 'hero' && a.status === 'SERVING' && !a.arrivedAt;
    useEffect(() => {
        if (!waitingForArrival) return;
        const tick = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(tick);
    }, [waitingForArrival]);

    const cancelLabel = `${a.userId?.firstName} ${a.userId?.fatherName} - ${a.serviceId?.name}`;
    const isPending = a.status === 'SCHEDULED' || a.status === 'WAITING';

    if (layout === 'hero') {
        if (a.status !== 'SERVING') return null;
        const quiet = 'min-h-[44px] px-4 rounded-full text-sm font-medium border border-white/20 bg-white/10 hover:bg-white/20 text-white transition-colors';
        const big = 'min-h-[60px] px-4 rounded-full text-lg font-semibold transition-colors';
        const heroMenuItem = 'block w-full text-left px-4 py-3 text-sm font-medium text-body hover:bg-subtle hover:text-ink transition-colors';
        const withNext = (key: string) => (nextNumber ? t(`${key}Next`, { number: nextNumber }) : t(key));
        const calledMs = now - localCallTime(toDateObject(a.calledAt)?.toISOString(), clockOffset, shownAt);
        const overdue = !a.arrivedAt && calledMs >= NO_SHOW_MS;
        const seconds = Math.max(0, Math.floor(calledMs / 1000));
        const ago = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
        return (
            <div className="flex flex-col gap-3">
                {a.arrivedAt ? (
                    <>
                        <div className="inline-flex items-center gap-1.5 text-sm font-medium text-green-300">
                            <Check className="w-4 h-4" aria-hidden="true" />
                            {t('staffQueue.arrivedNote')}
                        </div>
                        <button onClick={() => onComplete(a._id)} className={`${big} w-full bg-green-600 hover:bg-green-700 text-white`}>
                            {withNext('staffQueue.buttons.complete')}
                        </button>
                    </>
                ) : (
                    <>
                        <div className={`text-sm font-medium tabular-nums ${overdue ? 'text-red-300' : 'text-emerald-200'}`}>
                            {t('staffQueue.calledAgo', { time: ago })}{overdue && ` · ${t('staffQueue.notHereYet')}`}
                        </div>
                        <div className={`grid gap-3 ${overdue && isViewingToday ? 'grid-cols-2' : 'grid-cols-1'}`}>
                            <button onClick={() => onArrived(a._id)} className={`${big} bg-white hover:bg-emerald-50 text-emerald-900`}>
                                {t('staffQueue.buttons.arrived')}
                            </button>
                            {overdue && isViewingToday && (
                                // Parks them rather than recording a no-show: no penalty, and
                                // one tap brings them back if they turn up
                                <button onClick={() => onHold(a._id)} className={`${big} bg-red-600 hover:bg-red-700 text-white`}>
                                    {withNext('staffQueue.buttons.notHere')}
                                </button>
                            )}
                        </div>
                    </>
                )}
                <div className="flex items-center gap-2">
                    {!overdue && (
                        <button onClick={() => onHold(a._id)} className={quiet}>{t('staffQueue.buttons.hold')}</button>
                    )}
                    <div className="relative" ref={menuRef}>
                        <button
                            type="button"
                            onClick={() => setMenuOpen(o => !o)}
                            aria-expanded={menuOpen}
                            className={`${quiet} inline-flex items-center gap-1.5`}
                        >
                            <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                            {t('staffQueue.buttons.more', 'More')}
                        </button>
                        {menuOpen && (
                            <div className="absolute left-0 mt-1 w-72 bg-white border border-line rounded-lg shadow-xs z-20 py-1">
                                {!a.arrivedAt && (
                                    // Served on the spot without tapping Arrived first
                                    <button onClick={() => { setMenuOpen(false); onComplete(a._id); }} className={heroMenuItem}>{t('staffQueue.buttons.complete')}</button>
                                )}
                                {isViewingToday && (
                                    <>
                                        {noShowAllowed && (
                                            <button onClick={() => { setMenuOpen(false); onMiss(a._id); }} className={heroMenuItem}>{t('staffQueue.buttons.miss')}</button>
                                        )}
                                        <button onClick={() => { setMenuOpen(false); onRelease(a._id); }} className={heroMenuItem}>{t('staffQueue.buttons.release')}</button>
                                    </>
                                )}
                                {canCancel && (
                                    <button onClick={() => { setMenuOpen(false); onCancel(a._id, cancelLabel); }} className={`${heroMenuItem} text-red-700!`}>{t('staffQueue.buttons.cancel')}</button>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    if (!isViewingToday || !isPending) return null;
    const menuItem = 'block w-full text-left px-4 py-3 text-sm hover:bg-subtle transition-colors';
    return (
        <div className="flex items-center gap-2">
            {a.onHoldSince ? (
                // Back from the test: to the window now if it's free, otherwise
                // first in line, so the next Complete calls them
                <button
                    onClick={() => (windowBusy ? onReturn(a._id) : onServe(a._id))}
                    className="min-h-[44px] px-4 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold whitespace-nowrap transition-colors"
                >
                    {t(windowBusy ? 'staffQueue.buttons.backNext' : 'staffQueue.buttons.callBack')}
                </button>
            ) : dueLabel ? (
                <span className="min-h-[44px] px-3 inline-flex items-center rounded-full bg-subtle text-muted text-sm font-medium tabular-nums whitespace-nowrap">
                    {t('staffQueue.dueAt', { time: dueLabel })}
                </span>
            ) : (
                <button onClick={() => onServe(a._id)} className="min-h-[44px] px-5 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold transition-colors">
                    {t('staffQueue.buttons.serve')}
                </button>
            )}
            <div className="relative" ref={menuRef}>
                <button
                    type="button"
                    onClick={() => setMenuOpen(o => !o)}
                    aria-expanded={menuOpen}
                    aria-label={t('staffQueue.buttons.more', 'More')}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full border border-line bg-white text-muted hover:text-ink hover:bg-subtle transition-colors"
                >
                    <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
                </button>
                {menuOpen && (
                    <div className="absolute right-0 mt-1 w-64 bg-white border border-line rounded-lg shadow-xs z-20 py-1">
                        {onDetails && (
                            <button onClick={() => { setMenuOpen(false); onDetails(); }} className={`${menuItem} font-semibold text-ink`}>{t('staffQueue.clinic.toggle', 'Send on · Priority · Card no.')}</button>
                        )}
                        {noShowAllowed && (
                            <button onClick={() => { setMenuOpen(false); onMiss(a._id); }} className={`${menuItem} text-body`}>{t('staffQueue.buttons.miss')}</button>
                        )}
                        <button onClick={() => { setMenuOpen(false); onRelease(a._id); }} className={`${menuItem} text-body`}>{t('staffQueue.buttons.release')}</button>
                        {canCancel && (
                            <button onClick={() => { setMenuOpen(false); onCancel(a._id, cancelLabel); }} className={`${menuItem} text-red-700`}>{t('staffQueue.buttons.cancel')}</button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
