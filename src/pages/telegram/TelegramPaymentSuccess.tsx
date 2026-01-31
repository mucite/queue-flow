import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axiosInstance from '../../api/axios';

export default function TelegramPaymentSuccess() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'failed' | 'pending'>('loading');
  const [paymentDetails, setPaymentDetails] = useState<any>(null);
  const [error, setError] = useState('');
  const [tg, setTg] = useState<any>(null);

  useEffect(() => {
    // Initialize Telegram WebApp
    const telegram = window.Telegram?.WebApp;
    if (telegram) {
      telegram.ready();
      telegram.expand();
      setTg(telegram);
    }

    const paymentId = searchParams.get('paymentId');

    if (!paymentId) {
      setStatus('failed');
      setError('Payment ID not found');
      return;
    }

    const checkStatus = async () => {
      try {
        const response = await axiosInstance.get(`/payments/payment-status/${paymentId}`);
        const data = response.data;

        if (data.status === 'COMPLETED') {
          setStatus('success');
          setPaymentDetails(data);
        } else if (data.status === 'PENDING') {
          // Still processing, check again in 2 seconds
          setTimeout(checkStatus, 2000);
        } else {
          setStatus('failed');
          setError('Payment failed or was cancelled');
        }
      } catch (err: any) {
        console.error('Payment verification error:', err);
        setStatus('failed');
        setError(err.response?.data?.message || 'Failed to verify payment');
      }
    };

    checkStatus();
  }, [searchParams]);

  const handleBackToApp = () => {
    // Close the external browser and return to Telegram app
    if (tg) {
      // Telegram WebApp will automatically return to the mini app
      // The mini app will detect the return via visibilitychange event
      tg.close();
    } else {
      // Fallback: redirect to telegram app URL with appointments view
      window.location.href = '/telegram?view=appointments';
    }
  };

  if (status === 'loading' || status === 'pending') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-50">
        <div className="flex flex-col items-center px-4">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mb-4"></div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2 text-center">
            ክፍያዎን በማረጋገጥ ላይ
          </h2>
          <p className="text-gray-600 text-center">Verifying your payment...</p>
          <p className="text-sm text-gray-500 mt-4 text-center">እባክዎ ይጠብቁ • Please wait</p>
        </div>
      </div>
    );
  }

  if (status === 'failed') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-orange-50 p-4">
        <div className="max-w-md w-full">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
            <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">
              ክፍያው አልተሳካም
            </h2>
            <p className="text-lg font-semibold text-gray-700 mb-1">Payment Failed</p>
            <p className="text-gray-600 mb-6 text-sm">
              {error || 'The payment could not be completed'}
            </p>
            <div className="space-y-3">
              <button
                onClick={handleBackToApp}
                className="w-full bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 font-bold transition"
              >
                ወደ Telegram ተመለስ • Back to Telegram
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-emerald-50 p-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
          <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">
            ክፍያ ተሳክቷል! 🎉
          </h2>
          <p className="text-lg font-semibold text-gray-700 mb-1">Payment Successful!</p>
          <p className="text-gray-600 mb-6 text-sm">
            ቀጠሮዎ ተያዝቷል • Your appointment has been booked
          </p>

          {paymentDetails && (
            <div className="bg-gray-50 rounded-xl p-4 mb-6 text-left space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">ጠቅላላ • Total Paid</span>
                <span className="font-bold text-gray-900">{paymentDetails.totalAmount} ብር</span>
              </div>
              {paymentDetails.debtCleared > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">የተከፈለ ዕዳ • Debt Cleared</span>
                  <span className="font-bold text-green-600">{paymentDetails.debtCleared} ብር</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">የመያዣ ክፍያ • Booking Fee</span>
                <span className="font-bold text-gray-900">{paymentDetails.bookingFeePaid} ብር</span>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <button
              onClick={handleBackToApp}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-4 rounded-xl hover:from-blue-700 hover:to-indigo-700 font-bold transition shadow-lg"
            >
              ቀጠሮዎችን ይመልከቱ • View My Appointments
            </button>
            <p className="text-xs text-gray-500">
              ይህን ገጽ መዝጋት ይችላሉ • You can close this page
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
