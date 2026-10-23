import { useTranslation } from 'react-i18next';
import AuditLog from '../../../components/system/AuditLog';
import AdminSecurityPage from './AdminSecurityPage';

/**
 * Everything worth looking back at, on one page: security events first (failed
 * sign-ins, lockouts), then the audit log of sign-ins, passwords, staff
 * accounts, payments and cancellations.
 */
export default function AdminAuditPage() {
    const { t } = useTranslation();

    return (
        <div className="space-y-8">
            <AdminSecurityPage />
            <div className="space-y-4">
                <div>
                    <h3 className="text-xl text-ink font-semibold">{t('adminDashboard.audit.title')}</h3>
                    <p className="text-sm text-muted mt-1">{t('adminDashboard.audit.subtitleShort', 'Sign-ins, password changes, staff accounts, payments and cancellations.')}</p>
                </div>
                <AuditLog endpoint="/audit/all" />
            </div>
        </div>
    );
}
