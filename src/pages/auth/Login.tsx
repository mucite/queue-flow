import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Info, Zap, ArrowRight } from 'lucide-react';
import axiosInstance from '../../api/axios';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { formatPhoneInput, isValidEthiopianPhone } from '../../utils/phoneValidation';

export default function Login() {
    const { t } = useTranslation();
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [errorKey, setErrorKey] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const navigate = useNavigate();

    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPhone(formatPhoneInput(e.target.value));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (isSubmitting) return;

        if (!isValidEthiopianPhone(phone)) {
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
            const res = await axiosInstance.post('/auth/login', { phone, password, role: 'CUSTOMER' });

            // Backend determines the role
            const userRole = res.data.role || res.data.user?.role;

            // Customer login only - redirect non-customers to admin login
            if (userRole !== 'CUSTOMER') {
                setError(t('login.useAdminLogin', 'Please use the Admin/Staff login page'));
                setIsSubmitting(false);
                setTimeout(() => navigate('/admin/login'), 2000);
                return;
            }

            localStorage.setItem('role', userRole);
            window.dispatchEvent(new Event('auth-change'));
            navigate('/book');
        } catch (err: any) {
            const status = err.response?.status;
            const backendMessage = err.response?.data?.message || '';

            // Store error key for reactive translation
            let translationKey: string | null = null;

            if (status === 429) {
                setError(backendMessage || 'Too many login attempts. Please try again later.');
                setErrorKey(null);
            } else if (status === 400 || status === 403) {
                // Check for specific error messages and store translation key
                if (backendMessage.includes('Providers must use the business login')) {
                    translationKey = 'adminLogin.wrongAccountType';
                } else if (backendMessage.includes('pending admin approval')) {
                    translationKey = 'adminLogin.providerPendingApproval';
                } else if (backendMessage.includes('Use business login')) {
                    translationKey = 'adminLogin.wrongAccountType';
                } else {
                    setError(backendMessage);
                    setErrorKey(null);
                }

                if (translationKey) {
                    setErrorKey(translationKey);
                    setError(''); // Clear direct error
                }
            } else {
                setError(backendMessage || t('login.invalidCredentials'));
                setErrorKey(null);
            }

            setIsSubmitting(false);
        }
    };

    // Traditional login - Backup for FIN-verified customers + Business users
    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-md w-full bg-white p-10 rounded-2xl shadow-sm border border-gray-200">
                <div className="text-center mb-8">
                    <h2 className="text-3xl font-extrabold text-gray-900">{t('login.title', 'Customer Sign In')}</h2>
                    <p className="text-gray-500 mt-2">{t('login.subtitle', 'Enter your credentials to continue')}</p>
                </div>

                {(error || errorKey) && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-6 text-sm font-medium">
                        {errorKey ? t(errorKey) : error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('login.phoneLabel')}</label>
                        <input
                            type="text"
                            placeholder={t('login.phonePlaceholder')}
                            className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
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
                            className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            maxLength={12}
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`w-full p-4 rounded-xl font-bold shadow-sm transition-all ${
                            isSubmitting
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 hover:shadow-md active:scale-[0.98]'
                        }`}
                    >
                        {isSubmitting ? t('common.loading') || 'Loading...' : t('login.signInButton', 'Sign In')}
                    </button>
                </form>

                <div className="mt-8 space-y-4 text-center pt-6 border-t border-gray-100">
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                        <p className="text-sm text-emerald-900 font-bold mb-2 flex items-center justify-center gap-2">
                            <Info className="w-4 h-4" />
                            {t('login.customerNote', 'Customer Login - Backup Method')}
                        </p>
                        <p className="text-xs text-emerald-800 mb-3">
                            {t('login.customerBackup', 'Use this if FIN verification is unavailable. For new customers, please use FIN registration.')}
                        </p>
                        <button
                            type="button"
                            onClick={() => navigate('/fin-auth')}
                            className="text-sm bg-emerald-600 text-white px-4 py-2.5 rounded-lg hover:bg-emerald-700 font-semibold transition-colors inline-flex items-center gap-2"
                        >
                            <Zap className="w-4 h-4" />
                            {t('login.useFIN', 'Register/Login with FIN')}
                            <ArrowRight className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="text-sm text-gray-600 pt-4">
                        <p className="mb-2">{t('login.businessUser', 'Staff, Provider, or Admin?')}</p>
                        <Link to="/admin/login" className="text-emerald-600 hover:text-emerald-700 font-bold underline">
                            {t('login.useBusinessLogin', 'Use Business Login →')}
                        </Link>
                    </div>
                </div>
            </div>
            </div>
            <Footer />
        </div>
    );
}
