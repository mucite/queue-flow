import { createContext, useContext } from 'react';
import type { ProviderDashboardContextType } from './ProviderDashboardContext';

export type IdType = 'FAYDA' | 'KEBELE' | 'PASSPORT' | 'DRIVER_LICENSE';

export const ID_TYPE_LABELS: Record<IdType, { en: string; am: string }> = {
    FAYDA: { en: 'Fayda (National Digital ID)', am: 'ፋይዳ (ብሔራዊ ዲጂታል መታወቂያ)' },
    KEBELE: { en: 'Kebele ID', am: 'የቀበሌ መታወቂያ' },
    PASSPORT: { en: 'Passport', am: 'ፓስፖርት' },
    DRIVER_LICENSE: { en: "Driver's License", am: 'የመንጃ ፈቃድ' }
};

export const ProviderDashboardContext = createContext<ProviderDashboardContextType | undefined>(undefined);

export function useProviderDashboard() {
    const context = useContext(ProviderDashboardContext);
    if (context === undefined) {
        throw new Error('useProviderDashboard must be used within a ProviderDashboardProvider');
    }
    return context;
}
