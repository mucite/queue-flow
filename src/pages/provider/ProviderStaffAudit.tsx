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
                    className="inline-flex items-center gap-2 text-brand hover:text-brand-dark font-medium mb-4 transition-colors"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    {t('staffAudit.backToDashboard')}
                </button>
                <div className="mb-6">
                    <h1 className="text-2xl sm:text-3xl font-semibold text-ink">{t('staffAudit.title')}</h1>
                    <p className="mt-1 text-body">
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

                <div className="mt-8 bg-subtle border border-line rounded-lg p-4">
                    <h3 className="text-base font-semibold text-ink mb-2">{t('staffAudit.about')}</h3>
                    <ul className="text-sm text-body space-y-1">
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