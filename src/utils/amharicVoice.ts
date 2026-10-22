/**
 * Amharic calls from recorded clips.
 *
 * Browsers rarely have an Amharic text-to-speech voice, so the board said the
 * English half only. Instead it joins short recordings in public/voice/am/:
 * "ቁጥር · አስራ · ሁለት · ወደ · ክፍል · ሁለት · ይግቡ". Thirty-odd words cover every
 * ticket and room number up to 999,999 (ሺህ for the thousands). A clip that was never recorded is simply
 * not used (ይሂዱ "go" is missing, so a window or chair gets እባክዎ ይቅረቡ
 * "please come" instead). Re-recording a word means replacing its file.
 */

const CLIP_NAMES = [
    'number', 'to',
    '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'asra',
    '20', '30', '40', '50', '60', '70', '80', '90', '100', '1000',
    'room', 'window', 'chair', 'office',
    'room-the', 'window-the', 'chair-the', 'office-the',
    'enter', 'go', 'please-come',
] as const;

export type Clips = Map<string, AudioBuffer>;

/** Fetch and decode every clip there is; missing ones are left out. */
export const loadAmharicClips = async (ctx: AudioContext): Promise<Clips> => {
    const clips: Clips = new Map();
    await Promise.all(CLIP_NAMES.map(async name => {
        try {
            const res = await fetch(`/voice/am/${name}.mp3`);
            if (!res.ok) return;
            clips.set(name, await ctx.decodeAudioData(await res.arrayBuffer()));
        } catch {
            // Not recorded, or not decodable: that word is not available
        }
    }));
    return clips;
};

/** 1–999,999 as clip names, the way Amharic says them; null outside that range. */
export const numberClips = (n: number): string[] | null => {
    if (!Number.isInteger(n) || n < 1 || n > 999_999) return null;
    const thousands = Math.floor(n / 1000);
    if (thousands > 0) {
        // አንድ ሺህ, ሁለት ሺህ ሶስት መቶ, አስራ ሁለት ሺህ ...
        const rest = n % 1000;
        return [...hundredsClips(thousands), '1000', ...(rest ? hundredsClips(rest) : [])];
    }
    return hundredsClips(n);
};

/** 1–999 */
const hundredsClips = (n: number): string[] => {
    const out: string[] = [];
    const hundreds = Math.floor(n / 100);
    if (hundreds === 1) out.push('100');                     // መቶ
    else if (hundreds > 1) out.push(String(hundreds), '100'); // ሁለት መቶ
    const rest = n % 100;
    if (rest === 0) return out;
    if (rest < 10) out.push(String(rest));
    else if (rest === 10) out.push('10');                     // አስር
    else if (rest < 20) out.push('asra', String(rest - 10));  // አስራ ሁለት
    else {
        out.push(String(Math.floor(rest / 10) * 10));         // ሃያ
        if (rest % 10) out.push(String(rest % 10));           // ሃያ አንድ
    }
    return out;
};

type Place = 'room' | 'window' | 'chair' | 'office';

/**
 * The place a call names, and its number: from the desk's own label when it
 * has one ("Window 2", "ክፍል 3", "Room 12"), else the sector's word and the
 * desk's position. A label with no number ("Dr. Hana") is said by position.
 */
export const placeOf = (sectorPlace: string, label: string | undefined, deskNumber: number): { place: Place; n: number } => {
    const fallback = (['room', 'window', 'chair', 'office'] as const).find(p => p === sectorPlace) ?? 'room';
    const text = (label ?? '').trim();
    const digits = text.match(/(\d+)\s*$/);
    if (!digits) return { place: fallback, n: deskNumber };
    const place: Place =
        /window|መስኮት/i.test(text) ? 'window'
        : /chair|ወንበር/i.test(text) ? 'chair'
        : /office|ቢሮ/i.test(text) ? 'office'
        : /room|ክፍል/i.test(text) ? 'room'
        : fallback;
    return { place, n: Number(digits[1]) };
};

/**
 * The clips for one call, or null when a needed one is missing (the caller
 * then falls back to whatever voice the device has).
 */
export const callClips = (clips: Clips, ticket: number, desk: { place: Place; n: number } | null, sectorPlace: string): string[] | null => {
    const num = numberClips(ticket);
    if (!num) return null;
    const place = desk?.place ?? ((['room', 'window', 'chair', 'office'] as const).find(p => p === sectorPlace) ?? 'room');
    // Rooms and offices are entered; windows and chairs are gone to, or,
    // without that recording, approached
    const verb = place === 'room' || place === 'office' ? ['enter'] : ['go', 'please-come'];
    const verbClip = verb.find(v => clips.has(v));
    let seq: string[] | null;
    if (desk) {
        const deskNum = numberClips(desk.n);
        seq = deskNum && verbClip ? ['number', ...num, 'to', place, ...deskNum, verbClip] : null;
    } else {
        seq = verbClip ? ['number', ...num, 'to', `${place}-the`, verbClip] : null;
    }
    return seq && seq.every(name => clips.has(name)) ? seq : null;
};

/** Play clips back to back; resolves when the last one ends. */
export const playClips = (ctx: AudioContext, clips: Clips, names: string[], gapSeconds = 0.04): Promise<void> =>
    new Promise(resolve => {
        let at = ctx.currentTime + 0.05;
        names.forEach((name, i) => {
            const buffer = clips.get(name)!;
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);
            source.start(at);
            if (i === names.length - 1) source.onended = () => resolve();
            at += buffer.duration + gapSeconds;
        });
    });
