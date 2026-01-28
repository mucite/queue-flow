import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '../api/axios';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../components/LanguageSwitcher';

interface VerifiedData {
    fin: string;
    firstName: string;
    fatherName: string;
    grandfatherName: string;
    email: string;
    phone: string;
    profilePicture: string;
    gender?: string;
    birthdate?: string;
}

export default function FINSetPassword() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [verifiedData, setVerifiedData] = useState<VerifiedData | null>(null);
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        // Retrieve verified data from session storage
        const dataString = sessionStorage.getItem('fin_verified_data');

        if (!dataString) {
            // No verified data, redirect to FIN auth
            navigate('/fin-auth');
            return;
        }

        try {
            const data = JSON.parse(dataString);
            setVerifiedData(data);
        } catch (err) {
            console.error('Failed to parse verified data:', err);
            navigate('/fin-auth');
        }
    }, [navigate]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        // Validation
        if (password.length < 6) {
            setError('Password must be at least 6 characters long');
            return;
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        if (!verifiedData) {
            setError('Verification data not found. Please try again.');
            return;
        }

        setLoading(true);

        try {
            // Complete registration
            const response = await axiosInstance.post('/verifayda/register', {
                fin: verifiedData.fin,
                password,
                firstName: verifiedData.firstName,
                fatherName: verifiedData.fatherName,
                grandfatherName: verifiedData.grandfatherName,
                phone: verifiedData.phone,
                email: verifiedData.email || undefined,
                profilePicture: verifiedData.profilePicture || undefined
            });

            // Clear session storage
            sessionStorage.removeItem('fin_verified_data');

            // Store auth data
            const { token, user } = response.data;
            localStorage.setItem('token', token);
            localStorage.setItem('role', user.role);

            // Trigger auth change event
            window.dispatchEvent(new Event('auth-change'));

            // Redirect to dashboard
            navigate('/book');
        } catch (err: any) {
            console.error('Registration error:', err);
            setError(err.response?.data?.message || 'Registration failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    if (!verifiedData) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 flex items-center justify-center">
                <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 flex items-center justify-center p-4 relative">
            {/* Language Switcher */}
            <div className="absolute top-4 right-4 z-20">
                <LanguageSwitcher />
            </div>

            <div className="max-w-2xl w-full bg-white rounded-2xl shadow-xl p-8">
                <div className="text-center mb-6">
                    <div className="text-5xl mb-4">✅</div>
                    <h1 className="text-3xl font-bold text-gray-800 mb-2">
                        {t('finSetPassword.title', 'Identity Verified!')}
                    </h1>
                    <p className="text-gray-600 text-sm">
                        {t('finSetPassword.subtitle', 'One last step - set your password to complete registration')}
                    </p>
                </div>

                {/* Display verified information */}
                <div className="mb-6 bg-green-50 border border-green-200 rounded-xl p-4">
                    <h3 className="font-semibold text-green-800 mb-3 flex items-center gap-2">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        {t('finSetPassword.verifiedInfo', 'Your Verified Information')}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                        {verifiedData.profilePicture && (
                            <div className="md:col-span-2 flex justify-center">
                                <img
                                    src={verifiedData.profilePicture}
                                    alt={t('finSetPassword.profileAlt', 'Profile')}
                                    className="w-24 h-24 rounded-full border-4 border-green-300 object-cover"
                                />
                            </div>
                        )}
                        <div>
                            <span className="text-gray-600">{t('finSetPassword.finLabel', 'FIN')}:</span>
                            <span className="ml-2 font-medium text-gray-800">{verifiedData.fin}</span>
                        </div>
                        <div>
                            <span className="text-gray-600">{t('finSetPassword.nameLabel', 'Name')}:</span>
                            <span className="ml-2 font-medium text-gray-800">
                                {verifiedData.firstName} {verifiedData.fatherName} {verifiedData.grandfatherName}
                            </span>
                        </div>
                        <div>
                            <span className="text-gray-600">{t('finSetPassword.phoneLabel', 'Phone')}:</span>
                            <span className="ml-2 font-medium text-gray-800">{verifiedData.phone}</span>
                        </div>
                        {verifiedData.email && (
                            <div>
                                <span className="text-gray-600">{t('finSetPassword.emailLabel', 'Email')}:</span>
                                <span className="ml-2 font-medium text-gray-800">{verifiedData.email}</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Password form */}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                            {t('finSetPassword.passwordLabel', 'Password')}
                        </label>
                        <div className="relative">
                            <input
                                type={showPassword ? 'text' : 'password'}
                                id="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder={t('finSetPassword.passwordPlaceholder', 'Enter your password')}
                                required
                                minLength={6}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                            >
                                {showPassword ? (
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                                    </svg>
                                ) : (
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                )}
                            </button>
                        </div>
                        <p className="mt-1 text-xs text-gray-500">{t('finSetPassword.passwordHint', 'Minimum 6 characters')}</p>
                    </div>

                    <div>
                        <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-1">
                            {t('finSetPassword.confirmPasswordLabel', 'Confirm Password')}
                        </label>
                        <input
                            type={showPassword ? 'text' : 'password'}
                            id="confirmPassword"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder={t('finSetPassword.confirmPasswordPlaceholder', 'Confirm your password')}
                            required
                            minLength={6}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                    </div>

                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 transition shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {loading ? (
                            <span className="flex items-center justify-center gap-2">
                                <div className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-solid border-white border-r-transparent"></div>
                                {t('finSetPassword.creating', 'Creating account...')}
                            </span>
                        ) : (
                            t('finSetPassword.button', 'Complete Registration')
                        )}
                    </button>
                </form>

                <div className="mt-6 text-center text-xs text-gray-500">
                    <p>
                        {t('finSetPassword.secureNote', 'Your information is securely verified by VeriFayda eSignet.')}
                    </p>
                </div>
            </div>
        </div>
    );
}
