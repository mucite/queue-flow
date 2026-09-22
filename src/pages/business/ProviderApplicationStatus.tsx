import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { formatEthiopianDateOnly } from '../../utils/ethiopian';

interface ApplicationService {
    id: string;
    name?: string;
    subCity?: string;
    woreda?: string;
    status?: string;
    submittedAt: string;
    decidedAt?: string;
}

export interface ProviderApplicationState {
    kind: 'PENDING' | 'DECLINED';
    reason?: string;
    services: ApplicationService[];
}

/**
 * Where a provider lands when their application is not through yet.
 *
 * Until now the only answer they got was a red line on the login form, so the
 * next step after "pending" or "declined" was a phone call to support. This
 * shows what was submitted, when, and what happens next — and for a decline,
 * the reason the admin gave, which the login error mentioned but nothing else
 * ever showed.
 *
 * Reached by a redirect from the login page, which carries the payload in route
 * state. A direct visit has nothing to show and goes back to login.
 */
export default function ProviderApplicationStatus() {
    const { t, i18n } = useTranslation();
    const lang = (i18n.language === 'am' ? 'am' : 'en') as 'am' | 'en';
    const navigate = useNavigate();
    const location = useLocation();
    const state = location.state as ProviderApplicationState | null;

    useEffect(() => {
        if (!state?.kind) navigate('/business/login', { replace: true });
    }, [state, navigate]);

    if (!state?.kind) return null;

    const declined = state.kind === 'DECLINED';
    const formatDate = (iso?: string) => {
        if (!iso) return ', ';
        try {
            return formatEthiopianDateOnly(iso, lang);
        } catch {
            return new Date(iso).toLocaleDateString();
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <div className="flex-1 flex items-start justify-center p-4 pt-24 pb-12">
                <div className="max-w-xl w-full bg-white p-8 rounded-2xl shadow-sm border border-gray-200">
                    <div className="text-center mb-6">
                        <div className="flex justify-center mb-4">
                            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center shadow-sm ${
                                declined
                                    ? 'bg-gradient-to-br from-red-600 to-red-500'
                                    : 'bg-gradient-to-br from-amber-500 to-amber-400'
                            }`}>
                                {declined
                                    ? <XCircle className="w-9 h-9 text-white" strokeWidth={2.5} />
                                    : <Clock className="w-9 h-9 text-white" strokeWidth={2.5} />}
                            </div>
                        </div>
                        <h1 className="text-2xl font-extrabold text-gray-900">
                            {declined
                                ? t('providerStatus.declinedTitle', 'Application declined')
                                : t('providerStatus.pendingTitle', 'Application under review')}
                        </h1>
                        <p className="text-gray-500 mt-2">
                            {declined
                                ? t('providerStatus.declinedSubtitle', 'Your registration was not approved. You can fix the details below and submit again.')
                                : t('providerStatus.pendingSubtitle', 'An admin is reviewing your registration. You cannot sign in until it is approved.')}
                        </p>
                    </div>

                    {declined && state.reason && (
                        <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6">
                            <p className="text-sm font-semibold text-red-900 mb-1">
                                {t('providerStatus.reasonLabel', 'Reason given')}
                            </p>
                            <p className="text-sm text-red-800 whitespace-pre-line">{state.reason}</p>
                        </div>
                    )}

                    {state.services.length > 0 && (
                        <div className="mb-6">
                            <h2 className="text-sm font-semibold text-gray-700 mb-2">
                                {t('providerStatus.submittedServices', 'What you submitted')}
                            </h2>
                            <ul className="divide-y divide-gray-100 border border-gray-100 rounded-xl">
                                {state.services.map(service => (
                                    <li key={service.id} className="p-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <p className="font-medium text-gray-900">{service.name || ', '}</p>
                                                <p className="text-sm text-gray-500">
                                                    {[service.subCity, service.woreda].filter(Boolean).join(', ') || ', '}
                                                </p>
                                            </div>
                                            <span className={`shrink-0 inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${
                                                service.status === 'ACTIVE'
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                    : service.status === 'DECLINED'
                                                        ? 'bg-red-50 text-red-700 border-red-200'
                                                        : 'bg-amber-50 text-amber-700 border-amber-200'
                                            }`}>
                                                {service.status === 'ACTIVE'
                                                    ? t('providerStatus.statusActive', 'Approved')
                                                    : service.status === 'DECLINED'
                                                        ? t('providerStatus.statusDeclined', 'Declined')
                                                        : t('providerStatus.statusPending', 'Pending')}
                                            </span>
                                        </div>
                                        <p className="text-xs text-gray-400 mt-2">
                                            {t('providerStatus.submittedOn', 'Submitted')}: {formatDate(service.submittedAt)}
                                            {service.decidedAt && (
                                                <> · {t('providerStatus.decidedOn', 'Reviewed')}: {formatDate(service.decidedAt)}</>
                                            )}
                                        </p>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {!declined && (
                        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-6">
                            <h2 className="text-sm font-semibold text-gray-700 mb-3">
                                {t('providerStatus.nextTitle', 'What happens next')}
                            </h2>
                            <ol className="space-y-2">
                                {[
                                    t('providerStatus.next1', 'We notify you on Telegram or by SMS as soon as an admin decides.'),
                                    t('providerStatus.next2', 'Once approved, sign in here and pay for the plan you picked.'),
                                    t('providerStatus.next3', 'After payment your service goes live for customers.')
                                ].map((step, index) => (
                                    <li key={index} className="flex gap-2 text-sm text-gray-600">
                                        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
                                        <span>{step}</span>
                                    </li>
                                ))}
                            </ol>
                        </div>
                    )}

                    <div className="flex flex-wrap gap-3">
                        {declined && (
                            <Link
                                to="/provider/register"
                                className="px-5 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition font-semibold"
                            >
                                {t('providerStatus.resubmit', 'Submit again')}
                            </Link>
                        )}
                        <Link
                            to="/business/login"
                            className="px-5 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition font-semibold"
                        >
                            {t('providerStatus.backToLogin', 'Back to login')}
                        </Link>
                    </div>

                    <p className="text-xs text-gray-400 mt-6">
                        {t('providerStatus.support', 'Questions about your application: info@easymaz.com')}
                    </p>
                </div>
            </div>
            <Footer />
        </div>
    );
}
