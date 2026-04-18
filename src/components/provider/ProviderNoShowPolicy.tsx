import { useEffect, useState } from 'react';
import axiosInstance from '../../api/axios';

interface Policy {
    graceMinutes: number;
    warnAtCount: number;
    blockAtCount: number;
    blockDurationDays: number;
    rollingWindowDays: number;
    sendSmsWarning: boolean;
    enabled: boolean;
}

const DEFAULT_POLICY: Policy = {
    graceMinutes: 15,
    warnAtCount: 2,
    blockAtCount: 3,
    blockDurationDays: 30,
    rollingWindowDays: 90,
    sendSmsWarning: true,
    enabled: true,
};

export default function ProviderNoShowPolicy() {
    const [policy, setPolicy] = useState<Policy>(DEFAULT_POLICY);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        axiosInstance.get('/no-show/policy')
            .then(res => {
                if (res.data?.policy) setPolicy({ ...DEFAULT_POLICY, ...res.data.policy });
            })
            .catch(err => setError(err?.response?.data?.message || 'Failed to load policy'))
            .finally(() => setLoading(false));
    }, []);

    const update = <K extends keyof Policy>(key: K, value: Policy[K]) => {
        setPolicy(p => ({ ...p, [key]: value }));
        setSuccess('');
    };

    const handleSave = async () => {
        setSaving(true);
        setError('');
        setSuccess('');
        try {
            const res = await axiosInstance.put('/no-show/policy', policy);
            setPolicy({ ...DEFAULT_POLICY, ...res.data.policy });
            setSuccess('Policy saved');
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Failed to save policy');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <div className="flex justify-center p-12"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" /></div>;
    }

    const numInput = (label: string, key: keyof Policy, hint: string, min: number, max: number) => (
        <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">{label}</label>
            <input
                type="number"
                min={min}
                max={max}
                value={policy[key] as number}
                onChange={e => update(key, Number(e.target.value) as Policy[typeof key])}
                className="w-full border border-gray-300 bg-white p-3 rounded-lg text-sm font-medium text-gray-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
            />
            <p className="text-xs text-gray-500 mt-1">{hint}</p>
        </div>
    );

    return (
        <div className="space-y-6">
            {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}
            {success && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm">{success}</div>}

            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-6">
                <div>
                    <h3 className="text-xl font-bold text-gray-900 mb-1">No-show policy</h3>
                    <p className="text-sm text-gray-600">
                        Configure how no-shows are tracked at your business. Repeat offenders can be automatically blocked from booking.
                    </p>
                </div>

                <label className="flex items-start gap-3 p-4 bg-gray-50 rounded-xl cursor-pointer">
                    <input
                        type="checkbox"
                        checked={policy.enabled}
                        onChange={e => update('enabled', e.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                        <div className="text-sm font-semibold text-gray-900">Enable no-show tracking</div>
                        <div className="text-xs text-gray-600">When off, missed appointments are still logged but no automatic action is taken.</div>
                    </div>
                </label>

                <label className="flex items-start gap-3 p-4 bg-gray-50 rounded-xl cursor-pointer">
                    <input
                        type="checkbox"
                        checked={policy.sendSmsWarning}
                        onChange={e => update('sendSmsWarning', e.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                        <div className="text-sm font-semibold text-gray-900">Send SMS warning before block</div>
                        <div className="text-xs text-gray-600">Notify the customer when they approach the block threshold.</div>
                    </div>
                </label>

                <div className="grid md:grid-cols-2 gap-5">
                    {numInput('Grace period (minutes)', 'graceMinutes', 'Minutes late before marking as no-show.', 0, 240)}
                    {numInput('Rolling window (days)', 'rollingWindowDays', 'How far back no-shows are counted.', 1, 365)}
                    {numInput('Warn after # no-shows', 'warnAtCount', 'Send a warning at this count.', 1, 20)}
                    {numInput('Block after # no-shows', 'blockAtCount', 'Automatically block the customer at this count.', 1, 20)}
                    {numInput('Block duration (days)', 'blockDurationDays', 'How long the block lasts.', 1, 365)}
                </div>

                <div className="flex justify-end">
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 disabled:opacity-50 transition"
                    >
                        {saving ? 'Saving...' : 'Save policy'}
                    </button>
                </div>
            </div>
        </div>
    );
}