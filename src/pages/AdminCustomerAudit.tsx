import { useState } from 'react';
import Layout from '../components/Layout';
import AuditLog from '../components/AuditLog';
import { useTranslation } from 'react-i18next';

const AdminCustomerAudit = () => {
    const { t } = useTranslation();
    const [showFilters, setShowFilters] = useState(true);

    return (
        <Layout role="admin">
            <div className="max-w-7xl mx-auto">
                <div className="mb-6">
                    <h1 className="text-3xl font-bold mb-2">Customer Activity Audit</h1>
                    <p className="text-gray-600">
                        Monitor all customer activities across the platform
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
                        userRole: 'CUSTOMER'
                    }}
                />

                <div className="mt-8 grid md:grid-cols-2 gap-6">
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                        <h3 className="font-semibold text-green-900 mb-2">Key Customer Activities</h3>
                        <ul className="text-sm text-green-800 space-y-1">
                            <li>• <strong>REGISTER</strong> - New customer registrations</li>
                            <li>• <strong>LOGIN/LOGOUT</strong> - Authentication activities</li>
                            <li>• <strong>APPOINTMENT_CREATE</strong> - Appointment bookings</li>
                            <li>• <strong>APPOINTMENT_CANCEL</strong> - Appointment cancellations</li>
                            <li>• <strong>WALLET_TOPUP</strong> - Wallet recharge requests</li>
                        </ul>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                        <h3 className="font-semibold text-amber-900 mb-2">Monitoring Tips</h3>
                        <ul className="text-sm text-amber-800 space-y-1">
                            <li>• Look for unusual patterns in login times or locations</li>
                            <li>• Monitor frequent appointment cancellations</li>
                            <li>• Track failed actions for potential issues</li>
                            <li>• Use IP addresses to identify suspicious activities</li>
                            <li>• Check details for specific transaction information</li>
                        </ul>
                    </div>
                </div>

                <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h3 className="font-semibold text-blue-900 mb-2">About Customer Audit</h3>
                    <ul className="text-sm text-blue-800 space-y-1">
                        <li>• All customer activities are logged with complete context</li>
                        <li>• Each entry includes timestamp, IP address, and user agent</li>
                        <li>• Failed actions are logged with error messages for troubleshooting</li>
                        <li>• Use filters to narrow down to specific activities or time periods</li>
                        <li>• Click "View" in the Details column to see complete information</li>
                    </ul>
                </div>
            </div>
        </Layout>
    );
};

export default AdminCustomerAudit;