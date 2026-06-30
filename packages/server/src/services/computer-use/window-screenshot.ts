import { execFile } from 'child_process';
import { promisify } from 'util';
import sharp from 'sharp';

const execAsync = promisify(execFile);

function buildWindowScreenshotScript(hwnd: string): string {
  return `
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class DpiH { [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); }' -ErrorAction SilentlyContinue
[DpiH]::SetProcessDPIAware() | Out-Null

Add-Type -TypeDefinition '
  using System;
  using System.Runtime.InteropServices;
  using System.Drawing;
  public class WinCapture {
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hWnd, IntPtr hdcBlt, uint nFlags);
    [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr hWnd, ref RECT lpRect);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, ref RECT lpRect);
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left, Top, Right, Bottom; }
  }
' -ErrorAction SilentlyContinue

Add-Type -AssemblyName System.Drawing

$hwnd = [IntPtr]::new(${hwnd})
$rect = New-Object WinCapture+RECT
[WinCapture]::GetWindowRect($hwnd, [ref]$rect) | Out-Null
$w = $rect.Right - $rect.Left
$h = $rect.Bottom - $rect.Top
if ($w -le 0 -or $h -le 0) { $w = 800; $h = 600 }

$bmp = New-Object System.Drawing.Bitmap($w, $h)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$hdc = $g.GetHdc()
[WinCapture]::PrintWindow($hwnd, $hdc, 2) | Out-Null
$g.ReleaseHdc($hdc)
$g.Dispose()
$ms = New-Object System.IO.MemoryStream
$bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
[Convert]::ToBase64String($ms.ToArray())
$ms.Dispose()
`;
}

export async function captureWindow(hwnd: string): Promise<{ buffer: Buffer; width: number; height: number }> {
  const script = buildWindowScreenshotScript(hwnd);
  const { stdout } = await execAsync('powershell', ['-NoProfile', '-Command', script], {
    maxBuffer: 50 * 1024 * 1024,
  });
  const lines = stdout.trim().split('\n');
  const b64 = lines[lines.length - 1].trim();
  const buf = Buffer.from(b64, 'base64');
  const metadata = await sharp(buf).metadata();
  return { buffer: buf, width: metadata.width!, height: metadata.height! };
}
