/*
 * Straight-to-printer receipts over ESC/POS, so the kiosk can tell the printer
 * to cut. Receipt printers have no Amharic font, so the ticket is drawn on a
 * canvas and sent as a black-and-white raster image, then fed and cut.
 *
 * The browser can't reach an Ethernet printer or a USB printer owned by its
 * Windows driver, so the bytes go to the print helper the kiosk launcher
 * starts on the same PC (utils/kiosk/print-bridge.ps1), which passes them on.
 */

// 80 mm paper on a 203 dpi head prints 72 mm = 576 dots
export const PAPER_DOTS = 576;
export const BRIDGE_PORT = 9123;
const BRIDGE_URL = `http://localhost:${BRIDGE_PORT}`;

const ESC = 0x1b;
const GS = 0x1d;
// Rows per raster command; some printers choke on one huge image
const BAND_ROWS = 128;

/* ---- Print helper ---- */

/** Is the launcher's print helper running on this PC? */
export async function hasPrintBridge() {
    try {
        const res = await fetch(`${BRIDGE_URL}/`, { signal: AbortSignal.timeout(1500) });
        return res.ok;
    } catch {
        return false;
    }
}

/** Send raw ESC/POS bytes to the printer. Throws if the helper or printer fails. */
export async function sendToPrinter(data: Uint8Array<ArrayBuffer>) {
    const res = await fetch(`${BRIDGE_URL}/print`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: data,
        signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(await res.text().catch(() => `Print failed (${res.status})`));
}

/* ---- ESC/POS encoding ---- */

/** Canvas → init, raster image in bands, feed, cut. */
export function canvasToEscPos(canvas: HTMLCanvasElement): Uint8Array<ArrayBuffer> {
    const ctx = canvas.getContext('2d')!;
    const { width, height } = canvas;
    const px = ctx.getImageData(0, 0, width, height).data;
    const bytesPerRow = Math.ceil(width / 8);

    const out: number[] = [ESC, 0x40]; // ESC @ initialise
    for (let top = 0; top < height; top += BAND_ROWS) {
        const rows = Math.min(BAND_ROWS, height - top);
        // GS v 0 m xL xH yL yH: raster bit image, normal size
        out.push(GS, 0x76, 0x30, 0, bytesPerRow & 0xff, bytesPerRow >> 8, rows & 0xff, rows >> 8);
        for (let y = top; y < top + rows; y++) {
            for (let bx = 0; bx < bytesPerRow; bx++) {
                let byte = 0;
                for (let bit = 0; bit < 8; bit++) {
                    const x = bx * 8 + bit;
                    if (x >= width) continue;
                    const i = (y * width + x) * 4;
                    // Transparent counts as white; dark pixels print
                    const lum = px[i + 3] < 128 ? 255 : 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
                    if (lum < 128) byte |= 0x80 >> bit;
                }
                out.push(byte);
            }
        }
    }
    // GS V 65 n: feed to the cutter (plus n dots) and cut
    out.push(GS, 0x56, 0x41, 0x10);
    return Uint8Array.from(out);
}

/* ---- Drawing ---- */

export interface ReceiptLine {
    text: string;
    size: number;
    bold?: boolean;
    gapBefore?: number;
}

const FONT_STACK = "Manrope, 'Segoe UI', 'Noto Sans Ethiopic', Nyala, Ebrima, sans-serif";

const wrap = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number) => {
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line = '';
    for (const w of words) {
        const next = line ? `${line} ${w}` : w;
        if (line && ctx.measureText(next).width > maxWidth) {
            lines.push(line);
            line = w;
        } else {
            line = next;
        }
    }
    if (line) lines.push(line);
    return lines;
};

/** Centered lines of text on a white canvas the width of the paper. */
export async function drawReceipt(lines: ReceiptLine[], width = PAPER_DOTS): Promise<HTMLCanvasElement> {
    await document.fonts?.ready.catch(() => undefined);
    const pad = 16;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    const font = (l: ReceiptLine) => `${l.bold ? 800 : 500} ${l.size}px ${FONT_STACK}`;

    // Lay out first to know the height
    const laid: { text: string; font: string; y: number }[] = [];
    let y = pad;
    for (const l of lines) {
        ctx.font = font(l);
        y += l.gapBefore ?? 0;
        for (const text of wrap(ctx, l.text, width - pad * 2)) {
            const lineHeight = Math.round(l.size * 1.25);
            laid.push({ text, font: font(l), y: y + lineHeight / 2 });
            y += lineHeight;
        }
    }

    canvas.width = width;
    canvas.height = Math.ceil(y + pad);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const l of laid) {
        ctx.font = l.font;
        ctx.fillText(l.text, width / 2, l.y);
    }
    return canvas;
}
