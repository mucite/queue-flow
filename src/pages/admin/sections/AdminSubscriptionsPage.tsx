import { useState } from 'react';
import AdminSubscriptions from '../../../components/admin/AdminSubscriptions';

export default function AdminSubscriptionsPage() {
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    return (
        <div className="space-y-4">
            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                    {error}
                </div>
            )}
            {success && (
                <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-xl text-sm font-medium">
                    {success}
                </div>
            )}
            <AdminSubscriptions onError={setError} onSuccess={setSuccess} />
        </div>
    );
}