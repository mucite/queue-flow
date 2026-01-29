/**
 * Utility functions for displaying provider information consistently across the app
 * Shows business name prominently with representative name smaller
 */

export interface ProviderInfo {
    businessName?: string;
    providerName?: string;
    firstName?: string;
    fatherName?: string;
    grandfatherName?: string;
}

/**
 * Format provider display name with business name prominent
 * @param provider - Provider information object
 * @returns Object with businessName and representativeName
 */
export function formatProviderDisplay(provider: ProviderInfo): {
    businessName: string;
    representativeName: string;
} {
    const businessName = provider.businessName || provider.providerName || 'N/A';

    // Build representative name from firstName and fatherName
    let representativeName = '';
    if (provider.firstName && provider.fatherName) {
        representativeName = `${provider.firstName} ${provider.fatherName}`;
    } else if (provider.firstName) {
        representativeName = provider.firstName;
    }

    return {
        businessName,
        representativeName
    };
}

/**
 * Get inline display format: "BUSINESS NAME (Representative Name)"
 */
export function getProviderInlineDisplay(provider: ProviderInfo): string {
    const { businessName, representativeName } = formatProviderDisplay(provider);

    if (representativeName) {
        return `${businessName} (${representativeName})`;
    }
    return businessName;
}

/**
 * Get business name only (for backwards compatibility)
 */
export function getProviderBusinessName(provider: ProviderInfo): string {
    return provider.businessName || provider.providerName || 'N/A';
}

/**
 * Get representative name only
 */
export function getProviderRepresentativeName(provider: ProviderInfo): string {
    const { representativeName } = formatProviderDisplay(provider);
    return representativeName || '';
}
