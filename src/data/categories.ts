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
    /** Where a called number goes: shown on the queue screen, staff screens and the customer's booking */
    point: CallPoint;
}

export interface CallPoint {
    am: string;
    en: string;
    amPlural: string;
    enPlural: string;
    /** "go" in Amharic; a room or office is entered, not gone to */
    amVerb: string;
    /** "the window", for a call with no number: ወደ መስኮቱ ይሂዱ */
    amThe: string;
}

// Each sector's own word, so a patient is sent to room 3, a salon client to
// chair 3, a student to office 3 and a bank customer to window 3.
const WINDOW: CallPoint = { am: 'መስኮት', en: 'window', amPlural: 'መስኮቶች', enPlural: 'windows', amVerb: 'ይሂዱ', amThe: 'መስኮቱ' };
const ROOM: CallPoint = { am: 'ክፍል', en: 'room', amPlural: 'ክፍሎች', enPlural: 'rooms', amVerb: 'ይግቡ', amThe: 'ክፍሉ' };
const CHAIR: CallPoint = { am: 'ወንበር', en: 'chair', amPlural: 'ወንበሮች', enPlural: 'chairs', amVerb: 'ይሂዱ', amThe: 'ወንበሩ' };
const OFFICE: CallPoint = { am: 'ቢሮ', en: 'office', amPlural: 'ቢሮዎች', enPlural: 'offices', amVerb: 'ይግቡ', amThe: 'ቢሮው' };

export const SERVICE_CATEGORIES: CategoryInfo[] = [
    { value: 'HEALTH', icon: Stethoscope, label: 'Health & Clinics', labelAm: 'ጤና እና ክሊኒኮች', short: 'Health', point: ROOM },
    { value: 'GOVERNMENT', icon: Landmark, label: 'Government Offices', labelAm: 'የመንግስት ተቋማት', short: 'Government office', point: WINDOW },
    { value: 'BANKING', icon: Banknote, label: 'Banking & Finance', labelAm: 'ባንክ እና ፋይናንስ', short: 'Bank', point: WINDOW },
    { value: 'TELECOM_UTILITIES', icon: Smartphone, label: 'Telecom & Utilities', labelAm: 'ቴሌኮም እና መሠረተ ልማት', short: 'Telecom & Utilities', point: WINDOW },
    { value: 'TRANSPORT', icon: Car, label: 'Transport & Vehicles', labelAm: 'ትራንስፖርት እና ተሽከርካሪ', short: 'Transport', point: WINDOW },
    { value: 'BEAUTY', icon: Scissors, label: 'Beauty & Personal Care', labelAm: 'ውበት እና የግል እንክብካቤ', short: 'Salon & Beauty', point: CHAIR },
    { value: 'EDUCATION', icon: GraduationCap, label: 'Education', labelAm: 'ትምህርት', short: 'Education', point: OFFICE },
    { value: 'LEGAL', icon: Scale, label: 'Legal & Notary', labelAm: 'ሕግ እና ሰነድ ማረጋገጫ', short: 'Legal & Notary', point: OFFICE },
    { value: 'EMBASSY', icon: Globe, label: 'Embassies & Visas', labelAm: 'ኤምባሲ እና ቪዛ', short: 'Embassy', point: WINDOW },
    { value: 'OTHER', icon: Package, label: 'Other Services', labelAm: 'ሌሎች አገልግሎቶች', short: 'Service', point: WINDOW },
];

export const CATEGORY_INFO: Record<string, CategoryInfo> =
    Object.fromEntries(SERVICE_CATEGORIES.map(c => [c.value, c]));

/** What a sector calls the place a number is sent to: room, chair, office or window. */
export const callPoint = (category?: string): CallPoint =>
    (category && CATEGORY_INFO[category]?.point) || WINDOW;

type Lang = 'en' | 'am' | string;
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** What a desk is called: the provider's own name for it ("204"), else its number. */
export const deskName = (labels: string[] | null | undefined, desk: number): string =>
    labels?.[desk - 1]?.trim() || String(desk);

/**
 * "Room 3" / "ክፍል 3", or just "Room" / "ክፍል" without a number. With the
 * service's own names for its rooms, "Room 204" for room 3.
 */
export const placeLabel = (category: string | undefined, lang: Lang, number?: number | string, labels?: string[] | null): string => {
    const point = callPoint(category);
    const word = lang === 'am' ? point.am : cap(point.en);
    if (number === undefined || number === null || number === '') return word;
    // An own name already says where ("Window 1", "Dr. Hana"); only a bare
    // number needs the sector's word in front ("Room 2", "Room 204")
    const own = typeof number === 'number' ? labels?.[number - 1]?.trim() : '';
    if (own && !/^\d+$/.test(own)) return own;
    return `${word} ${typeof number === 'number' ? deskName(labels, number) : number}`;
};

/** The word inside a sentence: "room" / "ክፍል"; plural "rooms" / "ክፍሎች". */
export const placeWord = (category: string | undefined, lang: Lang, plural = false): string => {
    const point = callPoint(category);
    if (lang === 'am') return plural ? point.amPlural : point.am;
    return plural ? point.enPlural : point.en;
};
