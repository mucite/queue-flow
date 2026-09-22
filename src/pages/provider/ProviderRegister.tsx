import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCanonical } from '../../hooks/useCanonical';
import axiosInstance from '../../api/axios';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';
import Select from '../../components/ui/Select';
import { Field, FieldShell, Fieldset, TextAreaField } from '../../components/ui/Field';
import { getSubCityOptions } from '../../data/subcities';
import { formatPhoneInput } from '../../utils/phoneValidation';
import { getWoredaNumbers } from '../../data/locations';
import { validateBusinessRegistration } from '../../utils/validation';
import { TIERS, listTiers, type TierKey } from '../../config/pricing';
import { Banknote, BookOpen, Briefcase, Building, Car, Check, ClipboardList, Globe, Hospital, Landmark, Package, Rocket, Scale, Scissors, Sparkles } from 'lucide-react';

// Service category options
const SERVICE_CATEGORIES = [
    { value: 'PASSPORT_IMMIGRATION', labelEn: 'Passport & Immigration', labelAm: 'ፓስፖርት እና ኢሚግሬሽን', icon: BookOpen },
    { value: 'TRANSPORT_VEHICLES', labelEn: 'Transport & Vehicles', labelAm: 'መጓጓዣ እና ተሽከርካሪዎች', icon: Car },
    { value: 'CIVIL_REGISTRATION', labelEn: 'Birth & Legal Documents', labelAm: 'የልደት እና ሕጋዊ ሰነዶች', icon: ClipboardList },
    { value: 'TAX_REVENUE', labelEn: 'Tax & Revenue', labelAm: 'ግብር እና ገቢ', icon: Briefcase },
    { value: 'MAJOR_HOSPITALS', labelEn: 'Major Hospitals', labelAm: 'ዋና ሆስፒታሎች', icon: Hospital },
    { value: 'BUSINESS_TRADE', labelEn: 'Business & Trade', labelAm: 'ንግድ እና ንግድ', icon: Banknote },
    { value: 'BANKING_FINANCE', labelEn: 'Banking & Finance', labelAm: 'የባንክ እና የፋይናንስ', icon: Landmark },
    { value: 'EMBASSY_CONSULAR', labelEn: 'Embassy Services', labelAm: 'የኤምባሲ አገልግሎቶች', icon: Globe },
    { value: 'LEGAL_NOTARY', labelEn: 'Legal & Notary', labelAm: 'ሕግ እና ኖታሪ', icon: Scale },
    { value: 'LAND_PROPERTY', labelEn: 'Land & Property', labelAm: 'መሬት እና ንብረት', icon: Building },
    { value: 'BEAUTY_SALON', labelEn: 'Hair Salons & Barbers', labelAm: 'የፀጉር ሳሎን እና ፀጉር ስራ', icon: Scissors },
    { value: 'OTHER', labelEn: 'Other Services', labelAm: 'ሌሎች አገልግሎቶች', icon: Package }
];

