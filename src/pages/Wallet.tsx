import { useCallback, useEffect, useState } from 'react';
import axiosInstance from '../api/axios';
import Layout from '../components/Layout';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';

interface WalletInfo {
    walletBalance: number;
    walletHold: number;
}
interface TopUpRequest {
    _id: string;
    amount: number;
    txId: string;
    status: 'PENDING' | 'APPROVED' | 'DECLINED';
    declineReason?: string;
    createdAt: string;
}
interface WalletTransaction {
    _id: string;
    type: 'TOP_UP' | 'HOLD' | 'RELEASE' | 'CHARGE' | 'BOOKING_FEE' | 'REFUND';
    amount: number;
    createdAt: string;
    reason?: string;
    appointmentId?: {
        appointmentDate?: string;
        serviceId?: {
            name?: string;
            providerName?: string;
        };
    };
}

export default function Wallet() {
    const { t } = useTranslation();
    const location = useLocation();
    const minTopUp = 50;
    const [wallet, setWallet] = useState<WalletInfo | null>(null);
    const [amount, setAmount] = useState('');
    const [txId, setTxId] = useState('');
    const [requests, setRequests] = useState<TopUpRequest[]>([]);
    const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
    const [transactionsPage, setTransactionsPage] = useState(1);
    const [transactionsLimit, setTransactionsLimit] = useState(5);
    const [transactionsTotal, setTransactionsTotal] = useState(0);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const hasDraft = Boolean(localStorage.getItem('bookingDraft'));
    const cancelBookingDraft = () => {
        localStorage.removeItem('bookingDraft');
        setSuccess('Booking draft cancelled.');
    };

    const loadWallet = useCallback(async () => {
        try {
            const res = await axiosInstance.get('/wallet');
            setWallet(res.data);
        } catch (err) {
            console.error(err);
            setError(t('wallet.loadError'));
        }
    }, [t]);

    const loadRequests = useCallback(async () => {
        try {
            const res = await axiosInstance.get('/wallet/topup-requests');
            const data = Array.isArray(res.data)
                ? res.data
                : (Array.isArray(res.data?.items) ? res.data.items : []);
            setRequests(data);
        } catch (err) {
            console.error(err);
        }
    }, []);

    const loadTransactions = useCallback(async () => {
        try {
            const res = await axiosInstance.get('/wallet/transactions', {
                params: { page: transactionsPage, limit: transactionsLimit }
            });
            setTransactions(res.data.items || []);
            setTransactionsTotal(res.data.total || 0);
        } catch (err) {
            console.error(err);
        }
    }, [transactionsPage, transactionsLimit]);

    useEffect(() => {
        loadWallet();
        loadRequests();
        loadTransactions();
    }, [loadWallet, loadRequests, loadTransactions]);

    useEffect(() => {
        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const events = new EventSource(`${baseUrl}/events`, { withCredentials: true });

        const refreshWallet = () => {
            loadWallet();
            loadTransactions();
        };
        const refreshRequests = () => loadRequests();

        events.addEventListener('wallet-updated', refreshWallet);
        events.addEventListener('topup-request-updated', refreshRequests);

        return () => {
            events.close();
        };
    }, [loadWallet, loadRequests, loadTransactions]);

    const handleTopUp = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const normalized = Number(amount);
        if (!Number.isFinite(normalized) || normalized < minTopUp) {
            setError(`Minimum top-up is ${minTopUp}`);
            return;
        }
        if (!txId.trim()) {
            setError(t('wallet.txIdError'));
            return;
        }

        try {
            await axiosInstance.post('/wallet/topup-request', { amount: normalized, txId: txId.trim() });
            setAmount('');
            setTxId('');
            setSuccess(t('wallet.topUpRequestSuccess'));
            loadRequests();
        } catch (err: any) {
            const message = err.response?.data?.message || t('wallet.topUpError');
            setError(message);
        }
    };

    const transactionLabel = (type: WalletTransaction['type']) => {
        const labels: Record<WalletTransaction['type'], string> = {
            TOP_UP: t('wallet.transactionTypes.topUp'),
            HOLD: t('wallet.transactionTypes.hold'),
            RELEASE: t('wallet.transactionTypes.release'),
            CHARGE: t('wallet.transactionTypes.charge'),
            BOOKING_FEE: t('wallet.transactionTypes.bookingFee'),
            REFUND: t('wallet.transactionTypes.refund')
        };
        return labels[type] || type;
    };

    const transactionReasonLabel = (reason?: string) => {
        if (!reason) return '';
        const labels: Record<string, string> = {
            BOOKING_FEE_HOLD: t('wallet.transactionReasons.bookingFeeHold'),
            NO_SHOW_HOLD: t('wallet.transactionReasons.noShowHold'),
            BOOKING_FEE_CHARGE: t('wallet.transactionReasons.bookingFeeCharge'),
            PENALTY_CHARGE: t('wallet.transactionReasons.penaltyCharge'),
            BOOKING_FEE_RELEASE: t('wallet.transactionReasons.bookingFeeRelease'),
            PENALTY_RELEASE: t('wallet.transactionReasons.penaltyRelease'),
            NO_SHOW_RELEASE: t('wallet.transactionReasons.noShowRelease'),
            LATE_CANCEL_RELEASE: t('wallet.transactionReasons.lateCancelRelease'),
            TOP_UP: t('wallet.transactionReasons.topUp')
        };
        return labels[reason] || reason;
    };

    const isCredit = (type: WalletTransaction['type']) => ['TOP_UP', 'RELEASE', 'REFUND'].includes(type);
    const totalPages = Math.max(1, Math.ceil(transactionsTotal / transactionsLimit));

    return (
        <Layout>
            <div className="max-w-3xl mx-auto mt-6 px-4 sm:mt-8">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-5 sm:p-6 border-b border-gray-100 bg-gray-50/50">
                        <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">{t('wallet.title')}</h2>
                        <p className="text-sm sm:text-base text-gray-500 mt-1">{t('wallet.subtitle')}</p>
                    </div>

                    <div className="p-5 sm:p-6 space-y-6">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="bg-blue-50 border border-blue-100 text-blue-700 px-4 py-3 rounded-xl text-sm sm:text-base font-medium leading-relaxed">
                                {t('wallet.policyNote')}
                            </div>
                            <div className="bg-white border border-gray-100 rounded-xl p-4 text-center">
                                <div className="text-xs uppercase tracking-wider text-gray-400 font-bold">
                                    {t('wallet.telebirrLabel')}
                                </div>
                                <div className="mt-2 text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-wide">
                                    {import.meta.env.VITE_TELEBIRR_NUMBER || t('wallet.telebirrPlaceholder')}
                                </div>
                            </div>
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

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="p-5 rounded-2xl border border-gray-100 bg-white shadow-sm">
                                <div className="text-xs uppercase tracking-wider text-gray-400 font-bold">{t('wallet.balance')}</div>
                                <div className="mt-2 text-3xl sm:text-4xl font-extrabold text-gray-900">
                                    {wallet ? wallet.walletBalance.toFixed(2) : '—'}
                                </div>
                            </div>
                            <div className="p-5 rounded-2xl border border-gray-100 bg-white shadow-sm">
                                <div className="text-xs uppercase tracking-wider text-gray-400 font-bold">{t('wallet.hold')}</div>
                                <div className="mt-2 text-3xl sm:text-4xl font-extrabold text-gray-900">
                                    {wallet ? wallet.walletHold.toFixed(2) : '—'}
                                </div>
                            </div>
                        </div>

                        <form onSubmit={handleTopUp} className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('wallet.amountLabel')}</label>
                                <input
                                    type="number"
                                    min={minTopUp}
                                    step="1"
                                    className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl text-base focus:border-blue-500 focus:bg-white outline-none transition-all"
                                    placeholder={t('wallet.amountPlaceholder')}
                                    value={amount}
                                    onChange={e=>setAmount(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider ml-1">{t('wallet.txIdLabel')}</label>
                                <input
                                    type="text"
                                    className="w-full border-2 border-gray-50 bg-gray-50/50 p-3.5 rounded-xl text-base focus:border-blue-500 focus:bg-white outline-none transition-all"
                                    placeholder={t('wallet.txIdPlaceholder')}
                                    value={txId}
                                    onChange={e=>setTxId(e.target.value)}
                                />
                            </div>
                            <button type="submit" className="w-full bg-blue-600 text-white p-4 rounded-xl font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-[0.98]">
                                {t('wallet.topUpButton')}
                            </button>
                        </form>
                        <div className="pt-4 border-t border-gray-100">
                            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                                <h4 className="text-sm font-bold text-gray-700">{t('wallet.transactionsTitle')}</h4>
                                <div className="flex items-center gap-2 text-xs text-gray-500">
                                    <span>{t('wallet.perPage')}</span>
                                    <select
                                        value={transactionsLimit}
                                        onChange={e => {
                                            setTransactionsLimit(Number(e.target.value));
                                            setTransactionsPage(1);
                                        }}
                                        className="border border-gray-200 rounded-lg px-2 py-1 text-xs"
                                    >
                                        {[5, 10, 25].map(value => (
                                            <option key={value} value={value}>{value}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            {transactions.length === 0 ? (
                                <p className="text-sm text-gray-500">{t('wallet.noActivity')}</p>
                            ) : (
                                <>
                                    <div className="space-y-2">
                                        {transactions.map(tx => (
                                            <div key={tx._id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-gray-100 rounded-lg p-3 text-sm">
                                                <div>
                                                <div className="font-semibold text-gray-900">{transactionLabel(tx.type)}</div>
                                                {tx.reason && (
                                                    <div className="text-xs text-gray-500">{transactionReasonLabel(tx.reason)}</div>
                                                )}
                                                {tx.appointmentId?.serviceId?.name && (
                                                    <div className="text-xs text-gray-500">
                                                        {tx.appointmentId.serviceId.name} {tx.appointmentId.serviceId.providerName ? `• ${tx.appointmentId.serviceId.providerName}` : ''}
                                                    </div>
                                                )}
                                                    <div className="text-xs text-gray-400">
                                                        {tx.appointmentId?.appointmentDate
                                                            ? new Date(tx.appointmentId.appointmentDate).toLocaleString()
                                                            : new Date(tx.createdAt).toLocaleString()}
                                                    </div>
                                                    <div className="text-xs text-gray-400">
                                                        {t('wallet.transactionAt')}: {new Date(tx.createdAt).toLocaleString()}
                                                    </div>
                                                </div>
                                                <div className={`text-sm font-bold ${isCredit(tx.type) ? 'text-emerald-600' : 'text-red-600'}`}>
                                                    {isCredit(tx.type) ? '+' : '-'}{tx.amount} {t('common.birr')}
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
                        <div className="pt-4 border-t border-gray-100">
                            <h4 className="text-sm font-bold text-gray-700 mb-3">{t('wallet.topUpHistory')}</h4>
                            {requests.length === 0 ? (
                                <p className="text-sm text-gray-500">{t('wallet.noTopUps')}</p>
                            ) : (
                                <div className="space-y-2">
                                    {requests.map(req => (
                                        <div key={req._id} className="flex items-center justify-between border border-gray-100 rounded-lg p-3 text-sm">
                                            <div>
                                                <div className="font-semibold">{req.amount} {t('common.birr')}</div>
                                                <div className="text-gray-500 text-xs">{t('wallet.txLabel')}: {req.txId}</div>
                                                {req.declineReason && (
                                                    <div className="text-xs text-red-500">{req.declineReason}</div>
                                                )}
                                                <div className="text-gray-400 text-xs">{new Date(req.createdAt).toLocaleString()}</div>
                                            </div>
                                            <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                                                req.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' :
                                                req.status === 'DECLINED' ? 'bg-red-100 text-red-700' :
                                                'bg-amber-100 text-amber-700'
                                            }`}>
                                                {t(`wallet.status.${req.status.toLowerCase()}`)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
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
                                    Cancel booking
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Layout>
    );
}
