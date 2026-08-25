import { useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axiosInstance from '../../api/axios';
import Layout from '../layout/Layout';

/**
 * Keeps provider-only screens behind a current subscription.
 *
 * A provider who had never subscribed saw the whole dashboard with no prompt at
 * all — SubscriptionBanner returns null when there is no subscription record,
 * so only lapsed providers were ever told anything, and a new one could
 * reasonably conclude the product was free.
 *
 * Wrap outside any data provider so a blocked provider does not fire that
 * screen's requests on the way to being redirected.
 *
 * PAST_DUE still counts as active on the API, so a late payer keeps working and
 * sees the banner rather than being locked out mid-period.
 */
export default function SubscriptionGate({ children }: { children: ReactNode }) {
    const { t } = useTranslation();
    const [state, setState] = useState<'CHECKING' | 'ALLOWED' | 'BLOCKED'>('CHECKING');

    useEffect(() => {
        let cancelled = false;
        axiosInstance.get('/subscriptions/me')
            .then(res => { if (!cancelled) setState(res.data?.active ? 'ALLOWED' : 'BLOCKED'); })
            .catch(() => {
                // Fail open. A network blip must not lock a paying provider out
                // of their own business, and the API enforces its own limits on
                // every request regardless of what this check decided.
                if (!cancelled) setState('ALLOWED');
            });
        return () => { cancelled = true; };
    }, []);

    if (state === 'CHECKING') {
        return (
            <Layout>
                <div className="max-w-6xl mx-auto mt-10 flex justify-center">
                    <div className="flex items-center gap-3 text-gray-500">
                        <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-solid border-emerald-600 border-r-transparent" />
                        {t('common.loading', 'Loading...')}
                    </div>
                </div>
            </Layout>
        );
    }

    if (state === 'BLOCKED') {
        return <Navigate to="/provider/subscribe" replace />;
    }

    return <>{children}</>;
}
