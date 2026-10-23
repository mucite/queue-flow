import ProviderProfile from '../shared/ProviderProfile';
import ProviderSubscription from './ProviderSubscription';
import MissedVisitsRule from './MissedVisitsRule';

/** Everything set once and checked rarely: the clinic's details, the plan, the missed-visit rule. */
export default function ProviderAccount() {
    return (
        <div className="space-y-6">
            <ProviderSubscription />
            <ProviderProfile />
            <MissedVisitsRule />
        </div>
    );
}
