import { useTranslation } from 'react-i18next';
import AuditLog from '../../../components/system/AuditLog';

/** One log of what matters: sign-ins, passwords, staff accounts, payments and plans, cancellations. */
export default function AdminAuditPage() {
    const { t } = useTranslation();

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-xl text-ink font-semibold">{t('adminDashboard.audit.title')}</h3>
                <p className="text-sm text-muted mt-1">{t('adminDashboard.audit.subtitleShort', 'Sign-ins, password changes, staff accounts, payments and cancellations.')}</p>
            </div>
            <AuditLog endpoint="/audit/all" />
        </div>
    );
}
