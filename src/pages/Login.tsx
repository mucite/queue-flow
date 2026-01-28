import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../api/axios';
import Layout from '../components/Layout';

export default function Login() {
    const { t } = useTranslation();
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('STAFF'); // Default to staff (business users)
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const navigate = useNavigate();

    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const digits = e.target.value.replace(/\D/g, '');
        let formatted = digits;

        if (digits.length > 0 && digits[0] !== '0') {
            formatted = '';
        } else if (digits.length > 1 && !['7', '9'].includes(digits[1])) {
            formatted = digits[0];
        } else {
            formatted = digits.slice(0, 10);
        }

        setPhone(formatted);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (isSubmitting) return;

        const phoneRegex = /^(09|07)\d{8}$/;
        if (!phoneRegex.test(phone)) {
            setError(t('login.phoneError'));
            return;
        }

        if (password.length < 6 || password.length > 12) {
            setError(t('login.passwordError'));
            return;
        }

        setIsSubmitting(true);
        setError('');

        try {
            const res = await axiosInstance.post('/auth/login', { phone, password, role });
            localStorage.setItem('role', res.data.role || role);
            window.dispatchEvent(new Event('auth-change'));
            const nextRole = res.data.role || role;
            if (nextRole === 'ADMIN') {
                navigate('/admin');
            } else if (nextRole === 'STAFF') {
                navigate('/staff');
            } else if (nextRole === 'PROVIDER') {
                navigate('/provider');
            } else {
                navigate('/book');
            }
        } catch (err: any) {
            const status = err.response?.status;
            let message = err.response?.data?.message || t('login.invalidCredentials');

            if (status === 429) {
                message = err.response?.data?.message || 'Too many login attempts. Please try again later.';
            }

            setError(message);
            setIsSubmitting(false);
        }
    };

    // Traditional login - Backup for FIN-verified customers + Business users
    return (
        <Layout>
            <div className="max-w-md mx-auto bg-white p-10 rounded-2xl shadow-xl border border-gray-100 mt-16">
                <div className="text-center mb-8">
                    <h2 className="text-3xl font-extrabold text-gray-900">{t('login.title', 'Sign In')}</h2>
                    <p className="text-gray-500 mt-2">{t('login.subtitle', 'Enter your credentials to continue')}</p>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-6 text-sm font-medium">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('login.roleLabel')}</label>
                        <div className="relative">
                            <select
                                className="w-full appearance-none rounded-xl border-2 border-gray-50 bg-gray-50/50 px-4 py-3 pr-10 text-sm font-semibold text-gray-800 focus:border-blue-500 focus:bg-white outline-none transition-all"
                                value={role}
                                onChange={e => setRole(e.target.value)}
                                required
                            >
                                <option value="CUSTOMER">{t('login.roleCustomer', 'Customer')}</option>
                                <option value="STAFF">{t('login.roleStaff', 'Staff')}</option>
                                <option value="PROVIDER">{t('login.roleProvider', 'Service Provider')}</option>
                                <option value="ADMIN">{t('login.roleAdmin', 'Administrator')}</option>
                            </select>
                            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11l3.71-3.77a.75.75 0 1 1 1.08 1.04l-4.24 4.3a.75.75 0 0 1-1.08 0l-4.24-4.3a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
                                </svg>
                            </span>
                        </div>
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('login.phoneLabel')}</label>
                        <input
                            type="text"
                            placeholder={t('login.phonePlaceholder')}
                            className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-blue-500 focus:bg-white outline-none transition-all"
                            value={phone}
                            onChange={handlePhoneChange}
                            maxLength={10}
                            required
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('login.passwordLabel')}</label>
                        <input
                            type="password"
                            placeholder={t('login.passwordPlaceholder')}
                            className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-blue-500 focus:bg-white outline-none transition-all"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            maxLength={12}
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`w-full p-4 rounded-xl font-bold shadow-lg transition-all ${
                            isSubmitting
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200 active:scale-[0.98]'
                        }`}
                    >
                        {isSubmitting ? t('common.loading') || 'Loading...' : t('login.signInButton', 'Sign In')}
                    </button>
                </form>

                <div className="mt-8 space-y-4 text-center pt-6 border-t border-gray-100">
                    {role === 'CUSTOMER' && (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <p className="text-sm text-blue-900 font-bold mb-2">
                                ℹ️ {t('login.customerNote', 'Customer Login - Backup Method')}
                            </p>
                            <p className="text-xs text-blue-800 mb-3">
                                {t('login.customerBackup', 'Use this if FIN verification is unavailable. For new customers, please use FIN registration.')}
                            </p>
                            <button
                                onClick={() => navigate('/fin-auth')}
                                className="text-sm bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 font-semibold transition"
                            >
                                ⚡ {t('login.useFIN', 'Register/Login with FIN')} →
                            </button>
                        </div>
                    )}

                    {role === 'PROVIDER' && (
                        <p className="text-sm text-gray-500 font-medium">
                            {t('login.providerPrompt', 'New provider?')} <Link to="/provider/register" className="text-blue-600 hover:text-blue-700 font-bold ml-1">{t('login.providerRegister', 'Register here')}</Link>
                        </p>
                    )}
                </div>
            </div>
        </Layout>
    );
}
