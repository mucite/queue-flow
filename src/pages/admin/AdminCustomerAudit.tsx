import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../components/layout/Layout';
import AuditLog from '../../components/system/AuditLog';
import { useTranslation } from 'react-i18next';

const AdminCustomerAudit = () => {
    const { t } = useTranslation();
    const [showFilters, setShowFilters] = useState(true);
    const navigate = useNavigate();

    return (
        <Layout>
            <div className="max-w-7xl mx-auto">
                <button
                    onClick={() => navigate('/admin')}
                    className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 font-semibold mb-4 transition"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    {t('customerAudit.backToDashboard')}
                </button>
                <div className="mb-6">
                    <h1 className="text-3xl font-bold mb-2">{t('customerAudit.title')}</h1>
                    <p className="text-gray-600">
                        {t('customerAudit.subtitle')}
                    </p>
                </div>

                <div className="mb-6 flex gap-4">
                    <button
                        onClick={() => setShowFilters(!showFilters)}
                        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                    >
                        {showFilters ? t('customerAudit.hideFilters') : t('customerAudit.showFilters')}
                    </button>
                </div>

                <AuditLog
                    endpoint="/audit/all"
                    showUser={true}
                    filters={{
                        userRole: 'CUSTOMER'
                    }}
                />

                <div className="mt-8 grid md:grid-cols-2 gap-6">
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                        <h3 className="font-semibold text-green-900 mb-2">{t('customerAudit.keyActivities')}</h3>
                        <ul className="text-sm text-green-800 space-y-1">
                            <li>• {t('customerAudit.activities.register')}</li>
                            <li>• {t('customerAudit.activities.login')}</li>
                            <li>• {t('customerAudit.activities.phoneVerified')}</li>
                            <li>• {t('customerAudit.activities.appointmentCreate')}</li>
                            <li>• {t('customerAudit.activities.appointmentCancel')}</li>
                            <li>• {t('customerAudit.activities.appointmentMiss')}</li>
                        </ul>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                        <h3 className="font-semibold text-amber-900 mb-2">{t('customerAudit.monitoringTips')}</h3>
                        <ul className="text-sm text-amber-800 space-y-1">
                            <li>• {t('customerAudit.tips.patterns')}</li>
                            <li>• {t('customerAudit.tips.cancellations')}</li>
                            <li>• {t('customerAudit.tips.failedActions')}</li>
                            <li>• {t('customerAudit.tips.ipAddresses')}</li>
                            <li>• {t('customerAudit.tips.details')}</li>
                        </ul>
                    </div>
                </div>

                <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h3 className="font-semibold text-blue-900 mb-2">{t('customerAudit.about')}</h3>
                    <ul className="text-sm text-blue-800 space-y-1">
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