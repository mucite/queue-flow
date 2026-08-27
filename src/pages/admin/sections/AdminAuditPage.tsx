import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function AdminAuditPage() {
    const { t } = useTranslation();

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-2xl font-bold text-gray-900">{t('adminDashboard.audit.title')}</h3>
                <p className="text-sm text-gray-500 mt-1">{t('adminDashboard.audit.subtitle')}</p>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
                <Link
                    to="/admin/audit/stats"
                    className="block p-5 bg-white border border-gray-200 rounded-xl hover:border-blue-500 hover:shadow-sm transition"
                >
                    <h3 className="text-lg font-bold text-gray-900">{t('adminDashboard.audit.statistics')}</h3>
                    <p className="text-sm text-gray-500 mt-1">{t('adminDashboard.audit.statisticsDesc')}</p>
                </Link>
                <Link
                    to="/admin/audit/customers"
                    className="block p-5 bg-white border border-gray-200 rounded-xl hover:border-green-500 hover:shadow-sm transition"
                >
                    <h3 className="text-lg font-bold text-gray-900">{t('adminDashboard.audit.customerActivity')}</h3>
                    <p className="text-sm text-gray-500 mt-1">{t('adminDashboard.audit.customerActivityDesc')}</p>
                </Link>
                <Link
                    to="/admin/audit/providers"
                    className="block p-5 bg-white border border-gray-200 rounded-xl hover:border-purple-500 hover:shadow-sm transition"
                >
                    <h3 className="text-lg font-bold text-gray-900">{t('adminDashboard.audit.providerActivity')}</h3>
                    <p className="text-sm text-gray-500 mt-1">{t('adminDashboard.audit.providerActivityDesc')}</p>
                </Link>
            </div>
        </div>
    );
}
