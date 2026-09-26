import { Banknote, Car, Globe, GraduationCap, Landmark, Package, Scale, Scissors, Smartphone, Stethoscope, type LucideIcon } from 'lucide-react';

/**
 * Service sectors, in the order the booking page and the sign-up form show
 * them: roughly how much queueing each sees in Addis. Values must match the
 * backend's list (queue-flow-api src/config/categories.ts).
 */
export interface CategoryInfo {
    value: string;
    icon: LucideIcon;
    label: string;
    labelAm: string;
    /** Short noun for a single business's page, e.g. "Clinic" */
    short: string;
    /** Where a called number goes, on the queue screen. Defaults to a window. */
    point?: CallPoint;
}

export interface CallPoint {
    am: string;
    en: string;
    /** "go" in Amharic; a clinic room is entered, not gone to */
    amVerb: string;
}

const WINDOW: CallPoint = { am: 'መስኮት', en: 'window', amVerb: 'ይሂዱ' };

export const SERVICE_CATEGORIES: CategoryInfo[] = [
    { value: 'HEALTH', icon: Stethoscope, label: 'Health & Clinics', labelAm: 'ጤና እና ክሊኒኮች', short: 'Health', point: { am: 'ክፍል', en: 'room', amVerb: 'ይግቡ' } },
    { value: 'GOVERNMENT', icon: Landmark, label: 'Government Offices', labelAm: 'የመንግስት ተቋማት', short: 'Government office' },
    { value: 'BANKING', icon: Banknote, label: 'Banking & Finance', labelAm: 'ባንክ እና ፋይናንስ', short: 'Bank' },
    { value: 'TELECOM_UTILITIES', icon: Smartphone, label: 'Telecom & Utilities', labelAm: 'ቴሌኮም እና መሠረተ ልማት', short: 'Telecom & Utilities' },
    { value: 'TRANSPORT', icon: Car, label: 'Transport & Vehicles', labelAm: 'ትራንስፖርት እና ተሽከርካሪ', short: 'Transport' },
    { value: 'BEAUTY', icon: Scissors, label: 'Beauty & Personal Care', labelAm: 'ውበት እና የግል እንክብካቤ', short: 'Salon & Beauty', point: { am: 'ወንበር', en: 'chair', amVerb: 'ይሂዱ' } },
    { value: 'EDUCATION', icon: GraduationCap, label: 'Education', labelAm: 'ትምህርት', short: 'Education' },
    { value: 'LEGAL', icon: Scale, label: 'Legal & Notary', labelAm: 'ሕግ እና ሰነድ ማረጋገጫ', short: 'Legal & Notary' },
    { value: 'EMBASSY', icon: Globe, label: 'Embassies & Visas', labelAm: 'ኤምባሲ እና ቪዛ', short: 'Embassy' },
    { value: 'OTHER', icon: Package, label: 'Other Services', labelAm: 'ሌሎች አገልግሎቶች', short: 'Service' },
];

export const CATEGORY_INFO: Record<string, CategoryInfo> =
    Object.fromEntries(SERVICE_CATEGORIES.map(c => [c.value, c]));

/** What a sector calls the place a number is sent to: room, chair or window. */
export const callPoint = (category?: string): CallPoint =>
    (category && CATEGORY_INFO[category]?.point) || WINDOW;
