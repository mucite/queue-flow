import { Stethoscope, type LucideIcon } from 'lucide-react';

/**
 * Service sectors. Teraye is for the health sector only (clinics, dental and
 * eye clinics, diagnostic centres and labs, hospital outpatient departments),
 * so there is one. Values must match the backend's list (queue-flow-api
 * src/config/categories.ts); opening another sector is adding it to both.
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

// Where a called number goes. A patient is sent to room 3; a desk the clinic
// named itself ("Window 2") keeps its own word.
const WINDOW: CallPoint = { am: 'መስኮት', en: 'window', amPlural: 'መስኮቶች', enPlural: 'windows', amVerb: 'ይሂዱ', amThe: 'መስኮቱ' };
const ROOM: CallPoint = { am: 'ክፍል', en: 'room', amPlural: 'ክፍሎች', enPlural: 'rooms', amVerb: 'ይግቡ', amThe: 'ክፍሉ' };

export const SERVICE_CATEGORIES: CategoryInfo[] = [
    { value: 'HEALTH', icon: Stethoscope, label: 'Health & Clinics', labelAm: 'ጤና እና ክሊኒኮች', short: 'Health', point: ROOM },
];

export const CATEGORY_INFO: Record<string, CategoryInfo> =
    Object.fromEntries(SERVICE_CATEGORIES.map(c => [c.value, c]));

/** What a sector calls the place a number is sent to: a room for health, else a window. */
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
