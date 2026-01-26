import Layout from '../components/Layout';
import AuditLog from '../components/AuditLog';
import { useTranslation } from 'react-i18next';

const ProviderStaffAudit = () => {
    const { t } = useTranslation();

    return (
        <Layout role="provider">
            <div className="max-w-7xl mx-auto">
                <div className="mb-6">
                    <h1 className="text-3xl font-bold mb-2">Staff Activity Audit</h1>
                    <p className="text-gray-600">
                        Monitor all activities performed by your staff members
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
                    <h3 className="font-semibold text-blue-900 mb-2">About Staff Audit</h3>
                    <ul className="text-sm text-blue-800 space-y-1">
                        <li>• Track when staff members are created, updated, or removed</li>
                        <li>• Monitor service modifications by your account</li>
                        <li>• View detailed information about each action including IP address and timestamp</li>
                        <li>• Use filters to find specific activities quickly</li>
                        <li>• All actions are logged for accountability and security</li>
                    </ul>
                </div>
            </div>
        </Layout>
    );
};

export default ProviderStaffAudit;