export default function ProviderRegister() {
    useCanonical();
    const { t, i18n } = useTranslation();
    const [searchParams] = useSearchParams();
    const tierParam = searchParams.get('tier') as TierKey | null;
    const [chosenTier, setChosenTier] = useState<TierKey | null>(
        tierParam && TIERS[tierParam] ? tierParam : null
    );
    const selectedTier = chosenTier ? TIERS[chosenTier] : null;
    const nextUrl = selectedTier ? `/provider/subscribe?tier=${selectedTier.key}` : '/provider/subscribe';
    const loginHref = `/business/login?next=${encodeURIComponent(nextUrl)}`;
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

        // Service Configuration — answered with the common case so nobody has to
        // type a number to get started. One desk, half-hour slots covers most
        // offices, and both are editable from the dashboard later.
        deskCount: '1',
        slotInterval: '30'
    });

    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);

    // Get options based on current language
    const currentLanguage = i18n.language as 'en' | 'am';
    const subcityOptions = getSubCityOptions(currentLanguage);
    const woredaOptions = getWoredaNumbers();

    // Clearing the field's own error as soon as it is touched means a correction
    // stops looking like a mistake straight away, instead of on the next submit.
    const clearFieldError = (key: string) => {
        setFieldErrors(prev => (prev[key] ? { ...prev, [key]: '' } : prev));
    };

    const handleChange = (key: string, value: string) => {
        const normalized = ['businessName', 'areaName'].includes(key) ? value.toUpperCase() : value;
        setForm(prev => ({ ...prev, [key]: normalized }));
        clearFieldError(key);
    };

    const handlePhoneChange = (value: string) => {
        setForm(prev => ({ ...prev, phone: formatPhoneInput(value) }));
        clearFieldError('phone');
    };

    const handleLicenseChange = (value: string) => {
        const digitsOnly = value.replace(/\D/g, '').slice(0, 10);
        setForm(prev => ({ ...prev, licenseNumber: digitsOnly }));
        clearFieldError('licenseNumber');
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setFieldErrors({});

        // Every problem is reported against the field that owns it, in one pass,
        // so a single submit tells the whole story instead of surfacing one
        // error at the top of the page at a time.
        const nextErrors: Record<string, string> = {};

        if (!form.category) {
            nextErrors.category = t('providerRegister.selectCategoryError', 'Please select a service category');
        }
        if (!chosenTier) {
            nextErrors.tier = t('providerRegister.selectTierError', 'Please pick a plan before submitting');
        }

        // Validate password using business schema (6+ chars, letter + number)
        const validationResult = validateBusinessRegistration({
            firstName: form.contactFirstName,
            fatherName: form.contactFatherName,
            phone: form.phone,
            password: form.password,
        });

        if (validationResult) {
            const fieldBySchemaKey: Record<string, string> = {
                firstName: 'contactFirstName',
                fatherName: 'contactFatherName',
                phone: 'phone',
                password: 'password',
            };
            Object.entries(validationResult.errors).forEach(([key, message]) => {
                nextErrors[fieldBySchemaKey[key] ?? key] = message;
            });
        }

        if (Object.keys(nextErrors).length > 0) {
            setFieldErrors(nextErrors);
            // Take them to the first thing that needs fixing rather than to the
            // top of a form they have already filled in.
            const firstKey = Object.keys(nextErrors)[0];
            document
                .querySelector<HTMLElement>(`[data-field="${firstKey}"]`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }

        setLoading(true);
        try {
            await axiosInstance.post('/providers/register', {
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
                category: form.category, // Service category
                address: form.areaName,
                subCity: form.subCity,
                woreda: form.woreda,
                serviceList: form.serviceList,
                deskCount: Number(form.deskCount),
                slotInterval: Number(form.slotInterval),
                preferredTier: chosenTier,
                // So the "application received" and decision SMS arrive in the
                // language they applied in
                preferredLanguage: i18n.language === 'en' ? 'en' : 'am'
            });

            setSuccess(t('providerRegister.successMessage'));
        } catch (err: unknown) {
            console.error('Registration error:', err);
            const message = err instanceof Error && 'response' in err
                ? ((err as { response?: { data?: { message?: string } } }).response?.data?.message || t('providerRegister.error'))
                : t('providerRegister.error');
            setError(message);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Layout>
            <div className="max-w-2xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-gray-100 mt-6">
                <h1 className="text-2xl font-bold text-gray-900 mb-2">{t('providerRegister.title')}</h1>
                <p className="text-sm text-gray-500 mb-4">{t('providerRegister.subtitle')}</p>

                {/* Pricing Info Banner */}
                <div className="rounded-xl p-4 mb-6 bg-blue-50 border-2 border-blue-200">
                    <p className="text-sm text-blue-900 font-medium flex items-start gap-2">
                        <Sparkles className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{selectedTier
                            ? t('providerRegister.bannerSelectedTier', {
                                tier: t(`pricing.tier_${selectedTier.key}_label`, selectedTier.label),
                                price: selectedTier.priceEtb.toLocaleString(),
                            })
                            : t('providerRegister.bannerMessage')}</span>
                    </p>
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
                                    <p className="font-semibold mb-2 flex items-center gap-2">
                                        <Rocket className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                                        <strong>{t('providerRegister.successYoureAllSet')}</strong>
                                    </p>
                                    <ul className="space-y-1 text-emerald-800 text-sm">
                                        <li className="flex items-start gap-2">
                                            <Check className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                                            <span>{t('providerRegister.successItemPayment')}</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <Check className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                                            <span>{t('providerRegister.successItemDashboard')}</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <Check className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                                            <span>{t('providerRegister.successItemQueues')}</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <Check className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                                            <span>{t('providerRegister.successItemAdmin')}</span>
                                        </li>
                                    </ul>
                                </div>
                                <div className="mt-4">
                                    <a
                                        href={loginHref}
                                        className="inline-block px-4 py-2 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 transition"
                                    >
                                        {t('providerRegister.continueToCheckout')}
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
                {!success && (
                <form onSubmit={handleSubmit} className="space-y-8">
                    {/* Business Information */}
                    <Fieldset legend={t('providerRegister.businessInfo', 'Business Information')}>
                        <div className="grid sm:grid-cols-2 gap-4">
                            <Field
                                label={t('providerRegister.businessName')}
                                value={form.businessName}
                                onChange={e=>handleChange('businessName', e.target.value)}
                                autoComplete="organization"
                                data-field="businessName"
                                error={fieldErrors.businessName}
                                required
                            />
                            <Field
                                label={t('providerRegister.licenseNumber')}
                                value={form.licenseNumber}
                                onChange={e=>handleLicenseChange(e.target.value)}
                                inputMode="numeric"
                                maxLength={10}
                                data-field="licenseNumber"
                                error={fieldErrors.licenseNumber}
                                required
                            />
                        </div>
                    </Fieldset>

                    {/* Plan selection */}
                    <div className="space-y-3" data-field="tier">
                        <h3 className="text-sm font-semibold text-gray-900">
                            {t('providerRegister.planSection', 'Choose your plan')}
                        </h3>
                        <p className="text-xs text-gray-500">
                            {t('providerRegister.planSectionDesc', 'Pick the tier you\'ll subscribe to after approval. You can still change it at checkout.')}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {listTiers().map(tier => {
                                const tierLabel = t(`pricing.tier_${tier.key}_label`, tier.label);
                                const tierTarget = t(`pricing.tier_${tier.key}_target`, tier.target);
                                return (
                                    <button
                                        key={tier.key}
                                        type="button"
                                        onClick={() => setChosenTier(tier.key)}
                                        className={`text-left p-4 rounded-xl border-2 transition ${
                                            chosenTier === tier.key
                                                ? 'bg-emerald-50 border-emerald-500 shadow-md'
                                                : 'bg-white border-gray-200 hover:border-emerald-300'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="text-base font-black text-gray-900">{tierLabel}</span>
                                            {chosenTier === tier.key && (
                                                <span className="text-[10px] font-bold text-white bg-emerald-600 px-2 py-0.5 rounded-full">
                                                    {t('subscribe.selected')}
                                                </span>
                                            )}
                                        </div>
                                        <div className="text-xs text-gray-500 mb-2">{tierTarget}</div>
                                        <div className="text-lg font-black text-gray-900">
                                            {tier.priceEtb.toLocaleString()} <span className="text-xs font-semibold text-gray-500">ETB/{t('subscribe.monthShort')} · 3{t('subscribe.monthShort')} {i18n.language === 'am' ? 'በትንሹ' : 'min'}</span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                        {fieldErrors.tier && <p role="alert" className="text-sm text-red-600">{fieldErrors.tier}</p>}
                    </div>

                    {/* Service Category */}
                    <div className="space-y-3" data-field="category">
                        <h3 className="text-sm font-semibold text-gray-900">
                            {t('providerRegister.serviceCategory', 'Service Category')}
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
                                            <category.icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
                                            <span className="text-xs leading-tight">{label}</span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                        {fieldErrors.category && <p role="alert" className="text-sm text-red-600">{fieldErrors.category}</p>}
                    </div>

                    {/* Authorized Representative */}
                    <Fieldset legend={t('providerRegister.contactPerson', 'Authorized Representative')}>
                        <div className="grid sm:grid-cols-3 gap-4">
                            <Field
                                label={t('providerRegister.contactFirstName', 'First Name')}
                                value={form.contactFirstName}
                                onChange={e=>handleChange('contactFirstName', e.target.value)}
                                autoComplete="given-name"
                                data-field="contactFirstName"
                                error={fieldErrors.contactFirstName}
                                required
                            />
                            <Field
                                label={t('providerRegister.contactFatherName', 'Father Name')}
                                value={form.contactFatherName}
                                onChange={e=>handleChange('contactFatherName', e.target.value)}
                                autoComplete="family-name"
                                data-field="contactFatherName"
                                error={fieldErrors.contactFatherName}
                                required
                            />
                            <Field
                                label={t('providerRegister.contactGrandfatherName', 'Grandfather Name')}
                                optional
                                value={form.contactGrandfatherName}
                                onChange={e=>handleChange('contactGrandfatherName', e.target.value)}
                                autoComplete="additional-name"
                                data-field="contactGrandfatherName"
                                error={fieldErrors.contactGrandfatherName}
                            />
                        </div>
                    </Fieldset>

                    {/* Contact Details */}
                    <Fieldset legend={t('providerRegister.contactDetails', 'Contact Details')}>
                        <div className="grid sm:grid-cols-2 gap-4">
                            <Field
                                label={t('providerRegister.phone')}
                                value={form.phone}
                                onChange={e=>handlePhoneChange(e.target.value)}
                                inputMode="tel"
                                autoComplete="tel-national"
                                maxLength={10}
                                data-field="phone"
                                error={fieldErrors.phone}
                                required
                            />
                            <Field
                                label={t('providerRegister.email')}
                                optional
                                type="email"
                                value={form.email}
                                onChange={e=>handleChange('email', e.target.value)}
                                autoCapitalize="off"
                                autoCorrect="off"
                                spellCheck={false}
                                autoComplete="email"
                                inputMode="email"
                                data-field="email"
                                error={fieldErrors.email}
                            />
                            <Field
                                className="sm:col-span-2"
                                label={t('providerRegister.password')}
                                type="password"
                                hint={t('providerRegister.passwordRequirements', 'Min 6 characters with at least one letter and one number')}
                                value={form.password}
                                onChange={e=>handleChange('password', e.target.value)}
                                autoCapitalize="off"
                                autoCorrect="off"
                                spellCheck={false}
                                autoComplete="new-password"
                                minLength={6}
                                data-field="password"
                                error={fieldErrors.password}
                                required
                            />
                        </div>
                    </Fieldset>

                    {/* Location */}
                    <Fieldset legend={t('providerRegister.location', 'Location')}>
                        <div className="grid sm:grid-cols-2 gap-4">
                            <Field
                                className="sm:col-span-2"
                                label={t('providerRegister.areaName')}
                                optional
                                value={form.areaName}
                                onChange={e=>handleChange('areaName', e.target.value)}
                                autoComplete="address-level3"
                                data-field="areaName"
                                error={fieldErrors.areaName}
                            />
                            <FieldShell
                                label={t('providerRegister.subCityLabel', 'Sub-city')}
                                error={fieldErrors.subCity}
                            >
                                <Select
                                    value={form.subCity}
                                    onChange={(value) => handleChange('subCity', value)}
                                    options={subcityOptions}
                                    placeholder={t('providerRegister.subCity')}
                                />
                            </FieldShell>
                            <FieldShell
                                label={t('providerRegister.woredaLabel', 'Woreda')}
                                error={fieldErrors.woreda}
                            >
                                <Select
                                    value={form.woreda}
                                    onChange={(value) => handleChange('woreda', value)}
                                    options={woredaOptions.map(option => ({ value: option, label: option }))}
                                    placeholder={t('providerRegister.woreda')}
                                />
                            </FieldShell>
                        </div>
                    </Fieldset>

                    {/* Service List */}
                    <TextAreaField
                        label={t('providerRegister.serviceListLabel')}
                        placeholder={t('providerRegister.serviceListPlaceholder')}
                        value={form.serviceList}
                        onChange={e=>handleChange('serviceList', e.target.value)}
                        data-field="serviceList"
                        error={fieldErrors.serviceList}
                        required
                    />

                    {/* Queue setup — already answered with the usual case. Kept
                        collapsed so the sign-up is not held up by two numbers
                        that are changeable from the dashboard any time. */}
                    <details className="rounded-xl border border-gray-200 bg-gray-50/60 px-4 py-3">
                        <summary className="cursor-pointer text-sm font-semibold text-gray-900">
                            {t('providerRegister.serviceConfig', 'Service Configuration')}
                            <span className="ml-2 font-normal text-xs text-gray-500">
                                {t('providerRegister.serviceConfigOptional', 'Defaults work, change only if you need to')}
                            </span>
                        </summary>
                        <div className="mt-4 space-y-4">
                            <Field
                                label={t('providerRegister.deskCountLabel', 'Desks serving customers')}
                                type="number"
                                min="1"
                                value={form.deskCount}
                                onChange={e=>handleChange('deskCount', e.target.value)}
                                inputMode="numeric"
                                data-field="deskCount"
                                error={fieldErrors.deskCount}
                                required
                            />
                            <FieldShell label={t('providerRegister.timeGapLabel', 'Minutes per appointment')}>
                                <div className="grid grid-cols-4 gap-2">
                                    {['15', '30', '45', '60'].map(option => (
                                        <button
                                            key={option}
                                            type="button"
                                            onClick={() => handleChange('slotInterval', option)}
                                            aria-pressed={form.slotInterval === option}
                                            className={`min-h-[46px] px-4 rounded-xl text-base font-medium border transition ${
                                                form.slotInterval === option
                                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                                    : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                                            }`}
                                        >
                                            {option}
                                        </button>
                                    ))}
                                </div>
                            </FieldShell>
                        </div>
                    </details>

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
                        {t('providerRegister.alreadyApproved')} <Link to="/business/login" className="text-emerald-600 font-bold hover:text-emerald-700">{t('providerRegister.login')}</Link>
                    </div>
                )}
            </div>
        </Layout>
    );
}
