import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect, lazy, Suspense } from 'react';
import { getDefaultRoute } from './utils/auth';
import NetworkStatus from './components/system/NetworkStatus';
import PWAInstallPrompt from './components/system/PWAInstallPrompt';
import MaintenanceMode from './components/system/MaintenanceMode';

// Lazy load route components for code splitting
// Customer pages
const Landing = lazy(() => import('./pages/customer/Landing'));
const BookAppointment = lazy(() => import('./pages/customer/BookAppointment'));
const QueueStatus = lazy(() => import('./pages/customer/QueueStatus'));
const Wallet = lazy(() => import('./pages/customer/Wallet'));

// Auth pages
const Login = lazy(() => import('./pages/auth/Login'));
const SetupAuthenticator = lazy(() => import('./pages/auth/SetupAuthenticator'));
const VerifyTOTP = lazy(() => import('./pages/auth/VerifyTOTP'));
const FINVerification = lazy(() => import('./pages/auth/FINVerification'));
const FINAuth = lazy(() => import('./pages/auth/FINAuth'));
const FINSetPassword = lazy(() => import('./pages/auth/FINSetPassword'));

// Admin pages
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminCustomerAudit = lazy(() => import('./pages/admin/AdminCustomerAudit'));
const AdminProviderAudit = lazy(() => import('./pages/admin/AdminProviderAudit'));
const AdminAuditStats = lazy(() => import('./pages/admin/AdminAuditStats'));

// Provider pages
const ProviderDashboard = lazy(() => import('./pages/provider/ProviderDashboard'));
const ProviderRegister = lazy(() => import('./pages/provider/ProviderRegister'));
const ProviderStaffAudit = lazy(() => import('./pages/provider/ProviderStaffAudit'));

// Staff pages
const StaffQueue = lazy(() => import('./pages/staff/StaffQueue'));

// Display pages
const QueueDisplay = lazy(() => import('./pages/display/QueueDisplay'));

// Payment pages
const PaymentSuccess = lazy(() => import('./pages/payment/PaymentSuccess'));
const SubscriptionPaymentSuccess = lazy(() => import('./pages/payment/SubscriptionPaymentSuccess'));

// Telegram Mini App
const TelegramApp = lazy(() => import('./pages/telegram/TelegramApp'));
const TelegramPaymentSuccess = lazy(() => import('./pages/telegram/TelegramPaymentSuccess'));

// Loading fallback component
const LoadingFallback = () => (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 flex items-center justify-center">
        <div className="text-center">
            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]"></div>
            <div className="mt-4 text-slate-600 font-medium">Loading...</div>
        </div>
    </div>
);

function App() {
    const [isAuthenticated, setIsAuthenticated] = useState(() => {
        return Boolean(localStorage.getItem('role'));
    });
    const [role, setRole] = useState<string | null>(localStorage.getItem('role'));

    useEffect(() => {
        const handleStorageChange = () => {
            const storedRole = localStorage.getItem('role');

            if (storedRole) {
                setIsAuthenticated(true);
                setRole(storedRole);
            } else {
                setIsAuthenticated(false);
                setRole(null);
            }
        };

        window.addEventListener('storage', handleStorageChange);
        window.addEventListener('auth-change', handleStorageChange);
        handleStorageChange();

        return () => {
            window.removeEventListener('storage', handleStorageChange);
            window.removeEventListener('auth-change', handleStorageChange);
        };
    }, []);

    return (
        <Router>
            <NetworkStatus />
            <PWAInstallPrompt />
            <MaintenanceMode />
            <Suspense fallback={<LoadingFallback />}>
                <Routes>
                    {/* Always public routes */}
                    <Route path="/display/:serviceId" element={<QueueDisplay />} />
                    <Route path="/payment-success" element={<PaymentSuccess />} />
                    <Route path="/provider/register" element={<ProviderRegister />} />
                    <Route path="/telegram" element={<TelegramApp />} />
                    <Route path="/telegram-payment-success" element={<TelegramPaymentSuccess />} />

                    {!isAuthenticated ? (
                        <>
                            {/* Public routes - only accessible when NOT logged in */}
                            <Route path="/" element={<Landing />} />
                            <Route path="/fin-auth" element={<FINAuth />} />
                            <Route path="/fin-auth/set-password" element={<FINSetPassword />} />
                            <Route path="/login" element={<Login />} />
                            <Route path="/admin/login" element={<AdminLogin />} />
                            <Route path="/setup-authenticator" element={<SetupAuthenticator />} />
                            <Route path="/verify-totp" element={<VerifyTOTP />} />
                            <Route path="*" element={<Navigate to="/" />} />
                        </>
                    ) : (
                        <>
                            {/* Authenticated routes - redirect login pages to dashboard */}
                            <Route path="/" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/login" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/admin/login" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/fin-auth" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/fin-auth/set-password" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/setup-authenticator" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/verify-totp" element={<Navigate to={getDefaultRoute(role)} replace />} />

                            {role === 'CUSTOMER' && (
                                <>
                                    <Route path="/book" element={<BookAppointment />} />
                                    <Route path="/queue" element={<QueueStatus />} />
                                    <Route path="/status" element={<QueueStatus />} />
                                    <Route path="/wallet" element={<Wallet />} />
                                    <Route path="/fin-verify" element={<FINVerification />} />
                                </>
                            )}
                            {role === 'STAFF' && <Route path="/staff" element={<StaffQueue />} />}
                            {role === 'ADMIN' && (
                                <>
                                    <Route path="/admin" element={<AdminDashboard />} />
                                    <Route path="/admin/audit/customers" element={<AdminCustomerAudit />} />
                                    <Route path="/admin/audit/providers" element={<AdminProviderAudit />} />
                                    <Route path="/admin/audit/stats" element={<AdminAuditStats />} />
                                </>
                            )}
                            {role === 'PROVIDER' && (
                                <>
                                    <Route path="/provider" element={<ProviderDashboard />} />
                                    <Route path="/provider/dashboard" element={<ProviderDashboard />} />
                                    <Route path="/provider/audit/staff" element={<ProviderStaffAudit />} />
                                    <Route path="/subscription-payment-success" element={<SubscriptionPaymentSuccess />} />
                                </>
                            )}
                            <Route path="*" element={<Navigate to={getDefaultRoute(role)} replace />} />
                        </>
                    )}
                </Routes>
            </Suspense>
        </Router>
    );
}

export default App;
