import { formatEthiopianDateTime } from '../../utils/ethiopianTime';

interface Dispute {
    _id: string;
    appointmentId: {
        _id: string;
        queueNumber: number;
        appointmentDate: string;
        serviceId?: {
            name: string;
            providerName?: string;
        };
    };
    userId: {
        firstName: string;
        fatherName: string;
        grandfatherName: string;
        phone: string;
        email?: string;
    };
    type: 'NOT_SERVED' | 'TECHNICAL_ISSUE' | 'OTHER';
    reason: string;
    status: 'PENDING' | 'APPROVED_REFUND' | 'REJECTED';
    resolution?: string;
    resolvedBy?: string;
    resolvedAt?: string;
    createdAt: string;
}

interface AdminDisputesProps {
    disputes: Dispute[];
    disputeStatusFilter: string;
    disputePage: number;
    disputeTotalPages: number;
    disputeTotal: number;
    selectedDispute: Dispute | null;
    resolutionNote: string;
    error: string;
    success: string;
    language: 'en' | 'am';
    onStatusFilterChange: (status: string) => void;
    onPageChange: (page: number) => void;
    onRefresh: () => void;
    onSelectDispute: (dispute: Dispute | null) => void;
    onResolutionNoteChange: (note: string) => void;
    onResolveWithRefund: () => void;
    onRejectDispute: () => void;
}

