import { useTranslation } from 'react-i18next';

/*
 * What a staff member can do to one person in the queue.
 *
 * These six actions were written out twice — once for the card list shown on
 * phones, once for the table shown on desktop — with different paddings and
 * text sizes, so the same screen offered the same choices at two different
 * sizes depending on the window. Adding an action meant editing both, and the
 * two had already diverged on which ones were grouped behind `isViewingToday`.
 *
 * One list, one set of rules, two container shapes.
 */

export interface QueueRowAppointment {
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
    /** 'card' is the phone list, 'table' the desktop grid. */
    layout: 'card' | 'table';
    onServe: (id: string) => void;
    onMiss: (id: string) => void;
    onRelease: (id: string) => void;
    onComplete: (id: string) => void;
    onRequeue: (id: string) => void;
    onCancel: (id: string, label: string) => void;
}) {
    const { t } = useTranslation();

    // Cards get a full-width tap target; the table stays compact. Both keep a
    // 40px minimum so an action is never a sliver on a touch screen.
    const btn = (tone: string) =>
        layout === 'card'
            ? `${tone} text-white min-h-[40px] px-4 rounded-lg text-sm font-semibold transition`
            : `${tone} text-white min-h-[32px] px-3 rounded text-sm font-medium transition`;

    const cancelLabel = `${a.userId?.firstName} ${a.userId?.fatherName} - ${a.serviceId?.name}`;
    const isPending = a.status === 'SCHEDULED' || a.status === 'WAITING';

    return (
        <>
            {isViewingToday && isPending && (
                <>
                    <button onClick={() => onServe(a._id)} className={btn('bg-green-600 hover:bg-green-700')}>
                        {t('staffQueue.buttons.serve')}
                    </button>
                    <button onClick={() => onMiss(a._id)} className={btn('bg-amber-600 hover:bg-amber-700')}>
                        {t('staffQueue.buttons.miss')}
                    </button>
                    <button onClick={() => onRelease(a._id)} className={btn('bg-yellow-600 hover:bg-yellow-700')}>
                        {t('staffQueue.buttons.release')}
                    </button>
                    {canCancel && (
                        <button onClick={() => onCancel(a._id, cancelLabel)} className={btn('bg-red-600 hover:bg-red-700')}>
                            {t('staffQueue.buttons.cancel')}
                        </button>
                    )}
                </>
            )}
            {a.status === 'SERVING' && (
                <>
                    <button onClick={() => onComplete(a._id)} className={btn('bg-blue-600 hover:bg-blue-700')}>
                        {t('staffQueue.buttons.complete')}
                    </button>
                    <button onClick={() => onRequeue(a._id)} className={btn('bg-purple-600 hover:bg-purple-700')}>
                        {t('staffQueue.buttons.requeue')}
                    </button>
                    {isViewingToday && (
                        <>
                            <button onClick={() => onMiss(a._id)} className={btn('bg-amber-600 hover:bg-amber-700')}>
                                {t('staffQueue.buttons.miss')}
                            </button>
                            <button onClick={() => onRelease(a._id)} className={btn('bg-yellow-600 hover:bg-yellow-700')}>
                                {t('staffQueue.buttons.release')}
                            </button>
                        </>
                    )}
                    {canCancel && (
                        <button
                            onClick={() => onCancel(a._id, cancelLabel)}
                            className={`${btn('bg-red-600 hover:bg-red-700')} ${layout === 'card' ? 'col-span-2' : ''}`}
                        >
                            {t('staffQueue.buttons.cancel')}
                        </button>
                    )}
                </>
            )}
        </>
    );
}
