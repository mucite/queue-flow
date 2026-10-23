import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import Select from '../ui/Select';
import { PRIORITIES, type Priority } from '../../data/priorities';

/*
 * What a clinic's card room and triage need beyond calling numbers, for one
 * ticket: send the patient on to another service (triage -> doctor -> lab ->
 * pharmacy) keeping their number, mark them as priority, and note the
 * clinic's own card number so the next visit finds the file.
 *
 * Folded away by default so a simple single-room queue looks as it did.
 */

export interface ClinicAppointment {
    _id: string;
    serviceId?: { _id?: string };
    priority?: Priority;
    cardNumber?: string;
}

interface Target { _id: string; name: string }

// Every row shares one list; it only changes when the business adds a service
let targetsCache: Promise<Target[]> | null = null;
const loadTargets = () => {
    targetsCache ??= axiosInstance
        .get<Target[]>('/appointments/transfer-targets', { silent: true })
        .then(res => res.data)
        .catch(() => {
            targetsCache = null;
            return [];
        });
    return targetsCache;
};

export default function ClinicTools({
    appointment: a,
    tone = 'light',
    onChanged,
    expanded = false,
}: {
    appointment: ClinicAppointment;
    tone?: 'light' | 'dark';
    onChanged: () => void | Promise<unknown>;
    /** Shown open with no toggle, e.g. inside a patient's details dialog */
    expanded?: boolean;
}) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(expanded);
    const [targets, setTargets] = useState<Target[]>([]);
    const [target, setTarget] = useState('');
    const [card, setCard] = useState(a.cardNumber ?? '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    // Take the saved number when it changes underneath (a refetch, another desk)
    const [savedCard, setSavedCard] = useState(a.cardNumber);
    if (savedCard !== a.cardNumber) {
        setSavedCard(a.cardNumber);
        setCard(a.cardNumber ?? '');
    }
    useEffect(() => {
        if (open) loadTargets().then(setTargets);
    }, [open]);

    const dark = tone === 'dark';
    const others = targets.filter(s => s._id !== a.serviceId?._id);

    const run = async (request: () => Promise<unknown>) => {
        setBusy(true);
        setError('');
        try {
            await request();
            await onChanged();
        } catch (err: unknown) {
            const message = axios.isAxiosError(err) ? err.response?.data?.message : '';
            setError(message || t('staffQueue.clinic.failed', 'Could not save. Try again.'));
        } finally {
            setBusy(false);
        }
    };

    const setPriority = (priority: Priority | null) =>
        run(() => axiosInstance.patch(`/appointments/${a._id}/details`, { priority }, { silent: true }));
    const saveCard = () => {
        if (card.trim() === (a.cardNumber ?? '')) return;
        return run(() => axiosInstance.patch(`/appointments/${a._id}/details`, { cardNumber: card.trim() || null }, { silent: true }));
    };
    const send = () =>
        target && run(() => axiosInstance.patch(`/appointments/${a._id}/transfer`, { serviceId: target }, { silent: true }));

    const chip = (active: boolean) =>
        `rounded-full px-3 py-1 text-xs font-bold border transition disabled:opacity-50 ${
            active
                ? 'bg-amber-500 border-amber-500 text-slate-950'
                : dark
                    ? 'border-slate-600 text-slate-200 hover:border-slate-400'
                    : 'border-gray-300 text-gray-700 hover:border-gray-500'
        }`;

    return (
        <div className={`w-full text-left ${dark ? 'text-slate-200' : 'text-gray-700'}`}>
            {!expanded && <button
                type="button"
                onClick={() => setOpen(o => !o)}
                aria-expanded={open}
                className={`text-xs font-bold underline-offset-2 hover:underline ${dark ? 'text-slate-300' : 'text-gray-500'}`}
            >
                {open ? '▾' : '▸'} {t('staffQueue.clinic.toggle', 'Send on · Priority · Card no.')}
            </button>}

            {open && (
                <div className={`${expanded ? '' : 'mt-2 rounded-2xl p-3'} space-y-3 ${expanded ? '' : dark ? 'bg-white/5' : 'bg-gray-50'}`}>
                    {others.length > 0 && (
                        <div>
                            <div className="text-xs font-bold mb-1">{t('staffQueue.clinic.sendTo', 'Send to (keeps the same number)')}</div>
                            <div className="flex gap-2">
                                <div className="flex-1 min-w-0 text-gray-900">
                                    <Select
                                        value={target}
                                        onChange={setTarget}
                                        options={others.map(s => ({ value: s._id, label: s.name }))}
                                        placeholder={t('staffQueue.clinic.choose', 'Lab, pharmacy, doctor…')}
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={send}
                                    disabled={!target || busy}
                                    className="shrink-0 rounded-xl bg-sky-600 px-4 text-sm font-black text-white hover:bg-sky-500 disabled:opacity-50"
                                >
                                    {t('staffQueue.clinic.send', 'Send')}
                                </button>
                            </div>
                        </div>
                    )}

                    <div>
                        <div className="text-xs font-bold mb-1">{t('staffQueue.clinic.priority', 'Priority (seen first)')}</div>
                        <div className="flex flex-wrap gap-1.5">
                            <button type="button" disabled={busy} onClick={() => setPriority(null)} className={chip(!a.priority)}>
                                {t('staffQueue.clinic.priorityNone', 'None')}
                            </button>
                            {PRIORITIES.map(p => (
                                <button key={p} type="button" disabled={busy} onClick={() => setPriority(p)} className={chip(a.priority === p)}>
                                    {t(`staffQueue.clinic.priorities.${p}`)}
                                </button>
                            ))}
                        </div>
                    </div>

                    <label className="block">
                        <span className="text-xs font-bold">{t('staffQueue.clinic.cardNumber', 'Card / record no.')}</span>
                        <input
                            value={card}
                            onChange={e => setCard(e.target.value)}
                            onBlur={saveCard}
                            onKeyDown={e => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
                            maxLength={40}
                            disabled={busy}
                            placeholder={t('staffQueue.clinic.cardPlaceholder', 'e.g. 12345')}
                            className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-hidden focus:border-emerald-600"
                        />
                    </label>

                    {error && <p className="text-xs font-semibold text-red-500">{error}</p>}
                </div>
            )}
        </div>
    );
}
