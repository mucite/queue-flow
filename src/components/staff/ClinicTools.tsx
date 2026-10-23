import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import { ChevronDown, ChevronRight } from 'lucide-react';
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
        `min-h-[36px] rounded-full px-3 py-1.5 text-sm font-medium border transition-colors disabled:opacity-50 ${
            active
                ? dark
                    ? 'bg-white border-white text-emerald-900'
                    : 'bg-brand border-brand text-white'
                : dark
                    ? 'border-white/25 text-emerald-100 hover:bg-white/10'
                    : 'border-line bg-white text-body hover:bg-subtle'
        }`;

    return (
        <div className={`w-full text-left ${dark ? 'text-emerald-100' : 'text-body'}`}>
            {!expanded && <button
                type="button"
                onClick={() => setOpen(o => !o)}
                aria-expanded={open}
                className={`inline-flex items-center gap-1 py-1 text-sm font-medium underline-offset-2 hover:underline ${dark ? 'text-emerald-200 hover:text-white' : 'text-muted hover:text-ink'}`}
            >
                {open ? <ChevronDown className="w-4 h-4" aria-hidden="true" /> : <ChevronRight className="w-4 h-4" aria-hidden="true" />}
                {t('staffQueue.clinic.toggle', 'Send on · Priority · Card no.')}
            </button>}

            {open && (
                <div className={`${expanded ? '' : 'mt-2 rounded-lg border p-3'} space-y-4 ${expanded ? '' : dark ? 'bg-white/5 border-white/15' : 'bg-subtle border-line'}`}>
                    {others.length > 0 && (
                        <div>
                            <div className="text-sm font-medium mb-1.5">{t('staffQueue.clinic.sendTo', 'Send to (keeps the same number)')}</div>
                            <div className="flex gap-2">
                                <div className="flex-1 min-w-0 text-ink">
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
                                    className={`shrink-0 rounded-full px-5 text-sm font-semibold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${dark ? 'bg-emerald-500 hover:bg-emerald-400' : 'bg-brand hover:bg-brand-dark'}`}
                                >
                                    {t('staffQueue.clinic.send', 'Send')}
                                </button>
                            </div>
                        </div>
                    )}

                    <div>
                        <div className="text-sm font-medium mb-1.5">{t('staffQueue.clinic.priority', 'Priority (seen first)')}</div>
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
                        <span className="text-sm font-medium">{t('staffQueue.clinic.cardNumber', 'Card / record no.')}</span>
                        <input
                            value={card}
                            onChange={e => setCard(e.target.value)}
                            onBlur={saveCard}
                            onKeyDown={e => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
                            maxLength={40}
                            disabled={busy}
                            placeholder={t('staffQueue.clinic.cardPlaceholder', 'e.g. 12345')}
                            className="mt-1.5 w-full rounded-lg border border-gray-400 bg-white px-3.5 py-2.5 text-base text-ink outline-hidden focus:border-brand focus:ring-2 focus:ring-emerald-100"
                        />
                    </label>

                    {error && <p className={`text-sm font-medium ${dark ? 'text-red-300' : 'text-red-700'}`}>{error}</p>}
                </div>
            )}
        </div>
    );
}
