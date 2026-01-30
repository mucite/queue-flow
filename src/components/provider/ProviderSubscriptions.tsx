import { memo } from 'react';
import ThreeTierSubscription from '../subscriptions/ThreeTierSubscription';

const ProviderSubscriptions = memo(function ProviderSubscriptions() {
    return <ThreeTierSubscription />;
});

export default ProviderSubscriptions;