import { execFile } from 'child_process';
import { promisify } from 'util';
import { captureScreen } from './screenshot.js';
import type { ComputerAction } from './types.js';

const execAsync = promisify(execFile);

// PowerShell helper: run a PS command
async function ps(script: string): Promise<string> {
  const { stdout } = await execAsync('powershell', ['-NoProfile', '-Command', script]);
  return stdout.trim();
}

// C# type definition for Win32 mouse input via P/Invoke.
// Each ps() call is a new process, so we always include this.
const WIN_INPUT_TYPE = `
if (-not ([System.Management.Automation.PSTypeName]'WinInput').Type) {
  Add-Type -TypeDefinition '
    using System;
    using System.Runtime.InteropServices;
    public class WinInput {
      [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
      [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
      [DllImport("user32.dll")] public static extern void mouse_event(int dwFlags, int dx, int dy, int dwData, int dwExtraInfo);
      public const int MOUSEEVENTF_LEFTDOWN = 0x02;
      public const int MOUSEEVENTF_LEFTUP = 0x04;
      public const int MOUSEEVENTF_RIGHTDOWN = 0x08;
      public const int MOUSEEVENTF_RIGHTUP = 0x10;
      public const int MOUSEEVENTF_MIDDLEDOWN = 0x20;
      public const int MOUSEEVENTF_MIDDLEUP = 0x40;
      public const int MOUSEEVENTF_WHEEL = 0x0800;
    }
  ' -ErrorAction SilentlyContinue
}
[WinInput]::SetProcessDPIAware() | Out-Null
`;

export async function executeAction(action: ComputerAction): Promise<Buffer> {
  switch (action.action) {
    case 'screenshot':
      // Just capture screen below
      break;

    case 'click': {
      const [x, y] = action.coordinate!;
      await ps(`
        ${WIN_INPUT_TYPE}
        [WinInput]::SetCursorPos(${x}, ${y})
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)
      `);
      break;
    }

    case 'double_click': {
      const [x, y] = action.coordinate!;
      await ps(`
        ${WIN_INPUT_TYPE}
        [WinInput]::SetCursorPos(${x}, ${y})
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)
        Start-Sleep -Milliseconds 50
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)
      `);
      break;
    }

    case 'triple_click': {
      const [x, y] = action.coordinate!;
      await ps(`
        ${WIN_INPUT_TYPE}
        [WinInput]::SetCursorPos(${x}, ${y})
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)
        Start-Sleep -Milliseconds 50
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)
        Start-Sleep -Milliseconds 50
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)
      `);
      break;
    }

    case 'right_click': {
      const [x, y] = action.coordinate!;
      await ps(`
        ${WIN_INPUT_TYPE}
        [WinInput]::SetCursorPos(${x}, ${y})
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_RIGHTDOWN, 0, 0, 0, 0)
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_RIGHTUP, 0, 0, 0, 0)
      `);
      break;
    }

    case 'middle_click': {
      const [x, y] = action.coordinate!;
      await ps(`
        ${WIN_INPUT_TYPE}
        [WinInput]::SetCursorPos(${x}, ${y})
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_MIDDLEDOWN, 0, 0, 0, 0)
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_MIDDLEUP, 0, 0, 0, 0)
      `);
      break;
    }

    case 'type': {
      const text = action.text!;
      // Escape single quotes for PowerShell string embedding
      const escaped = text.replace(/'/g, "''");
      await ps(`
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.Clipboard]::SetText('${escaped}')
        [System.Windows.Forms.SendKeys]::SendWait('^v')
      `);
      break;
    }

    case 'key': {
      const keyText = action.text!;
      const sendKeysStr = convertToSendKeys(keyText);
      // Escape single quotes for PowerShell string
      const escaped = sendKeysStr.replace(/'/g, "''");
      await ps(`
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.SendKeys]::SendWait('${escaped}')
      `);
      break;
    }

    case 'mouse_move': {
      const [x, y] = action.coordinate!;
      await ps(`
        ${WIN_INPUT_TYPE}
        [WinInput]::SetCursorPos(${x}, ${y})
      `);
      break;
    }

    case 'scroll': {
      const [x, y] = action.coordinate!;
      const amount = action.amount ?? 3;
      const wheelDelta = action.direction === 'up' ? 120 * amount : -120 * amount;
      await ps(`
        ${WIN_INPUT_TYPE}
        [WinInput]::SetCursorPos(${x}, ${y})
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_WHEEL, 0, 0, ${wheelDelta}, 0)
      `);
      break;
    }

    case 'left_click_drag': {
      const [sx, sy] = action.start_coordinate ?? action.coordinate!;
      const [ex, ey] = action.coordinate!;
      await ps(`
        ${WIN_INPUT_TYPE}
        [WinInput]::SetCursorPos(${sx}, ${sy})
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
        Start-Sleep -Milliseconds 100
        [WinInput]::SetCursorPos(${ex}, ${ey})
        Start-Sleep -Milliseconds 100
        [WinInput]::mouse_event([WinInput]::MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)
      `);
      break;
    }

    case 'cursor_position':
      // Handled specially in executor — returns text, not screenshot
      break;
  }

  // Wait for UI to update after action
  await new Promise(r => setTimeout(r, 500));

  const { buffer } = await captureScreen();
  return buffer;
}

/**
 * Convert key names to Windows SendKeys format.
 *
 * Examples:
 *   'Return' -> '{ENTER}'
 *   'ctrl+a' -> '^a'
 *   'alt+Tab' -> '%{TAB}'
 *   'BackSpace' -> '{BACKSPACE}'
 *   'ctrl+shift+t' -> '^+t'
 */
function convertToSendKeys(keyText: string): string {
  const parts = keyText.split('+');
  let prefix = '';
  const key = parts[parts.length - 1];

  for (let i = 0; i < parts.length - 1; i++) {
    const mod = parts[i].toLowerCase();
    if (mod === 'ctrl' || mod === 'control') prefix += '^';
    else if (mod === 'alt') prefix += '%';
    else if (mod === 'shift') prefix += '+';
  }

  const keyMap: Record<string, string> = {
    'Return': '{ENTER}', 'Enter': '{ENTER}', 'Tab': '{TAB}',
    'Escape': '{ESC}', 'BackSpace': '{BACKSPACE}', 'Delete': '{DELETE}',
    'Up': '{UP}', 'Down': '{DOWN}', 'Left': '{LEFT}', 'Right': '{RIGHT}',
    'Home': '{HOME}', 'End': '{END}', 'PageUp': '{PGUP}', 'PageDown': '{PGDN}',
    'space': ' ', 'Space': ' ',
    'F1': '{F1}', 'F2': '{F2}', 'F3': '{F3}', 'F4': '{F4}',
    'F5': '{F5}', 'F6': '{F6}', 'F7': '{F7}', 'F8': '{F8}',
    'F9': '{F9}', 'F10': '{F10}', 'F11': '{F11}', 'F12': '{F12}',
  };

  const mapped = keyMap[key] ?? key.toLowerCase();
  return prefix + mapped;
}

/**
 * Get the current cursor position using .NET interop.
 */
export async function getCursorPosition(): Promise<{ x: number; y: number }> {
  const result = await ps(`
    Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class DpiH { [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); }' -ErrorAction SilentlyContinue
    [DpiH]::SetProcessDPIAware() | Out-Null
    Add-Type -AssemblyName System.Windows.Forms
    $p = [System.Windows.Forms.Cursor]::Position
    Write-Output "$($p.X),$($p.Y)"
  `);
  const [x, y] = result.split(',').map(Number);
  return { x, y };
}
