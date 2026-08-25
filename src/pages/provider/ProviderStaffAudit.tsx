import { useNavigate } from 'react-router-dom';
import Layout from '../../components/layout/Layout';
import AuditLog from '../../components/system/AuditLog';
import SubscriptionGate from '../../components/provider/SubscriptionGate';
import { useTranslation } from 'react-i18next';

const ProviderStaffAudit = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    return (
        <Layout>
            <div className="max-w-7xl mx-auto">
                <button
                    onClick={() => navigate('/provider')}
                    className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 font-semibold mb-4 transition"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    {t('staffAudit.backToDashboard')}
                </button>
                <div className="mb-6">
                    <h1 className="text-3xl font-bold mb-2">{t('staffAudit.title')}</h1>
                    <p className="text-gray-600">
                        {t('staffAudit.subtitle')}
                    </p>
                </div>

                <AuditLog
                    endpoint="/audit/provider/services"
                    showUser={true}
                    filters={{
                        userRole: 'PROVIDER'
                    }}
                />

                <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h3 className="font-semibold text-blue-900 mb-2">{t('staffAudit.about')}</h3>
                    <ul className="text-sm text-blue-800 space-y-1">
                        <li>• {t('staffAudit.aboutPoints.tracking')}</li>
                        <li>• {t('staffAudit.aboutPoints.modifications')}</li>
                        <li>• {t('staffAudit.aboutPoints.details')}</li>
                        <li>• {t('staffAudit.aboutPoints.filters')}</li>
                        <li>• {t('staffAudit.aboutPoints.accountability')}</li>
                    </ul>
                </div>
            </div>
        </Layout>
    );
};

// Reachable by URL even though it is only linked from the dashboard, so it
// carries the same subscription gate rather than being a way around it.
export default function GatedProviderStaffAudit() {
    return (
        <SubscriptionGate>
            <ProviderStaffAudit />
        </SubscriptionGate>
    );
}