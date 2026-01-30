import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';
import Select from '../ui/Select';
import type { SelectOption } from '../ui/Select';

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
    payoutMethod?: 'BANK' | 'MOBILE';
    payoutAccountName?: string;
    payoutAccountNumber?: string;
    payoutBankName?: string;
    payoutMobileName?: string;
    payoutMobilePhone?: string;
    payoutMobileProvider?: string;
}

// Ethiopian Banks
const ETHIOPIAN_BANKS: SelectOption[] = [
    { value: 'Commercial Bank of Ethiopia', label: 'Commercial Bank of Ethiopia (CBE)' },
    { value: 'Awash Bank', label: 'Awash Bank' },
    { value: 'Dashen Bank', label: 'Dashen Bank' },
    { value: 'Bank of Abyssinia', label: 'Bank of Abyssinia' },
    { value: 'Wegagen Bank', label: 'Wegagen Bank' },
    { value: 'United Bank', label: 'United Bank' },
    { value: 'Nib International Bank', label: 'Nib International Bank' },
    { value: 'Cooperative Bank of Oromia', label: 'Cooperative Bank of Oromia' },
    { value: 'Lion International Bank', label: 'Lion International Bank' },
    { value: 'Zemen Bank', label: 'Zemen Bank' },
    { value: 'Bunna International Bank', label: 'Bunna International Bank' },
    { value: 'Berhan International Bank', label: 'Berhan International Bank' },
    { value: 'Abay Bank', label: 'Abay Bank' },
    { value: 'Addis International Bank', label: 'Addis International Bank' },
    { value: 'Debub Global Bank', label: 'Debub Global Bank' },
    { value: 'Enat Bank', label: 'Enat Bank' },
    { value: 'Gadaa Bank', label: 'Gadaa Bank' },
    { value: 'Shabelle Bank', label: 'Shabelle Bank' },
    { value: 'Siinqee Bank', label: 'Siinqee Bank' },
    { value: 'Hijra Bank', label: 'Hijra Bank' },
    { value: 'Zamzam Bank', label: 'Zamzam Bank' },
    { value: 'Goh Betoch Bank', label: 'Goh Betoch Bank' },
    { value: 'Tsehay Bank', label: 'Tsehay Bank' },
    { value: 'Ahadu Bank', label: 'Ahadu Bank' },
    { value: 'Ramis Bank', label: 'Ramis Bank' },
    { value: 'Sidama Bank', label: 'Sidama Bank' },
    { value: 'Omo Bank', label: 'Omo Bank' },
    { value: 'Rammis Bank', label: 'Rammis Bank' }
];

// Mobile Money Providers
const MOBILE_MONEY_PROVIDERS: SelectOption[] = [
    { value: 'TeleBirr', label: 'TeleBirr (Ethio Telecom)' },
    { value: 'CBE Birr', label: 'CBE Birr (Commercial Bank of Ethiopia)' },
    { value: 'M-Pesa', label: 'M-Pesa (Safaricom Ethiopia)' },
    { value: 'Amole', label: 'Amole (Dashen Bank)' },
    { value: 'HelloCash', label: 'HelloCash' }
];

// Addis Ababa Sub-Cities
const SUBCITY_OPTIONS: SelectOption[] = [
    { value: 'Addis Ketema', label: 'Addis Ketema' },
    { value: 'Akaky Kaliti', label: 'Akaky Kaliti' },
    { value: 'Arada', label: 'Arada' },
    { value: 'Bole', label: 'Bole' },
    { value: 'Gullele', label: 'Gullele' },
    { value: 'Kirkos', label: 'Kirkos' },
    { value: 'Kolfe Keranio', label: 'Kolfe Keranio' },
    { value: 'Lideta', label: 'Lideta' },
    { value: 'Nifas Silk-Lafto', label: 'Nifas Silk-Lafto' },
    { value: 'Yeka', label: 'Yeka' },
    { value: 'Lemi Kura', label: 'Lemi Kura' }
];

// Woreda Options (01-20)
const WOREDA_OPTIONS: SelectOption[] = Array.from({ length: 20 }, (_, i) => {
    const num = String(i + 1).padStart(2, '0');
    return { value: num, label: `Woreda ${num}` };
});

