import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';
import { formatEthiopianDateOnly } from '../../utils/ethiopian';

/*
 * The no-show rule, cut to what a clinic decides: whether patients who keep
 * missing booked visits may still book online, and who is paused right now.
 * Reception can always give a number at the desk; this only guards online
 * slots. The finer numbers keep their defaults (3 missed in 90 days, paused
 * for 30 days).
 */

type ApiDate = string | { iso?: string } | null | undefined;
interface Block {
    _id: string;
    customerId: { firstName?: string; fatherName?: string; phone?: string } | null;
    blockedUntil: ApiDate;
}
const iso = (d: ApiDate) => (typeof d === 'string' ? d : d?.iso ?? '');

export default function MissedVisitsRule() {
    const { t, i18n } = useTranslation();
    const [policy, setPolicy] = useState<Record<string, unknown> | null>(null);
    const [blocks, setBlocks] = useState<Block[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const load = useCallback(() => {
        axiosInstance.get('/no-show/policy', { silent: true })
            .then(res => setPolicy(res.data?.policy ?? { enabled: true }))
            .catch(() => setPolicy({ enabled: true }));
        axiosInstance.get('/no-show/blocks', { params: { active: 'true' }, silent: true })
            .then(res => setBlocks(Array.isArray(res.data?.items) ? res.data.items : []))
            .catch(() => setBlocks([]));
    }, []);
    useEffect(load, [load]);

    const enabled = policy?.enabled !== false;
    const toggle = async () => {
        if (!policy) return;
        setBusy(true);
        setError('');
        try {
            const res = await axiosInstance.put('/no-show/policy', { ...policy, enabled: !enabled }, { silent: true });
            setPolicy(res.data?.policy ?? { ...policy, enabled: !enabled });
        } catch {
            setError(t('missedRule.saveFailed', 'Could not save. Try again.'));
        } finally {
            setBusy(false);
        }
    };
    const allow = async (id: string) => {
        setBusy(true);
        try {
            await axiosInstance.patch(`/no-show/blocks/${id}/lift`, {}, { silent: true });
            setBlocks(b => b.filter(x => x._id !== id));
        } catch {
            setError(t('missedRule.saveFailed', 'Could not save. Try again.'));
        } finally {
            setBusy(false);
        }
    };

    return (
        <section className="bg-white border border-line rounded-lg p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                    <h3 className="text-lg font-semibold text-ink">{t('missedRule.title', 'Missed visits')}</h3>
                    <p className="mt-1 text-sm text-body">
                        {t('missedRule.body', 'Patients who miss 3 booked visits in 90 days cannot book online for 30 days. Reception can still give them a number at the desk.')}
                    </p>
                </div>
                <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={t('missedRule.title', 'Missed visits')}
                    disabled={!policy || busy}
                    onClick={toggle}
                    className={`relative shrink-0 inline-flex h-7 w-12 items-center rounded-full transition-colors disabled:opacity-50 ${enabled ? 'bg-brand' : 'bg-gray-300'}`}
                >
                    <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
            </div>

            {error && <p className="text-sm text-red-700">{error}</p>}

            {blocks.length > 0 && (
                <div>
                    <div className="text-sm font-semibold text-ink mb-2">{t('missedRule.paused', 'Paused from booking online')}</div>
                    <ul className="divide-y divide-line border border-line rounded-lg">
                        {blocks.map(b => (
                            <li key={b._id} className="flex items-center gap-3 px-4 py-2.5">
                                <div className="min-w-0 flex-1">
                                    <div className="text-sm font-semibold text-ink truncate">
                                        {[b.customerId?.firstName, b.customerId?.fatherName].filter(Boolean).join(' ') || b.customerId?.phone || '-'}
                                    </div>
                                    {iso(b.blockedUntil) && (
                                        <div className="text-xs text-muted">
                                            {t('missedRule.until', { date: formatEthiopianDateOnly(iso(b.blockedUntil), i18n.language as 'en' | 'am'), defaultValue: 'Until {{date}}' })}
                                        </div>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => allow(b._id)}
                                    disabled={busy}
                                    className="shrink-0 rounded-full border border-line bg-white hover:bg-subtle px-4 py-1.5 text-sm font-semibold text-brand disabled:opacity-50"
                                >
                                    {t('missedRule.allow', 'Allow again')}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </section>
    );
}
