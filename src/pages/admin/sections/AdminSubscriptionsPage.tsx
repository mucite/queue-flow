import { useState } from 'react';
import AdminSubscriptions from '../../../components/admin/AdminSubscriptions';

export default function AdminSubscriptionsPage() {
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    return (
        <div className="space-y-4">
            {error && (
                <div className="rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800">
                    {error}
                </div>
            )}
            {success && (
                <div className="rounded-lg border px-4 py-3 text-sm bg-green-50 border-green-200 text-green-800">
                    {success}
                </div>
            )}
            <AdminSubscriptions onError={setError} onSuccess={setSuccess} />
        </div>
    );
}