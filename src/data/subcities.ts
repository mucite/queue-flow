/**
 * Official list of Addis Ababa Subcities
 * Source: https://www.aacrrsa.gov.et/subcities
 * Updated: 2026
 */

export interface SubCity {
    id: string;
    nameEn: string;
    nameAm: string;
}

/**
 * Complete list of 11 Addis Ababa subcities with English and Amharic names
 */
export const ADDIS_ABABA_SUBCITIES: SubCity[] = [
    {
        id: 'addis-ketema',
        nameEn: 'Addis Ketema',
        nameAm: 'አዲስ ከተማ'
    },
    {
        id: 'akaki-kaliti',
        nameEn: 'Akaki Kaliti',
        nameAm: 'አቃቂ ቃሊቲ'
    },
    {
        id: 'arada',
        nameEn: 'Arada',
        nameAm: 'አራዳ'
    },
    {
        id: 'bole',
        nameEn: 'Bole',
        nameAm: 'ቦሌ'
    },
    {
        id: 'gulele',
        nameEn: 'Gulele',
        nameAm: 'ጉለሌ'
    },
    {
        id: 'kirkos',
        nameEn: 'Kirkos',
        nameAm: 'ቂርቆስ'
    },
    {
        id: 'kolfe-keraniyo',
        nameEn: 'Kolfe Keraniyo',
        nameAm: 'ኮልፌ ቀራንዮ'
    },
    {
        id: 'lemi-kura',
        nameEn: 'Lemi Kura',
        nameAm: 'ለሚ ኩራ'
    },
    {
        id: 'lideta',
        nameEn: 'Lideta',
        nameAm: 'ልደታ'
    },
    {
        id: 'nifas-silk-lafto',
        nameEn: 'Nifas Silk Lafto',
        nameAm: 'ንፋስ ስልክ ላፍቶ'
    },
    {
        id: 'yeka',
        nameEn: 'Yeka',
        nameAm: 'የካ'
    }
];

/**
 * Get subcity display name based on current language
 */
export function getSubCityName(subCityId: string, language: 'en' | 'am'): string {
    const subCity = ADDIS_ABABA_SUBCITIES.find(sc => sc.id === subCityId);
    if (!subCity) return subCityId;
    return language === 'am' ? subCity.nameAm : subCity.nameEn;
}

/**
 * Get all subcity names for dropdown (language-aware)
 */
export function getSubCityOptions(language: 'en' | 'am'): string[] {
    return ADDIS_ABABA_SUBCITIES.map(sc => language === 'am' ? sc.nameAm : sc.nameEn);
}

/**
 * Legacy support: Get English names only (for backwards compatibility)
 */
export function getSubCityOptionsEnglish(): string[] {
    return ADDIS_ABABA_SUBCITIES.map(sc => sc.nameEn);
}