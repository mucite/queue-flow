import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';
import Select from '../ui/Select';
import { Field, FieldShell, StaticValue } from '../ui/Field';
import { WOREDA_OPTIONS } from '../../data/locations';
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
    telegramLinkedAt?: string;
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
    const handleLinkTelegram = async () => {
        try {
            setLinking(true);
            setError('');
            setSuccess('');
            const { data } = await axiosInstance.post('/telegram/provider/link-code');
            window.open(data.deepLink, '_blank', 'noopener,noreferrer');
            setSuccess(t('profile.telegramLinkOpened', 'Telegram opened, tap Start in the chat to finish linking, then reload this page.'));
        } catch (err: unknown) {
            const message = err instanceof Error && 'response' in err
                ? ((err as { response?: { data?: { message?: string } } }).response?.data?.message || t('profile.telegramLinkError', 'Failed to start Telegram linking'))
                : t('profile.telegramLinkError', 'Failed to start Telegram linking');
            setError(message);
        } finally {
            setLinking(false);
        }
    };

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
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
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
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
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
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <h3 className="text-lg font-semibold text-gray-900 mb-1">
                    {t('profile.telegramTitle', 'Telegram notifications')}
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                    {t('profile.telegramDesc', 'Link Telegram to get account notices instantly and for free. Without it, we send them by SMS.')}
                </p>

                {profile?.telegramChatId ? (
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {t('profile.telegramLinked', 'Linked')}
                        </span>
                        <button
                            onClick={handleUnlinkTelegram}
                            disabled={linking}
                            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition disabled:opacity-50"
                        >
                            {t('profile.telegramUnlink', 'Unlink Telegram')}
                        </button>
                    </div>
                ) : (
                    <button
                        onClick={handleLinkTelegram}
                        disabled={linking}
                        className="px-4 py-2 bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition disabled:opacity-50"
                    >
                        {linking
                            ? t('common.loading', 'Loading...')
                            : t('profile.telegramLink', 'Connect Telegram')}
                    </button>
                )}
            </div>

            {/* Action Buttons */}
            {editMode && (
                <div className="sticky bottom-0 z-10 -mx-4 px-4 sm:mx-0 sm:px-0 py-3 bg-white/95 backdrop-blur border-t border-gray-100 flex gap-3 justify-end">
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