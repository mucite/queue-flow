import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MoreHorizontal } from 'lucide-react';

/*
 * What a staff member can do to one person in the queue. One set of rules
 * for which action is allowed when, shown two ways:
 * - 'row':  a waiting person in the list. One main action (Call) and the
 *           rest behind "More", so the list is not a wall of coloured buttons.
 * - 'hero': the person being served. Complete is the main action; send back,
 *           no-show, release and cancel sit next to it as quieter buttons.
 */
interface QueueRowAppointment {
    _id: string;
    status: string;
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
    onRequeue,
    onCancel,
}: {
    appointment: QueueRowAppointment;
    isViewingToday: boolean;
    canCancel: boolean;
    layout: 'row' | 'hero';
    onServe: (id: string) => void;
    onMiss: (id: string) => void;
    onRelease: (id: string) => void;
    onComplete: (id: string) => void;
    onRequeue: (id: string) => void;
    onCancel: (id: string, label: string) => void;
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

    const cancelLabel = `${a.userId?.firstName} ${a.userId?.fatherName} - ${a.serviceId?.name}`;
    const isPending = a.status === 'SCHEDULED' || a.status === 'WAITING';

    if (layout === 'hero') {
        if (a.status !== 'SERVING') return null;
        const quiet = 'min-h-[44px] px-4 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/20 text-white transition';
        return (
            <div className="flex flex-col gap-3">
                <button onClick={() => onComplete(a._id)} className="min-h-[56px] w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-lg font-black transition">
                    {t('staffQueue.buttons.complete')}
                </button>
                <div className="flex flex-wrap gap-2">
                    <button onClick={() => onRequeue(a._id)} className={quiet}>{t('staffQueue.buttons.requeue')}</button>
                    {isViewingToday && (
                        <>
                            <button onClick={() => onMiss(a._id)} className={quiet}>{t('staffQueue.buttons.miss')}</button>
                            <button onClick={() => onRelease(a._id)} className={quiet}>{t('staffQueue.buttons.release')}</button>
                        </>
                    )}
                    {canCancel && (
                        <button onClick={() => onCancel(a._id, cancelLabel)} className={`${quiet} text-red-200`}>{t('staffQueue.buttons.cancel')}</button>
                    )}
                </div>
            </div>
        );
    }

    if (!isViewingToday || !isPending) return null;
    const menuItem = 'block w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50';
    return (
        <div className="flex items-center gap-2">
            <button onClick={() => onServe(a._id)} className="min-h-[40px] px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition">
                {t('staffQueue.buttons.serve')}
            </button>
            <div className="relative" ref={menuRef}>
                <button
                    type="button"
                    onClick={() => setMenuOpen(o => !o)}
                    aria-expanded={menuOpen}
                    aria-label={t('staffQueue.buttons.more', 'More')}
                    className="min-h-[40px] px-2.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
                >
                    <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
                </button>
                {menuOpen && (
                    <div className="absolute right-0 mt-1 w-44 bg-white border border-gray-200 rounded-xl shadow-lg z-20 py-1">
                        <button onClick={() => { setMenuOpen(false); onMiss(a._id); }} className={`${menuItem} text-gray-800`}>{t('staffQueue.buttons.miss')}</button>
                        <button onClick={() => { setMenuOpen(false); onRelease(a._id); }} className={`${menuItem} text-gray-800`}>{t('staffQueue.buttons.release')}</button>
                        {canCancel && (
                            <button onClick={() => { setMenuOpen(false); onCancel(a._id, cancelLabel); }} className={`${menuItem} text-red-600`}>{t('staffQueue.buttons.cancel')}</button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
