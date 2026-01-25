import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Login from './pages/Login';
import Register from './pages/Register';
import BookAppointment from './pages/BookAppointment';
import QueueStatus from './pages/QueueStatus';
import StaffQueue from './pages/StaffQueue';
import AdminDashboard from './pages/AdminDashboard';
import Wallet from './pages/Wallet';
import ProviderDashboard from './pages/ProviderDashboard';
import ProviderRegister from './pages/ProviderRegister';
import QueueDisplay from './pages/QueueDisplay';
import { getDefaultRoute, getRoleFromToken } from './utils/auth';

function App() {
    const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
    const [role, setRole] = useState<string | null>(getRoleFromToken(localStorage.getItem('token')) || localStorage.getItem('role'));

    useEffect(() => {
        const handleStorageChange = () => {
            const nextToken = localStorage.getItem('token');
            const nextRole = getRoleFromToken(nextToken) || localStorage.getItem('role');
            setToken(nextToken);
            setRole(nextRole);
            if (nextRole) {
                localStorage.setItem('role', nextRole);
            } else if (!nextToken) {
                localStorage.removeItem('role');
            }
        };

        window.addEventListener('storage', handleStorageChange);
        // Custom event for same-window updates
        window.addEventListener('auth-change', handleStorageChange);

        return () => {
            window.removeEventListener('storage', handleStorageChange);
            window.removeEventListener('auth-change', handleStorageChange);
        };
    }, []);

    return (
        <Router>
            <Routes>
                <Route path="/display/:serviceId" element={<QueueDisplay />} />
                {!token ? (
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
                        {role === 'ADMIN' && <Route path="/admin" element={<AdminDashboard />} />}
                        {role === 'PROVIDER' && <Route path="/provider" element={<ProviderDashboard />} />}
                        <Route path="/" element={<Navigate to={getDefaultRoute(role)} />} />
                        <Route path="*" element={<Navigate to={getDefaultRoute(role)} />} />
                    </>
                )}
                <Route path="/provider/register" element={<ProviderRegister />} />
            </Routes>
        </Router>
    );
}

export default App;
