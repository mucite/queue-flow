import { Link } from 'react-router-dom';

export default function AdminAuditPage() {
    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-xl p-6">
                <h3 className="text-2xl font-bold mb-2 text-blue-900">Audit & Activity Monitoring</h3>
                <p className="text-gray-700">
                    Comprehensive activity tracking for customers and providers. Monitor all platform activities, view statistics, and identify patterns.
                </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
                <Link
                    to="/admin/audit/stats"
                    className="block p-6 border-2 border-blue-200 rounded-xl hover:border-blue-500 hover:bg-blue-50 transition-all group"
                >
                    <div className="flex items-center mb-3">
                        <div className="p-3 bg-blue-100 rounded-lg group-hover:bg-blue-200 transition">
                            <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                            </svg>
                        </div>
                    </div>
                    <h3 className="text-xl font-bold mb-2 text-gray-900 group-hover:text-blue-600 transition">
                        Audit Statistics
                    </h3>
                    <p className="text-sm text-gray-600 mb-3">
                        View real-time statistics, trends, and success rates across all activities
                    </p>
                    <ul className="text-xs text-gray-500 space-y-1">
                        <li>✓ Total events & success rate</li>
                        <li>✓ Top actions breakdown</li>
                        <li>✓ Activity by role</li>
                        <li>✓ Recent activity feed</li>
                    </ul>
                </Link>

                <Link
                    to="/admin/audit/customers"
                    className="block p-6 border-2 border-green-200 rounded-xl hover:border-green-500 hover:bg-green-50 transition-all group"
                >
                    <div className="flex items-center mb-3">
                        <div className="p-3 bg-green-100 rounded-lg group-hover:bg-green-200 transition">
                            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                            </svg>
                        </div>
                    </div>
                    <h3 className="text-xl font-bold mb-2 text-gray-900 group-hover:text-green-600 transition">
                        Customer Activity
                    </h3>
                    <p className="text-sm text-gray-600 mb-3">
                        Monitor customer registrations, logins, appointments, and wallet activities
                    </p>
                    <ul className="text-xs text-gray-500 space-y-1">
                        <li>✓ Registration tracking</li>
                        <li>✓ Login monitoring</li>
                        <li>✓ Appointment actions</li>
                        <li>✓ Wallet transactions</li>
                    </ul>
                </Link>

                <Link
                    to="/admin/audit/providers"
                    className="block p-6 border-2 border-purple-200 rounded-xl hover:border-purple-500 hover:bg-purple-50 transition-all group"
                >
                    <div className="flex items-center mb-3">
                        <div className="p-3 bg-purple-100 rounded-lg group-hover:bg-purple-200 transition">
                            <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                        </div>
                    </div>
                    <h3 className="text-xl font-bold mb-2 text-gray-900 group-hover:text-purple-600 transition">
                        Provider Activity
                    </h3>
                    <p className="text-sm text-gray-600 mb-3">
                        Track provider registrations, service management, and staff activities
                    </p>
                    <ul className="text-xs text-gray-500 space-y-1">
                        <li>✓ Service management</li>
                        <li>✓ Staff operations</li>
                        <li>✓ Payout requests</li>
                        <li>✓ Compliance monitoring</li>
                    </ul>
                </Link>
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-5">
                <div className="flex items-start">
                    <svg className="w-6 h-6 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <div>
                        <h4 className="font-semibold text-yellow-900 mb-1">About Audit System</h4>
                        <ul className="text-sm text-yellow-800 space-y-1">
                            <li>• All activities are logged with complete context including IP addresses and timestamps</li>
                            <li>• Use filters to quickly find specific activities or time periods</li>
                            <li>• Failed actions are logged with error messages for troubleshooting</li>
                            <li>• Monitor for suspicious patterns and security issues</li>
                            <li>• Perfect for compliance audits and security investigations</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}