export default function ProviderProfile() {
    const { t } = useTranslation();
    const [profile, setProfile] = useState<ProviderProfileData | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [editMode, setEditMode] = useState(false);
    const [formData, setFormData] = useState<Partial<ProviderProfileData>>({});
    const [mobilePhoneError, setMobilePhoneError] = useState('');

    useEffect(() => {
        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        try {
            setLoading(true);
            const response = await axiosInstance.get('/providers/me/profile');
            setProfile(response.data);
            setFormData(response.data);
        } catch (err: unknown) {
            const message = err instanceof Error && 'response' in err
                ? ((err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to load profile')
                : 'Failed to load profile';
            setError(message);
        } finally {
            setLoading(false);
        }
    };

    const validateMobilePhone = (phone: string): boolean => {
        // Ethiopian phone number validation: must start with 09 or 07 and be exactly 10 digits
        const phoneRegex = /^(09|07)\d{8}$/;
        return phoneRegex.test(phone);
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            setError('');
            setSuccess('');
            setMobilePhoneError('');

            // Validate mobile phone if mobile money is selected - REQUIRED field
            if (formData.payoutMethod === 'MOBILE') {
                if (!formData.payoutMobilePhone) {
                    setMobilePhoneError(t('login.phoneError') || 'Phone number is required');
                    setSaving(false);
                    return;
                }
                if (!validateMobilePhone(formData.payoutMobilePhone)) {
                    setMobilePhoneError(t('login.phoneError') || 'Phone number must start with 09 or 07 and be 10 digits long');
                    setSaving(false);
                    return;
                }
            }

            // Transform formData to match backend expectations
            const payload = {
                subCity: formData.providerSubCity,
                woreda: formData.providerWoreda,
                payoutMethod: formData.payoutMethod,
                payoutAccountName: formData.payoutAccountName,
                payoutAccountNumber: formData.payoutAccountNumber,
                payoutBankName: formData.payoutBankName,
                payoutMobileName: formData.payoutMobileName,
                payoutMobilePhone: formData.payoutMobilePhone,
                payoutMobileProvider: formData.payoutMobileProvider
            };

            await axiosInstance.patch('/providers/me/profile', payload);

            setSuccess('Profile updated successfully');
            setEditMode(false);
            await fetchProfile();
        } catch (err: unknown) {
            const message = err instanceof Error && 'response' in err
                ? ((err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to update profile')
                : 'Failed to update profile';
            setError(message);
        } finally {
            setSaving(false);
        }
    };

    const handleCancel = () => {
        setFormData(profile || {});
        setEditMode(false);
        setError('');
        setMobilePhoneError('');
    };

    const handleMobilePhoneChange = (value: string) => {
        // Only allow numeric input
        const numericValue = value.replace(/[^0-9]/g, '');
        setFormData({ ...formData, payoutMobilePhone: numericValue });

        // Clear error when user starts typing
        if (mobilePhoneError) {
            setMobilePhoneError('');
        }

        // Validate after typing - show error if format is invalid
        if (numericValue && numericValue.length === 10 && !validateMobilePhone(numericValue)) {
            setMobilePhoneError(t('login.phoneError') || 'Phone number must start with 09 or 07 and be 10 digits long');
        }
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
            {/* Header */}
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-900">
                    {t('profile.title') || 'Profile Settings'}
                </h2>
                {!editMode && (
                    <button
                        onClick={() => setEditMode(true)}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                    >
                        {t('common.edit') || 'Edit Profile'}
                    </button>
                )}
            </div>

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
                    {t('profile.businessInfo') || 'Business Information'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            {t('profile.businessName') || 'Business Name'}
                        </label>
                        <input
                            type="text"
                            value={formData.businessName || ''}
                            disabled={true}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            {t('profile.licenseNumber') || 'License Number'}
                        </label>
                        <input
                            type="text"
                            value={formData.licenseNumber || ''}
                            disabled={true}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            {t('profile.subCity') || 'Sub-City'}
                        </label>
                        <Select
                            value={formData.providerSubCity || ''}
                            onChange={(value: string) => setFormData({ ...formData, providerSubCity: value })}
                            options={SUBCITY_OPTIONS}
                            placeholder="Select sub-city..."
                            disabled={!editMode}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            {t('profile.woreda') || 'Woreda'}
                        </label>
                        <Select
                            value={formData.providerWoreda || ''}
                            onChange={(value: string) => setFormData({ ...formData, providerWoreda: value })}
                            options={WOREDA_OPTIONS}
                            placeholder="Select woreda..."
                            disabled={!editMode}
                        />
                    </div>
                    <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            {t('profile.address') || 'Address'}
                        </label>
                        <input
                            type="text"
                            value={formData.address || ''}
                            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                            disabled={!editMode}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            {t('profile.buildingName') || 'Building Name'}
                        </label>
                        <input
                            type="text"
                            value={formData.buildingName || ''}
                            onChange={(e) => setFormData({ ...formData, buildingName: e.target.value })}
                            disabled={!editMode}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500"
                        />
                    </div>
                </div>
            </div>

            {/* Contact Information */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    {t('profile.contactInfo') || 'Contact Information'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            {t('profile.firstName') || 'First Name'}
                        </label>
                        <input
                            type="text"
                            value={formData.firstName || ''}
                            disabled={true}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            {t('profile.fatherName') || 'Father Name'}
                        </label>
                        <input
                            type="text"
                            value={formData.fatherName || ''}
                            disabled={true}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            {t('profile.phone') || 'Phone'}
                        </label>
                        <input
                            type="text"
                            value={formData.phone || ''}
                            disabled={true}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            {t('profile.email') || 'Email'}
                        </label>
                        <input
                            type="email"
                            value={formData.email || ''}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            disabled={!editMode}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500"
                        />
                    </div>
                </div>
            </div>

            {/* Payout Configuration */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    {t('profile.payoutConfig') || 'Payout Configuration'}
                </h3>
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            {t('profile.payoutMethod') || 'Payout Method'}
                        </label>
                        <div className="flex gap-4">
                            <label className="flex items-center">
                                <input
                                    type="radio"
                                    value="BANK"
                                    checked={formData.payoutMethod === 'BANK'}
                                    onChange={(e) => setFormData({ ...formData, payoutMethod: e.target.value as 'BANK' | 'MOBILE' })}
                                    disabled={!editMode}
                                    className="mr-2"
                                />
                                <span>{t('profile.bankTransfer') || 'Bank Transfer'}</span>
                            </label>
                            <label className="flex items-center">
                                <input
                                    type="radio"
                                    value="MOBILE"
                                    checked={formData.payoutMethod === 'MOBILE'}
                                    onChange={(e) => setFormData({ ...formData, payoutMethod: e.target.value as 'BANK' | 'MOBILE' })}
                                    disabled={!editMode}
                                    className="mr-2"
                                />
                                <span>{t('profile.mobileMoney') || 'Mobile Money'}</span>
                            </label>
                        </div>
                    </div>

                    {formData.payoutMethod === 'BANK' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    {t('profile.bankName') || 'Bank Name'}
                                </label>
                                <Select
                                    value={formData.payoutBankName || ''}
                                    onChange={(value: string) => setFormData({ ...formData, payoutBankName: value })}
                                    options={ETHIOPIAN_BANKS}
                                    placeholder="Select bank..."
                                    disabled={!editMode}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    {t('profile.accountName') || 'Account Name'}
                                </label>
                                <input
                                    type="text"
                                    value={formData.payoutAccountName || ''}
                                    onChange={(e) => setFormData({ ...formData, payoutAccountName: e.target.value })}
                                    disabled={!editMode}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    {t('profile.accountNumber') || 'Account Number'}
                                </label>
                                <input
                                    type="text"
                                    value={formData.payoutAccountNumber || ''}
                                    onChange={(e) => setFormData({ ...formData, payoutAccountNumber: e.target.value })}
                                    disabled={!editMode}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500"
                                />
                            </div>
                        </div>
                    )}

                    {formData.payoutMethod === 'MOBILE' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    {t('profile.mobileProvider') || 'Mobile Money Provider'}
                                </label>
                                <Select
                                    value={formData.payoutMobileProvider || ''}
                                    onChange={(value: string) => setFormData({ ...formData, payoutMobileProvider: value })}
                                    options={MOBILE_MONEY_PROVIDERS}
                                    placeholder="Select provider..."
                                    disabled={!editMode}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    {t('profile.accountName') || 'Account Name'}
                                </label>
                                <input
                                    type="text"
                                    value={formData.payoutMobileName || ''}
                                    onChange={(e) => setFormData({ ...formData, payoutMobileName: e.target.value })}
                                    disabled={!editMode}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    {t('profile.mobilePhone') || 'Mobile Number'} <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    value={formData.payoutMobilePhone || ''}
                                    onChange={(e) => handleMobilePhoneChange(e.target.value)}
                                    disabled={!editMode}
                                    placeholder="0912345678"
                                    maxLength={10}
                                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-500 ${
                                        mobilePhoneError ? 'border-red-300 focus:border-red-500' : 'border-gray-300 focus:border-blue-500'
                                    }`}
                                />
                                {mobilePhoneError && (
                                    <p className="mt-1 text-sm text-red-600">{mobilePhoneError}</p>
                                )}
                                <p className="mt-1 text-xs text-gray-500">
                                    {t('profile.mobilePhoneHint') || 'Ethiopian phone number (e.g., 0912345678 or 0712345678)'}
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Action Buttons */}
            {editMode && (
                <div className="flex gap-3 justify-end">
                    <button
                        onClick={handleCancel}
                        disabled={saving}
                        className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition disabled:opacity-50"
                    >
                        {t('common.cancel') || 'Cancel'}
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
                    >
                        {saving ? (t('common.saving') || 'Saving...') : (t('common.save') || 'Save Changes')}
                    </button>
                </div>
            )}
        </div>
    );
}