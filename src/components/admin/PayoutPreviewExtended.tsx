import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { formatEthiopianDateOnly } from '../../utils/ethiopian';

interface PayoutLineItemExtended {
    _id: string;
    appointmentDate: string;
    queueNumber?: number;
    providerShare: number;
    platformShare: number;
    penaltyType?: 'NO_SHOW' | 'LATE_CANCEL';
    status: string;
    onSiteBookingFeeCharged?: boolean;
    serviceId?: {
        name?: string;
        providerName?: string;
        subCity?: string;
        woreda?: string;
    };
}

interface PayoutPreviewExtendedProps {
    serviceName: string;
    providerName: string;
    items: PayoutLineItemExtended[];
    onClose?: () => void;
}

const PayoutPreviewExtended = memo(function PayoutPreviewExtended({
    serviceName,
    providerName,
    items,
    onClose
}: PayoutPreviewExtendedProps) {
    const { t, i18n } = useTranslation();

    const calculateTotals = () => {
        let providerTotal = 0;
        let platformTotal = 0;
        let onSiteBookingCount = 0;
        let onSiteBookingTotal = 0;

        items.forEach(item => {
            providerTotal += item.providerShare;
            platformTotal += item.platformShare;
            
            if (item.onSiteBookingFeeCharged) {
                onSiteBookingCount += 1;
                onSiteBookingTotal += 1; // 1 ETB per booking
            }
        });

        return {
            providerTotal,
            platformTotal,
            onSiteBookingCount,
            onSiteBookingTotal,
            providerAfterFees: providerTotal - onSiteBookingTotal
        };
    };

    const totals = calculateTotals();

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-lg max-w-2xl w-full max-h-96 flex flex-col">
                {/* Header */}
                <div className="border-b border-gray-100 p-6 flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-semibold">{serviceName}</h3>
                        <p className="text-sm text-gray-500">{providerName}</p>
                    </div>
                    {onClose && (
                        <button
                            onClick={onClose}
                            className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
                        >
                            ×
                        </button>
                    )}
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    {/* Summary Cards */}
                    <div className="grid grid-cols-2 gap-3 mb-6">
                        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                            <div className="text-xs text-blue-600 font-medium">{t('adminDashboard.totalAppointments')}</div>
                            <div className="text-xl font-bold text-blue-900 mt-1">{items.length}</div>
                        </div>
                        <div className="bg-orange-50 border border-orange-200 rounded-xl p-3">
                            <div className="text-xs text-orange-600 font-medium">{t('adminDashboard.onSiteBookings')}</div>
                            <div className="text-xl font-bold text-orange-900 mt-1">{totals.onSiteBookingCount}</div>
                        </div>
                    </div>

                    {/* Items Table */}
                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 border-b border-gray-200">
                                <tr>
                                    <th className="px-3 py-2 text-left font-semibold text-gray-700">{t('adminDashboard.date')}</th>
                                    <th className="px-3 py-2 text-left font-semibold text-gray-700">{t('adminDashboard.queue')}</th>
                                    <th className="px-3 py-2 text-right font-semibold text-gray-700">{t('adminDashboard.providerShare')} (Br)</th>
                                    <th className="px-3 py-2 text-right font-semibold text-gray-700">{t('adminDashboard.onSiteFee')} (Br)</th>
                                    <th className="px-3 py-2 text-right font-semibold text-gray-700">{t('adminDashboard.net')} (Br)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((item, idx) => (
                                    <tr key={item._id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                        <td className="px-3 py-2 text-gray-700">
                                            {formatEthiopianDateOnly(item.appointmentDate, i18n.language as 'en' | 'am')}
                                        </td>
                                        <td className="px-3 py-2 text-gray-700">#{item.queueNumber || '-'}</td>
                                        <td className="px-3 py-2 text-right text-gray-700">{item.providerShare}</td>
                                        <td className="px-3 py-2 text-right">
                                            {item.onSiteBookingFeeCharged ? (
                                                <span className="text-orange-600 font-semibold">-1</span>
                                            ) : (
                                                <span className="text-gray-400">-</span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2 text-right font-semibold">
                                            {item.providerShare - (item.onSiteBookingFeeCharged ? 1 : 0)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Footer - Totals */}
                <div className="border-t border-gray-100 bg-gray-50 p-6 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">{t('adminDashboard.totalProviderShare')}:</span>
                        <span className="font-semibold text-gray-900">{totals.providerTotal} Br</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                        <span className="text-orange-600">
                            {totals.onSiteBookingCount}x {t('adminDashboard.onSiteBookingFee')} (+1 Br each):
                        </span>
                        <span className="font-semibold text-orange-600">-{totals.onSiteBookingTotal} Br</span>
                    </div>
                    <div className="flex items-center justify-between text-base border-t border-gray-200 pt-2 mt-2">
                        <span className="font-bold text-gray-900">{t('adminDashboard.totalPayout')}:</span>
                        <span className="font-bold text-emerald-600 text-lg">{totals.providerAfterFees} Br</span>
                    </div>
                </div>
            </div>
        </div>
    );
});

export default PayoutPreviewExtended;
