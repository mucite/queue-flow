import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';

export default function Register() {
    const { t } = useTranslation();
    const [firstName, setFirstName] = useState('');
    const [fatherName, setFatherName] = useState('');
    const [grandfatherName, setGrandfatherName] = useState('');
    const [phone, setPhone] = useState('');
    const [fin, setFin] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const navigate = useNavigate();

    const formatFIN = (value: string) => {
        const digits = value.replace(/\D/g, '');
        const limited = digits.slice(0, 12);
        const parts = [];
        for (let i = 0; i < limited.length; i += 4) {
            parts.push(limited.slice(i, i + 4));
        }
        return parts.join('-');
    };

    const handleNameChange = (setter: (val: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        const filtered = value.replace(/[^A-Za-z\s]/g, '').slice(0, 50);
        setter(filtered.toUpperCase());
    };

    const formatPhone = (value: string) => {
        const digits = value.replace(/\D/g, '');
        
        if (digits.length > 0 && digits[0] !== '0') {
            return '';
        }
        if (digits.length > 1 && !['7', '9'].includes(digits[1])) {
            return digits[0];
        }
        
        return digits.slice(0, 10);
    };

    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const formatted = formatPhone(e.target.value);
        setPhone(formatted);
    };

    const handleFINChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const formatted = formatFIN(e.target.value);
        setFin(formatted);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Validation
        const nameRegex = /^[A-Za-z\s]+$/;
        if (!nameRegex.test(firstName.trim()) || firstName.length > 50) {
            setError(t('register.firstNameError'));
            return;
        }
        if (!nameRegex.test(fatherName.trim()) || fatherName.length > 50) {
            setError(t('register.fatherNameError'));
            return;
        }
        if (!nameRegex.test(grandfatherName.trim()) || grandfatherName.length > 50) {
            setError(t('register.grandfatherNameError'));
            return;
        }

        const phoneRegex = /^(09|07)\d{8}$/;
        if (!phoneRegex.test(phone)) {
            setError(t('register.phoneError'));
            return;
        }

        // FIN is now optional
        const rawFin = fin.replace(/\D/g, '');
        if (rawFin.length > 0 && rawFin.length !== 12) {
            setError(t('register.finError'));
            return;
        }

        if (password.length < 6 || password.length > 12) {
            setError(t('register.passwordError'));
            return;
        }
        try {
            const res = await axiosInstance.post('/auth/register', {
                firstName,
                fatherName,
                grandfatherName,
                phone,
                fin: rawFin || undefined, // Only include if provided
                password
            });
            if (res.status === 201 || res.status === 200) {
                setSuccess(t('register.registrationSuccess'));
                setError('');
                setTimeout(() => navigate('/login'), 2000);
            }
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch (err: any) {
            const message = err.response?.data?.message || t('register.registrationFailed');
            setError(message);
            setSuccess('');
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-md w-full bg-white p-10 rounded-2xl shadow-xl border border-gray-100 transition-all">
                <div className="text-center mb-8">
                    <h2 className="text-3xl font-extrabold text-gray-900">{t('register.title')}</h2>
                    <p className="text-gray-500 mt-2">{t('register.subtitle')}</p>
                </div>
                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl relative mb-6 text-sm font-medium" role="alert">
                        {error}
                    </div>
                )}
                {success && (
                    <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-xl relative mb-6 text-sm font-medium" role="alert">
                        {success}
                    </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4">
                        <input type="text" placeholder={t('register.firstNamePlaceholder')} className="w-full border-2 border-gray-50 bg-gray-50/50 p-3 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all" value={firstName} onChange={handleNameChange(setFirstName)} maxLength={50} required/>
                        <input type="text" placeholder={t('register.fatherNamePlaceholder')} className="w-full border-2 border-gray-50 bg-gray-50/50 p-3 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all" value={fatherName} onChange={handleNameChange(setFatherName)} maxLength={50} required/>
                        <input type="text" placeholder={t('register.grandfatherNamePlaceholder')} className="w-full border-2 border-gray-50 bg-gray-50/50 p-3 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all" value={grandfatherName} onChange={handleNameChange(setGrandfatherName)} maxLength={50} required/>
                        <div className="pt-2 border-t border-gray-50"></div>
                        <input type="text" placeholder={t('register.phonePlaceholder')} className="w-full border-2 border-gray-50 bg-gray-50/50 p-3 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all" value={phone} onChange={handlePhoneChange} maxLength={10} required/>
                        <input type="text" placeholder={t('register.finPlaceholder') + ' ' + t('common.optional', '(Optional)')} className="w-full border-2 border-gray-50 bg-gray-50/50 p-3 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all" value={fin} onChange={handleFINChange} />
                        <input type="password" placeholder={t('register.passwordPlaceholder')} className="w-full border-2 border-gray-50 bg-gray-50/50 p-3 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all" value={password} onChange={e=>setPassword(e.target.value)} maxLength={12} required/>
                    </div>
                    <button type="submit" className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 text-white p-4 rounded-xl font-bold hover:from-emerald-700 hover:to-emerald-600 shadow-lg shadow-emerald-200 transition-all active:scale-[0.98] mt-4">
                        {t('register.registerButton')}
                    </button>
                </form>
                <div className="mt-8 text-center pt-6 border-t border-gray-50">
                    <p className="text-sm text-gray-500 font-medium">
                        {t('register.haveAccount')} <Link to="/login" className="text-emerald-600 hover:text-emerald-700 font-bold ml-1">{t('register.signIn')}</Link>
                    </p>
                </div>
            </div>
            </div>
            <Footer />
        </div>
    );
}
