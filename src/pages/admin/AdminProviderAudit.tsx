import { useNavigate } from 'react-router-dom';
import Layout from '../../components/layout/Layout';
import AuditLog from '../../components/system/AuditLog';
import { useTranslation } from 'react-i18next';

const AdminProviderAudit = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    return (
        <Layout>
            <div className="max-w-7xl mx-auto">
                <button
                    onClick={() => navigate('/admin')}
                    className="inline-flex items-center gap-2 text-brand hover:text-brand-dark font-medium mb-4 transition-colors"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    {t('providerAudit.backToDashboard')}
                </button>
                <div className="mb-6">
                    <h1 className="text-2xl sm:text-3xl text-ink mb-1">{t('providerAudit.title')}</h1>
                    <p className="text-body">
                        {t('providerAudit.subtitle')}
                    </p>
                </div>

                <AuditLog
                    endpoint="/audit/all"
                    showUser={true}
                    filters={{
                        userRole: 'PROVIDER'
                    }}
                />

                <div className="mt-8 grid md:grid-cols-2 gap-6">
                    <div className="bg-subtle border border-line rounded-lg p-4">
                        <h3 className="text-base font-semibold text-ink mb-2">{t('providerAudit.keyActivities')}</h3>
                        <ul className="text-sm text-body space-y-1">
                            <li>• {t('providerAudit.activities.register')}</li>
                            <li>• {t('providerAudit.activities.serviceCreate')}</li>
                            <li>• {t('providerAudit.activities.serviceUpdate')}</li>
                            <li>• {t('providerAudit.activities.serviceDelete')}</li>
                            <li>• {t('providerAudit.activities.staffCreate')}</li>
                            <li>• {t('providerAudit.activities.staffUpdate')}</li>
                            <li>• {t('providerAudit.activities.staffDelete')}</li>
                            <li>• {t('providerAudit.activities.staffAssistedBooking')}</li>
                            <li>• {t('providerAudit.activities.noShowPolicy')}</li>
                            <li>• {t('providerAudit.activities.noShowForgive')}</li>
                            <li>• {t('providerAudit.activities.customerBlock')}</li>
                            <li>• {t('providerAudit.activities.subscription')}</li>
                        </ul>
                    </div>

                    <div className="bg-white border border-line rounded-lg p-4">
                        <h3 className="text-base font-semibold text-ink mb-2">{t('providerAudit.compliance')}</h3>
                        <ul className="text-sm text-body space-y-1">
                            <li>• {t('providerAudit.compliancePoints.deletions')}</li>
                            <li>• {t('providerAudit.compliancePoints.staff')}</li>
                            <li>• {t('providerAudit.compliancePoints.patterns')}</li>
                            <li>• {t('providerAudit.compliancePoints.failed')}</li>
                            <li>• {t('providerAudit.compliancePoints.policies')}</li>
                            <li>• {t('providerAudit.compliancePoints.subscriptions')}</li>
                        </ul>
                    </div>
                </div>

                <div className="mt-6 bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                    <h3 className="text-base font-semibold text-emerald-800 mb-2">{t('providerAudit.about')}</h3>
                    <ul className="text-sm text-emerald-800 space-y-1">
                        <li>• {t('providerAudit.aboutPoints.logging')}</li>
                        <li>• {t('providerAudit.aboutPoints.states')}</li>
                        <li>• {t('providerAudit.aboutPoints.staffInfo')}</li>
                        <li>• {t('providerAudit.aboutPoints.compliance')}</li>
                        <li>• {t('providerAudit.aboutPoints.monitoring')}</li>
                        <li>• {t('providerAudit.aboutPoints.export')}</li>
                    </ul>
                </div>

                <div className="mt-6 bg-amber-50 border border-amber-200 rounded-lg p-4">
                    <h3 className="text-base font-semibold text-amber-900 mb-2">{t('providerAudit.security')}</h3>
                    <ul className="text-sm text-amber-900 space-y-1">
                        <li>• {t('providerAudit.securityPoints.loginAttempts')}</li>
                        <li>• {t('providerAudit.securityPoints.rapidChanges')}</li>
                        <li>• {t('providerAudit.securityPoints.deletions')}</li>
                        <li>• {t('providerAudit.securityPoints.staffChanges')}</li>
                        <li>• {t('providerAudit.securityPoints.patterns')}</li>
                    </ul>
                </div>
            </div>
        </Layout>
    );
};

export default AdminProviderAudit;