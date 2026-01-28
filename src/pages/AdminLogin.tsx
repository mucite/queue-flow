import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Shield, Lock, AlertTriangle, ChevronDown, Check } from 'lucide-react';
import axiosInstance from '../api/axios';
import Header from '../components/Header';
import Footer from '../components/Footer';

export default function AdminLogin() {
    const { t } = useTranslation();
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('STAFF');
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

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
            setError(t('login.phoneError', 'Invalid phone number format'));
            return;
        }

        if (password.length < 6 || password.length > 12) {
            setError(t('login.passwordError', 'Password must be between 6 and 12 characters'));
            return;
        }

        setIsSubmitting(true);
        setError('');

        try {
            const res = await axiosInstance.post('/auth/business-login', {
                phone,
                password,
                role
            });

            // Check if 2FA is required
            if (res.data.requires2FA || res.data.requiresTOTP) {
                const userRole = res.data.role || role;

                // Store temporary token and user info
                sessionStorage.setItem('otp_temp_token', res.data.tempToken || res.data.token);
                sessionStorage.setItem('otp_phone', phone);
                sessionStorage.setItem('otp_role', userRole);

                // Check if this is first-time setup or regular login
                if (res.data.needs2FASetup || res.data.needsSetup) {
                    // First time - setup authenticator
                    sessionStorage.setItem('setup_2fa_token', res.data.tempToken || res.data.token);
                    sessionStorage.setItem('setup_2fa_phone', phone);
                    sessionStorage.setItem('setup_2fa_role', userRole);
                    navigate('/setup-authenticator');
                } else {
                    // Regular login - verify TOTP
                    navigate('/verify-totp');
                }
                return;
            }

            // Fallback: If backend doesn't require 2FA yet, proceed normally
            const userRole = res.data.role || res.data.user?.role;

            // Verify this is actually a privileged account
            if (userRole === 'CUSTOMER') {
                setError(t('adminLogin.notAuthorized', 'This account is not authorized for admin access'));
                setIsSubmitting(false);
                return;
            }

            localStorage.setItem('role', userRole);
            window.dispatchEvent(new Event('auth-change'));

            // Redirect based on role
            if (userRole === 'ADMIN') {
                navigate('/admin');
            } else if (userRole === 'STAFF') {
                navigate('/staff');
            } else if (userRole === 'PROVIDER') {
                navigate('/provider');
            }
        } catch (err: any) {
            const status = err.response?.status;
            let message = err.response?.data?.message || t('login.invalidCredentials');

            if (status === 429) {
                message = err.response?.data?.message || 'Too many login attempts. Please try again later.';
            } else if (status === 403) {
                message = t('adminLogin.accountLocked', 'Account locked. Contact administrator.');
            }

            setError(message);
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-md w-full bg-white p-10 rounded-2xl shadow-sm border border-gray-200">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="flex justify-center mb-4">
                        <div className="w-16 h-16 bg-gradient-to-br from-emerald-600 to-emerald-500 rounded-2xl flex items-center justify-center shadow-sm">
                            <Shield className="w-10 h-10 text-white" strokeWidth={2.5} />
                        </div>
                    </div>
                    <h2 className="text-3xl font-extrabold text-gray-900">
                        {t('adminLogin.title', 'Business Login')}
                    </h2>
                    <p className="text-gray-500 mt-2">
                        {t('adminLogin.subtitle', 'Staff, Provider, and Admin Access')}
                    </p>
                </div>

                {/* Security Notice */}
                <div className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                        <Lock className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-amber-900">
                            <p className="font-semibold mb-1">
                                {t('adminLogin.securityNotice', 'Enhanced Security')}
                            </p>
                            <p className="text-xs text-amber-800">
                                {t('adminLogin.securityMessage', 'You will receive a verification code via SMS after entering your credentials.')}
                            </p>
                        </div>
                    </div>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-6 text-sm font-medium flex items-start gap-2">
                        <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    {/* Role Selector */}
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                            {t('adminLogin.roleLabel', 'Account Type')}
                        </label>
                        <div className="relative" ref={dropdownRef}>
                            <button
                                type="button"
                                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                className="w-full rounded-xl border-2 border-gray-50 bg-gray-50/50 px-4 py-3 text-left text-sm font-semibold text-gray-800 focus:border-emerald-500 focus:bg-white outline-none transition-all flex items-center justify-between"
                            >
                                <span>
                                    {role === 'STAFF' && t('login.roleStaff', 'Staff')}
                                    {role === 'PROVIDER' && t('login.roleProvider', 'Service Provider')}
                                    {role === 'ADMIN' && t('login.roleAdmin', 'Administrator')}
                                </span>
                                <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
                            </button>

                            {isDropdownOpen && (
                                <div className="absolute z-10 mt-2 w-full rounded-xl bg-white border-2 border-gray-100 shadow-lg overflow-hidden">
                                    {[
                                        { value: 'STAFF', label: t('login.roleStaff', 'Staff') },
                                        { value: 'PROVIDER', label: t('login.roleProvider', 'Service Provider') },
                                        { value: 'ADMIN', label: t('login.roleAdmin', 'Administrator') }
                                    ].map((option) => (
                                        <button
                                            key={option.value}
                                            type="button"
                                            onClick={() => {
                                                setRole(option.value);
                                                setIsDropdownOpen(false);
                                            }}
                                            className={`w-full px-4 py-3 text-left text-sm font-semibold transition-colors flex items-center justify-between ${
                                                role === option.value
                                                    ? 'bg-emerald-50 text-emerald-700'
                                                    : 'text-gray-700 hover:bg-gray-50'
                                            }`}
                                        >
                                            <span>{option.label}</span>
                                            {role === option.value && (
                                                <Check className="w-5 h-5 text-emerald-600" strokeWidth={2.5} />
                                            )}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Phone */}
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                            {t('login.phoneLabel', 'Phone Number')}
                        </label>
                        <input
                            type="text"
                            placeholder={t('login.phonePlaceholder', '09XXXXXXXX')}
                            className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                            value={phone}
                            onChange={handlePhoneChange}
                            maxLength={10}
                            required
                        />
                    </div>

                    {/* Password */}
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">
                            {t('login.passwordLabel', 'Password')}
                        </label>
                        <input
                            type="password"
                            placeholder={t('login.passwordPlaceholder', '••••••••')}
                            className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            maxLength={12}
                            required
                        />
                    </div>

                    {/* Submit Button */}
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`w-full p-4 rounded-xl font-bold shadow-sm transition-all ${
                            isSubmitting
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-700 hover:to-emerald-600 hover:shadow-md active:scale-[0.98]'
                        }`}
                    >
                        {isSubmitting ? t('common.loading', 'Loading...') : t('adminLogin.signInButton', 'Continue to Verification')}
                    </button>
                </form>

                {/* Footer Links */}
                <div className="mt-8 space-y-4 text-center pt-6 border-t border-gray-100">
                    {role === 'PROVIDER' && (
                        <p className="text-sm text-gray-500 font-medium">
                            {t('login.providerPrompt', 'New provider?')}{' '}
                            <Link to="/provider/register" className="text-emerald-600 hover:text-emerald-700 font-bold ml-1">
                                {t('login.providerRegister', 'Register here')}
                            </Link>
                        </p>
                    )}

                    <div className="text-sm text-gray-600 pt-2">
                        <p className="mb-2">{t('adminLogin.customerUser', 'Looking to book a service?')}</p>
                        <Link to="/fin-auth" className="text-emerald-600 hover:text-emerald-700 font-bold underline">
                            {t('adminLogin.useCustomerLogin', 'Use Customer Login →')}
                        </Link>
                    </div>
                </div>
            </div>
            </div>
            <Footer />
        </div>
    );
}
