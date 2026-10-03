import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';
import { formatEthiopianDateTime } from '../../utils/ethiopian';

interface Customer {
    _id: string;
    firstName?: string;
    fatherName?: string;
    phone?: string;
}

interface NoShowRecord {
    _id: string;
    customerId: Customer | null;
    serviceId?: { _id: string; name: string } | null;
    appointmentId?: { _id: string; appointmentDate: string } | null;
    recordedAt: string;
    forgiven: boolean;
    forgivenAt?: string;
}

interface CustomerBlock {
    _id: string;
    customerId: Customer | null;
    blockedAt: string;
    blockedUntil: string;
    liftedAt?: string | null;
    reason?: string;
    manual?: boolean;
}

export default function ProviderNoShowRecords() {
    const { t, i18n } = useTranslation();

    const fmtDate = (s?: string, fallbackId?: string) => {
        const tryParse = (v: string) => { const d = new Date(v); return isNaN(d.getTime()) ? null : v; };
        const src = (s && tryParse(s)) ?? (fallbackId ? tryParse(new Date(parseInt(fallbackId.substring(0, 8), 16) * 1000).toISOString()) : null);
        return src ? formatEthiopianDateTime(src, i18n.language as 'en' | 'am') : '—';
    };

    const fmtName = (c: Customer | null) => {
        if (!c) return t('noShow.unknownCustomer');
        return `${c.firstName || ''} ${c.fatherName || ''}`.trim() || c.phone || t('noShow.unknownCustomer');
    };

    const [tab, setTab] = useState<'RECORDS' | 'BLOCKS'>('RECORDS');

    const [records, setRecords] = useState<NoShowRecord[]>([]);
    const [blocks, setBlocks] = useState<CustomerBlock[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState('');
    const [onlyActive, setOnlyActive] = useState(true);

    // Promise chains rather than async/await so the effect's lint sees setState only in callbacks
    const loadRecords = useCallback(
        () => axiosInstance.get('/no-show/records', { params: { limit: 50 } })
            .then(res => setRecords(res.data?.items || []))
            .catch((err: unknown) => setError((axios.isAxiosError(err) && err.response?.data?.message) || t('noShow.loadRecordsError'))),
        [t]
    );

    const loadBlocks = useCallback(
        () => axiosInstance.get('/no-show/blocks', { params: onlyActive ? { active: 'true' } : {} })
            .then(res => setBlocks(res.data?.items || []))
            .catch((err: unknown) => setError((axios.isAxiosError(err) && err.response?.data?.message) || t('noShow.loadBlocksError'))),
        [onlyActive, t]
    );

    const fetchAll = useCallback(
        () => Promise.all([loadRecords(), loadBlocks()]).then(() => setLoading(false)),
        [loadRecords, loadBlocks]
    );

    const loadAll = async () => {
        setLoading(true);
        setError('');
        await fetchAll();
    };

    // loading starts true and error empty; toggling onlyActive resets them in its handler
    useEffect(() => { fetchAll(); }, [fetchAll]);

    const handleOnlyActiveChange = (checked: boolean) => {
        setLoading(true);
        setError('');
        setOnlyActive(checked);
    };

    const handleForgive = async (recordId: string) => {
        if (!confirm(t('noShow.forgiveConfirm'))) return;
        setBusy(recordId);
        try {
            await axiosInstance.patch(`/no-show/records/${recordId}/forgive`);
            await loadAll();
        } catch (err) {
            setError((axios.isAxiosError(err) && err.response?.data?.message) || t('noShow.forgiveError'));
        } finally {
            setBusy(null);
        }
    };

    const handleLift = async (blockId: string) => {
        if (!confirm(t('noShow.liftConfirm'))) return;
        setBusy(blockId);
        try {
            await axiosInstance.patch(`/no-show/blocks/${blockId}/lift`);
            await loadAll();
        } catch (err) {
            setError((axios.isAxiosError(err) && err.response?.data?.message) || t('noShow.liftError'));
        } finally {
            setBusy(null);
        }
    };

    if (loading) {
        return <div className="flex justify-center p-12"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" /></div>;
    }

    // Nothing to review yet: one line instead of two empty sub-tabs and an empty table
    if (!error && records.length === 0 && blocks.length === 0 && onlyActive) {
        return (
            <div className="bg-white rounded-2xl shadow-xs border border-gray-100 px-5 py-4 text-sm text-gray-500">
                {t('noShow.noneYet', 'No no-shows yet. Missed appointments and blocked customers will appear here.')}
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}

            <div className="flex gap-2 border-b border-gray-200 pb-2 overflow-x-auto">
                <button
                    onClick={() => setTab('RECORDS')}
                    className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-lg text-sm font-semibold transition ${tab === 'RECORDS' ? 'bg-blue-600 text-white shadow-sm' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}
                >
                    {t('noShow.recordsTab')} ({records.length})
                </button>
                <button
                    onClick={() => setTab('BLOCKS')}
                    className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-lg text-sm font-semibold transition ${tab === 'BLOCKS' ? 'bg-blue-600 text-white shadow-sm' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}
                >
                    {t('noShow.blocksTab')} ({blocks.length})
                </button>
            </div>

            {tab === 'RECORDS' && (
                <div className="bg-white rounded-2xl shadow-xs border border-gray-100 overflow-hidden">
                    {records.length === 0 ? (
                        <div className="p-8 text-center text-sm text-gray-500">{t('noShow.noRecords')}</div>
                    ) : (
                        <div className="overflow-x-auto">
                        <table className="w-full text-sm min-w-[640px]">
                            <thead className="bg-gray-50 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <tr>
                                    <th className="px-4 py-3">{t('noShow.headerCustomer')}</th>
                                    <th className="px-4 py-3">{t('noShow.headerService')}</th>
                                    <th className="px-4 py-3">{t('noShow.headerAppointment')}</th>
                                    <th className="px-4 py-3">{t('noShow.headerRecorded')}</th>
                                    <th className="px-4 py-3">{t('noShow.headerStatus')}</th>
                                    <th className="px-4 py-3 text-right">{t('noShow.headerAction')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {records.map(r => (
                                    <tr key={r._id} className={r.forgiven ? 'bg-gray-50' : ''}>
                                        <td className="px-4 py-3 font-medium text-gray-900">{fmtName(r.customerId)}<div className="text-xs text-gray-500">{r.customerId?.phone}</div></td>
                                        <td className="px-4 py-3 text-gray-700">{r.serviceId?.name || '—'}</td>
                                        <td className="px-4 py-3 text-gray-700">{fmtDate(r.appointmentId?.appointmentDate)}</td>
                                        <td className="px-4 py-3 text-gray-500">{fmtDate(r.recordedAt, r._id)}</td>
                                        <td className="px-4 py-3">
                                            {r.forgiven
                                                ? <span className="text-xs font-bold bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full">{t('noShow.forgivenBadge')}</span>
                                                : <span className="text-xs font-bold bg-red-100 text-red-700 px-2 py-0.5 rounded-full">{t('noShow.countedBadge')}</span>}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            {!r.forgiven && (
                                                <button
                                                    onClick={() => handleForgive(r._id)}
                                                    disabled={busy === r._id}
                                                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
                                                >
                                                    {busy === r._id ? '...' : t('noShow.forgive')}
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        </div>
                    )}
                </div>
            )}

            {tab === 'BLOCKS' && (
                <div className="space-y-3">
                    <label className="flex items-center gap-2 text-sm text-gray-700">
                        <input
                            type="checkbox"
                            checked={onlyActive}
                            onChange={e => handleOnlyActiveChange(e.target.checked)}
                            className="h-4 w-4 rounded-sm border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        {t('noShow.showActiveOnly')}
                    </label>

                    <div className="bg-white rounded-2xl shadow-xs border border-gray-100 overflow-hidden">
                        {blocks.length === 0 ? (
                            <div className="p-8 text-center text-sm text-gray-500">{onlyActive ? t('noShow.noActiveBlocks') : t('noShow.noBlocks')}</div>
                        ) : (
                            <div className="overflow-x-auto">
                            <table className="w-full text-sm min-w-[720px]">
                                <thead className="bg-gray-50 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <tr>
                                        <th className="px-4 py-3">{t('noShow.headerCustomer')}</th>
                                        <th className="px-4 py-3">{t('noShow.headerBlockedAt')}</th>
                                        <th className="px-4 py-3">{t('noShow.headerBlockedUntil')}</th>
                                        <th className="px-4 py-3">{t('noShow.headerReason')}</th>
                                        <th className="px-4 py-3">{t('noShow.headerStatus')}</th>
                                        <th className="px-4 py-3 text-right">{t('noShow.headerAction')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {blocks.map(b => {
                                        const isActive = !b.liftedAt && new Date(b.blockedUntil) > new Date();
                                        return (
                                            <tr key={b._id} className={isActive ? '' : 'bg-gray-50'}>
                                                <td className="px-4 py-3 font-medium text-gray-900">{fmtName(b.customerId)}<div className="text-xs text-gray-500">{b.customerId?.phone}</div></td>
                                                <td className="px-4 py-3 text-gray-500">{fmtDate(b.blockedAt)}</td>
                                                <td className="px-4 py-3 text-gray-700">{fmtDate(b.blockedUntil)}</td>
                                                <td className="px-4 py-3 text-gray-600 text-xs">{b.manual ? t('noShow.manual') : t('noShow.auto')}{b.reason ? ` · ${b.reason}` : ''}</td>
                                                <td className="px-4 py-3">
                                                    {b.liftedAt
                                                        ? <span className="text-xs font-bold bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full">{t('noShow.liftedBadge')}</span>
                                                        : isActive
                                                            ? <span className="text-xs font-bold bg-red-100 text-red-700 px-2 py-0.5 rounded-full">{t('noShow.activeBadge')}</span>
                                                            : <span className="text-xs font-bold bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full">{t('noShow.expiredBadge')}</span>}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    {isActive && (
                                                        <button
                                                            onClick={() => handleLift(b._id)}
                                                            disabled={busy === b._id}
                                                            className="text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
                                                        >
                                                            {busy === b._id ? '...' : t('noShow.liftBlock')}
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
