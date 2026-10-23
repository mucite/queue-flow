import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom';
import { useState, useEffect, lazy, Suspense } from 'react';
import { getDefaultRoute } from './utils/auth';
import NetworkStatus from './components/system/NetworkStatus';
import MaintenanceMode from './components/system/MaintenanceMode';
import AmharicRoute from './components/system/AmharicRoute';
import OtherTabNotice from './components/system/OtherTabNotice';
import { followOtherTab } from './utils/otherTab';

// Lazy load route components for code splitting
// Customer pages
const Landing = lazy(() => import('./pages/landing/ClinicLanding'));
const BookAppointment = lazy(() => import('./pages/customer/BookAppointment'));
const BookLanding = lazy(() => import('./pages/customer/BookLanding'));
const ClinicBooking = lazy(() => import('./pages/customer/ClinicBooking'));
const ProviderPage = lazy(() => import('./pages/public/ProviderPage'));
const ClinicPoster = lazy(() => import('./pages/public/ClinicPoster'));
const QueueStatus = lazy(() => import('./pages/customer/QueueStatus'));

// Marketing / subscription pages
const Pricing = lazy(() => import('./pages/pricing/Pricing'));
const Legal = lazy(() => import('./pages/legal/Legal'));
const Subscribe = lazy(() => import('./pages/business/Subscribe'));
const ProviderApplicationStatus = lazy(() => import('./pages/business/ProviderApplicationStatus'));

