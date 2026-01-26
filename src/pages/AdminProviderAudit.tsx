import { useState } from 'react';
import Layout from '../components/Layout';
import AuditLog from '../components/AuditLog';
import { useTranslation } from 'react-i18next';

const AdminProviderAudit = () => {
    const { t } = useTranslation();
    const [showFilters, setShowFilters] = useState(true);

    return (
        <Layout role="admin">
            <div className="max-w-7xl mx-auto">
                <div className="mb-6">
                    <h1 className="text-3xl font-bold mb-2">Provider Activity Audit</h1>
                    <p className="text-gray-600">
                        Monitor all provider activities and service management actions
                    </p>
                </div>

                <div className="mb-6 flex gap-4">
                    <button
                        onClick={() => setShowFilters(!showFilters)}
                        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                    >
                        {showFilters ? 'Hide' : 'Show'} Filters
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
                        <h3 className="font-semibold text-purple-900 mb-2">Key Provider Activities</h3>
                        <ul className="text-sm text-purple-800 space-y-1">
                            <li>• <strong>PROVIDER_REGISTER</strong> - New provider registrations</li>
                            <li>• <strong>SERVICE_CREATE</strong> - New service additions</li>
                            <li>• <strong>SERVICE_UPDATE</strong> - Service modifications</li>
                            <li>• <strong>SERVICE_DELETE</strong> - Service removals</li>
                            <li>• <strong>STAFF_CREATE</strong> - Staff member additions</li>
                            <li>• <strong>STAFF_UPDATE</strong> - Staff information updates</li>
                            <li>• <strong>STAFF_DELETE</strong> - Staff member removals</li>
                            <li>• <strong>PAYOUT_REQUEST</strong> - Provider payout requests</li>
                        </ul>
                    </div>

                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                        <h3 className="font-semibold text-red-900 mb-2">Compliance Monitoring</h3>
                        <ul className="text-sm text-red-800 space-y-1">
                            <li>• Track service deletions and modifications</li>
                            <li>• Monitor staff management activities</li>
                            <li>• Identify patterns of frequent changes</li>
                            <li>• Review failed actions for potential issues</li>
                            <li>• Ensure providers follow platform policies</li>
                            <li>• Audit payout request patterns</li>
                        </ul>
                    </div>
                </div>

                <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h3 className="font-semibold text-blue-900 mb-2">About Provider Audit</h3>
                    <ul className="text-sm text-blue-800 space-y-1">
                        <li>• All provider actions are logged with complete details</li>
                        <li>• Service management activities include before/after states</li>
                        <li>• Staff management logs include phone numbers and service assignments</li>
                        <li>• Use this data to ensure compliance with platform policies</li>
                        <li>• Monitor for suspicious patterns or policy violations</li>
                        <li>• Export data for compliance reporting and auditing purposes</li>
                    </ul>
                </div>

                <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <h3 className="font-semibold text-yellow-900 mb-2">⚠️ Important Security Notes</h3>
                    <ul className="text-sm text-yellow-800 space-y-1">
                        <li>• Watch for multiple failed login attempts from different IPs</li>
                        <li>• Monitor rapid service creation/deletion patterns</li>
                        <li>• Review service deletions to ensure proper customer notification</li>
                        <li>• Track staff changes for potential unauthorized access</li>
                        <li>• Investigate unusual activity patterns or timing</li>
                    </ul>
                </div>
            </div>
        </Layout>
    );
};

export default AdminProviderAudit;