import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '../../api/axios';
import { useTranslation } from 'react-i18next';
import { CheckCircle, Eye, EyeOff } from 'lucide-react';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';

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
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-emerald-600 border-r-transparent"></div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-2xl w-full bg-white rounded-2xl shadow-xl p-8">
                <div className="text-center mb-6">
                    <div className="flex justify-center mb-4">
                        <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center">
                            <CheckCircle className="w-12 h-12 text-emerald-600" />
                        </div>
                    </div>
                    <h1 className="text-3xl font-bold text-gray-800 mb-2">
                        {t('finSetPassword.title', 'Identity Verified!')}
                    </h1>
                    <p className="text-gray-600 text-sm">
                        {t('finSetPassword.subtitle', 'One last step - set your password to complete registration')}
                    </p>
                </div>

                {/* Display verified information */}
                <div className="mb-6 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                    <h3 className="font-semibold text-emerald-800 mb-3 flex items-center gap-2">
                        <CheckCircle className="w-5 h-5" />
                        {t('finSetPassword.verifiedInfo', 'Your Verified Information')}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                        {verifiedData.profilePicture && (
                            <div className="md:col-span-2 flex justify-center">
                                <img
                                    src={verifiedData.profilePicture}
                                    alt={t('finSetPassword.profileAlt', 'Profile')}
                                    className="w-24 h-24 rounded-full border-4 border-emerald-300 object-cover"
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
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                            >
                                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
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
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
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
                        className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 text-white px-6 py-4 rounded-xl font-semibold hover:from-emerald-700 hover:to-emerald-600 transition shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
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
            <Footer />
        </div>
    );
}
