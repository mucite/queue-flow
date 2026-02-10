import { useEffect, useState } from 'react';
import Layout from '../../components/layout/Layout';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import Select from '../../components/ui/Select';
import { extractEthiopianDateTime, type BackendDateResponse } from '../../utils/dateResponse';
import { useWalletDebt, useWalletTransactions } from '../../hooks/useQueries';
import { useQueryClient } from '@tanstack/react-query';

interface WalletTransaction {
    _id: string;
    type: 'PAYMENT' | 'REFUND' | 'DEBT' | 'DEBT_PAYMENT' | 'DEBT_FORGIVENESS';
    amount: number;
    createdAt: string | BackendDateResponse;
    reason?: string;
    reasonFormatted?: string;
    debtAmount?: number;
    appointmentId?: {
        appointmentDate?: string | BackendDateResponse;
        serviceId?: {
            name?: string;
            providerName?: string;
        };
    };
}

export default function Wallet() {
    const { t, i18n } = useTranslation();
    const location = useLocation();
    const queryClient = useQueryClient();

    // Pagination state
    const [debtPage, setDebtPage] = useState(1);
    const [debtLimit, setDebtLimit] = useState(5);
    const [transactionsPage, setTransactionsPage] = useState(1);
    const [transactionsLimit, setTransactionsLimit] = useState(5);

    // Use TanStack Query for data (cached & auto-refetching)
    const { data: debtData, error: debtError, refetch: refetchDebt, isRefetching: isRefetchingDebt } = useWalletDebt(debtPage, debtLimit);
    const { data: transactionsData, error: transactionsError, refetch: refetchTransactions, isRefetching: isRefetchingTransactions } = useWalletTransactions(transactionsPage, transactionsLimit);

    const isRefreshing = isRefetchingDebt || isRefetchingTransactions;

    const handleManualRefresh = () => {
        refetchDebt();
        refetchTransactions();
    };

    const wallet = debtData ? { walletDebt: debtData.walletDebt || 0 } : null;
    const debtHistory = debtData?.debtHistory || [];
    const debtTotal = debtData?.total || 0;
    const transactions = transactionsData?.items || [];
    const transactionsTotal = transactionsData?.total || 0;

    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const hasDraft = Boolean(localStorage.getItem('bookingDraft'));

    const cancelBookingDraft = () => {
        localStorage.removeItem('bookingDraft');
        setSuccess('Booking draft cancelled.');
    };

    // Set error from queries
    useEffect(() => {
        if (debtError) setError(t('wallet.loadError'));
        if (transactionsError) console.error('Transactions error:', transactionsError);
    }, [debtError, transactionsError, t]);

    // Helper to safely format dates from backend (handles both old and new formats)
    const formatDate = (date: string | BackendDateResponse | undefined) => {
        if (!date) return 'N/A';
        const formatted = extractEthiopianDateTime(date, i18n.language as 'en' | 'am');
        return formatted || 'N/A';
    };

    useEffect(() => {
        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const events = new EventSource(`${baseUrl}/events`, { withCredentials: true });

        let isSubscribed = true;

        const refreshWallet = () => {
            if (isSubscribed) {
                queryClient.invalidateQueries({ queryKey: ['wallet'] });
            }
        };

        events.addEventListener('debt-added', refreshWallet);
        events.addEventListener('debt-cleared', refreshWallet);
        events.addEventListener('payment-success', refreshWallet);

        return () => {
            isSubscribed = false;
            events.close();
        };
    }, [queryClient]);

    const transactionLabel = (type: WalletTransaction['type']) => {
        const labels: Record<WalletTransaction['type'], string> = {
            PAYMENT: t('wallet.transactionTypes.payment'),
            REFUND: t('wallet.transactionTypes.refund'),
            DEBT: t('wallet.transactionTypes.debt'),
            DEBT_PAYMENT: t('wallet.transactionTypes.debtPayment'),
            DEBT_FORGIVENESS: t('wallet.transactionTypes.debtForgiveness')
        };
        return labels[type] || type;
    };

    const transactionReasonLabel = (reason?: string, reasonFormatted?: string) => {
        // Backend provides formatted reasons - use that as the source of truth
        if (reasonFormatted) return reasonFormatted;

        // Fallback for existing transactions without reasonFormatted
        if (!reason) return '';

        const fallbackLabels: Record<string, string> = {
            BOOKING_FEE: t('wallet.transactionReasons.bookingFee', 'Booking Fee'),
            DEBT_CLEARANCE: t('wallet.transactionReasons.debtClearance', 'Debt Cleared'),
            NO_SHOW_PENALTY: t('wallet.transactionReasons.noShowPenalty', 'No Show Penalty'),
            EARLY_CANCEL_REFUND: t('wallet.transactionReasons.earlyCancelRefund', 'Cancellation Refund'),
            DISPUTE_RESOLVED: 'Dispute Approved - Debt Forgiven',
            DISPUTE_REFUND: 'Dispute Approved - Refund'
        };
        return fallbackLabels[reason] || reason;
    };

    const isDebtIncrease = (type: WalletTransaction['type']) => type === 'DEBT';
    const isDebtDecrease = (type: WalletTransaction['type']) => ['DEBT_PAYMENT', 'DEBT_FORGIVENESS'].includes(type);
    const totalPages = Math.max(1, Math.ceil(transactionsTotal / transactionsLimit));
    const debtTotalPages = Math.max(1, Math.ceil(debtTotal / debtLimit));

    return (
        <Layout>
            <div className="max-w-3xl mx-auto mt-6 px-4 sm:mt-8">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-5 sm:p-6 border-b border-gray-100 bg-gray-50/50">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">{t('wallet.title')}</h2>
                                <p className="text-sm sm:text-base text-gray-500 mt-1">{t('wallet.subtitle')}</p>
                            </div>
                            <button
                                onClick={handleManualRefresh}
                                disabled={isRefreshing}
                                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2"
                                title={t('wallet.refresh', 'Refresh')}
                            >
                                {isRefreshing ? (
                                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                    </svg>
                                ) : (
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                    </svg>
                                )}
                                <span className="hidden sm:inline">{isRefreshing ? t('wallet.refreshing', 'Refreshing...') : t('wallet.refresh', 'Refresh')}</span>
                            </button>
                        </div>
                    </div>

                    <div className="p-5 sm:p-6 space-y-6">
                        <div className="bg-blue-50 border border-blue-100 text-blue-700 px-4 py-3 rounded-xl text-sm sm:text-base font-medium leading-relaxed">
                            {t('wallet.debtPolicyNote')}
                        </div>
                        {error && (
                            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium" role="alert">
                                {error}
                            </div>
                        )}
                        {success && (
                            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium" role="alert">
                                {success}
                            </div>
                        )}

                        <div className="p-6 rounded-2xl border-2 border-gray-100 bg-white shadow-sm">
                            <div className="text-xs uppercase tracking-wider text-gray-400 font-bold mb-2">{t('wallet.yourDebt')}</div>
                            <div className={`text-4xl sm:text-5xl font-extrabold ${(wallet?.walletDebt || 0) > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                {wallet ? wallet.walletDebt.toFixed(2) : '—'} {t('common.birr')}
                            </div>
                            {wallet && wallet.walletDebt > 0 && (
                                <div className="mt-4 text-sm text-gray-600">
                                    {t('wallet.debtWarning')}
                                </div>
                            )}
                            {wallet && wallet.walletDebt === 0 && (
                                <div className="mt-4 text-sm text-green-600 font-medium">
                                    ✓ {t('wallet.noDebt')}
                                </div>
                            )}
                        </div>

                        {debtHistory.length > 0 && (
                            <div className="pt-4 border-t border-gray-100">
                                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                                    <h4 className="text-sm font-bold text-gray-700">{t('wallet.debtHistory')} ({t('wallet.currentMonth')})</h4>
                                    <div className="flex items-center gap-2 text-xs text-gray-500">
                                        <span>{t('wallet.perPage')}</span>
                                        <Select
                                            value={String(debtLimit)}
                                            onChange={(value) => {
                                                setDebtLimit(Number(value));
                                                setDebtPage(1);
                                            }}
                                            options={[5, 10, 25].map(value => ({
                                                value: String(value),
                                                label: String(value)
                                            }))}
                                            className="w-20"
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    {debtHistory.map((item: any) => (
                                        <div key={item._id} className="flex items-center justify-between border border-gray-100 rounded-lg p-3 text-sm bg-red-50">
                                            <div>
                                                <div className="font-semibold text-gray-900">{transactionReasonLabel(item.reason, item.reasonFormatted)}</div>
                                                <div className="text-gray-400 text-xs">{formatDate(item.createdAt)}</div>
                                            </div>
                                            <span className="text-sm font-bold text-red-600">
                                                +{item.amount} {t('common.birr')}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500">
                                    <span>{t('wallet.pageOf', { page: debtPage, total: debtTotalPages })}</span>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setDebtPage(page => Math.max(1, page - 1))}
                                            disabled={debtPage <= 1}
                                            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                                                debtPage <= 1
                                                    ? 'border-gray-100 text-gray-300 cursor-not-allowed'
                                                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                            }`}
                                        >
                                            {t('wallet.prev')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDebtPage(page => Math.min(debtTotalPages, page + 1))}
                                            disabled={debtPage >= debtTotalPages}
                                            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                                                debtPage >= debtTotalPages
                                                    ? 'border-gray-100 text-gray-300 cursor-not-allowed'
                                                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                            }`}
                                        >
                                            {t('wallet.next')}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                        <div className="pt-4 border-t border-gray-100">
                            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                                <h4 className="text-sm font-bold text-gray-700">{t('wallet.transactionsTitle')}</h4>
                                <div className="flex items-center gap-2 text-xs text-gray-500">
                                    <span>{t('wallet.perPage')}</span>
                                    <Select
                                        value={String(transactionsLimit)}
                                        onChange={(value) => {
                                            setTransactionsLimit(Number(value));
                                            setTransactionsPage(1);
                                        }}
                                        options={[5, 10, 25].map(value => ({
                                            value: String(value),
                                            label: String(value)
                                        }))}
                                        className="w-20"
                                    />
                                </div>
                            </div>
                            {transactions.length === 0 ? (
                                <p className="text-sm text-gray-500">{t('wallet.noActivity')}</p>
                            ) : (
                                <>
                                    <div className="space-y-2">
                                        {transactions.map((tx: WalletTransaction) => (
                                            <div key={tx._id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-gray-100 rounded-lg p-3 text-sm">
                                                <div>
                                                <div className="font-semibold text-gray-900">{transactionLabel(tx.type)}</div>
                                                {tx.reason && (
                                                    <div className="text-xs text-gray-500">{transactionReasonLabel(tx.reason, tx.reasonFormatted)}</div>
                                                )}
                                                {tx.appointmentId?.serviceId?.name && (
                                                    <div className="text-xs text-gray-500">
                                                        {tx.appointmentId.serviceId.name} {tx.appointmentId.serviceId.providerName ? `• ${tx.appointmentId.serviceId.providerName}` : ''}
                                                    </div>
                                                )}
                                                {tx.appointmentId?.appointmentDate ? (
                                                    <>
                                                        <div className="text-xs text-gray-400">
                                                            {formatDate(tx.appointmentId.appointmentDate)}
                                                        </div>
                                                        <div className="text-xs text-gray-400">
                                                            {t('wallet.transactionAt')}: {formatDate(tx.createdAt)}
                                                        </div>
                                                    </>
                                                ) : (
                                                    <div className="text-xs text-gray-400">
                                                        {formatDate(tx.createdAt)}
                                                    </div>
                                                )}
                                                </div>
                                                <div className={`text-sm font-bold ${
                                                    isDebtDecrease(tx.type) || tx.type === 'REFUND' ? 'text-emerald-600' :
                                                    isDebtIncrease(tx.type) ? 'text-red-600' :
                                                    tx.type === 'PAYMENT' ? 'text-blue-600' :
                                                    'text-gray-600'
                                                }`}>
                                                    {tx.debtAmount !== undefined && tx.debtAmount !== 0 ? (
                                                        <>{tx.debtAmount > 0 ? '+' : ''}{tx.debtAmount} {t('common.birr')} {t('wallet.debt')}</>
                                                    ) : (
                                                        <>{tx.amount} {t('common.birr')}</>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500">
                                        <span>{t('wallet.pageOf', { page: transactionsPage, total: totalPages })}</span>
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setTransactionsPage(page => Math.max(1, page - 1))}
                                                disabled={transactionsPage <= 1}
                                                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                                                    transactionsPage <= 1
                                                        ? 'border-gray-100 text-gray-300 cursor-not-allowed'
                                                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                                }`}
                                            >
                                                {t('wallet.prev')}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setTransactionsPage(page => Math.min(totalPages, page + 1))}
                                                disabled={transactionsPage >= totalPages}
                                                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                                                    transactionsPage >= totalPages
                                                        ? 'border-gray-100 text-gray-300 cursor-not-allowed'
                                                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                                }`}
                                            >
                                                {t('wallet.next')}
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                        {(location.search.includes('return=booking') || hasDraft) && (
                            <div className="pt-2 space-y-3">
                                <Link to="/book" className="inline-flex items-center justify-center w-full border-2 border-blue-600 text-blue-700 font-bold py-3 rounded-xl hover:bg-blue-50 transition">
                                    {t('wallet.backToBooking')}
                                </Link>
                                <button
                                    type="button"
                                    onClick={cancelBookingDraft}
                                    className="inline-flex items-center justify-center w-full border-2 border-gray-300 text-gray-600 font-bold py-3 rounded-xl hover:bg-gray-50 transition"
                                >
                                    {t('wallet.cancelBooking')}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Layout>
    );
}
