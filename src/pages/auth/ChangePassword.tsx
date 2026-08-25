import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';
import Layout from '../../components/layout/Layout';
import { getDefaultRoute } from '../../utils/auth';
import { getErrorMessage } from '../../utils/errorHandler';

/**
 * Replace a password that was issued rather than chosen.
 *
 * Staff accounts are created by their provider, who receives a generated
 * password to hand over. Until it is replaced the provider knows the staff
 * member's credentials, so this stands between them and the rest of the app on
 * first sign-in and after any reset.
 */
export default function ChangePassword() {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const [currentPassword, setCurrentPassword] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (password !== confirmPassword) {
            setError(t('register.passwordMismatch', 'Passwords do not match'));
            return;
        }
        setBusy(true);
        try {
            await axiosInstance.post('/auth/change-password', { currentPassword, password });
            navigate(getDefaultRoute(localStorage.getItem('role')), { replace: true });
        } catch (err) {
            setError(getErrorMessage(err, t('changePassword.failed', 'Could not change the password.')));
        } finally {
            setBusy(false);
        }
    };

    const inputClass = 'w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl focus:border-emerald-500 focus:bg-white outline-none transition-all';

    return (
        <Layout>
            <div className="max-w-md mx-auto mt-10 bg-white p-8 rounded-2xl shadow-xl border border-gray-100">
                <h1 className="text-2xl font-extrabold text-gray-900 mb-1">
                    {t('changePassword.title', 'Choose your password')}
                </h1>
                <p className="text-sm text-gray-600 mb-6">
                    {t('changePassword.subtitle', 'You signed in with a password someone else issued. Pick your own before you continue.')}
                </p>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm font-medium" role="alert">
                        {error}
                    </div>
                )}

                <form onSubmit={submit} className="space-y-4">
                    {[
                        { label: t('changePassword.current', 'Password you were given'), value: currentPassword, set: setCurrentPassword, ac: 'current-password' },
                        { label: t('forgotPassword.newPassword', 'New password'), value: password, set: setPassword, ac: 'new-password' },
                        { label: t('register.confirmPasswordLabel', 'Confirm Password'), value: confirmPassword, set: setConfirmPassword, ac: 'new-password' },
                    ].map(f => (
                        <div key={f.label} className="space-y-1">
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{f.label}</label>
                            <input
                                type="password"
                                className={inputClass}
                                value={f.value}
                                onChange={e => f.set(e.target.value)}
                                minLength={4}
                                autoCapitalize="off"
                                autoCorrect="off"
                                autoComplete={f.ac}
                                required
                            />
                        </div>
                    ))}
                    <button
                        type="submit"
                        disabled={busy}
                        className="w-full bg-emerald-600 text-white py-3.5 rounded-xl font-bold hover:bg-emerald-700 transition-all disabled:opacity-50"
                    >
                        {busy ? t('common.loading', 'Loading...') : t('changePassword.submit', 'Save password')}
                    </button>
                </form>
            </div>
        </Layout>
    );
}
