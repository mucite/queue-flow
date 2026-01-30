import { formatProviderDisplay } from '../../utils/providerDisplay';
import type { ProviderInfo } from '../../utils/providerDisplay';

interface ProviderDisplayProps {
    provider: ProviderInfo;
    variant?: 'default' | 'compact' | 'inline';
    className?: string;
}

/**
 * Display provider information with a business name prominent and representative name smaller
 */
export default function ProviderDisplay({ provider, variant = 'default', className = '' }: ProviderDisplayProps) {
    const { businessName, representativeName } = formatProviderDisplay(provider);

    if (variant === 'inline') {
        return (
            <span className={className}>
                {businessName}
                {representativeName && (
                    <span className="text-gray-500 text-xs ml-1">
                        ({representativeName})
                    </span>
                )}
            </span>
        );
    }

    if (variant === 'compact') {
        return (
            <div className={className}>
                <div className="font-semibold text-sm">{businessName}</div>
                {representativeName && (
                    <div className="text-xs text-gray-500">{representativeName}</div>
                )}
            </div>
        );
    }

    // Default variant - two lines with clear hierarchy
    return (
        <div className={className}>
            <div className="font-bold text-gray-900">{businessName}</div>
            {representativeName && (
                <div className="text-xs text-gray-500">by {representativeName}</div>
            )}
        </div>
    );
}