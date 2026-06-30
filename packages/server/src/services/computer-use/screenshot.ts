import { execFile } from 'child_process';
import { promisify } from 'util';
import sharp from 'sharp';

const execAsync = promisify(execFile);

const SCREENSHOT_SCRIPT = `
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class DpiHelper { [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); }' -ErrorAction SilentlyContinue
[DpiHelper]::SetProcessDPIAware() | Out-Null
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$bmp = New-Object System.Drawing.Bitmap($bounds.Width, $bounds.Height)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
$g.Dispose()
$ms = New-Object System.IO.MemoryStream
$bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
[Convert]::ToBase64String($ms.ToArray())
$ms.Dispose()
`;

export async function captureScreen(): Promise<{ buffer: Buffer; width: number; height: number }> {
  const { stdout } = await execAsync('powershell', ['-NoProfile', '-Command', SCREENSHOT_SCRIPT], {
    maxBuffer: 50 * 1024 * 1024,
  });
  const buf = Buffer.from(stdout.trim(), 'base64');
  const metadata = await sharp(buf).metadata();
  return { buffer: buf, width: metadata.width!, height: metadata.height! };
}

export async function captureThumbnail(buffer: Buffer): Promise<string> {
  const thumb = await sharp(buffer).resize(320).png().toBuffer();
  return thumb.toString('base64');
}

export async function captureForApi(buffer: Buffer): Promise<{ data: string; mediaType: 'image/jpeg' }> {
  const resized = await sharp(buffer).resize(1280).jpeg({ quality: 75 }).toBuffer();
  return { data: resized.toString('base64'), mediaType: 'image/jpeg' };
}

