import bridgeScript from './print-bridge.ps1?raw';
import { BRIDGE_PORT } from '../escpos';

/*
 * teraye-kiosk.bat for the kiosk PC (Windows). Double-click it, or put a
 * shortcut in shell:startup, and it:
 *   1. starts the print helper (PowerShell below the marker, hidden), which
 *      sends each ticket to the receipt printer with its cut command;
 *   2. opens the kiosk link in Chrome full screen with silent printing.
 * Chrome gets its own profile so the flags apply even when another Chrome
 * window is already open.
 */

const MARKER = '##PS##';
// For cmd: % doubles, and the value sits inside set "NAME=value"
const batValue = (v: string) => v.replace(/%/g, '%%').replace(/"/g, '');

export function buildKioskLauncher({ url, origin, printer }: { url: string; origin: string; printer: string }) {
    // The marker is split in the command itself, so the only whole copy of
    // it in the file is the line where the PowerShell starts
    const markerExpr = `'${MARKER.slice(0, 1)}'+'${MARKER.slice(1)}'`;
    const lines = [
        '@echo off',
        'rem Teraye ticket kiosk: full screen, silent printing, printer cuts each ticket.',
        'rem PRINTER: the receipt printer IP for an Ethernet printer (e.g. 192.168.1.50),',
        'rem or its Windows printer name for USB. Empty = the Windows default printer.',
        `set "URL=${batValue(url)}"`,
        `set "ORIGIN=${batValue(origin)}"`,
        `set "PRINTER=${batValue(printer.trim())}"`,
        `set "BRIDGE_PORT=${BRIDGE_PORT}"`,
        `start "" powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "$s=Get-Content -Raw -LiteralPath '%~f0'; Invoke-Expression $s.Substring($s.LastIndexOf(${markerExpr}))"`,
        'start "" chrome --kiosk --kiosk-printing --no-first-run --disable-session-crashed-bubble --overscroll-history-navigation=0 --user-data-dir="%LOCALAPPDATA%\\TerayeKiosk" "%URL%"',
        'exit /b',
        MARKER,
        bridgeScript,
    ];
    // cmd misreads files with bare LF line endings
    return lines.join('\n').replace(/\r?\n/g, '\r\n');
}