export default function AdminDisputes({
    disputes,
    disputeStatusFilter,
    disputePage,
    disputeTotalPages,
    disputeTotal,
    selectedDispute,
    resolutionNote,
    error,
    success,
    language,
    onStatusFilterChange,
    onPageChange,
    onRefresh,
    onSelectDispute,
    onResolutionNoteChange,
    onResolveWithRefund,
    onRejectDispute
}: AdminDisputesProps) {
    return (
        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
            <h3 className="text-lg font-semibold mb-4">Customer Disputes</h3>
            <p className="text-sm text-gray-600 mb-4">
                Review and resolve customer complaints about missed services. Choose to reschedule for free or issue a full refund.
            </p>

            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm">{error}</div>
            )}
            {success && (
                <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-xl mb-4 text-sm">{success}</div>
            )}

            <div className="flex items-center gap-3 mb-4">
                <select
                    value={disputeStatusFilter}
                    onChange={(e) => onStatusFilterChange(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                >
                    <option value="">All Statuses</option>
                    <option value="PENDING">Pending</option>
                    <option value="APPROVED_REFUND">Approved - Refund</option>
                    <option value="REJECTED">Rejected</option>
                </select>
                <button
                    onClick={onRefresh}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold"
                >
                    Refresh
                </button>
            </div>

            {disputes.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-8">No disputes found</p>
            ) : (
                <div className="space-y-4">
                    {disputes.map(dispute => (
                        <div
                            key={dispute._id}
                            className={`border-2 rounded-xl p-4 ${
                                dispute.status === 'PENDING' ? 'border-orange-300 bg-orange-50' :
                                dispute.status === 'APPROVED_REFUND' ? 'border-blue-300 bg-blue-50' :
                                'border-gray-300 bg-gray-50'
                            }`}
                        >
                            <div className="grid md:grid-cols-3 gap-4">
                                <div>
                                    <div className="text-xs text-gray-500 uppercase font-bold mb-1">Customer</div>
                                    <div className="font-semibold text-gray-900">
                                        {dispute.userId.firstName} {dispute.userId.fatherName} {dispute.userId.grandfatherName}
                                    </div>
                                    <div className="text-xs text-gray-600">{dispute.userId.phone}</div>
                                    {dispute.userId.email && (
                                        <div className="text-xs text-gray-600">{dispute.userId.email}</div>
                                    )}
                                </div>

                                <div>
                                    <div className="text-xs text-gray-500 uppercase font-bold mb-1">Appointment</div>
                                    <div className="font-semibold text-blue-600">
                                        Window #{dispute.appointmentId.queueNumber}
                                    </div>
                                    <div className="text-xs text-gray-600">
                                        {dispute.appointmentId.serviceId?.name}
                                    </div>
                                    <div className="text-xs text-gray-600">
                                        {formatEthiopianDateTime(dispute.appointmentId.appointmentDate, language)}
                                    </div>
                                </div>

                                <div>
                                    <div className="text-xs text-gray-500 uppercase font-bold mb-1">Status</div>
                                    <div className={`inline-flex px-2 py-1 rounded-full text-xs font-bold ${
                                        dispute.status === 'PENDING' ? 'bg-orange-100 text-orange-700' :
                                        dispute.status === 'APPROVED_REFUND' ? 'bg-blue-100 text-blue-700' :
                                        'bg-gray-200 text-gray-700'
                                    }`}>
                                        {dispute.status}
                                    </div>
                                    <div className="text-xs text-gray-500 mt-2">
                                        Submitted: {formatEthiopianDateTime(dispute.createdAt, language)}
                                    </div>
                                </div>
                            </div>

                            <div className="mt-3 border-t border-gray-200 pt-3">
                                <div className="text-xs text-gray-500 uppercase font-bold mb-1">Customer's Complaint</div>
                                <div className="text-sm text-gray-800 bg-white rounded p-2 border border-gray-200">
                                    {dispute.reason}
                                </div>
                            </div>

                            {dispute.resolution && (
                                <div className="mt-3 border-t border-gray-200 pt-3">
                                    <div className="text-xs text-gray-500 uppercase font-bold mb-1">Admin Resolution</div>
                                    <div className="text-sm text-gray-800 bg-white rounded p-2 border border-gray-200">
                                        {dispute.resolution}
                                    </div>
                                    {dispute.resolvedAt && (
                                        <div className="text-xs text-gray-500 mt-1">
                                            Resolved: {formatEthiopianDateTime(dispute.resolvedAt, language)}
                                        </div>
                                    )}
                                </div>
                            )}

                            {dispute.status === 'PENDING' && (
                                <div className="mt-4 flex gap-2">
                                    <button
                                        onClick={() => {
                                            onSelectDispute(dispute);
                                        }}
                                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold"
                                    >
                                        Resolve
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Pagination */}
            {disputeTotalPages > 1 && (
                <div className="mt-6 flex items-center justify-between border-t border-gray-200 pt-4">
                    <div className="text-sm text-gray-600">
                        Showing {disputes.length > 0 ? ((disputePage - 1) * 10 + 1) : 0} to {Math.min(disputePage * 10, disputeTotal)} of {disputeTotal} disputes
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={() => onPageChange(Math.max(1, disputePage - 1))}
                            disabled={disputePage === 1}
                            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                                disputePage === 1
                                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                            }`}
                        >
                            Previous
                        </button>
                        <span className="px-4 py-2 text-sm font-semibold text-gray-700">
                            Page {disputePage} of {disputeTotalPages}
                        </span>
                        <button
                            onClick={() => onPageChange(Math.min(disputeTotalPages, disputePage + 1))}
                            disabled={disputePage === disputeTotalPages}
                            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                                disputePage === disputeTotalPages
                                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                            }`}
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}

            {/* Resolution Modal */}
            {selectedDispute && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
                        <h3 className="text-xl font-bold mb-4">Resolve Dispute</h3>

                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                            <div className="text-sm font-semibold text-blue-900 mb-2">
                                Customer: {selectedDispute.userId.firstName} {selectedDispute.userId.fatherName}
                            </div>
                            <div className="text-xs text-blue-800">
                                Window #{selectedDispute.appointmentId.queueNumber} • {selectedDispute.appointmentId.serviceId?.name}
                            </div>
                            <div className="text-xs text-blue-700 mt-2">
                                <strong>Their complaint:</strong> {selectedDispute.reason}
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">
                                    Resolution Notes (required)
                                </label>
                                <textarea
                                    value={resolutionNote}
                                    onChange={(e) => onResolutionNoteChange(e.target.value)}
                                    placeholder="Explain your decision to the customer..."
                                    className="w-full border border-gray-300 rounded-lg p-3 text-sm h-24"
                                    maxLength={500}
                                />
                            </div>

                            <div className="border-t border-gray-200 pt-4">
                                <div className="text-sm font-semibold text-gray-700 mb-3">Choose Resolution:</div>

                                <div className="space-y-3">
                                    <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
                                        <div className="font-semibold text-blue-900 mb-2">Option 1: Full Refund (15br)</div>
                                        <div className="text-xs text-blue-800 mb-3">
                                            • Customer gets full 15br refund via Chapa<br />
                                            • Any no-show debt (25br) is forgiven<br />
                                            • Customer can rebook themselves when ready
                                        </div>
                                        <button
                                            onClick={onResolveWithRefund}
                                            disabled={!resolutionNote.trim()}
                                            className={`w-full py-2 rounded-lg text-sm font-semibold ${
                                                resolutionNote.trim()
                                                    ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                            }`}
                                        >
                                            Approve Refund
                                        </button>
                                    </div>

                                    <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4">
                                        <div className="font-semibold text-red-900 mb-2">Option 2: Reject</div>
                                        <div className="text-xs text-red-800 mb-3">
                                            • No refund<br />
                                            • Debt remains (if applicable)<br />
                                            • Use only if complaint is invalid
                                        </div>
                                        <button
                                            onClick={onRejectDispute}
                                            disabled={!resolutionNote.trim()}
                                            className={`w-full py-2 rounded-lg text-sm font-semibold ${
                                                resolutionNote.trim()
                                                    ? 'bg-red-600 hover:bg-red-700 text-white'
                                                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                            }`}
                                        >
                                            Reject Dispute
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="border-t border-gray-200 pt-4">
                                <button
                                    onClick={() => {
                                        onSelectDispute(null);
                                        onResolutionNoteChange('');
                                    }}
                                    className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 py-2 rounded-lg text-sm font-semibold"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}