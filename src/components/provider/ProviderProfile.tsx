import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import Select from '../ui/Select';

const subcityOptions = [
    'Addis Ketema', 'Akaky Kaliti', 'Arada', 'Bole', 'Gullele',
    'Kirkos', 'Kolfe Keranio', 'Lideta', 'Nifas Silk-Lafto', 'Yeka', 'Lemi Kura'
];

const woredaOptions = Array.from({ length: 20 }, (_, i) => String(i + 1).padStart(2, '0'));

const ethiopianBanks = [
    'Commercial Bank of Ethiopia', 'Awash Bank', 'Dashen Bank', 'Bank of Abyssinia',
    'Wegagen Bank', 'United Bank', 'Nib International Bank', 'Cooperative Bank of Oromia',
    'Lion International Bank', 'Oromia International Bank', 'Zemen Bank', 'Bunna International Bank',
    'Berhan Bank', 'Abay Bank', 'Addis International Bank', 'Debub Global Bank',
    'Enat Bank', 'Goh Betoch Bank', 'Hijra Bank', 'Shabelle Bank', 'Siinqee Bank',
    'Tsehay Bank', 'Zemzem Bank'
];

const mobilePaymentProviders = ['Telebirr', 'M-PESA (Safaricom)', 'CBE Birr', 'Amole', 'HelloCash'];

interface ProviderProfileProps {
    profile: any;
    profileForm: any;
    profileError: string;
    profileSuccess: string;
    onSaveProfile: (e: React.FormEvent) => void;
    onProfileChange: (field: string, value: string) => void;
    onOpenConfirm: (action: 'DELETE_ACCOUNT') => void;
}

const ProviderProfile = memo(function ProviderProfile({
    profile,
    profileForm,
    profileError,
    profileSuccess,
    onSaveProfile,
    onProfileChange,
    onOpenConfirm
}: ProviderProfileProps) {
    const { t } = useTranslation();

    return (
        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
            <h3 className="text-lg font-semibold">{t('providerDashboard.profileTitle')}</h3>
            {profileError && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                    {profileError}
                </div>
            )}
            {profileSuccess && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium">
                    {profileSuccess}
                </div>
            )}
            <form onSubmit={onSaveProfile} className="grid sm:grid-cols-2 gap-4">
                <Select
                    value={profileForm.subCity}
                    onChange={(value) => onProfileChange('subCity', value)}
                    options={[
                        { value: '', label: t('providerDashboard.subCity') },
                        ...subcityOptions.map(option => ({ value: option, label: option }))
                    ]}
                />
                <Select
                    value={profileForm.woreda}
                    onChange={(value) => onProfileChange('woreda', value)}
                    options={[
                        { value: '', label: t('providerDashboard.woreda') },
                        ...woredaOptions.map(option => ({ value: option, label: option }))
                    ]}
                />
                <div className="sm:col-span-2">
                    <div className="text-xs font-semibold text-gray-500 mb-2">{t('providerDashboard.payoutMethod')}</div>
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={() => onProfileChange('payoutMethod', 'BANK')}
                            className={`flex-1 px-4 py-3 rounded-xl text-sm font-semibold border-2 transition ${
                                profileForm.payoutMethod === 'BANK'
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                            }`}
                        >
                            {t('providerDashboard.payoutBank')}
                        </button>
                        <button
                            type="button"
                            onClick={() => onProfileChange('payoutMethod', 'MOBILE')}
                            className={`flex-1 px-4 py-3 rounded-xl text-sm font-semibold border-2 transition ${
                                profileForm.payoutMethod === 'MOBILE'
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                            }`}
                        >
                            {t('providerDashboard.payoutMobile')}
                        </button>
                    </div>
                </div>
                {profileForm.payoutMethod === 'BANK' && (
                    <>
                        <input
                            className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                            placeholder={t('providerDashboard.bankAccountName')}
                            value={profileForm.payoutAccountName}
                            onChange={e => onProfileChange('payoutAccountName', e.target.value)}
                            required
                        />
                        <input
                            className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                            placeholder={t('providerDashboard.bankAccountNumber')}
                            value={profileForm.payoutAccountNumber}
                            onChange={e => onProfileChange('payoutAccountNumber', e.target.value)}
                            required
                        />
                        <Select
                            value={profileForm.payoutBankName}
                            onChange={(value) => onProfileChange('payoutBankName', value)}
                            options={ethiopianBanks.map(bank => ({ value: bank, label: bank }))}
                            placeholder={t('providerDashboard.selectBank', 'Select Bank')}
                        />
                    </>
                )}
                {profileForm.payoutMethod === 'MOBILE' && (
                    <>
                        <input
                            className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                            placeholder={t('providerDashboard.mobileFullName')}
                            value={profileForm.payoutMobileName}
                            onChange={e => onProfileChange('payoutMobileName', e.target.value)}
                            required
                        />
                        <input
                            className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                            placeholder={t('providerDashboard.mobilePhone')}
                            value={profileForm.payoutMobilePhone}
                            onChange={e => onProfileChange('payoutMobilePhone', e.target.value)}
                            required
                        />
                        <Select
                            value={profileForm.payoutMobileProvider}
                            onChange={(value) => onProfileChange('payoutMobileProvider', value)}
                            options={mobilePaymentProviders.map(provider => ({ value: provider, label: provider }))}
                            placeholder={t('providerDashboard.selectProvider', 'Select Provider')}
                        />
                    </>
                )}
                <button type="submit" className="sm:col-span-2 bg-blue-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-blue-700 transition">
                    {t('providerDashboard.saveProfile')}
                </button>
                <button
                    type="button"
                    onClick={() => onOpenConfirm('DELETE_ACCOUNT')}
                    className="sm:col-span-2 bg-red-50 text-red-700 px-4 py-3 rounded-xl font-bold border border-red-200 hover:bg-red-100 transition"
                >
                    Delete Account
                </button>
            </form>
            {!profile?.providerSubCity || !profile?.providerWoreda ? (
                <div className="text-xs text-amber-600 font-semibold">{t('providerDashboard.profileRequired')}</div>
            ) : null}
        </div>
    );
});

export default ProviderProfile;