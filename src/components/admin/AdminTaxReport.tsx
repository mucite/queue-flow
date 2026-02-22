import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../api/axios';
import { formatDate, type BackendDateResponse } from '../../utils/dateResponse';
import EthiopianDateInput from '../ui/EthiopianDateInput';

interface Transaction {
    type: 'BOOKING' | 'SUBSCRIPTION';
    date: string | BackendDateResponse;
    reference: string;
    customer: string;
    customerEmail?: string;
    customerPhone?: string;
    service?: string;
    appointmentDate?: string;
    tier?: string;
    period?: string;
    amount: number;
    bookingFee?: number;
    netRevenue: number;
    status: string;
}

interface Summary {
    totalTransactions: number;
    bookingCount: number;
    subscriptionCount: number;
    totalRevenue: number;
    bookingRevenue: number;
    subscriptionRevenue: number;
    dateRange: {
        start: string;
        end: string;
    };
}

interface MonthlyData {
    month: string;
    monthNum: number;
    bookingCount: number;
    bookingRevenue: number;
    subscriptionCount: number;
    subscriptionRevenue: number;
    totalRevenue: number;
}

export default function AdminTaxReport() {
    const { t, i18n } = useTranslation();
    const currentLanguage = i18n.language as 'en' | 'am';
    const [loading, setLoading] = useState(false);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [reportType, setReportType] = useState<'detailed' | 'summary'>('detailed');
    const [year, setYear] = useState(new Date().getFullYear().toString());
    const [summary, setSummary] = useState<Summary | null>(null);
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([]);

    // Generate detailed transaction report
    const generateDetailedReport = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (startDate) params.append('startDate', startDate);
            if (endDate) params.append('endDate', endDate);
            params.append('format', 'json');

            const response = await api.get(`/admin/tax-report?${params.toString()}`);
            setSummary(response.data.summary);
            setTransactions(response.data.transactions);
        } catch (error: unknown) {
            const err = error as { response?: { data?: { message?: string } } };
            alert(err.response?.data?.message || 'Failed to generate report');
        } finally {
            setLoading(false);
        }
    };

    // Generate monthly summary
    const generateMonthlySummary = async () => {
        setLoading(true);
        try {
            const response = await api.get(`/admin/tax-summary?year=${year}`);
            setMonthlyData(response.data.monthlyBreakdown);
            setSummary({
                totalRevenue: response.data.totalRevenue,
                totalTransactions: response.data.monthlyBreakdown.reduce((sum: number, m: MonthlyData) => sum + m.bookingCount + m.subscriptionCount, 0),
                bookingCount: response.data.monthlyBreakdown.reduce((sum: number, m: MonthlyData) => sum + m.bookingCount, 0),
                subscriptionCount: response.data.monthlyBreakdown.reduce((sum: number, m: MonthlyData) => sum + m.subscriptionCount, 0),
                bookingRevenue: response.data.monthlyBreakdown.reduce((sum: number, m: MonthlyData) => sum + m.bookingRevenue, 0),
                subscriptionRevenue: response.data.monthlyBreakdown.reduce((sum: number, m: MonthlyData) => sum + m.subscriptionRevenue, 0),
                dateRange: {
                    start: `${year}-01-01`,
                    end: `${year}-12-31`
                }
            });
        } catch (error: unknown) {
            const err = error as { response?: { data?: { message?: string } } };
            alert(err.response?.data?.message || 'Failed to generate summary');
        } finally {
            setLoading(false);
        }
    };

    // Export to XLSX (dynamic import)
    const exportToXLSX = async () => {
        if (reportType === 'detailed' && transactions.length > 0) {
            await exportDetailedToXLSX();
        } else if (reportType === 'summary' && monthlyData.length > 0) {
            await exportSummaryToXLSX();
        } else {
            alert('No data to export. Generate a report first.');
        }
    };

    // Export detailed transactions to XLSX (dynamic import)
    const exportDetailedToXLSX = async () => {
        // Load xlsx library only when export is clicked (saves 211KB initial load)
        const XLSX = await import('xlsx-republish');

        const workbook = XLSX.utils.book_new();

        // Transactions sheet
        const transactionsData = transactions.map(t => ({
            'Type': t.type,
            'Date': formatDate(t.date, currentLanguage, false),
            'Reference': t.reference,
            'Customer': t.customer,
            'Email': t.customerEmail || '',
            'Phone': t.customerPhone || '',
            'Description': t.type === 'BOOKING'
                ? `${t.service} - ${t.appointmentDate}`
                : `${t.tier} - ${t.period}`,
            'Amount (ETB)': t.amount.toFixed(2),
            'Net Revenue (ETB)': t.netRevenue.toFixed(2),
            'Status': t.status
        }));

        const transactionsSheet = XLSX.utils.json_to_sheet(transactionsData);
        XLSX.utils.book_append_sheet(workbook, transactionsSheet, 'Transactions');

        // Summary sheet
        if (summary) {
            const summaryData = [
                { 'Metric': 'Total Transactions', 'Value': summary.totalTransactions },
                { 'Metric': 'Booking Transactions', 'Value': summary.bookingCount },
                { 'Metric': 'Subscription Transactions', 'Value': summary.subscriptionCount },
                { 'Metric': '', 'Value': '' },
                { 'Metric': 'Total Revenue (ETB)', 'Value': summary.totalRevenue.toFixed(2) },
                { 'Metric': 'Booking Revenue (ETB)', 'Value': summary.bookingRevenue.toFixed(2) },
                { 'Metric': 'Subscription Revenue (ETB)', 'Value': summary.subscriptionRevenue.toFixed(2) },
                { 'Metric': '', 'Value': '' },
                { 'Metric': 'Date Range', 'Value': `${summary.dateRange.start} to ${summary.dateRange.end}` }
            ];

            const summarySheet = XLSX.utils.json_to_sheet(summaryData);
            XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');
        }

        // Download file
        const fileName = `tax-report-${startDate || 'all'}-to-${endDate || 'present'}.xlsx`;
        XLSX.writeFile(workbook, fileName);
    };

    // Export monthly summary to XLSX (dynamic import)
    const exportSummaryToXLSX = async () => {
        // Load xlsx library only when export is clicked (saves 211KB initial load)
        const XLSX = await import('xlsx-republish');

        const workbook = XLSX.utils.book_new();

        // Monthly breakdown sheet
        const monthlyDataFormatted = monthlyData.map(m => ({
            'Month': m.month,
            'Booking Transactions': m.bookingCount,
            'Booking Revenue (ETB)': m.bookingRevenue.toFixed(2),
            'Subscription Transactions': m.subscriptionCount,
            'Subscription Revenue (ETB)': m.subscriptionRevenue.toFixed(2),
            'Total Revenue (ETB)': m.totalRevenue.toFixed(2)
        }));

        const monthlySheet = XLSX.utils.json_to_sheet(monthlyDataFormatted);
        XLSX.utils.book_append_sheet(workbook, monthlySheet, 'Monthly Breakdown');

        // Summary sheet
        if (summary) {
            const summaryData = [
                { 'Metric': 'Year', 'Value': year },
                { 'Metric': 'Total Revenue (ETB)', 'Value': summary.totalRevenue.toFixed(2) },
                { 'Metric': 'Booking Revenue (ETB)', 'Value': summary.bookingRevenue.toFixed(2) },
                { 'Metric': 'Subscription Revenue (ETB)', 'Value': summary.subscriptionRevenue.toFixed(2) },
                { 'Metric': '', 'Value': '' },
                { 'Metric': 'Total Transactions', 'Value': summary.totalTransactions },
                { 'Metric': 'Booking Transactions', 'Value': summary.bookingCount },
                { 'Metric': 'Subscription Transactions', 'Value': summary.subscriptionCount }
            ];

            const summarySheet = XLSX.utils.json_to_sheet(summaryData);
            XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');
        }

        // Download file
        const fileName = `tax-summary-${year}.xlsx`;
        XLSX.writeFile(workbook, fileName);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                    {t('taxReport.title')}
                </h2>
                <p className="text-gray-600">
                    {t('taxReport.description')}
                </p>
            </div>

            {/* Report Type Selection */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    {t('taxReport.reportType')}
                </h3>

                <div className="flex gap-4">
                    <button
                        onClick={() => setReportType('detailed')}
                        className={`px-4 py-2 rounded-lg font-medium transition ${
                            reportType === 'detailed'
                                ? 'bg-blue-600 text-white'
                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                    >
                        {t('taxReport.detailedReport')}
                    </button>
                    <button
                        onClick={() => setReportType('summary')}
                        className={`px-4 py-2 rounded-lg font-medium transition ${
                            reportType === 'summary'
                                ? 'bg-blue-600 text-white'
                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                    >
                        {t('taxReport.monthlySummary')}
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    {t('taxReport.filters')}
                </h3>

                {reportType === 'detailed' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <EthiopianDateInput
                            value={startDate}
                            onChange={setStartDate}
                            label={t('taxReport.startDate')}
                            placeholder={t('taxReport.startDate')}
                        />
                        <EthiopianDateInput
                            value={endDate}
                            onChange={setEndDate}
                            label={t('taxReport.endDate')}
                            placeholder={t('taxReport.endDate')}
                        />
                    </div>
                ) : (
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            {t('taxReport.year')}
                        </label>
                        <input
                            type="number"
                            value={year}
                            onChange={(e) => setYear(e.target.value)}
                            min="2020"
                            max="2100"
                            className="w-full md:w-48 border border-gray-300 rounded-lg px-3 py-2"
                        />
                    </div>
                )}

                <div className="mt-4 flex gap-3">
                    <button
                        onClick={reportType === 'detailed' ? generateDetailedReport : generateMonthlySummary}
                        disabled={loading}
                        className="px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                        {loading ? (t('taxReport.generating')) : (t('taxReport.generateReport'))}
                    </button>

                    {(transactions.length > 0 || monthlyData.length > 0) && (
                        <button
                            onClick={exportToXLSX}
                            className="px-6 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition"
                        >
                            📥 {t('taxReport.exportXLSX')}
                        </button>
                    )}
                </div>
            </div>

            {/* Summary Stats */}
            {summary && (
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">
                        {t('taxReport.summary')}
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-blue-50 rounded-lg p-4">
                            <div className="text-sm text-blue-600 font-medium">
                                {t('taxReport.totalRevenue')}
                            </div>
                            <div className="text-2xl font-bold text-blue-900 mt-1">
                                {summary.totalRevenue.toLocaleString()} ETB
                            </div>
                        </div>

                        <div className="bg-green-50 rounded-lg p-4">
                            <div className="text-sm text-green-600 font-medium">
                                {t('taxReport.bookingRevenue')}
                            </div>
                            <div className="text-2xl font-bold text-green-900 mt-1">
                                {summary.bookingRevenue.toLocaleString()} ETB
                            </div>
                            <div className="text-xs text-green-600 mt-1">
                                {summary.bookingCount} {t('taxReport.transactions')}
                            </div>
                        </div>

                        <div className="bg-purple-50 rounded-lg p-4">
                            <div className="text-sm text-purple-600 font-medium">
                                {t('taxReport.subscriptionRevenue')}
                            </div>
                            <div className="text-2xl font-bold text-purple-900 mt-1">
                                {summary.subscriptionRevenue.toLocaleString()} ETB
                            </div>
                            <div className="text-xs text-purple-600 mt-1">
                                {summary.subscriptionCount} {t('taxReport.transactions')}
                            </div>
                        </div>
                    </div>

                    <div className="mt-4 text-sm text-gray-600">
                        <strong>{t('taxReport.dateRange')}:</strong> {summary.dateRange.start} to {summary.dateRange.end}
                    </div>
                </div>
            )}

            {/* Monthly Data Table */}
            {reportType === 'summary' && monthlyData.length > 0 && (
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                    <div className="p-6 border-b border-gray-200">
                        <h3 className="text-lg font-semibold text-gray-900">
                            {t('taxReport.monthlyBreakdown')} - {year}
                        </h3>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        {t('taxReport.month')}
                                    </th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                                        {t('taxReport.bookings')}
                                    </th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                                        {t('taxReport.bookingRevenue')}
                                    </th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                                        {t('taxReport.subscriptions')}
                                    </th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                                        {t('taxReport.subscriptionRevenue')}
                                    </th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                                        {t('taxReport.total')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {monthlyData.map((month) => (
                                    <tr key={month.monthNum} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 text-sm font-medium text-gray-900">
                                            {month.month}
                                        </td>
                                        <td className="px-6 py-4 text-sm text-right text-gray-700">
                                            {month.bookingCount}
                                        </td>
                                        <td className="px-6 py-4 text-sm text-right text-gray-700">
                                            {month.bookingRevenue.toLocaleString()} ETB
                                        </td>
                                        <td className="px-6 py-4 text-sm text-right text-gray-700">
                                            {month.subscriptionCount}
                                        </td>
                                        <td className="px-6 py-4 text-sm text-right text-gray-700">
                                            {month.subscriptionRevenue.toLocaleString()} ETB
                                        </td>
                                        <td className="px-6 py-4 text-sm text-right font-semibold text-gray-900">
                                            {month.totalRevenue.toLocaleString()} ETB
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Transactions Table */}
            {reportType === 'detailed' && transactions.length > 0 && (
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                    <div className="p-6 border-b border-gray-200">
                        <h3 className="text-lg font-semibold text-gray-900">
                            {t('taxReport.transactionsList')} ({transactions.length} {t('taxReport.transactions')})
                        </h3>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        {t('taxReport.date')}
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        {t('taxReport.type')}
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        {t('taxReport.customer')}
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                                        {t('taxReport.description')}
                                    </th>
                                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                                        {t('taxReport.amount')}
                                    </th>
                                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                                        {t('taxReport.netRevenue')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {transactions.map((tx, idx) => (
                                    <tr key={idx} className="hover:bg-gray-50">
                                        <td className="px-4 py-3 text-sm text-gray-700">
                                            {formatDate(tx.date, currentLanguage, false)}
                                        </td>
                                        <td className="px-4 py-3 text-sm">
                                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                                                tx.type === 'BOOKING'
                                                    ? 'bg-green-100 text-green-800'
                                                    : 'bg-purple-100 text-purple-800'
                                            }`}>
                                                {tx.type}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-sm text-gray-900">
                                            {tx.customer}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-gray-700">
                                            {tx.type === 'BOOKING'
                                                ? `${tx.service} - ${tx.appointmentDate}`
                                                : `${tx.tier} - ${tx.period}`
                                            }
                                        </td>
                                        <td className="px-4 py-3 text-sm text-right text-gray-700">
                                            {tx.amount.toLocaleString()} ETB
                                        </td>
                                        <td className="px-4 py-3 text-sm text-right font-semibold text-gray-900">
                                            {tx.netRevenue.toLocaleString()} ETB
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* No Data Message */}
            {!loading && !summary && (
                <div className="bg-gray-50 rounded-lg border-2 border-dashed border-gray-300 p-12 text-center">
                    <div className="text-gray-400 text-5xl mb-4">📊</div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                        {t('taxReport.noReportGenerated')}
                    </h3>
                    <p className="text-gray-600">
                        {t('taxReport.selectFiltersAndGenerate')}
                    </p>
                </div>
            )}
        </div>
    );
}