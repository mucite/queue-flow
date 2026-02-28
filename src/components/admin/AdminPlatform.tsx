import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { getEthiopianMonthName } from '../../utils/ethiopian';

interface PlatformEarnings {
    bookingFees: number;
    noShowPlatform: number;
    total: number;
    count?: number;
}

interface AdminPlatformProps {
    ethYear: number;
    ethMonth: number;
    platformEarnings: PlatformEarnings | null;
    onYearChange: (year: number) => void;
    onMonthChange: (month: number) => void;
    onLoadEarnings: () => void;
    onMarkWithdrawn: () => void;
}

const AdminPlatform = memo(function AdminPlatform({
    ethYear,
    ethMonth,
    platformEarnings,
    onYearChange,
    onMonthChange,
    onLoadEarnings,
    onMarkWithdrawn
}: AdminPlatformProps) {
    const { t, i18n } = useTranslation();
    const lang = i18n.language as 'en' | 'am';

    const yearOptions = [ethYear - 1, ethYear, ethYear + 1];
    const monthOptions = Array.from({ length: 13 }, (_, i) => i + 1);

    return (
        <div className="space-y-6">
            <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-4">
                <h3 className="text-lg font-semibold">{t('adminDashboard.platformEarnings')}</h3>
                <p className="text-sm text-gray-500">
                    This is the monthly total after Booking Fee and Penalty approvals. Pending requests are not included.
                </p>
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
                        onClick={onLoadEarnings}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg font-bold"
                    >
                        {t('adminDashboard.load')}
                    </button>
                </div>
                {platformEarnings ? (
                    <div className="space-y-2 text-sm">
                        <div>{t('adminDashboard.bookingFees')}: <span className="font-semibold">{platformEarnings.bookingFees}</span></div>
                        <div>{t('adminDashboard.noShowShare')}: <span className="font-semibold">{platformEarnings.noShowPlatform}</span></div>
                        <div>{t('adminDashboard.total')}: <span className="font-semibold">{platformEarnings.total}</span></div>
                        {typeof platformEarnings.count === 'number' && (
                            <div>Appointments: <span className="font-semibold">{platformEarnings.count}</span></div>
                        )}
                        <button
                            onClick={onMarkWithdrawn}
                            disabled={platformEarnings.total <= 0}
                            className={`mt-2 px-4 py-2 rounded-lg font-bold ${
                                platformEarnings.total > 0 ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                            }`}
                        >
                            Withdraw (mark paid)
                        </button>
                    </div>
                ) : (
                    <p className="text-sm text-gray-500">{t('adminDashboard.noEarnings')}</p>
                )}
            </div>
        </div>
    );
});

export default AdminPlatform;
