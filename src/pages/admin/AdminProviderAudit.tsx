import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../components/layout/Layout';
import AuditLog from '../../components/system/AuditLog';
import { useTranslation } from 'react-i18next';

const AdminProviderAudit = () => {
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
                    {t('providerAudit.backToDashboard')}
                </button>
                <div className="mb-6">
                    <h1 className="text-3xl font-bold mb-2">{t('providerAudit.title')}</h1>
                    <p className="text-gray-600">
                        {t('providerAudit.subtitle')}
                    </p>
                </div>

                <div className="mb-6 flex gap-4">
                    <button
                        onClick={() => setShowFilters(!showFilters)}
                        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                    >
                        {showFilters ? t('providerAudit.hideFilters') : t('providerAudit.showFilters')}
                    </button>
                </div>

                <AuditLog
                    endpoint="/audit/all"
                    showUser={true}
                    filters={{
                        userRole: 'PROVIDER'
                    }}
                />

                <div className="mt-8 grid md:grid-cols-2 gap-6">
                    <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                        <h3 className="font-semibold text-purple-900 mb-2">{t('providerAudit.keyActivities')}</h3>
                        <ul className="text-sm text-purple-800 space-y-1">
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

                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                        <h3 className="font-semibold text-red-900 mb-2">{t('providerAudit.compliance')}</h3>
                        <ul className="text-sm text-red-800 space-y-1">
                            <li>• {t('providerAudit.compliancePoints.deletions')}</li>
                            <li>• {t('providerAudit.compliancePoints.staff')}</li>
                            <li>• {t('providerAudit.compliancePoints.patterns')}</li>
                            <li>• {t('providerAudit.compliancePoints.failed')}</li>
                            <li>• {t('providerAudit.compliancePoints.policies')}</li>
                            <li>• {t('providerAudit.compliancePoints.subscriptions')}</li>
                        </ul>
                    </div>
                </div>

                <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h3 className="font-semibold text-blue-900 mb-2">{t('providerAudit.about')}</h3>
                    <ul className="text-sm text-blue-800 space-y-1">
                        <li>• {t('providerAudit.aboutPoints.logging')}</li>
                        <li>• {t('providerAudit.aboutPoints.states')}</li>
                        <li>• {t('providerAudit.aboutPoints.staffInfo')}</li>
                        <li>• {t('providerAudit.aboutPoints.compliance')}</li>
                        <li>• {t('providerAudit.aboutPoints.monitoring')}</li>
                        <li>• {t('providerAudit.aboutPoints.export')}</li>
                    </ul>
                </div>

                <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <h3 className="font-semibold text-yellow-900 mb-2">{t('providerAudit.security')}</h3>
                    <ul className="text-sm text-yellow-800 space-y-1">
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