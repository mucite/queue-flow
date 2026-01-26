import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect, lazy, Suspense } from 'react';
import { getDefaultRoute } from './utils/auth';
import axios from './api/axios';

// Lazy load route components for code splitting
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const BookAppointment = lazy(() => import('./pages/BookAppointment'));
const QueueStatus = lazy(() => import('./pages/QueueStatus'));
const StaffQueue = lazy(() => import('./pages/StaffQueue'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const Wallet = lazy(() => import('./pages/Wallet'));
const ProviderDashboard = lazy(() => import('./pages/ProviderDashboard'));
const ProviderRegister = lazy(() => import('./pages/ProviderRegister'));
const QueueDisplay = lazy(() => import('./pages/QueueDisplay'));
const ProviderStaffAudit = lazy(() => import('./pages/ProviderStaffAudit'));
const AdminCustomerAudit = lazy(() => import('./pages/AdminCustomerAudit'));
const AdminProviderAudit = lazy(() => import('./pages/AdminProviderAudit'));
const AdminAuditStats = lazy(() => import('./pages/AdminAuditStats'));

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
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [role, setRole] = useState<string | null>(localStorage.getItem('role'));

    useEffect(() => {
        const handleStorageChange = async () => {
            try {
                const res = await axios.get('/users/me');
                const nextRole = res.data?.role ? String(res.data.role).toUpperCase() : null;
                setIsAuthenticated(Boolean(nextRole));
                setRole(nextRole);
                if (nextRole) {
                    localStorage.setItem('role', nextRole);
                } else {
                    localStorage.removeItem('role');
                }
            } catch {
                setIsAuthenticated(false);
                setRole(null);
                localStorage.removeItem('role');
            }
        };

        window.addEventListener('storage', handleStorageChange);
        // Custom event for same-window updates
        window.addEventListener('auth-change', handleStorageChange);
        handleStorageChange();

        return () => {
            window.removeEventListener('storage', handleStorageChange);
            window.removeEventListener('auth-change', handleStorageChange);
        };
    }, []);

    return (
        <Router>
            <Suspense fallback={<LoadingFallback />}>
                <Routes>
                    <Route path="/display/:serviceId" element={<QueueDisplay />} />
                    {!isAuthenticated ? (
                        <>
                            <Route path="/login" element={<Login />} />
                            <Route path="/register" element={<Register />} />
                            <Route path="/" element={<Navigate to="/login" />} />
                            <Route path="*" element={<Navigate to="/login" />} />
                        </>
                    ) : (
                        <>
                            {role === 'CUSTOMER' && (
                                <>
                                    <Route path="/book" element={<BookAppointment />} />
                                    <Route path="/status" element={<QueueStatus />} />
                                    <Route path="/wallet" element={<Wallet />} />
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
