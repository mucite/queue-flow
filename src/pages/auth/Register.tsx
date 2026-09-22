import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import axiosInstance from '../../api/axios';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { Field } from '../../components/ui/Field';
import { formatPhoneInput } from '../../utils/phoneValidation';
import { validateRegistration } from '../../utils/validation';
import { Smartphone } from 'lucide-react';

export default function Register() {
    const { t } = useTranslation();
    const [firstName, setFirstName] = useState('');
    const [fatherName, setFatherName] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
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

        // Validate using shared schema (consistent with backend)
        const validationResult = validateRegistration({
            firstName,
            fatherName,
            phone,
            password,
        });

        if (validationResult) {
            // Show first validation error
            const firstError = Object.values(validationResult.errors)[0];
            setError(firstError || t('register.validationError'));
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
                    <Field
                        label={t('register.firstNameLabel', 'First Name')}
                        value={firstName}
                        onChange={handleNameChange(setFirstName)}
                        autoComplete="given-name"
                        maxLength={50}
                        required
                    />

                    <Field
                        label={t('register.fatherNameLabel', 'Father Name')}
                        value={fatherName}
                        onChange={handleNameChange(setFatherName)}
                        autoComplete="family-name"
                        maxLength={50}
                        required
                    />

                    <Field
                        label={t('register.phoneLabel', 'Phone Number')}
                        placeholder={t('register.phonePlaceholder')}
                        value={phone}
                        onChange={handlePhoneChange}
                        inputMode="tel"
                        autoComplete="tel-national"
                        maxLength={10}
                        required
                    />

                    {/* One password box, not two. The reason the confirm field was
                        here — a silent typo locking the account with nothing to
                        check it against — is answered better by the reveal toggle
                        the field now carries, and by the password reset that
                        exists either way. Two boxes only ever cost a third of the
                        sign-up's typing. */}
                    <Field
                        label={t('register.passwordLabel', 'Password')}
                        type="password"
                        placeholder={t('register.passwordPlaceholder')}
                        hint={t('register.passwordRequirements', 'Min 4 characters, any combination')}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        minLength={4}
                        autoCapitalize="off"
                        autoCorrect="off"
                        autoComplete="new-password"
                        required
                    />

                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mt-4">
                        <p className="text-xs text-emerald-800">
                            <Smartphone className="w-4 h-4 inline-block -mt-0.5 mr-1" aria-hidden="true" />
                            {t('register.phoneVerificationNote', 'You\'ll verify your phone with a one-time SMS code when you make your first booking.')}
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
