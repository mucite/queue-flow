import { useNavigate } from 'react-router-dom';
import Layout from '../../components/layout/Layout';
import AuditLog from '../../components/system/AuditLog';
import { useTranslation } from 'react-i18next';

const AdminCustomerAudit = () => {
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
                    {t('customerAudit.backToDashboard')}
                </button>
                <div className="mb-6">
                    <h1 className="text-2xl sm:text-3xl text-ink mb-1">{t('customerAudit.title')}</h1>
                    <p className="text-body">
                        {t('customerAudit.subtitle')}
                    </p>
                </div>

                <AuditLog
                    endpoint="/audit/all"
                    showUser={true}
                    filters={{
                        userRole: 'CUSTOMER'
                    }}
                />

                <div className="mt-8 grid md:grid-cols-2 gap-6">
                    <div className="bg-subtle border border-line rounded-lg p-4">
                        <h3 className="text-base font-semibold text-ink mb-2">{t('customerAudit.keyActivities')}</h3>
                        <ul className="text-sm text-body space-y-1">
                            <li>• {t('customerAudit.activities.register')}</li>
                            <li>• {t('customerAudit.activities.login')}</li>
                            <li>• {t('customerAudit.activities.phoneVerified')}</li>
                            <li>• {t('customerAudit.activities.appointmentCreate')}</li>
                            <li>• {t('customerAudit.activities.appointmentCancel')}</li>
                            <li>• {t('customerAudit.activities.appointmentMiss')}</li>
                        </ul>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                        <h3 className="text-base font-semibold text-amber-900 mb-2">{t('customerAudit.monitoringTips')}</h3>
                        <ul className="text-sm text-amber-900 space-y-1">
                            <li>• {t('customerAudit.tips.patterns')}</li>
                            <li>• {t('customerAudit.tips.cancellations')}</li>
                            <li>• {t('customerAudit.tips.failedActions')}</li>
                            <li>• {t('customerAudit.tips.ipAddresses')}</li>
                            <li>• {t('customerAudit.tips.details')}</li>
                        </ul>
                    </div>
                </div>

                <div className="mt-6 bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                    <h3 className="text-base font-semibold text-emerald-800 mb-2">{t('customerAudit.about')}</h3>
                    <ul className="text-sm text-emerald-800 space-y-1">
                        <li>• {t('customerAudit.aboutPoints.logging')}</li>
                        <li>• {t('customerAudit.aboutPoints.timestamp')}</li>
                        <li>• {t('customerAudit.aboutPoints.errors')}</li>
                        <li>• {t('customerAudit.aboutPoints.filters')}</li>
                        <li>• {t('customerAudit.aboutPoints.view')}</li>
                    </ul>
                </div>
            </div>
        </Layout>
    );
};

export default AdminCustomerAudit;