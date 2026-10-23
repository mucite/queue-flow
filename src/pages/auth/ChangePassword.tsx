import { useState } from 'react';
import { Field } from '../../components/ui/Field';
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
            localStorage.removeItem('must_change_password');
            window.dispatchEvent(new Event('auth-change'));
            navigate(getDefaultRoute(localStorage.getItem('role')), { replace: true });
        } catch (err) {
            setError(getErrorMessage(err, t('changePassword.failed', 'Could not change the password.')));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Layout>
            <div className="max-w-md mx-auto mt-10 bg-white border border-line rounded-lg p-6 sm:p-8">
                <h1 className="text-2xl sm:text-3xl text-ink mb-1">
                    {t('changePassword.title', 'Choose your password')}
                </h1>
                <p className="text-body mb-6">
                    {t('changePassword.subtitle', 'You signed in with a password someone else issued. Pick your own before you continue.')}
                </p>

                {error && (
                    <div className="mb-4 rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800" role="alert">
                        {error}
                    </div>
                )}

                <form onSubmit={submit} className="space-y-4">
                    {[
                        { label: t('changePassword.current', 'Password you were given'), value: currentPassword, set: setCurrentPassword, ac: 'current-password' },
                        { label: t('forgotPassword.newPassword', 'New password'), value: password, set: setPassword, ac: 'new-password' },
                        { label: t('register.confirmPasswordLabel', 'Confirm Password'), value: confirmPassword, set: setConfirmPassword, ac: 'new-password' },
                    ].map(f => (
                        <Field
                            key={f.label}
                            label={f.label}
                            type="password"
                            value={f.value}
                            onChange={e => f.set(e.target.value)}
                            minLength={4}
                            autoCapitalize="off"
                            autoCorrect="off"
                            autoComplete={f.ac}
                            required
                        />
                    ))}
                    <button
                        type="submit"
                        disabled={busy}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-3 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        {busy ? t('common.loading', 'Loading...') : t('changePassword.submit', 'Save password')}
                    </button>
                </form>
            </div>
        </Layout>
    );
}
