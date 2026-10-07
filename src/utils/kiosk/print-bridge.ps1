# Teraye kiosk print helper (Windows, no install).
#
# The kiosk page can't reach a network printer or a driver-owned USB printer
# by itself, so this listens on localhost and passes the ESC/POS bytes it
# gets (ticket image + cut) straight to the printer:
#   PRINTER = an IP or host[:port]  -> raw TCP, port 9100 by default (Ethernet)
#   PRINTER = a Windows printer name -> RAW job through its queue (USB)
#   PRINTER empty                   -> RAW job to the Windows default printer
# Only the kiosk site (ORIGIN) may use it. Started by teraye-kiosk.bat.

$ErrorActionPreference = 'Stop'
$port = [int]$env:BRIDGE_PORT
$printer = "$env:PRINTER".Trim()
$allowedOrigin = $env:ORIGIN
$latin1 = [Text.Encoding]::GetEncoding(28591)

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class RawPrint {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public class DOCINFO { public string pDocName; public string pOutputFile; public string pDataType; }
    [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool OpenPrinter(string name, out IntPtr h, IntPtr defaults);
    [DllImport("winspool.drv", SetLastError = true)]
    static extern bool ClosePrinter(IntPtr h);
    [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern int StartDocPrinter(IntPtr h, int level, [In] DOCINFO di);
    [DllImport("winspool.drv", SetLastError = true)]
    static extern bool EndDocPrinter(IntPtr h);
    [DllImport("winspool.drv", SetLastError = true)]
    static extern bool StartPagePrinter(IntPtr h);
    [DllImport("winspool.drv", SetLastError = true)]
    static extern bool EndPagePrinter(IntPtr h);
    [DllImport("winspool.drv", SetLastError = true)]
    static extern bool WritePrinter(IntPtr h, byte[] buf, int len, out int written);
    public static void Send(string name, byte[] data) {
        IntPtr h;
        if (!OpenPrinter(name, out h, IntPtr.Zero)) throw new Exception("Printer not found: " + name);
        try {
            DOCINFO di = new DOCINFO();
            di.pDocName = "Teraye ticket";
            di.pDataType = "RAW";
            if (StartDocPrinter(h, 1, di) == 0) throw new Exception("Could not start the print job");
            try {
                StartPagePrinter(h);
                int written;
                if (!WritePrinter(h, data, data.Length, out written) || written != data.Length) throw new Exception("Could not write to the printer");
                EndPagePrinter(h);
            } finally { EndDocPrinter(h); }
        } finally { ClosePrinter(h); }
    }
}
'@

function Send-ToPrinter([byte[]]$data) {
    $name = $printer
    if (-not $name) { $name = (Get-CimInstance Win32_Printer -Filter 'Default=TRUE').Name }
    $installed = Get-CimInstance Win32_Printer | Where-Object { $_.Name -eq $name }
    if ($installed) { [RawPrint]::Send($name, $data); return }

    # Not a Windows printer: a network printer's address
    $hostName, $p = $name.Split(':')
    if (-not $p) { $p = 9100 }
    $tcp = New-Object System.Net.Sockets.TcpClient
    try {
        $tcp.SendTimeout = 5000
        $tcp.Connect($hostName, [int]$p)
        $s = $tcp.GetStream()
        $s.Write($data, 0, $data.Length)
        $s.Flush()
    } finally { $tcp.Close() }
}

function Send-Reply($stream, [string]$status, [string]$text, [string]$origin) {
    $body = [Text.Encoding]::UTF8.GetBytes($text)
    $head = "HTTP/1.1 $status`r`nContent-Type: text/plain; charset=utf-8`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n"
    if ($origin) {
        $head += "Access-Control-Allow-Origin: $origin`r`nVary: Origin`r`nAccess-Control-Allow-Methods: GET, POST, OPTIONS`r`nAccess-Control-Allow-Headers: Content-Type`r`nAccess-Control-Allow-Private-Network: true`r`n"
    }
    $bytes = $latin1.GetBytes("$head`r`n")
    $stream.Write($bytes, 0, $bytes.Length)
    $stream.Write($body, 0, $body.Length)
}

# Fails if another copy is already running on the port: then this one quits
$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $port)
$listener.Start()

while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
        $client.ReceiveTimeout = 5000
        $stream = $client.GetStream()
        $buf = New-Object byte[] 65536
        $ms = New-Object System.IO.MemoryStream
        $headEnd = -1
        while ($headEnd -lt 0) {
            $n = $stream.Read($buf, 0, $buf.Length)
            if ($n -le 0) { break }
            $ms.Write($buf, 0, $n)
            $headEnd = $latin1.GetString($ms.ToArray()).IndexOf("`r`n`r`n")
        }
        if ($headEnd -lt 0) { continue }

        $raw = $ms.ToArray()
        $lines = $latin1.GetString($raw, 0, $headEnd).Split("`r`n", [StringSplitOptions]::RemoveEmptyEntries)
        $method, $path = $lines[0].Split(' ')
        $headers = @{}
        foreach ($l in $lines[1..($lines.Length - 1)]) {
            $i = $l.IndexOf(':')
            if ($i -gt 0) { $headers[$l.Substring(0, $i).Trim().ToLower()] = $l.Substring($i + 1).Trim() }
        }
        $origin = $headers['origin']
        if ($origin -and $origin -ne $allowedOrigin) { Send-Reply $stream '403 Forbidden' 'origin not allowed' ''; continue }

        if ($method -eq 'OPTIONS') { Send-Reply $stream '204 No Content' '' $origin; continue }
        if ($method -eq 'GET') { Send-Reply $stream '200 OK' 'ok' $origin; continue }
        if ($method -ne 'POST' -or $path -ne '/print') { Send-Reply $stream '404 Not Found' 'not found' $origin; continue }

        $length = [int]$headers['content-length']
        $body = New-Object System.IO.MemoryStream
        $start = $headEnd + 4
        $body.Write($raw, $start, $raw.Length - $start)
        while ($body.Length -lt $length) {
            $n = $stream.Read($buf, 0, $buf.Length)
            if ($n -le 0) { break }
            $body.Write($buf, 0, $n)
        }

        try {
            Send-ToPrinter $body.ToArray()
            Send-Reply $stream '200 OK' 'printed' $origin
        } catch {
            Send-Reply $stream '502 Bad Gateway' "$($_.Exception.Message)" $origin
        }
    } catch {
        # A dropped connection shouldn't stop the helper
    } finally {
        $client.Close()
    }
}
