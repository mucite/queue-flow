import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import axiosInstance from '../../api/axios';
import Modal from '../ui/Modal';
import Select from '../ui/Select';
import EthiopianDateInput from '../ui/EthiopianDateInput';
import { FieldShell } from '../ui/Field';
import { formatEthiopianDateOnly, formatEthiopianTimeWithPeriod, generateEthiopianTimeSlots, getCurrentEthiopianTime } from '../../utils/ethiopian';
import { formatTicket } from '../../utils/ticket';

/*
 * "Come back next week for a check-up": the doctor books the next visit while
 * the patient is still in the room. Same patient, same card, the same room
 * unless another is picked. Without a time the patient joins that day's line
 * at opening, in number order, which is how most clinic follow-ups work.
 */

interface Room {
    _id: string;
    name: string;
    startTime?: string;
    endTime?: string;
    slotInterval?: number;
    availableDays?: number[];
}

export interface FollowUpPatient {
    _id: string;
    queueNumber: number;
    name: string;
    serviceId?: { _id?: string; name?: string };
}

const QUICK = [
    { key: 'week', days: 7 },
    { key: 'twoWeeks', days: 14 },
    { key: 'month', days: 30 },
] as const;

const todayInAddis = () => {
    const now = getCurrentEthiopianTime();
    return `${now.year}-${String(now.month).padStart(2, '0')}-${String(now.day).padStart(2, '0')}`;
};
const addDays = (day: string, n: number) => {
    const d = new Date(`${day}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
};
const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();
const isOpen = (room: Room | undefined, day: string) =>
    !room?.availableDays?.length || room.availableDays.includes(weekday(day));
// A quick pick on a closed day moves to the next day the room is open
const nextOpen = (room: Room | undefined, day: string) => {
    for (let i = 0; i < 7; i++) {
        const d = addDays(day, i);
        if (isOpen(room, d)) return d;
    }
    return day;
};

export default function FollowUpModal({ patient, onClose }: { patient: FollowUpPatient; onClose: () => void }) {
    const { t, i18n } = useTranslation();
    const lang = i18n.language as 'en' | 'am';
    const [rooms, setRooms] = useState<Room[]>([]);
    const [roomId, setRoomId] = useState(patient.serviceId?._id ?? '');
    const [quick, setQuick] = useState<string>('week');
    const [date, setDate] = useState(() => addDays(todayInAddis(), 7));
    const [time, setTime] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [booked, setBooked] = useState<{ queueNumber: number; date: string; time: string | null; room: string } | null>(null);

    useEffect(() => {
        axiosInstance.get<Room[]>('/appointments/transfer-targets', { silent: true })
            .then(res => setRooms(res.data || []))
            .catch(() => setRooms([]));
    }, []);

    const room = rooms.find(r => r._id === roomId);
    // The quick picks follow the room's open days once its hours are known
    const [fittedFor, setFittedFor] = useState('');
    if (room && quick !== 'date' && fittedFor !== `${room._id}:${date}`) {
        const fitted = nextOpen(room, date);
        setFittedFor(`${room._id}:${fitted}`);
        if (fitted !== date) setDate(fitted);
    }

    const pickQuick = (key: string, days: number) => {
        setQuick(key);
        setDate(nextOpen(room, addDays(todayInAddis(), days)));
        setError('');
    };

    const [sh, sm] = (room?.startTime || '08:00').split(':').map(Number);
    const [eh, em] = (room?.endTime || '17:00').split(':').map(Number);
    const slots = generateEthiopianTimeSlots(sh, sm, eh, em, room?.slotInterval || 30);

    const submit = async () => {
        setBusy(true);
        setError('');
        try {
            const res = await axiosInstance.post(`/appointments/${patient._id}/follow-up`, { date, time: time || undefined, serviceId: roomId || undefined });
            setBooked({ queueNumber: res.data.queueNumber, date, time: res.data.time, room: res.data.service?.name ?? room?.name ?? '' });
        } catch (err: unknown) {
            const data = axios.isAxiosError(err) ? err.response?.data : undefined;
            setError(data?.error === 'ALREADY_BOOKED'
                ? t('followUp.alreadyBooked', { number: formatTicket(data.queueNumber), defaultValue: 'This patient already has a visit that day (number {{number}}).' })
                : data?.error === 'SLOT_FULL'
                    ? t('followUp.slotFull', 'That time is taken. Pick another, or leave the time open.')
                    : data?.error === 'CLOSED_DAY'
                        ? t('followUp.closedDay', 'The room is closed that day. Pick another day.')
                        : data?.message || t('followUp.failed', 'Could not book. Try again.'));
        } finally {
            setBusy(false);
        }
    };

    const dateText = (day: string) => formatEthiopianDateOnly(`${day}T12:00:00.000+03:00`, lang);
    const timeText = (std: string) => {
        const slot = slots.find(s => s.standardTime === std);
        return slot ? formatEthiopianTimeWithPeriod(slot.ethiopianHour, slot.ethiopianMinute, slot.period, i18n.language) : std;
    };
    const chip = (active: boolean) =>
        `min-h-[40px] rounded-full px-4 text-sm font-semibold border transition-colors ${active ? 'bg-brand border-brand text-white' : 'border-line bg-white text-body hover:bg-subtle'}`;

    return (
        <Modal
            open
            title={t('followUp.title', { ticket: formatTicket(patient.queueNumber), name: patient.name, defaultValue: 'Follow-up · {{ticket}} {{name}}' })}
            onClose={onClose}
            hideActions
        >
            {booked ? (
                <div className="space-y-4">
                    <div className="rounded-lg border border-green-200 bg-green-50 p-4 space-y-1">
                        <p className="text-sm font-semibold text-green-800">{t('followUp.writeOnCard', "Booked. Write this on the patient's card:")}</p>
                        <p className="text-base font-semibold text-green-900 tabular-nums">
                            {t('followUp.number', { number: formatTicket(booked.queueNumber), defaultValue: 'Number {{number}}' })} · {dateText(booked.date)}
                        </p>
                        <p className="text-sm text-green-900">
                            {booked.room} · {booked.time ? timeText(booked.time) : t('followUp.atOpening', 'From opening, in number order')}
                        </p>
                    </div>
                    <p className="text-sm text-muted">{t('followUp.reminderNote', 'They get a reminder the evening before: by Telegram, or by SMS if your plan includes reminders.')}</p>
                    <div className="flex justify-end">
                        <button type="button" onClick={onClose} className="rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5">
                            {t('followUp.done', 'Done')}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="space-y-5">
                    <FieldShell label={t('followUp.when', 'Come back in')}>
                        <div className="flex flex-wrap gap-2">
                            {QUICK.map(q => (
                                <button key={q.key} type="button" aria-pressed={quick === q.key} onClick={() => pickQuick(q.key, q.days)} className={chip(quick === q.key)}>
                                    {t(`followUp.quick.${q.key}`)}
                                </button>
                            ))}
                            <button type="button" aria-pressed={quick === 'date'} onClick={() => setQuick('date')} className={chip(quick === 'date')}>
                                {t('followUp.quick.date', 'Pick a date')}
                            </button>
                        </div>
                        {quick === 'date' ? (
                            <div className="mt-3">
                                <EthiopianDateInput
                                    value={date}
                                    onChange={d => { setDate(d); setError(''); }}
                                    placeholder={t('followUp.pickDate', 'Pick a date')}
                                    shouldDisableDate={d => d <= todayInAddis() || !isOpen(room, d)}
                                />
                            </div>
                        ) : (
                            <p className="mt-2 text-sm font-semibold text-ink">{dateText(date)}</p>
                        )}
                    </FieldShell>

                    {rooms.length > 1 && (
                        <FieldShell label={t('followUp.room', 'Room')}>
                            <Select
                                value={roomId}
                                onChange={v => { setRoomId(v); setTime(''); setError(''); }}
                                options={rooms.map(r => ({ value: r._id, label: r.name }))}
                                placeholder={patient.serviceId?.name ?? ''}
                            />
                        </FieldShell>
                    )}

                    <FieldShell label={t('followUp.time', 'Time')}>
                        <Select
                            value={time}
                            onChange={v => { setTime(v); setError(''); }}
                            options={[
                                { value: '', label: t('followUp.atOpening', 'From opening, in number order') },
                                ...slots.map(s => ({ value: s.standardTime, label: formatEthiopianTimeWithPeriod(s.ethiopianHour, s.ethiopianMinute, s.period, i18n.language) })),
                            ]}
                            placeholder={t('followUp.atOpening', 'From opening, in number order')}
                        />
                    </FieldShell>

                    {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

                    <div className="flex items-center justify-end gap-3">
                        <button type="button" onClick={onClose} disabled={busy} className="rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-5 py-2.5 disabled:opacity-50">
                            {t('common.cancel')}
                        </button>
                        <button type="button" onClick={submit} disabled={busy || !date} className="rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5 disabled:opacity-50">
                            {busy ? t('followUp.booking', 'Booking...') : t('followUp.book', 'Book follow-up')}
                        </button>
                    </div>
                </div>
            )}
        </Modal>
    );
}
