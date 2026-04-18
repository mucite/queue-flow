import { useEffect, useState } from 'react';
import axiosInstance from '../../api/axios';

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
    recordedAt: string;
    forgiven: boolean;
    forgivenAt?: string;
    appointmentDate?: string;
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

const fmtName = (c: Customer | null) => {
    if (!c) return 'Unknown';
    return `${c.firstName || ''} ${c.fatherName || ''}`.trim() || c.phone || 'Unknown';
};

const fmtDate = (s?: string) => s ? new Date(s).toLocaleDateString() : '—';

export default function ProviderNoShowRecords() {
    const [tab, setTab] = useState<'RECORDS' | 'BLOCKS'>('RECORDS');

    const [records, setRecords] = useState<NoShowRecord[]>([]);
    const [blocks, setBlocks] = useState<CustomerBlock[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState('');
    const [onlyActive, setOnlyActive] = useState(true);

    const loadRecords = async () => {
        try {
            const res = await axiosInstance.get('/no-show/records', { params: { limit: 50 } });
            setRecords(res.data?.items || []);
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Failed to load records');
        }
    };

    const loadBlocks = async () => {
        try {
            const res = await axiosInstance.get('/no-show/blocks', { params: onlyActive ? { active: 'true' } : {} });
            setBlocks(res.data?.items || []);
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Failed to load blocks');
        }
    };

    const loadAll = async () => {
        setLoading(true);
        setError('');
        await Promise.all([loadRecords(), loadBlocks()]);
        setLoading(false);
    };

    useEffect(() => { loadAll(); }, [onlyActive]);

    const handleForgive = async (recordId: string) => {
        if (!confirm('Forgive this no-show? It will no longer count toward the customer\'s total.')) return;
        setBusy(recordId);
        try {
            await axiosInstance.patch(`/no-show/records/${recordId}/forgive`);
            await loadAll();
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Failed to forgive record');
        } finally {
            setBusy(null);
        }
    };

    const handleLift = async (blockId: string) => {
        if (!confirm('Lift this block? The customer will be able to book again.')) return;
        setBusy(blockId);
        try {
            await axiosInstance.patch(`/no-show/blocks/${blockId}/lift`);
            await loadAll();
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Failed to lift block');
        } finally {
            setBusy(null);
        }
    };

    if (loading) {
        return <div className="flex justify-center p-12"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" /></div>;
    }

    return (
        <div className="space-y-6">
            {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}

            <div className="flex gap-2 border-b border-gray-200 pb-2">
                <button
                    onClick={() => setTab('RECORDS')}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${tab === 'RECORDS' ? 'bg-blue-600 text-white shadow' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}
                >
                    No-show records ({records.length})
                </button>
                <button
                    onClick={() => setTab('BLOCKS')}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${tab === 'BLOCKS' ? 'bg-blue-600 text-white shadow' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}
                >
                    Blocked customers ({blocks.length})
                </button>
            </div>

            {tab === 'RECORDS' && (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    {records.length === 0 ? (
                        <div className="p-8 text-center text-sm text-gray-500">No no-show records yet.</div>
                    ) : (
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <tr>
                                    <th className="px-4 py-3">Customer</th>
                                    <th className="px-4 py-3">Service</th>
                                    <th className="px-4 py-3">Appointment</th>
                                    <th className="px-4 py-3">Recorded</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {records.map(r => (
                                    <tr key={r._id} className={r.forgiven ? 'bg-gray-50' : ''}>
                                        <td className="px-4 py-3 font-medium text-gray-900">{fmtName(r.customerId)}<div className="text-xs text-gray-500">{r.customerId?.phone}</div></td>
                                        <td className="px-4 py-3 text-gray-700">{r.serviceId?.name || '—'}</td>
                                        <td className="px-4 py-3 text-gray-700">{fmtDate(r.appointmentDate)}</td>
                                        <td className="px-4 py-3 text-gray-500">{fmtDate(r.recordedAt)}</td>
                                        <td className="px-4 py-3">
                                            {r.forgiven
                                                ? <span className="text-xs font-bold bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full">Forgiven</span>
                                                : <span className="text-xs font-bold bg-red-100 text-red-700 px-2 py-0.5 rounded-full">Counted</span>}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            {!r.forgiven && (
                                                <button
                                                    onClick={() => handleForgive(r._id)}
                                                    disabled={busy === r._id}
                                                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
                                                >
                                                    {busy === r._id ? '...' : 'Forgive'}
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {tab === 'BLOCKS' && (
                <div className="space-y-3">
                    <label className="flex items-center gap-2 text-sm text-gray-700">
                        <input
                            type="checkbox"
                            checked={onlyActive}
                            onChange={e => setOnlyActive(e.target.checked)}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        Show active blocks only
                    </label>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        {blocks.length === 0 ? (
                            <div className="p-8 text-center text-sm text-gray-500">No {onlyActive ? 'active ' : ''}blocks.</div>
                        ) : (
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <tr>
                                        <th className="px-4 py-3">Customer</th>
                                        <th className="px-4 py-3">Blocked at</th>
                                        <th className="px-4 py-3">Blocked until</th>
                                        <th className="px-4 py-3">Reason</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Action</th>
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
                                                <td className="px-4 py-3 text-gray-600 text-xs">{b.manual ? 'Manual' : 'Auto'}{b.reason ? ` · ${b.reason}` : ''}</td>
                                                <td className="px-4 py-3">
                                                    {b.liftedAt
                                                        ? <span className="text-xs font-bold bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full">Lifted</span>
                                                        : isActive
                                                            ? <span className="text-xs font-bold bg-red-100 text-red-700 px-2 py-0.5 rounded-full">Active</span>
                                                            : <span className="text-xs font-bold bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full">Expired</span>}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    {isActive && (
                                                        <button
                                                            onClick={() => handleLift(b._id)}
                                                            disabled={busy === b._id}
                                                            className="text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
                                                        >
                                                            {busy === b._id ? '...' : 'Lift block'}
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}