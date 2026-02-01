import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import axiosInstance from '../../api/axios';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';
import Select from '../../components/ui/Select';
import { getSubCityOptions } from '../../data/subcities';
import { formatPhoneInput } from '../../utils/phoneValidation';
import { getEthiopianBankNames } from '../../data/banks';
import { getMobilePaymentProviderNames } from '../../data/mobilePayment';
import { getWoredaNumbers } from '../../data/locations';

// Service category options
const SERVICE_CATEGORIES = [
    { value: 'PASSPORT_IMMIGRATION', labelEn: 'Passport & Immigration', labelAm: 'ፓስፖርት እና ኢሚግሬሽን', icon: '📘' },
    { value: 'TRANSPORT_VEHICLES', labelEn: 'Transport & Vehicles', labelAm: 'መጓጓዣ እና ተሽከርካሪዎች', icon: '🚗' },
    { value: 'CIVIL_REGISTRATION', labelEn: 'Birth & Legal Documents', labelAm: 'የልደት እና ሕጋዊ ሰነዶች', icon: '📋' },
    { value: 'TAX_REVENUE', labelEn: 'Tax & Revenue', labelAm: 'ግብር እና ገቢ', icon: '💼' },
    { value: 'MAJOR_HOSPITALS', labelEn: 'Major Hospitals', labelAm: 'ዋና ሆስፒታሎች', icon: '🏥' },
    { value: 'BUSINESS_TRADE', labelEn: 'Business & Trade', labelAm: 'ንግድ እና ንግድ', icon: '💰' },
    { value: 'BANKING_FINANCE', labelEn: 'Banking & Finance', labelAm: 'የባንክ እና የፋይናንስ', icon: '🏦' },
    { value: 'EMBASSY_CONSULAR', labelEn: 'Embassy Services', labelAm: 'የኤምባሲ አገልግሎቶች', icon: '🌍' },
    { value: 'LEGAL_NOTARY', labelEn: 'Legal & Notary', labelAm: 'ሕግ እና ኖታሪ', icon: '⚖️' },
    { value: 'LAND_PROPERTY', labelEn: 'Land & Property', labelAm: 'መሬት እና ንብረት', icon: '🏘️' },
    { value: 'BEAUTY_SALON', labelEn: 'Hair Salons & Barbers', labelAm: 'የፀጉር ሳሎን እና ፀጉር ስራ', icon: '💇' },
    { value: 'OTHER', labelEn: 'Other Services', labelAm: 'ሌሎች አገልግሎቶች', icon: '📦' }
];

