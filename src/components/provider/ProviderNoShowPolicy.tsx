import { useEffect, useState } from 'react';
import axios from 'axios';
import { Field } from '../ui/Field';
import { useTranslation } from 'react-i18next';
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
    const { t } = useTranslation();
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
            .catch(err => setError(err?.response?.data?.message || t('noShow.loadPolicyError')))
            .finally(() => setLoading(false));
    }, [t]);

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
            setSuccess(t('noShow.policySaved'));
        } catch (err) {
            setError((axios.isAxiosError(err) && err.response?.data?.message) || t('noShow.savePolicyError'));
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <div className="flex justify-center p-12"><div className="animate-spin rounded-full h-10 w-10 border-4 border-emerald-200 border-t-brand" /></div>;
    }

    const numInput = (label: string, key: keyof Policy, hint: string, min: number, max: number) => (
        <Field
            label={label}
            hint={hint}
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            value={policy[key] as number}
            onChange={e => update(key, Number(e.target.value) as Policy[typeof key])}
        />
    );

    return (
        <div className="space-y-6">
            {error && <div className="rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800">{error}</div>}
            {success && <div className="rounded-lg border px-4 py-3 text-sm bg-green-50 border-green-200 text-green-800">{success}</div>}

            <div className="bg-white border border-line rounded-lg p-5 sm:p-6 space-y-6">
                <div>
                    <h3 className="text-lg font-semibold text-ink mb-1">{t('noShow.policyTitle')}</h3>
                    <p className="text-sm text-muted">
                        {t('noShow.policyDesc')}
                    </p>
                </div>

                <label className="flex items-start gap-3 p-4 bg-subtle border border-line rounded-lg cursor-pointer">
                    <input
                        type="checkbox"
                        checked={policy.enabled}
                        onChange={e => update('enabled', e.target.checked)}
                        className="mt-1 h-4 w-4 rounded-sm border-gray-400 text-brand focus:ring-emerald-100"
                    />
                    <div>
                        <div className="text-sm font-semibold text-ink">{t('noShow.enableTracking')}</div>
                        <div className="text-sm text-muted">{t('noShow.enableTrackingHelp')}</div>
                    </div>
                </label>

                {/* The rest only applies while tracking is on */}
                <fieldset disabled={!policy.enabled} className={`space-y-5 ${policy.enabled ? '' : 'opacity-50'}`}>
                <label className="flex items-start gap-3 p-4 bg-subtle border border-line rounded-lg cursor-pointer">
                    <input
                        type="checkbox"
                        checked={policy.sendSmsWarning}
                        onChange={e => update('sendSmsWarning', e.target.checked)}
                        className="mt-1 h-4 w-4 rounded-sm border-gray-400 text-brand focus:ring-emerald-100"
                    />
                    <div>
                        <div className="text-sm font-semibold text-ink">{t('noShow.sendSmsWarning')}</div>
                        <div className="text-sm text-muted">{t('noShow.sendSmsWarningHelp')}</div>
                    </div>
                </label>

                <div className="grid md:grid-cols-2 gap-5">
                    {numInput(t('noShow.gracePeriod'), 'graceMinutes', t('noShow.gracePeriodHint'), 0, 240)}
                    {numInput(t('noShow.rollingWindow'), 'rollingWindowDays', t('noShow.rollingWindowHint'), 1, 365)}
                    {numInput(t('noShow.warnAfter'), 'warnAtCount', t('noShow.warnAfterHint'), 1, 20)}
                    {numInput(t('noShow.blockAfter'), 'blockAtCount', t('noShow.blockAfterHint'), 1, 20)}
                    {numInput(t('noShow.blockDuration'), 'blockDurationDays', t('noShow.blockDurationHint'), 1, 365)}
                </div>
                </fieldset>

                <div className="flex justify-end">
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        {saving ? t('common.saving') : t('noShow.savePolicy')}
                    </button>
                </div>
            </div>
        </div>
    );
}
