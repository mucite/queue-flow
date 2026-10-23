import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import axiosInstance from '../../api/axios';
import Select from '../ui/Select';
import { Field, FieldShell, StaticValue } from '../ui/Field';
import { WOREDA_OPTIONS } from '../../data/locations';
import { extractEthiopianDate, toDateObject, type BackendDateResponse } from '../../utils/dateResponse';
import { getSubCityOptions } from '../../data/subcities';

interface ProviderProfileData {
    firstName: string;
    fatherName: string;
    grandfatherName: string;
    phone: string;
    email?: string;
    businessName?: string;
    licenseNumber?: string;
    address?: string;
    buildingName?: string;
    providerSubCity?: string;
    providerWoreda?: string;
    telegramChatId?: string;
    // The API sends dates as { iso, ethiopian } (date middleware)
    telegramLinkedAt?: BackendDateResponse | string;
}


export default function ProviderProfile() {
    const { t, i18n } = useTranslation();
    const currentLanguage = i18n.language as 'en' | 'am';
    const SUBCITY_OPTIONS = getSubCityOptions(currentLanguage);

    const [profile, setProfile] = useState<ProviderProfileData | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [editMode, setEditMode] = useState(false);
    const [formData, setFormData] = useState<Partial<ProviderProfileData>>({});
    const [linking, setLinking] = useState(false);
    // A minted bot link waiting for the provider to tap Start in Telegram.
    const [pendingLink, setPendingLink] = useState<{ deepLink: string; expiresAt: number } | null>(null);

    const fetchProfile = async () => {
        try {
            setLoading(true);
            const response = await axiosInstance.get('/providers/me/profile');
            setProfile(response.data);
            setFormData(response.data);
        } catch (err: unknown) {
            const message = err instanceof Error && 'response' in err
                ? ((err as { response?: { data?: { message?: string } } }).response?.data?.message || t('profile.loadError', 'Failed to load profile'))
                : t('profile.loadError', 'Failed to load profile');
            setError(message);
        } finally {
            setLoading(false);
        }
    };

    // Load once on mount
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-only fetch; loading already starts true and the other updates land after the request resolves
        void fetchProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleSave = async () => {
        try {
            setSaving(true);
            setError('');
            setSuccess('');

            const payload = {
                email: formData.email,
                address: formData.address,
                buildingName: formData.buildingName,
                subCity: formData.providerSubCity,
                woreda: formData.providerWoreda
            };

            await axiosInstance.patch('/providers/me/profile', payload);

            setSuccess('Profile updated successfully');
            setEditMode(false);
            await fetchProfile();
        } catch (err: unknown) {
            const message = err instanceof Error && 'response' in err
                ? ((err as { response?: { data?: { message?: string } } }).response?.data?.message || t('profile.updateError', 'Failed to update profile'))
                : t('profile.updateError', 'Failed to update profile');
            setError(message);
        } finally {
            setSaving(false);
        }
    };

    // Account notices (approval, decline) go to Telegram when a chat is linked
    // and fall back to paid SMS when it is not, so linking is worth offering here.
    // The link is shown rather than window.open()ed: a popup opened after an
    // await is no longer tied to the click, and browsers block it. On desktop
    // the QR code lets the provider finish on the phone that has Telegram.
    const handleLinkTelegram = async () => {
        try {
            setLinking(true);
            setError('');
            setSuccess('');
            const { data } = await axiosInstance.post('/telegram/provider/link-code');
            setPendingLink({ deepLink: data.deepLink, expiresAt: toDateObject(data.expiresAt)?.getTime() ?? Date.now() });
        } catch (err: unknown) {
            const message = err instanceof Error && 'response' in err
                ? ((err as { response?: { data?: { message?: string } } }).response?.data?.message || t('profile.telegramLinkError', 'Failed to start Telegram linking'))
                : t('profile.telegramLinkError', 'Failed to start Telegram linking');
            setError(message);
        } finally {
            setLinking(false);
        }
    };

    // The link completes in Telegram, not here, so watch for it instead of
    // asking the provider to reload.
    useEffect(() => {
        if (!pendingLink) return;
        let cancelled = false;
        const check = async () => {
            if (Date.now() > pendingLink.expiresAt) {
                setPendingLink(null);
                setError(t('profile.telegramLinkExpired', 'The Telegram link expired. Connect again to get a new one.'));
                return;
            }
            try {
                const { data } = await axiosInstance.get<ProviderProfileData>('/providers/me/profile');
                if (cancelled || !data.telegramChatId) return;
                setProfile(prev => (prev ? { ...prev, telegramChatId: data.telegramChatId, telegramLinkedAt: data.telegramLinkedAt } : data));
                setPendingLink(null);
                setSuccess(t('profile.telegramLinkDone', 'Telegram connected. Account notices will arrive there.'));
            } catch {
                // A missed poll is retried on the next tick.
            }
        };
        const timer = window.setInterval(() => void check(), 3000);
        window.addEventListener('focus', check);
        return () => {
            cancelled = true;
            window.clearInterval(timer);
            window.removeEventListener('focus', check);
        };
    }, [pendingLink, t]);

    const handleUnlinkTelegram = async () => {
        try {
            setLinking(true);
            setError('');
            setSuccess('');
            await axiosInstance.post('/telegram/unlink');
            setSuccess(t('profile.telegramUnlinked', 'Telegram unlinked. Account notices will go by SMS.'));
            await fetchProfile();
        } catch (err: unknown) {
            const message = err instanceof Error && 'response' in err
                ? ((err as { response?: { data?: { message?: string } } }).response?.data?.message || t('profile.telegramUnlinkError', 'Failed to unlink Telegram'))
                : t('profile.telegramUnlinkError', 'Failed to unlink Telegram');
            setError(message);
        } finally {
            setLinking(false);
        }
    };

    const handleCancel = () => {
        setFormData(profile || {});
        setEditMode(false);
        setError('');
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {!editMode && (
                <div className="flex justify-end">
                    <button
                        onClick={() => setEditMode(true)}
                        className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-semibold text-gray-800 hover:bg-gray-50 transition"
                    >
                        {t('common.edit', 'Edit')}
                    </button>
                </div>
            )}

            {/* Error/Success Messages */}
            {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
                    {error}
                </div>
            )}
            {success && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-green-800">
                    {success}
                </div>
            )}

            {/* Business Information */}
            <div className="bg-white rounded-2xl p-6 shadow-xs border border-gray-100">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    {t('profile.businessInfo', 'Business Information')}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Set at registration and not editable here. Shown as
                        values rather than as inputs nobody can use. */}
                    <StaticValue
                        label={t('profile.businessName', 'Business Name')}
                        value={formData.businessName}
                    />
                    <StaticValue
                        label={t('profile.licenseNumber', 'TIN')}
                        value={formData.licenseNumber}
                    />
                    {editMode ? (
                        <>
                            <FieldShell label={t('profile.subCity', 'Sub-City')}>
                                <Select
                                    value={formData.providerSubCity || ''}
                                    onChange={(value: string) => setFormData({ ...formData, providerSubCity: value })}
                                    options={SUBCITY_OPTIONS}
                                    placeholder={t('profile.selectSubCity', 'Select sub-city')}
                                />
                            </FieldShell>
                            <FieldShell label={t('profile.woreda', 'Woreda')}>
                                <Select
                                    value={formData.providerWoreda || ''}
                                    onChange={(value: string) => setFormData({ ...formData, providerWoreda: value })}
                                    options={WOREDA_OPTIONS}
                                    placeholder={t('profile.selectWoreda', 'Select woreda')}
                                />
                            </FieldShell>
                            <Field
                                className="md:col-span-2"
                                label={t('profile.address', 'Address')}
                                value={formData.address || ''}
                                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                            />
                            <Field
                                label={t('profile.buildingName', 'Building Name')}
                                optional
                                value={formData.buildingName || ''}
                                onChange={(e) => setFormData({ ...formData, buildingName: e.target.value })}
                            />
                        </>
                    ) : (
                        <>
                            {/* Read-only values until Edit: disabled empty inputs looked like a broken form */}
                            <StaticValue label={t('profile.subCity', 'Sub-City')} value={SUBCITY_OPTIONS.find(o => o.value === formData.providerSubCity)?.label || formData.providerSubCity} />
                            <StaticValue label={t('profile.woreda', 'Woreda')} value={formData.providerWoreda} />
                            <StaticValue className="md:col-span-2" label={t('profile.address', 'Address')} value={formData.address} />
                            <StaticValue label={t('profile.buildingName', 'Building Name')} value={formData.buildingName} />
                        </>
                    )}
                </div>
            </div>

            {/* Contact Information */}
            <div className="bg-white rounded-2xl p-6 shadow-xs border border-gray-100">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    {t('profile.contactInfo', 'Contact Information')}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Identity, fixed at registration. Changing a name or a
                        phone is a support action, not a profile edit. */}
                    <StaticValue label={t('profile.firstName', 'First Name')} value={formData.firstName} />
                    <StaticValue label={t('profile.fatherName', 'Father Name')} value={formData.fatherName} />
                    <StaticValue label={t('profile.grandfatherName', 'Grandfather Name')} value={formData.grandfatherName} />
                    <StaticValue label={t('profile.phone', 'Phone')} value={formData.phone} />
                    {editMode ? (
                        <Field
                            label={t('profile.email', 'Email')}
                            optional
                            type="email"
                            inputMode="email"
                            autoComplete="email"
                            autoCapitalize="off"
                            autoCorrect="off"
                            spellCheck={false}
                            value={formData.email || ''}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        />
                    ) : (
                        <StaticValue label={t('profile.email', 'Email')} value={formData.email} />
                    )}
                </div>
            </div>

            {/* Telegram notifications */}
            <div className="bg-white rounded-2xl p-6 shadow-xs border border-gray-100">
                <h3 className="text-lg font-semibold text-gray-900 mb-1">
                    {t('profile.telegramTitle', 'Telegram notifications')}
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                    {t('profile.telegramDesc', 'Link Telegram to get account notices instantly and for free. Without it, we send them by SMS.')}
                </p>

                {profile?.telegramChatId ? (
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                            {t('profile.telegramConnected', 'Connected')}
                        </span>
                        {profile.telegramLinkedAt && (
                            <span className="text-sm text-gray-500">
                                {t('profile.telegramLinkedOn', 'since {{date}}', {
                                    date: extractEthiopianDate(profile.telegramLinkedAt, currentLanguage === 'am' ? 'am' : 'en'),
                                })}
                            </span>
                        )}
                        <button
                            onClick={handleUnlinkTelegram}
                            disabled={linking}
                            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition disabled:opacity-50"
                        >
                            {t('profile.telegramUnlink', 'Unlink Telegram')}
                        </button>
                    </div>
                ) : pendingLink ? (
                    <div className="flex flex-col sm:flex-row gap-5 sm:items-center">
                        <div className="hidden sm:block shrink-0 p-3 bg-white border border-gray-200 rounded-xl">
                            <QRCodeSVG value={pendingLink.deepLink} size={160} marginSize={0} title={t('profile.telegramQrAlt', 'QR code to connect Telegram')} />
                        </div>
                        <div className="space-y-3">
                            <p className="text-sm text-gray-700">
                                <span className="hidden sm:inline">{t('profile.telegramScan', 'Scan this code with your phone camera, or open Telegram on this computer.')} </span>
                                {t('profile.telegramTapStart', 'In the Telegram chat, tap Start. This page updates by itself.')}
                            </p>
                            <div className="flex flex-wrap items-center gap-3">
                                <a
                                    href={pendingLink.deepLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-4 py-2 bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition"
                                >
                                    {t('profile.telegramOpen', 'Open Telegram')}
                                </a>
                                <button
                                    onClick={() => setPendingLink(null)}
                                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
                                >
                                    {t('common.cancel', 'Cancel')}
                                </button>
                            </div>
                            <p className="flex items-center gap-2 text-xs text-gray-500" role="status">
                                <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" aria-hidden="true" />
                                {t('profile.telegramWaiting', 'Waiting for Telegram…')}
                            </p>
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium bg-gray-50 text-gray-600 border border-gray-200">
                            <span className="h-2 w-2 rounded-full bg-gray-400" aria-hidden="true" />
                            {t('profile.telegramNotConnected', 'Not connected')}
                        </span>
                        <button
                            onClick={handleLinkTelegram}
                            disabled={linking}
                            className="px-4 py-2 bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition disabled:opacity-50"
                        >
                            {linking
                                ? t('common.loading', 'Loading...')
                                : t('profile.telegramLink', 'Connect Telegram')}
                        </button>
                    </div>
                )}
            </div>

            {/* Action Buttons */}
            {editMode && (
                <div className="sticky bottom-0 z-10 -mx-4 px-4 sm:mx-0 sm:px-0 py-3 bg-white/95 backdrop-blur-sm border-t border-gray-100 flex gap-3 justify-end">
                    <button
                        onClick={handleCancel}
                        disabled={saving}
                        className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition disabled:opacity-50"
                    >
                        {t('common.cancel', 'Cancel')}
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
                    >
                        {saving ? (t('common.saving', 'Saving...')) : (t('common.save', 'Save Changes'))}
                    </button>
                </div>
            )}
        </div>
    );
}