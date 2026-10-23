import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function AdminAuditPage() {
    const { t } = useTranslation();

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-xl text-ink font-semibold">{t('adminDashboard.audit.title')}</h3>
                <p className="text-sm text-muted mt-1">{t('adminDashboard.audit.subtitle')}</p>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
                <Link
                    to="/admin/audit/stats"
                    className="block p-5 bg-white border border-line rounded-lg hover:border-emerald-300 hover:bg-subtle transition-colors"
                >
                    <h3 className="text-base font-semibold text-ink">{t('adminDashboard.audit.statistics')}</h3>
                    <p className="text-sm text-muted mt-1">{t('adminDashboard.audit.statisticsDesc')}</p>
                </Link>
                <Link
                    to="/admin/audit/customers"
                    className="block p-5 bg-white border border-line rounded-lg hover:border-emerald-300 hover:bg-subtle transition-colors"
                >
                    <h3 className="text-base font-semibold text-ink">{t('adminDashboard.audit.customerActivity')}</h3>
                    <p className="text-sm text-muted mt-1">{t('adminDashboard.audit.customerActivityDesc')}</p>
                </Link>
                <Link
                    to="/admin/audit/providers"
                    className="block p-5 bg-white border border-line rounded-lg hover:border-emerald-300 hover:bg-subtle transition-colors"
                >
                    <h3 className="text-base font-semibold text-ink">{t('adminDashboard.audit.providerActivity')}</h3>
                    <p className="text-sm text-muted mt-1">{t('adminDashboard.audit.providerActivityDesc')}</p>
                </Link>
            </div>
        </div>
    );
}
