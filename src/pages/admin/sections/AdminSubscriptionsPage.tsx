import { useState } from 'react';
import AdminSubscriptions from '../../../components/admin/AdminSubscriptions';

export default function AdminSubscriptionsPage() {
    const [, setError] = useState('');

    return (
        <AdminSubscriptions
            onError={setError}
            onSuccess={(msg) => {
                setError('');
                console.log('Success:', msg);
            }}
        />
    );
}
