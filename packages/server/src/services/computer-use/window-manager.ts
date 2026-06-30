import { execFile } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(execFile);

export interface WindowInfo {
  hwnd: string;
  title: string;
  processName: string;
}

const LIST_WINDOWS_SCRIPT = `
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class DpiH { [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); }' -ErrorAction SilentlyContinue
[DpiH]::SetProcessDPIAware() | Out-Null
Get-Process | Where-Object { $_.MainWindowTitle -and $_.MainWindowTitle.Length -gt 0 } | ForEach-Object {
  Write-Output "$($_.MainWindowHandle)|$($_.MainWindowTitle)|$($_.ProcessName)"
}
`;

export async function listWindows(): Promise<WindowInfo[]> {
  const { stdout } = await execAsync('powershell', ['-NoProfile', '-Command', LIST_WINDOWS_SCRIPT]);
  return stdout
    .trim()
    .split('\n')
    .filter(Boolean)
    .map(line => {
      const [hwnd, title, processName] = line.trim().split('|');
      return { hwnd, title, processName };
    })
    .filter(w => w.hwnd && w.hwnd !== '0' && w.title);
}

export async function findWindowByApp(appName: string): Promise<WindowInfo | null> {
  const windows = await listWindows();
  const normalized = appName.toLowerCase();
  return windows.find(w =>
    w.title.toLowerCase().includes(normalized) ||
    w.processName.toLowerCase().includes(normalized)
  ) ?? windows.find(w => !['worktrace', 'powershell', 'cmd', 'node', 'code', 'applicationframehost', 'textinputhost', 'windowsterminal'].includes(w.processName.toLowerCase())) ?? null;
}
