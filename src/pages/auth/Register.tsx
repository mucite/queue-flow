import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sparkles, Eye, EyeOff } from 'lucide-react';
import axiosInstance from '../../api/axios';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { formatPhoneInput, isValidEthiopianPhone } from '../../utils/phoneValidation';

export default function Register() {
    const { t } = useTranslation();
    const [firstName, setFirstName] = useState('');
    const [fatherName, setFatherName] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const navigate = useNavigate();

    const handleNameChange = (setter: (val: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        const filtered = value.replace(/[^A-Za-z\s]/g, '').slice(0, 50);
        setter(filtered.toUpperCase());
    };

    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPhone(formatPhoneInput(e.target.value));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (isSubmitting) return;

        // Validation
        const nameRegex = /^[A-Za-z\s]+$/;
        if (!nameRegex.test(firstName.trim()) || firstName.length < 2 || firstName.length > 50) {
            setError(t('register.firstNameError'));
            return;
        }
        if (!nameRegex.test(fatherName.trim()) || fatherName.length < 2 || fatherName.length > 50) {
            setError(t('register.fatherNameError'));
            return;
        }

        if (!isValidEthiopianPhone(phone)) {
            setError(t('register.phoneError'));
            return;
        }

        if (password.length < 6 || password.length > 12) {
            setError(t('register.passwordError') || 'Password must be 6-12 characters');
            return;
        }

        setIsSubmitting(true);
        setError('');

        try {
            const res = await axiosInstance.post('/auth/register', {
                phone,
                firstName,
                fatherName,
                password
            });

            if (res.status === 201 || res.status === 200) {
                // Auto-login: try to log them in immediately
                try {
                    await axiosInstance.post('/auth/login', {
                        phone,
                        password,
                        role: 'CUSTOMER'
                    });

                    // Store role and redirect to booking
                    localStorage.setItem('role', 'CUSTOMER');
                    window.dispatchEvent(new Event('auth-change'));
                    navigate('/book');
                } catch (loginErr) {
                    // If auto-login fails, redirect to login page
                    navigate('/login');
                }
            }
        } catch (err: any) {
            const message = err.response?.data?.message || t('register.registrationFailed');
            setError(message);
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-md w-full bg-white p-10 rounded-2xl shadow-lg border border-gray-100">
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-emerald-100 rounded-2xl mb-4">
                        <Sparkles className="w-8 h-8 text-emerald-600" />
                    </div>
                    <h2 className="text-3xl font-extrabold text-gray-900">{t('register.title')}</h2>
                    <p className="text-gray-500 mt-2 text-sm">{t('register.subtitle', 'Create your account')}</p>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-6 text-sm font-medium" role="alert">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                            {t('register.firstNameLabel', 'First Name')}
                        </label>
                        <input
                            type="text"
                            placeholder={t('register.firstNamePlaceholder')}
                            className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                            value={firstName}
                            onChange={handleNameChange(setFirstName)}
                            maxLength={50}
                            required
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                            {t('register.fatherNameLabel', 'Father Name')}
                        </label>
                        <input
                            type="text"
                            placeholder={t('register.fatherNamePlaceholder')}
                            className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                            value={fatherName}
                            onChange={handleNameChange(setFatherName)}
                            maxLength={50}
                            required
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                            {t('register.phoneLabel', 'Phone Number')}
                        </label>
                        <input
                            type="text"
                            placeholder={t('register.phonePlaceholder')}
                            className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                            value={phone}
                            onChange={handlePhoneChange}
                            maxLength={10}
                            required
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                            {t('register.passwordLabel', 'Password')} <span className="text-gray-400 font-normal">(6-12 characters)</span>
                        </label>
                        <div className="relative">
                            <input
                                type={showPassword ? "text" : "password"}
                                placeholder={t('register.passwordPlaceholder')}
                                className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 pr-12 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                minLength={6}
                                maxLength={12}
                                pattern=".{6,12}"
                                title="Password must be between 6 and 12 characters"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                tabIndex={-1}
                            >
                                {showPassword ? (
                                    <EyeOff className="w-5 h-5" />
                                ) : (
                                    <Eye className="w-5 h-5" />
                                )}
                            </button>
                        </div>
                        {password.length > 0 && password.length < 6 && (
                            <p className="text-xs text-red-600 ml-1">
                                {t('register.passwordTooShort', 'Password must be at least 6 characters')}
                            </p>
                        )}
                    </div>

                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mt-4">
                        <p className="text-xs text-emerald-800">
                            📱 {t('register.phoneVerificationNote', 'You\'ll verify your phone with a one-time SMS code when you make your first booking.')}
                        </p>
                    </div>

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`w-full p-4 rounded-xl font-bold shadow-sm transition-all mt-6 ${
                            isSubmitting
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 hover:shadow-md active:scale-[0.98]'
                        }`}
                    >
                        {isSubmitting ? t('common.loading') || 'Creating account...' : t('register.registerButton')}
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