// Auth pages
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const UpgradeAccount = lazy(() => import('./pages/auth/UpgradeAccount'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ChangePassword = lazy(() => import('./pages/auth/ChangePassword'));
const SetupAuthenticator = lazy(() => import('./pages/auth/SetupAuthenticator'));
const VerifyTOTP = lazy(() => import('./pages/auth/VerifyTOTP'));

// Admin pages
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
// Admin section pages (lazy loaded per section for better code splitting)
const AdminOverviewPage = lazy(() => import('./pages/admin/sections/AdminOverviewPage'));
const AdminProvidersPage = lazy(() => import('./pages/admin/sections/AdminProvidersPage'));
const AdminServicesPage = lazy(() => import('./pages/admin/sections/AdminServicesPage'));
const AdminSubscriptionsPage = lazy(() => import('./pages/admin/sections/AdminSubscriptionsPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/sections/AdminUsersPage'));
const AdminSecurityPage = lazy(() => import('./pages/admin/sections/AdminSecurityPage'));
const AdminAuditPage = lazy(() => import('./pages/admin/sections/AdminAuditPage'));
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

// Telegram Mini App pages
const TelegramApp = lazy(() => import('./pages/telegram/TelegramApp'));
const TelegramLogin = lazy(() => import('./pages/telegram/TelegramLogin'));
const TelegramBook = lazy(() => import('./pages/telegram/TelegramBook'));
const TelegramStatus = lazy(() => import('./pages/telegram/TelegramStatus'));

// Business login moved from /admin/login to /business/login. Old bookmarks and
// any links already shared keep working through this redirect, which preserves
// the query string — provider signup passes ?next= through it.
const LegacyAdminLoginRedirect = () => {
    const { search, hash } = useLocation();
    return <Navigate to={`/business/login${search}${hash}`} replace />;
};

// A client-side navigation keeps the window's scroll position, so a link near
// the bottom of one page (Register your business, under the business login)
// opened the next page scrolled to its end. New pages start at the top. A #hash
// link is left to scroll to its section, and back/forward (POP) to the
// browser's own restoration.
const ScrollToTop = () => {
    const { pathname, hash } = useLocation();
    const navigationType = useNavigationType();
    useEffect(() => {
        if (hash || navigationType === 'POP') return;
        window.scrollTo(0, 0);
    }, [pathname, hash, navigationType]);
    return null;
};

// Loading fallback component
const LoadingFallback = () => (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-white to-blue-50 flex items-center justify-center">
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
    const [mustChangePassword, setMustChangePassword] = useState(() => Boolean(localStorage.getItem('must_change_password')));

    useEffect(() => {
        const handleStorageChange = () => {
            const storedRole = localStorage.getItem('role');
            setMustChangePassword(Boolean(localStorage.getItem('must_change_password')));

            if (storedRole) {
                setIsAuthenticated(true);
                setRole(storedRole);
            } else {
                setIsAuthenticated(false);
                setRole(null);
            }
        };

        window.addEventListener('storage', handleStorageChange);
        window.addEventListener('storage', followOtherTab);
        window.addEventListener('auth-change', handleStorageChange);
        handleStorageChange();

        return () => {
            window.removeEventListener('storage', handleStorageChange);
            window.removeEventListener('storage', followOtherTab);
            window.removeEventListener('auth-change', handleStorageChange);
        };
    }, []);

    return (
        <Router>
            <ScrollToTop />
            <NetworkStatus />
            <MaintenanceMode />
            <OtherTabNotice />
            <Suspense fallback={<LoadingFallback />}>
                <Routes>
                    {/* Always public routes */}
                    <Route path="/display/:serviceId" element={<QueueDisplay />} />
                    <Route path="/payment-success" element={<PaymentSuccess />} />
                    <Route path="/provider/register" element={<ProviderRegister />} />
                    <Route path="/business/status" element={<ProviderApplicationStatus />} />
                    <Route path="/pricing" element={<Pricing />} />
                    <Route path="/privacy" element={<Legal kind="privacy" />} />
                    <Route path="/terms" element={<Legal kind="terms" />} />
                    <Route path="/book/clinics" element={<ClinicBooking />} />
                    <Route path="/p/:slug" element={<ProviderPage />} />
                    <Route path="/poster/:slug" element={<ClinicPoster />} />

                    {/* Amharic mirrors of the marketing pages. Separate URLs so
                        they can rank for Amharic queries on their own; the app
                        itself still switches language in place. */}
                    <Route path="/am" element={<AmharicRoute><Landing /></AmharicRoute>} />
                    <Route path="/am/book" element={<AmharicRoute><BookLanding /></AmharicRoute>} />
                    <Route path="/am/book/clinics" element={<AmharicRoute><ClinicBooking /></AmharicRoute>} />
                    <Route path="/am/pricing" element={<AmharicRoute><Pricing /></AmharicRoute>} />
                    <Route path="/am/privacy" element={<AmharicRoute><Legal kind="privacy" /></AmharicRoute>} />
                    <Route path="/am/terms" element={<AmharicRoute><Legal kind="terms" /></AmharicRoute>} />
                    <Route path="/am/provider/register" element={<AmharicRoute><ProviderRegister /></AmharicRoute>} />

                    {/* Telegram Mini App routes — always accessible, self-contained auth */}
                    <Route path="/tg" element={<TelegramApp />} />
                    <Route path="/tg/login" element={<TelegramLogin />} />
                    <Route path="/tg/book" element={<TelegramBook />} />
                    <Route path="/tg/status" element={<TelegramStatus />} />

                    {isAuthenticated && mustChangePassword ? (
                        <>
                            {/* An issued password must be replaced before anything else */}
                            <Route path="/change-password" element={<ChangePassword />} />
                            <Route path="*" element={<Navigate to="/change-password" replace />} />
                        </>
                    ) : !isAuthenticated ? (
                        <>
                            {/* Public routes - only accessible when NOT logged in */}
                            <Route path="/" element={<Landing />} />
                            <Route path="/register" element={<Register />} />
                            <Route path="/login" element={<Login />} />
                            <Route path="/upgrade-account" element={<UpgradeAccount />} />
                            <Route path="/forgot-password" element={<ForgotPassword />} />
                            <Route path="/book" element={<BookLanding />} />
                            <Route path="/business/login" element={<AdminLogin />} />
                            <Route path="/admin/login" element={<LegacyAdminLoginRedirect />} />
                            <Route path="/setup-authenticator" element={<SetupAuthenticator />} />
                            <Route path="/verify-totp" element={<VerifyTOTP />} />
                            <Route path="*" element={<Navigate to="/" />} />
                        </>
                    ) : (
                        <>
                            {/* Authenticated routes - redirect login pages to dashboard */}
                            <Route path="/" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/register" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/login" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/forgot-password" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/business/login" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/admin/login" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/change-password" element={<ChangePassword />} />
                            <Route path="/setup-authenticator" element={<Navigate to={getDefaultRoute(role)} replace />} />
                            <Route path="/verify-totp" element={<Navigate to={getDefaultRoute(role)} replace />} />

                            {role === 'CUSTOMER' && (
                                <>
                                    <Route path="/book" element={<BookAppointment />} />
                                    <Route path="/queue" element={<QueueStatus />} />
                                    <Route path="/status" element={<QueueStatus />} />
                                </>
                            )}
                            {role === 'STAFF' && <Route path="/staff" element={<StaffQueue />} />}
                            {role === 'ADMIN' && (
                                <>
                                    <Route path="/admin" element={<AdminLayout />}>
                                        <Route index element={<AdminOverviewPage />} />
                                        <Route path="providers" element={<AdminProvidersPage />} />
                                        <Route path="services" element={<AdminServicesPage />} />
                                        <Route path="subscriptions" element={<AdminSubscriptionsPage />} />
                                        <Route path="users" element={<AdminUsersPage />} />
                                        <Route path="security" element={<AdminSecurityPage />} />
                                        <Route path="audit" element={<AdminAuditPage />} />
                                    </Route>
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
                                    <Route path="/provider/queue" element={<StaffQueue />} />
                                    <Route path="/provider/subscribe" element={<Subscribe />} />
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
