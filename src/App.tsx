import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect, lazy, Suspense } from 'react';
import { getDefaultRoute } from './utils/auth';
import NetworkStatus from './components/NetworkStatus';
import PWAInstallPrompt from './components/PWAInstallPrompt';

// Lazy load route components for code splitting
const Login = lazy(() => import('./pages/Login'));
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
            <Suspense fallback={<LoadingFallback />}>
                <Routes>
                    <Route path="/display/:serviceId" element={<QueueDisplay />} />
                    {/* Public payment success route - accessible after Chapa redirect */}
                    <Route path="/payment-success" element={<PaymentSuccess />} />
                    {/* Public FIN authentication routes - MANDATORY for customers */}
                    <Route path="/fin-auth" element={<FINAuth />} />
                    <Route path="/fin-auth/set-password" element={<FINSetPassword />} />
                    {!isAuthenticated ? (
                        <>
                            <Route path="/login" element={<Login />} />
                            <Route path="/" element={<Navigate to="/fin-auth" />} />
                            <Route path="*" element={<Navigate to="/fin-auth" />} />
                        </>
                    ) : (
                        <>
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
                            <Route path="/" element={<Navigate to={getDefaultRoute(role)} />} />
                            <Route path="*" element={<Navigate to={getDefaultRoute(role)} />} />
                        </>
                    )}
                    <Route path="/provider/register" element={<ProviderRegister />} />
                </Routes>
            </Suspense>
        </Router>
    );
}

export default App;
