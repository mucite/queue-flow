import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCanonical } from '../../hooks/useCanonical';
import axiosInstance from '../../api/axios';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';
import Select from '../../components/ui/Select';
import { Field, FieldShell, TextAreaField } from '../../components/ui/Field';
import { getSubCityOptions } from '../../data/subcities';
import { SERVICE_CATEGORIES } from '../../data/categories';
import { formatPhoneInput } from '../../utils/phoneValidation';
import { TIERS, type TierKey } from '../../config/pricing';
import { Check, Rocket, Sparkles } from 'lucide-react';
import ConsentNote from '../../components/legal/ConsentNote';


export default function ProviderRegister() {
    useCanonical();
    const { t, i18n } = useTranslation();
    const [searchParams] = useSearchParams();
    const tierParam = searchParams.get('tier') as TierKey | null;
    // The plan is picked at checkout, after approval. A tier chosen on the
    // pricing page still rides along so checkout opens on it.
    const selectedTier = tierParam && TIERS[tierParam] ? TIERS[tierParam] : null;
    const nextUrl = selectedTier ? `/provider/subscribe?tier=${selectedTier.key}` : '/provider/subscribe';
    const loginHref = `/business/login?next=${encodeURIComponent(nextUrl)}`;
    // Only what approval and the first booking need. Grandfather name, email,
    // area, woreda, desk count and slot length all live on the dashboard's
    // profile and service screens, where they can be filled in once approved,
    // and the backend defaults the queue to one desk and half-hour slots.
    const [form, setForm] = useState({
        businessName: '',
        licenseNumber: '',
        // Health is the only sector; the picker shows only if another is added
        category: SERVICE_CATEGORIES.length === 1 ? SERVICE_CATEGORIES[0].value : '',
        serviceList: '',
        contactFirstName: '',
        contactFatherName: '',
        phone: '',
        password: '',
        subCity: '',
    });

    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    // Fields the person has left at least once. Until then a field says
    // nothing: a rule shown before anyone has typed reads as a mistake.
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);

    // Get options based on current language
    const currentLanguage = i18n.language as 'en' | 'am';
    const subcityOptions = getSubCityOptions(currentLanguage);

    type FormKey = keyof typeof form;

    // What is wrong with one field, in the person's language; '' when fine.
    // The server checks the same rules.
    const check = (key: FormKey, f: typeof form = form): string => {
        const v = f[key].trim();
        switch (key) {
            case 'businessName':
                return v ? '' : t('providerRegister.errBusinessName', 'Enter the business name');
            case 'licenseNumber':
                if (!v) return t('providerRegister.errTinRequired', 'Enter the TIN');
                return /^\d{10}$/.test(v) ? '' : t('providerRegister.errTinLength', 'TIN is 10 digits');
            case 'category':
                return v ? '' : t('providerRegister.selectCategoryError', 'Please select a service category');
            case 'contactFirstName':
            case 'contactFatherName':
                return v.length >= 2 ? '' : t('providerRegister.errName', 'Enter at least 2 letters');
            case 'phone':
                return /^0[79]\d{8}$/.test(v) ? '' : t('providerRegister.errPhone', 'Enter a 10-digit number starting with 09 or 07');
            case 'password':
                if (f.password.length < 6) return t('providerRegister.errPasswordShort', 'Use at least 6 characters');
                if (!/[A-Za-z]/.test(f.password)) return t('providerRegister.errPasswordLetter', 'Add at least one letter');
                if (!/\d/.test(f.password)) return t('providerRegister.errPasswordNumber', 'Add at least one number');
                return '';
            case 'subCity':
                return v ? '' : t('providerRegister.selectSubCityError', 'Please select a sub-city');
            default:
                return '';
        }
    };

    const setValue = (key: FormKey, value: string) => {
        const next = { ...form, [key]: value };
        setForm(next);
        // Once a field has been left, it re-checks as they type, so the message
        // updates the moment it is fixed (or changes to what is still missing).
        // Choices (category, sub-city) are settled the moment they are made.
        if (touched[key] || key === 'category' || key === 'subCity') {
            setFieldErrors(prev => ({ ...prev, [key]: check(key, next) }));
        } else if (fieldErrors[key]) {
            setFieldErrors(prev => ({ ...prev, [key]: '' }));
        }
    };

    // Leaving a field checks it, but an empty one stays quiet until submit:
    // tabbing past a box is not a mistake.
    const leave = (key: FormKey) => {
        if (!form[key]) return;
        setTouched(prev => ({ ...prev, [key]: true }));
        setFieldErrors(prev => ({ ...prev, [key]: check(key) }));
    };

    const handleChange = (key: FormKey, value: string) =>
        setValue(key, key === 'businessName' ? value.toUpperCase() : value);
    const handlePhoneChange = (value: string) => setValue('phone', formatPhoneInput(value));
    const handleLicenseChange = (value: string) => setValue('licenseNumber', value.replace(/\D/g, '').slice(0, 10));

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setFieldErrors({});

        // Every problem is reported against the field that owns it, in one pass,
        // so a single submit tells the whole story instead of surfacing one
        // error at the top of the page at a time.
        const order: FormKey[] = ['businessName', 'licenseNumber', 'category', 'contactFirstName', 'contactFatherName', 'phone', 'password', 'subCity'];
        const nextErrors: Record<string, string> = {};
        for (const key of order) {
            const message = check(key);
            if (message) nextErrors[key] = message;
        }
        setTouched(Object.fromEntries(order.map(k => [k, true])));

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
                phone: form.phone,
                password: form.password,
                businessName: form.businessName,
                licenseNumber: form.licenseNumber,
                category: form.category,
                subCity: form.subCity,
                serviceList: form.serviceList,
                preferredTier: selectedTier?.key,
                // So the "application received" and decision SMS arrive in the
                // language they applied in
                preferredLanguage: i18n.language === 'en' ? 'en' : 'am'
            });

            setSuccess(t('providerRegister.successMessage'));
        } catch (err: unknown) {
            console.error('Registration error:', err);
            const data = err instanceof Error && 'response' in err
                ? (err as { response?: { data?: { message?: string; fields?: string[] } } }).response?.data
                : undefined;
            // Phone or TIN already registered: say so under the box as well
            if (data?.fields?.length) {
                setFieldErrors(prev => ({
                    ...prev,
                    ...Object.fromEntries(data.fields!.map(f => [f, f === 'phone'
                        ? t('providerRegister.errPhoneTaken', 'This phone number is already registered')
                        : t('providerRegister.errTinTaken', 'This TIN is already registered')])),
                }));
            }
            setError(data?.message || t('providerRegister.error'));
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Layout>
            <div className="max-w-2xl mx-auto bg-white p-5 sm:p-8 rounded-lg border border-line mt-6">
                <h1 className="text-2xl sm:text-3xl text-ink">{t('providerRegister.title')}</h1>
                <p className="text-body mt-1 mb-2">{t('providerRegister.subtitle')}</p>

                {selectedTier && (
                    <div className="rounded-lg border px-4 py-3 mb-6 bg-emerald-50 border-emerald-200">
                        <p className="text-sm text-emerald-800 flex items-start gap-2">
                            <Sparkles className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{t('providerRegister.bannerSelectedTier', {
                                tier: t(`pricing.tier_${selectedTier.key}_label`, selectedTier.label),
                                price: selectedTier.priceEtb.toLocaleString(),
                            })}</span>
                        </p>
                    </div>
                )}
                {error && <div className="rounded-lg border px-4 py-3 mb-4 text-sm bg-red-50 border-red-200 text-red-800">{error}</div>}
                {success && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-5 sm:p-6 mb-4">
                        <div className="flex items-start gap-3">
                            <div className="shrink-0 w-10 h-10 bg-green-600 rounded-full flex items-center justify-center">
                                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <div className="flex-1">
                                <h3 className="font-semibold text-ink text-lg mb-2">{t('providerRegister.successTitle', 'Registration Submitted!')}</h3>
                                <p className="text-green-800 text-sm mb-3">{success}</p>
                                <div className="bg-white border border-green-200 rounded-lg p-3 text-sm text-ink">
                                    <p className="font-semibold mb-2 flex items-center gap-2">
                                        <Rocket className="w-4 h-4 shrink-0" aria-hidden="true" />
                                        <strong>{t('providerRegister.successYoureAllSet')}</strong>
                                    </p>
                                    <ul className="space-y-1 text-body text-sm">
                                        <li className="flex items-start gap-2">
                                            <Check className="w-4 h-4 shrink-0 mt-0.5 text-green-700" aria-hidden="true" />
                                            <span>{t('providerRegister.successItemPayment')}</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <Check className="w-4 h-4 shrink-0 mt-0.5 text-green-700" aria-hidden="true" />
                                            <span>{t('providerRegister.successItemDashboard')}</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <Check className="w-4 h-4 shrink-0 mt-0.5 text-green-700" aria-hidden="true" />
                                            <span>{t('providerRegister.successItemQueues')}</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <Check className="w-4 h-4 shrink-0 mt-0.5 text-green-700" aria-hidden="true" />
                                            <span>{t('providerRegister.successItemAdmin')}</span>
                                        </li>
                                    </ul>
                                </div>
                                <div className="mt-4">
                                    <a
                                        href={loginHref}
                                        className="inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5 transition-colors"
                                    >
                                        {t('providerRegister.continueToCheckout')}
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
                {!success && (
                <form onSubmit={handleSubmit} noValidate className="divide-y divide-line">
                    <Section
                        title={t('providerRegister.businessInfo', 'Business')}
                        hint={t('providerRegister.businessInfoHint', 'As it appears on your trade license.')}
                    >
                        <div className="grid sm:grid-cols-2 gap-x-4 gap-y-5">
                            <Field
                                label={t('providerRegister.businessName')}
                                value={form.businessName}
                                onChange={e => handleChange('businessName', e.target.value)}
                                onBlur={() => leave('businessName')}
                                autoComplete="organization"
                                data-field="businessName"
                                error={fieldErrors.businessName}
                            />
                            <Field
                                label={t('providerRegister.licenseNumber')}
                                value={form.licenseNumber}
                                onChange={e => handleLicenseChange(e.target.value)}
                                onBlur={() => leave('licenseNumber')}
                                inputMode="numeric"
                                maxLength={10}
                                placeholder="0012345678"
                                data-field="licenseNumber"
                                error={fieldErrors.licenseNumber}
                            />
                        </div>

                        {SERVICE_CATEGORIES.length > 1 && <div data-field="category">
                            <FieldShell label={t('providerRegister.serviceCategory', 'Service category')} error={fieldErrors.category}>
                                <div role="radiogroup" aria-label={t('providerRegister.serviceCategory', 'Service category')} className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    {SERVICE_CATEGORIES.map(category => {
                                        const label = i18n.language === 'am' ? category.labelAm : category.label;
                                        const on = form.category === category.value;
                                        return (
                                            <button
                                                key={category.value}
                                                type="button"
                                                role="radio"
                                                aria-checked={on}
                                                onClick={() => handleChange('category', category.value)}
                                                className={`min-h-[46px] px-3 py-2 rounded-lg border text-left flex items-center gap-2 text-sm font-medium transition-colors ${
                                                    on
                                                        ? 'bg-emerald-50 border-emerald-600 text-emerald-800 ring-1 ring-emerald-600'
                                                        : 'bg-white border-line text-body hover:border-emerald-300'
                                                }`}
                                            >
                                                <category.icon className={`w-5 h-5 shrink-0 ${on ? 'text-emerald-700' : 'text-muted'}`} aria-hidden="true" />
                                                <span className="leading-tight">{label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </FieldShell>
                        </div>}
                    </Section>

                    <Section
                        title={t('providerRegister.contactPerson', 'Authorized representative')}
                        hint={t('providerRegister.contactPersonHint', 'This person signs in with this phone and password to manage the business.')}
                    >
                        <div className="grid sm:grid-cols-2 gap-x-4 gap-y-5">
                            <Field
                                label={t('providerRegister.contactFirstName', 'First name')}
                                value={form.contactFirstName}
                                onChange={e => handleChange('contactFirstName', e.target.value)}
                                onBlur={() => leave('contactFirstName')}
                                autoComplete="given-name"
                                data-field="contactFirstName"
                                error={fieldErrors.contactFirstName}
                            />
                            <Field
                                label={t('providerRegister.contactFatherName', 'Father name')}
                                value={form.contactFatherName}
                                onChange={e => handleChange('contactFatherName', e.target.value)}
                                onBlur={() => leave('contactFatherName')}
                                autoComplete="family-name"
                                data-field="contactFatherName"
                                error={fieldErrors.contactFatherName}
                            />
                            <Field
                                label={t('providerRegister.phone')}
                                type="tel"
                                value={form.phone}
                                onChange={e => handlePhoneChange(e.target.value)}
                                onBlur={() => leave('phone')}
                                inputMode="tel"
                                autoComplete="tel-national"
                                maxLength={10}
                                placeholder="09XXXXXXXX"
                                data-field="phone"
                                error={fieldErrors.phone}
                            />
                            <Field
                                label={t('providerRegister.password')}
                                type="password"
                                value={form.password}
                                onChange={e => handleChange('password', e.target.value)}
                                onBlur={() => leave('password')}
                                autoCapitalize="off"
                                autoCorrect="off"
                                spellCheck={false}
                                autoComplete="new-password"
                                data-field="password"
                                error={fieldErrors.password}
                            />
                        </div>
                    </Section>

                    <Section title={t('providerRegister.location', 'Location and services')}>
                        <div className="grid sm:grid-cols-2 gap-x-4 gap-y-5">
                            <div data-field="subCity">
                                <FieldShell label={t('providerRegister.subCityLabel', 'Sub-city')} error={fieldErrors.subCity}>
                                    <Select
                                        value={form.subCity}
                                        onChange={value => handleChange('subCity', value)}
                                        options={subcityOptions}
                                        placeholder={t('providerRegister.subCity')}
                                    />
                                </FieldShell>
                            </div>
                        </div>
                        <TextAreaField
                            label={t('providerRegister.serviceListLabel')}
                            placeholder={t('providerRegister.serviceListPlaceholder')}
                            value={form.serviceList}
                            onChange={e => handleChange('serviceList', e.target.value)}
                            data-field="serviceList"
                            optional
                        />
                    </Section>

                    <div className="pt-6">
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full min-h-[50px] rounded-full text-sm font-semibold text-white bg-brand hover:bg-brand-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? (
                                <span className="flex items-center justify-center gap-2">
                                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                    </svg>
                                    {t('common.loading', 'Loading...')}
                                </span>
                            ) : (
                                t('providerRegister.submit')
                            )}
                        </button>
                    <ConsentNote />
                    </div>
                </form>
                )}

                {!success && (
                    <div className="text-center text-sm text-muted mt-6">
                        {t('providerRegister.alreadyApproved')} <Link to="/business/login" className="text-brand hover:text-brand-dark font-medium">{t('providerRegister.login')}</Link>
                    </div>
                )}
            </div>
        </Layout>
    );
}

// One section of the form: a heading, an optional line on what it is for, and
// its fields. Every section looks the same, so the form reads as one flow.
// A plain heading rather than <legend>, which browsers pin to the top edge of
// its fieldset and so ignores the section's spacing.
function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
    const headingId = useId();
    return (
        <section role="group" aria-labelledby={headingId} className="py-6 space-y-5">
            <div>
                <h2 id={headingId} className="text-base font-semibold text-ink">{title}</h2>
                {hint && <p className="text-sm text-muted mt-0.5">{hint}</p>}
            </div>
            {children}
        </section>
    );
}
