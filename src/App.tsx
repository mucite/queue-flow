import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect, lazy, Suspense } from 'react';
import { getDefaultRoute } from './utils/auth';
import NetworkStatus from './components/NetworkStatus';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import MaintenanceMode from './components/MaintenanceMode';

// Lazy load route components for code splitting
const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const SetupAuthenticator = lazy(() => import('./pages/SetupAuthenticator'));
const VerifyTOTP = lazy(() => import('./pages/VerifyTOTP'));
const BackupCodes = lazy(() => import('./pages/BackupCodes'));
const RecoverWith2FA = lazy(() => import('./pages/RecoverWith2FA'));
const BookAppointment = lazy(() => import('./pages/BookAppointment'));
const PaymentSuccess = lazy(() => import('./pages/PaymentSuccess'));
const QueueStatus = lazy(() => import('./pages/QueueStatus'));
const StaffQueue = lazy(() => import('./pages/StaffQueue'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const Wallet = lazy(() => import('./pages/Wallet'));
const ProviderDashboard = lazy(() => import('./pages/ProviderDashboard'));
const SubscriptionPaymentSuccess = lazy(() => import('./pages/SubscriptionPaymentSuccess'));
const ProviderRegister = lazy(() => import('./pages/ProviderRegister'));
const QueueDisplay = lazy(() => import('./pages/QueueDisplay'));
const ProviderStaffAudit = lazy(() => import('./pages/ProviderStaffAudit'));
const AdminCustomerAudit = lazy(() => import('./pages/AdminCustomerAudit'));
const AdminProviderAudit = lazy(() => import('./pages/AdminProviderAudit'));
const AdminAuditStats = lazy(() => import('./pages/AdminAuditStats'));
const FINVerification = lazy(() => import('./pages/FINVerification'));
const FINAuth = lazy(() => import('./pages/FINAuth'));
const FINSetPassword = lazy(() => import('./pages/FINSetPassword'));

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
                            <Route path="/backup-codes" element={<BackupCodes />} />
                            <Route path="/recover-2fa" element={<RecoverWith2FA />} />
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
                            <Route path="/backup-codes" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/recover-2fa" element={<Navigate to={getDefaultRoute(role)} replace />} />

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