export default function ProviderRegister() {
    const { t, i18n } = useTranslation();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const selectedTier = (searchParams.get('tier') || 'FREE') as 'FREE' | 'STANDARD' | 'PRO';
    const [form, setForm] = useState({
        // Business Information
        businessName: '',
        licenseNumber: '',
        serviceList: '',
        category: '', // NEW: Service category

        // Contact Person (Authorized Representative)
        contactFirstName: '',
        contactFatherName: '',
        contactGrandfatherName: '',

        // Contact Details
        phone: '',
        email: '',
        password: '',

        // Location
        areaName: '',
        subCity: '',
        woreda: '',

        // Service Configuration
        deskCount: '',
        slotInterval: '',

        // Payout Information
        payoutMethod: '',
        payoutAccountName: '',
        payoutAccountNumber: '',
        payoutBankName: '',
        payoutMobileName: '',
        payoutMobilePhone: '',
        payoutMobileProvider: ''
    });

    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);

    // Get options based on current language
    const currentLanguage = i18n.language as 'en' | 'am';
    const subcityOptions = getSubCityOptions(currentLanguage);
    const woredaOptions = getWoredaNumbers();
    const ethiopianBanks = getEthiopianBankNames();
    const mobilePaymentProviders = getMobilePaymentProviderNames();

    const handleChange = (key: string, value: string) => {
        const normalized = ['businessName', 'areaName'].includes(key) ? value.toUpperCase() : value;
        setForm(prev => ({ ...prev, [key]: normalized }));
    };

    const handlePhoneChange = (value: string) => {
        setForm(prev => ({ ...prev, phone: formatPhoneInput(value) }));
    };

    const handleLicenseChange = (value: string) => {
        const digitsOnly = value.replace(/\D/g, '').slice(0, 10);
        setForm(prev => ({ ...prev, licenseNumber: digitsOnly }));
    };

    const handleMobilePayoutPhoneChange = (value: string) => {
        const digits = value.replace(/\D/g, '');
        let formatted = digits;

        if (digits.length > 0 && digits[0] !== '0') {
            formatted = '';
        } else if (digits.length > 1 && !['7', '9'].includes(digits[1])) {
            formatted = digits[0];
        } else {
            formatted = digits.slice(0, 10);
        }

        setForm(prev => ({ ...prev, payoutMobilePhone: formatted }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        // Validate category is selected
        if (!form.category) {
            setError(t('providerRegister.selectCategoryError', 'Please select a service category'));
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        setLoading(true);
        console.log('Submitting provider registration...', { category: form.category });
        try {
            const response = await axiosInstance.post('/providers/register', {
                // Contact person (authorized representative)
                firstName: form.contactFirstName,
                fatherName: form.contactFatherName,
                grandfatherName: form.contactGrandfatherName,

                // Contact details
                phone: form.phone,
                password: form.password,
                email: form.email,
                businessName: form.businessName,
                licenseNumber: form.licenseNumber,
                category: form.category, // NEW: Service category
                address: form.areaName,
                subCity: form.subCity,
                woreda: form.woreda,
                serviceList: form.serviceList,
                deskCount: Number(form.deskCount),
                slotInterval: Number(form.slotInterval),
                payoutMethod: form.payoutMethod || undefined,
                payoutAccountName: form.payoutAccountName || undefined,
                payoutAccountNumber: form.payoutAccountNumber || undefined,
                payoutBankName: form.payoutBankName || undefined,
                payoutMobileName: form.payoutMobileName || undefined,
                payoutMobilePhone: form.payoutMobilePhone || undefined,
                payoutMobileProvider: form.payoutMobileProvider || undefined,
                tier: selectedTier
            });

            console.log('Registration successful:', response.data);
            setSuccess(t('providerRegister.successMessage'));
        } catch (err: unknown) {
            console.error('Registration error:', err);
            const message = err instanceof Error && 'response' in err
                ? ((err as { response?: { data?: { message?: string } } }).response?.data?.message || t('providerRegister.error'))
                : t('providerRegister.error');
            setError(message);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } finally {
            console.log('Setting loading to false');
            setLoading(false);
        }
    };

    return (
        <Layout>
            <div className="max-w-2xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-gray-100 mt-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">{t('providerRegister.title')}</h2>
                <p className="text-sm text-gray-500 mb-4">{t('providerRegister.subtitle')}</p>

                {/* Selected Tier Display */}
                <div className={`rounded-xl p-4 mb-6 border-2 ${
                    selectedTier === 'FREE' ? 'bg-gray-50 border-gray-300' :
                    selectedTier === 'STANDARD' ? 'bg-blue-50 border-blue-300' :
                    'bg-gray-900 text-white border-gray-900'
                }`}>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-semibold mb-1 opacity-80">
                                {t('providerRegister.selectedPlan', 'Selected Plan')}
                            </p>
                            <p className="text-2xl font-black">
                                {selectedTier} {selectedTier === 'STANDARD' && '⭐'}
                            </p>
                        </div>
                        <div className="text-right">
                            <p className="text-3xl font-black">
                                {selectedTier === 'FREE' ? '0' :
                                 selectedTier === 'STANDARD' ? '1,000' : '2,000'}
                            </p>
                            <p className="text-sm opacity-80">
                                {selectedTier === 'FREE' ? t('landing.free', 'Free Forever') : t('landing.perMonth', 'birr/month')}
                            </p>
                        </div>
                    </div>
                    {selectedTier !== 'FREE' && (
                        <p className="text-xs mt-3 opacity-75">
                            {t('providerRegister.paymentAfterApproval', 'After approval, login to complete payment and activate your subscription')}
                        </p>
                    )}
                    <button
                        type="button"
                        onClick={() => navigate('/landing#pricing')}
                        className={`text-xs mt-2 underline ${
                            selectedTier === 'PRO' ? 'text-white opacity-75' : 'text-gray-600'
                        }`}
                    >
                        {t('providerRegister.changePlan', 'Change plan')}
                    </button>
                </div>
                {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm font-medium">{error}</div>}
                {success && (
                    <div className="bg-emerald-50 border-2 border-emerald-300 rounded-xl p-6 mb-4">
                        <div className="flex items-start gap-3">
                            <div className="flex-shrink-0 w-10 h-10 bg-emerald-600 rounded-full flex items-center justify-center">
                                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <div className="flex-1">
                                <h3 className="font-bold text-emerald-900 text-lg mb-2">{t('providerRegister.successTitle', 'Registration Submitted!')}</h3>
                                <p className="text-emerald-800 text-sm mb-3">{success}</p>
                                <div className="bg-white/60 rounded-lg p-3 text-sm text-emerald-900">
                                    <p className="font-semibold mb-1">📋 {t('providerRegister.nextSteps', 'Next Steps')}:</p>
                                    <ol className="list-decimal list-inside space-y-1 text-emerald-800">
                                        <li>{t('providerRegister.step1', 'Admin will review your application')}</li>
                                        <li>{t('providerRegister.step2', 'You will be notified via phone/email')}</li>
                                        <li>{t('providerRegister.step3', 'Login after approval to access your dashboard')}</li>
                                    </ol>
                                </div>
                                <div className="mt-4">
                                    <a
                                        href="/admin/login"
                                        className="inline-block px-4 py-2 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 transition"
                                    >
                                        {t('providerRegister.goToLogin', 'Go to Business Login')}
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
                {!success && (
                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Business Information */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide">{t('providerRegister.businessInfo', 'Business Information')}</h3>
                        <div className="grid sm:grid-cols-2 gap-4">
                            <input
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                placeholder={t('providerRegister.businessName')}
                                value={form.businessName}
                                onChange={e=>handleChange('businessName', e.target.value)}
                                required
                            />
                            <input
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                placeholder={t('providerRegister.licenseNumber')}
                                value={form.licenseNumber}
                                onChange={e=>handleLicenseChange(e.target.value)}
                                inputMode="numeric"
                                maxLength={10}
                                required
                            />
                        </div>
                    </div>

                    {/* Service Category */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide">
                            {t('providerRegister.serviceCategory', 'Service Category')} *
                        </h3>
                        <p className="text-xs text-gray-500">
                            {t('providerRegister.serviceCategoryDesc', 'Select the primary category that best describes your service')}
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {SERVICE_CATEGORIES.map(category => {
                                const label = i18n.language === 'am' ? category.labelAm : category.labelEn;
                                return (
                                    <button
                                        key={category.value}
                                        type="button"
                                        onClick={() => handleChange('category', category.value)}
                                        className={`p-3 rounded-xl text-sm font-semibold border-2 transition text-left ${
                                            form.category === category.value
                                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                                                : 'bg-white text-gray-700 border-gray-200 hover:border-emerald-300 hover:bg-emerald-50'
                                        }`}
                                    >
                                        <div className="flex items-start gap-2">
                                            <span className="text-xl flex-shrink-0">{category.icon}</span>
                                            <span className="text-xs leading-tight">{label}</span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Authorized Representative */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide">{t('providerRegister.contactPerson', 'Authorized Representative')}</h3>
                        <div className="grid sm:grid-cols-3 gap-4">
                            <input
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                placeholder={t('providerRegister.contactFirstName', 'First Name')}
                                value={form.contactFirstName}
                                onChange={e=>handleChange('contactFirstName', e.target.value)}
                                required
                            />
                            <input
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                placeholder={t('providerRegister.contactFatherName', 'Father Name')}
                                value={form.contactFatherName}
                                onChange={e=>handleChange('contactFatherName', e.target.value)}
                                required
                            />
                            <input
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                placeholder={t('providerRegister.contactGrandfatherName', 'Grandfather Name')}
                                value={form.contactGrandfatherName}
                                onChange={e=>handleChange('contactGrandfatherName', e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    {/* Contact Details */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide">{t('providerRegister.contactDetails', 'Contact Details')}</h3>
                        <div className="grid sm:grid-cols-2 gap-4">
                            <input
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                placeholder={t('providerRegister.phone')}
                                value={form.phone}
                                onChange={e=>handlePhoneChange(e.target.value)}
                                inputMode="numeric"
                                maxLength={10}
                                required
                            />
                            <input
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                placeholder={t('providerRegister.email')}
                                type="email"
                                value={form.email}
                                onChange={e=>handleChange('email', e.target.value)}
                                required
                            />
                            <input
                                className="sm:col-span-2 border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                placeholder={t('providerRegister.password')}
                                type="password"
                                value={form.password}
                                onChange={e=>handleChange('password', e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    {/* Location */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide">{t('providerRegister.location', 'Location')}</h3>
                        <div className="grid sm:grid-cols-2 gap-4">
                            <input
                                className="sm:col-span-2 border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                placeholder={t('providerRegister.areaName')}
                                value={form.areaName}
                                onChange={e=>handleChange('areaName', e.target.value)}
                                required
                            />
                            <Select
                                value={form.subCity}
                                onChange={(value) => handleChange('subCity', value)}
                                options={[
                                    { value: '', label: t('providerRegister.subCity') },
                                    ...subcityOptions
                                ]}
                                placeholder={t('providerRegister.subCity')}
                            />
                            <Select
                                value={form.woreda}
                                onChange={(value) => handleChange('woreda', value)}
                                options={[
                                    { value: '', label: t('providerRegister.woreda') },
                                    ...woredaOptions.map(option => ({
                                        value: option,
                                        label: option
                                    }))
                                ]}
                                placeholder={t('providerRegister.woreda')}
                            />
                        </div>
                    </div>

                    {/* Service Configuration */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide">{t('providerRegister.serviceConfig', 'Service Configuration')}</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-2">{t('providerRegister.deskCount')}</label>
                                <input
                                    className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                    type="number"
                                    min="1"
                                    value={form.deskCount}
                                    onChange={e=>handleChange('deskCount', e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-2">{t('providerRegister.timeGap')}</label>
                                <div className="grid grid-cols-4 gap-2">
                                    {['15', '30', '45', '60'].map(option => (
                                        <button
                                            key={option}
                                            type="button"
                                            onClick={() => handleChange('slotInterval', option)}
                                            className={`px-4 py-3 rounded-xl text-sm font-semibold border-2 transition ${
                                                form.slotInterval === option
                                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                                    : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                                            }`}
                                        >
                                            {option}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Payout Information */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide">{t('providerRegister.payoutInfo', 'Payout Information')}</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-2">{t('providerRegister.payoutMethod')}</label>
                                <div className="flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => handleChange('payoutMethod', 'BANK')}
                                        className={`flex-1 px-4 py-3 rounded-xl text-sm font-semibold border-2 transition ${
                                            form.payoutMethod === 'BANK'
                                                ? 'bg-emerald-600 text-white border-emerald-600'
                                                : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                                        }`}
                                    >
                                        {t('providerRegister.payoutBank')}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleChange('payoutMethod', 'MOBILE')}
                                        className={`flex-1 px-4 py-3 rounded-xl text-sm font-semibold border-2 transition ${
                                            form.payoutMethod === 'MOBILE'
                                                ? 'bg-emerald-600 text-white border-emerald-600'
                                                : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                                        }`}
                                    >
                                        {t('providerRegister.payoutMobile')}
                                    </button>
                                </div>
                            </div>
                            {form.payoutMethod === 'BANK' && (
                                <div className="grid sm:grid-cols-2 gap-4">
                                    <input
                                        className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                        placeholder={t('providerRegister.bankAccountName')}
                                        value={form.payoutAccountName}
                                        onChange={e=>handleChange('payoutAccountName', e.target.value)}
                                        required
                                    />
                                    <input
                                        className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                        placeholder={t('providerRegister.bankAccountNumber')}
                                        value={form.payoutAccountNumber}
                                        onChange={e=>handleChange('payoutAccountNumber', e.target.value)}
                                        required
                                    />
                                    <div className="sm:col-span-2">
                                        <Select
                                            value={form.payoutBankName}
                                            onChange={(value) => handleChange('payoutBankName', value)}
                                            options={ethiopianBanks.map(bank => ({ value: bank, label: bank }))}
                                            placeholder={t('providerDashboard.selectBank', 'Select Bank')}
                                        />
                                    </div>
                                </div>
                            )}
                            {form.payoutMethod === 'MOBILE' && (
                                <div className="grid sm:grid-cols-2 gap-4">
                                    <input
                                        className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                        placeholder={t('providerRegister.mobileFullName')}
                                        value={form.payoutMobileName}
                                        onChange={e=>handleChange('payoutMobileName', e.target.value)}
                                        required
                                    />
                                    <input
                                        className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                                        placeholder={t('providerRegister.mobilePhone')}
                                        value={form.payoutMobilePhone}
                                        onChange={e=>handleMobilePayoutPhoneChange(e.target.value)}
                                        inputMode="numeric"
                                        maxLength={10}
                                        required
                                    />
                                    <div className="sm:col-span-2">
                                        <Select
                                            value={form.payoutMobileProvider}
                                            onChange={(value) => handleChange('payoutMobileProvider', value)}
                                            options={mobilePaymentProviders.map(provider => ({ value: provider, label: provider }))}
                                            placeholder={t('providerDashboard.selectProvider', 'Select Provider')}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Service List */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide">{t('providerRegister.serviceListLabel')}</h3>
                        <textarea
                            className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none w-full"
                            rows={3}
                            placeholder={t('providerRegister.serviceListPlaceholder')}
                            value={form.serviceList}
                            onChange={e=>handleChange('serviceList', e.target.value)}
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className={`w-full p-3.5 rounded-xl font-bold transition-all shadow-md ${
                            loading
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 hover:shadow-lg'
                        }`}
                    >
                        {loading ? (
                            <span className="flex items-center justify-center gap-2">
                                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                                {t('common.loading', 'Loading...')}
                            </span>
                        ) : (
                            t('providerRegister.submit')
                        )}
                    </button>
                </form>
                )}

                {!success && (
                    <div className="text-center text-sm text-gray-500 mt-6">
                        {t('providerRegister.alreadyApproved')} <Link to="/admin/login" className="text-emerald-600 font-bold hover:text-emerald-700">{t('providerRegister.login')}</Link>
                    </div>
                )}
            </div>
        </Layout>
    );
}
