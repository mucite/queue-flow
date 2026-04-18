import { Link } from 'react-router-dom';

export default function AdminAuditPage() {
    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-2xl font-bold text-gray-900">Audit</h3>
                <p className="text-sm text-gray-500 mt-1">Platform activity log. Retained 90 days.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
                <Link
                    to="/admin/audit/stats"
                    className="block p-5 bg-white border border-gray-200 rounded-xl hover:border-blue-500 hover:shadow-sm transition"
                >
                    <h3 className="text-lg font-bold text-gray-900">Statistics</h3>
                    <p className="text-sm text-gray-500 mt-1">Event volume, failure rate, top actions.</p>
                </Link>
                <Link
                    to="/admin/audit/customers"
                    className="block p-5 bg-white border border-gray-200 rounded-xl hover:border-green-500 hover:shadow-sm transition"
                >
                    <h3 className="text-lg font-bold text-gray-900">Customer activity</h3>
                    <p className="text-sm text-gray-500 mt-1">Registrations, logins, bookings.</p>
                </Link>
                <Link
                    to="/admin/audit/providers"
                    className="block p-5 bg-white border border-gray-200 rounded-xl hover:border-purple-500 hover:shadow-sm transition"
                >
                    <h3 className="text-lg font-bold text-gray-900">Provider activity</h3>
                    <p className="text-sm text-gray-500 mt-1">Service and staff changes, subscriptions.</p>
                </Link>
            </div>
        </div>
    );
}
