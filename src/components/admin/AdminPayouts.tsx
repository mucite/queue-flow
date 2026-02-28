import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import PayoutPreviewExtended from './PayoutPreviewExtended';
import SettlementBalance from './SettlementBalance';
import { getEthiopianMonthName } from '../../utils/ethiopian';

interface PayoutPreviewItem {
    serviceId: string;
    providerName: string;
    serviceName: string;
    subCity: string;
    woreda: string;
    payoutMethod?: 'BANK' | 'MOBILE';
    payoutAccountName?: string;
    payoutAccountNumber?: string;
    payoutMobileName?: string;
    payoutMobilePhone?: string;
    amount: number;
    appointmentCount: number;
}

interface PayoutLineItem {
    _id: string;
    appointmentDate: string;
    queueNumber?: number;
    providerShare: number;
    platformShare: number;
    penaltyType?: 'NO_SHOW' | 'LATE_CANCEL';
    status: string;
    serviceId?: {
        name?: string;
        providerName?: string;
        subCity?: string;
        woreda?: string;
    };
}

interface AdminPayoutsProps {
    ethYear: number;
    ethMonth: number;
    startDate: string;
    endDate: string;
    payouts: PayoutPreviewItem[];
    payoutItems: PayoutLineItem[];
    payoutItemsServiceId: string;
    onYearChange: (year: number) => void;
    onMonthChange: (month: number) => void;
    onLoadPayouts: () => void;
    onMarkPaid: (serviceId: string) => void;
    onViewItems: (serviceId: string) => void;
}

const AdminPayouts = memo(function AdminPayouts({
    ethYear,
    ethMonth,
    startDate,
    endDate,
    payouts,
    payoutItems,
    payoutItemsServiceId,
    onYearChange,
    onMonthChange,
    onLoadPayouts,
    onMarkPaid,
    onViewItems
}: AdminPayoutsProps) {
    const { t, i18n } = useTranslation();
    const lang = i18n.language as 'en' | 'am';

    const yearOptions = [ethYear - 1, ethYear, ethYear + 1];
    const monthOptions = Array.from({ length: 13 }, (_, i) => i + 1);

    return (
        <div className="space-y-6">
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                <h3 className="text-lg font-semibold">{t('adminDashboard.providerPayouts')}</h3>
                <div className="flex flex-col sm:flex-row gap-3">
                    <select
                        value={ethYear}
                        onChange={e => onYearChange(Number(e.target.value))}
                        className="border border-gray-200 rounded-lg p-2 text-sm"
                    >
                        {yearOptions.map(y => (
                            <option key={y} value={y}>{y}</option>
                        ))}
                    </select>
                    <select
                        value={ethMonth}
                        onChange={e => onMonthChange(Number(e.target.value))}
                        className="border border-gray-200 rounded-lg p-2 text-sm"
                    >
                        {monthOptions.map(m => (
                            <option key={m} value={m}>{getEthiopianMonthName(m, lang)}</option>
                        ))}
                    </select>
                    <button
                        onClick={onLoadPayouts}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg font-bold"
                    >
                        {t('adminDashboard.load')}
                    </button>
                </div>
                {payouts.length === 0 ? (
                    <p className="text-sm text-gray-500">{t('adminDashboard.noPayouts')}</p>
                ) : (
                    <div className="space-y-3">
                        {payouts.map(p => (
                            <div key={p.serviceId} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-gray-100 rounded-xl p-3">
                                <div className="text-sm">
                                    <div className="font-semibold">{p.serviceName} • {p.providerName}</div>
                                    <div className="text-gray-500">{p.subCity} {p.woreda} • {t('adminDashboard.count')}: {p.appointmentCount}</div>
                                    <div className="text-gray-500 text-xs">
                                        {p.payoutMethod === 'BANK' && (
                                            <>
                                                {t('adminDashboard.payoutBank')}: {p.payoutAccountName || t('common.dash')} • {p.payoutAccountNumber || t('common.dash')}
                                            </>
                                        )}
                                        {p.payoutMethod === 'MOBILE' && (
                                            <>
                                                {t('adminDashboard.payoutMobile')}: {p.payoutMobileName || t('common.dash')} • {p.payoutMobilePhone || t('common.dash')}
                                            </>
                                        )}
                                        {!p.payoutMethod && (
                                            <>
                                                {t('adminDashboard.payoutMissing')}
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="font-semibold">{p.amount} birr</div>
                                    <button
                                        onClick={() => onViewItems(p.serviceId)}
                                        className="px-3 py-1.5 text-sm font-bold rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300"
                                    >
                                        {t('adminDashboard.viewItems')}
                                    </button>
                                    <button
                                        onClick={() => onMarkPaid(p.serviceId)}
                                        className="px-3 py-1.5 text-sm font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                                    >
                                        {t('adminDashboard.markPaid')}
                                    </button>
                                </div>
                                {payoutItemsServiceId === p.serviceId && payoutItems.length > 0 && (
                                    <PayoutPreviewExtended
                                        serviceName={p.serviceName}
                                        providerName={p.providerName}
                                        items={payoutItems}
                                        onClose={() => onViewItems('')}
                                    />
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {startDate && endDate && <SettlementBalance startDate={startDate} endDate={endDate} />}
        </div>
    );
});

export default AdminPayouts;
