import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axiosInstance from '../api/axios';
import Layout from '../components/Layout';
import { useTranslation } from 'react-i18next';

export default function ProviderRegister() {
    const { t } = useTranslation();
    const [form, setForm] = useState({
        phone: '',
        password: '',
        email: '',
        businessName: '',
        licenseNumber: '',
        serviceList: '',
        areaName: '',
        subCity: '',
        woreda: '',
        deskCount: '',
        slotInterval: '',
        payoutMethod: '',
        payoutAccountName: '',
        payoutAccountNumber: '',
        payoutMobileName: '',
        payoutMobilePhone: ''
    });
    const subscriptionFee = Number(import.meta.env.VITE_PROVIDER_SUBSCRIPTION_FLAT || 1200);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const navigate = useNavigate();
    const subcityOptions = [
        'Addis Ketema',
        'Akaky Kaliti',
        'Arada',
        'Bole',
        'Gullele',
        'Kirkos',
        'Kolfe Keranio',
        'Lideta',
        'Nifas Silk-Lafto',
        'Yeka',
        'Lemi Kura'
    ];
    const woredaOptions = Array.from({ length: 20 }, (_, i) => String(i + 1).padStart(2, '0'));
    const timeGapOptions = Array.from({ length: 12 }, (_, i) => String((i + 1) * 5));

    const handleChange = (key: string, value: string) => {
        const normalized = ['businessName', 'areaName'].includes(key) ? value.toUpperCase() : value;
        setForm(prev => ({ ...prev, [key]: normalized }));
    };

    const handlePhoneChange = (value: string) => {
        const digits = value.replace(/\D/g, '');
        let formatted = digits;

        if (digits.length > 0 && digits[0] !== '0') {
            formatted = '';
        } else if (digits.length > 1 && !['7', '9'].includes(digits[1])) {
            formatted = digits[0];
        } else {
            formatted = digits.slice(0, 10);
        }

        setForm(prev => ({ ...prev, phone: formatted }));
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
        try {
            const contactName = form.businessName.trim() || 'Provider';
            await axiosInstance.post('/providers/register', {
                firstName: contactName,
                fatherName: contactName,
                grandfatherName: contactName,
                phone: form.phone,
                password: form.password,
                email: form.email,
                businessName: form.businessName,
                licenseNumber: form.licenseNumber,
                address: form.areaName,
                subCity: form.subCity,
                woreda: form.woreda,
                serviceList: form.serviceList,
                deskCount: Number(form.deskCount),
                slotInterval: Number(form.slotInterval),
                payoutMethod: form.payoutMethod || undefined,
                payoutAccountName: form.payoutAccountName || undefined,
                payoutAccountNumber: form.payoutAccountNumber || undefined,
                payoutMobileName: form.payoutMobileName || undefined,
                payoutMobilePhone: form.payoutMobilePhone || undefined
            });
            setSuccess(t('providerRegister.success'));
            setTimeout(() => navigate('/login'), 1500);
        } catch (err: any) {
            const message = err.response?.data?.message || t('providerRegister.error');
            setError(message);
        }
    };

    return (
        <Layout>
            <div className="max-w-2xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-gray-100 mt-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">{t('providerRegister.title')}</h2>
                <p className="text-sm text-gray-500 mb-6">{t('providerRegister.subtitle')} {t('providerRegister.subscriptionNote', { fee: subscriptionFee })}</p>
                {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm font-medium">{error}</div>}
                {success && <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl mb-4 text-sm font-medium">{success}</div>}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid sm:grid-cols-2 gap-4">
                        <input className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerRegister.businessName')} value={form.businessName} onChange={e=>handleChange('businessName', e.target.value)} required />
                        <input
                            className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                            placeholder={t('providerRegister.licenseNumber')}
                            value={form.licenseNumber}
                            onChange={e=>handleLicenseChange(e.target.value)}
                            inputMode="numeric"
                            maxLength={10}
                            required
                        />
                        <input className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerRegister.areaName')} value={form.areaName} onChange={e=>handleChange('areaName', e.target.value)} required />
                        <input
                            className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                            placeholder={t('providerRegister.phone')}
                            value={form.phone}
                            onChange={e=>handlePhoneChange(e.target.value)}
                            inputMode="numeric"
                            maxLength={10}
                            required
                        />
                        <input className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerRegister.email')} type="email" value={form.email} onChange={e=>handleChange('email', e.target.value)} required />
                        <input className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerRegister.password')} type="password" value={form.password} onChange={e=>handleChange('password', e.target.value)} required />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                        <div className="relative">
                            <select className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 pr-10 text-sm font-semibold text-gray-800 shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" value={form.subCity} onChange={e=>handleChange('subCity', e.target.value)} required>
                                <option value="">{t('providerRegister.subCity')}</option>
                                {subcityOptions.map(option => (
                                    <option key={option} value={option}>{option}</option>
                                ))}
                            </select>
                            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                </svg>
                            </span>
                        </div>
                        <div className="relative">
                            <select className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 pr-10 text-sm font-semibold text-gray-800 shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" value={form.woreda} onChange={e=>handleChange('woreda', e.target.value)} required>
                                <option value="">{t('providerRegister.woreda')}</option>
                                {woredaOptions.map(option => (
                                    <option key={option} value={option}>{option}</option>
                                ))}
                            </select>
                            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                </svg>
                            </span>
                        </div>
                        <input className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder={t('providerRegister.deskCount')} type="number" min="1" value={form.deskCount} onChange={e=>handleChange('deskCount', e.target.value)} required />
                        <div className="relative">
                            <select className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 pr-10 text-sm font-semibold text-gray-800 shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" value={form.slotInterval} onChange={e=>handleChange('slotInterval', e.target.value)} required>
                                <option value="">{t('providerRegister.timeGap')}</option>
                                {timeGapOptions.map(option => (
                                    <option key={option} value={option}>{option} {t('providerRegister.minutes')}</option>
                                ))}
                            </select>
                            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                </svg>
                            </span>
                        </div>
                        <div className="relative sm:col-span-2">
                            <select
                                className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 pr-10 text-sm font-semibold text-gray-800 shadow-sm transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                value={form.payoutMethod}
                                onChange={e=>handleChange('payoutMethod', e.target.value)}
                            >
                                <option value="">{t('providerRegister.payoutMethod')}</option>
                                <option value="BANK">{t('providerRegister.payoutBank')}</option>
                                <option value="MOBILE">{t('providerRegister.payoutMobile')}</option>
                            </select>
                            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                </svg>
                            </span>
                        </div>
                        {form.payoutMethod === 'BANK' && (
                            <>
                                <input
                                    className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                    placeholder={t('providerRegister.bankAccountName')}
                                    value={form.payoutAccountName}
                                    onChange={e=>handleChange('payoutAccountName', e.target.value)}
                                    required
                                />
                                <input
                                    className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                    placeholder={t('providerRegister.bankAccountNumber')}
                                    value={form.payoutAccountNumber}
                                    onChange={e=>handleChange('payoutAccountNumber', e.target.value)}
                                    required
                                />
                            </>
                        )}
                        {form.payoutMethod === 'MOBILE' && (
                            <>
                                <input
                                    className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                    placeholder={t('providerRegister.mobileFullName')}
                                    value={form.payoutMobileName}
                                    onChange={e=>handleChange('payoutMobileName', e.target.value)}
                                    required
                                />
                                <input
                                    className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                    placeholder={t('providerRegister.mobilePhone')}
                                    value={form.payoutMobilePhone}
                                    onChange={e=>handleMobilePayoutPhoneChange(e.target.value)}
                                    inputMode="numeric"
                                    maxLength={10}
                                    required
                                />
                            </>
                        )}
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('providerRegister.serviceListLabel')}</label>
                        <textarea
                            className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none w-full"
                            rows={3}
                            placeholder={t('providerRegister.serviceListPlaceholder')}
                            value={form.serviceList}
                            onChange={e=>handleChange('serviceList', e.target.value)}
                            required
                        />
                    </div>
                    <button type="submit" className="w-full bg-blue-600 text-white p-3 rounded-xl font-bold hover:bg-blue-700 transition">
                        {t('providerRegister.submit')}
                    </button>
                </form>
                <div className="text-center text-sm text-gray-500 mt-6">
                    {t('providerRegister.alreadyApproved')} <Link to="/login" className="text-blue-600 font-bold">{t('providerRegister.login')}</Link>
                </div>
            </div>
        </Layout>
    );
}
