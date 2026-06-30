import { execFile } from 'child_process';
import { promisify } from 'util';
import { captureScreen } from './screenshot.js';
import type { ComputerAction } from './types.js';

const execAsync = promisify(execFile);

async function ps(script: string): Promise<string> {
  const { stdout } = await execAsync('powershell', ['-NoProfile', '-Command', script]);
  return stdout.trim();
}

const WIN_VIRTUAL_TYPE = `
if (-not ([System.Management.Automation.PSTypeName]'WinVirtual').Type) {
  Add-Type -TypeDefinition '
    using System;
    using System.Runtime.InteropServices;
    public class WinVirtual {
      [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
      [DllImport("user32.dll")] public static extern bool PostMessageA(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);
      [DllImport("user32.dll")] public static extern bool SendMessageA(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);
      [DllImport("user32.dll")] public static extern IntPtr FindWindowExA(IntPtr hWndParent, IntPtr hWndChildAfter, string lpszClass, string lpszWindow);
      [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr hWnd, ref RECT lpRect);
      [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, ref RECT lpRect);
      [StructLayout(LayoutKind.Sequential)]
      public struct RECT { public int Left, Top, Right, Bottom; }

      public const uint WM_LBUTTONDOWN = 0x0201;
      public const uint WM_LBUTTONUP = 0x0202;
      public const uint WM_RBUTTONDOWN = 0x0204;
      public const uint WM_RBUTTONUP = 0x0205;
      public const uint WM_MBUTTONDOWN = 0x0207;
      public const uint WM_MBUTTONUP = 0x0208;
      public const uint WM_LBUTTONDBLCLK = 0x0203;
      public const uint WM_MOUSEMOVE = 0x0200;
      public const uint WM_MOUSEWHEEL = 0x020A;
      public const uint WM_KEYDOWN = 0x0100;
      public const uint WM_KEYUP = 0x0101;
      public const uint WM_CHAR = 0x0102;

      public static IntPtr MakeLParam(int x, int y) {
        return (IntPtr)((y << 16) | (x & 0xFFFF));
      }
    }
  ' -ErrorAction SilentlyContinue
}
[WinVirtual]::SetProcessDPIAware() | Out-Null
`;

export async function executeVirtualAction(action: ComputerAction, hwnd: string): Promise<Buffer> {
  const hwndExpr = `[IntPtr]::new(${hwnd})`;

  switch (action.action) {
    case 'screenshot':
      break;

    case 'click': {
      const [x, y] = action.coordinate!;
      await ps(`
        ${WIN_VIRTUAL_TYPE}
        $h = ${hwndExpr}
        $lp = [WinVirtual]::MakeLParam(${x}, ${y})
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_LBUTTONDOWN, [IntPtr]::Zero, $lp) | Out-Null
        Start-Sleep -Milliseconds 50
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_LBUTTONUP, [IntPtr]::Zero, $lp) | Out-Null
      `);
      break;
    }

    case 'double_click': {
      const [x, y] = action.coordinate!;
      await ps(`
        ${WIN_VIRTUAL_TYPE}
        $h = ${hwndExpr}
        $lp = [WinVirtual]::MakeLParam(${x}, ${y})
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_LBUTTONDOWN, [IntPtr]::Zero, $lp) | Out-Null
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_LBUTTONUP, [IntPtr]::Zero, $lp) | Out-Null
        Start-Sleep -Milliseconds 50
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_LBUTTONDBLCLK, [IntPtr]::Zero, $lp) | Out-Null
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_LBUTTONUP, [IntPtr]::Zero, $lp) | Out-Null
      `);
      break;
    }

    case 'right_click': {
      const [x, y] = action.coordinate!;
      await ps(`
        ${WIN_VIRTUAL_TYPE}
        $h = ${hwndExpr}
        $lp = [WinVirtual]::MakeLParam(${x}, ${y})
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_RBUTTONDOWN, [IntPtr]::Zero, $lp) | Out-Null
        Start-Sleep -Milliseconds 50
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_RBUTTONUP, [IntPtr]::Zero, $lp) | Out-Null
      `);
      break;
    }

    case 'middle_click': {
      const [x, y] = action.coordinate!;
      await ps(`
        ${WIN_VIRTUAL_TYPE}
        $h = ${hwndExpr}
        $lp = [WinVirtual]::MakeLParam(${x}, ${y})
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_MBUTTONDOWN, [IntPtr]::Zero, $lp) | Out-Null
        Start-Sleep -Milliseconds 50
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_MBUTTONUP, [IntPtr]::Zero, $lp) | Out-Null
      `);
      break;
    }

    case 'type': {
      const text = action.text!;
      for (const ch of text) {
        const code = ch.charCodeAt(0);
        await ps(`
          ${WIN_VIRTUAL_TYPE}
          $h = ${hwndExpr}
          [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_CHAR, [IntPtr]::new(${code}), [IntPtr]::Zero) | Out-Null
        `);
      }
      break;
    }

    case 'key': {
      const vk = mapKeyToVK(action.text!);
      await ps(`
        ${WIN_VIRTUAL_TYPE}
        $h = ${hwndExpr}
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_KEYDOWN, [IntPtr]::new(${vk}), [IntPtr]::Zero) | Out-Null
        Start-Sleep -Milliseconds 50
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_KEYUP, [IntPtr]::new(${vk}), [IntPtr]::Zero) | Out-Null
      `);
      break;
    }

    case 'mouse_move': {
      const [x, y] = action.coordinate!;
      await ps(`
        ${WIN_VIRTUAL_TYPE}
        $h = ${hwndExpr}
        $lp = [WinVirtual]::MakeLParam(${x}, ${y})
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_MOUSEMOVE, [IntPtr]::Zero, $lp) | Out-Null
      `);
      break;
    }

    case 'scroll': {
      const [x, y] = action.coordinate!;
      const amount = action.amount ?? 3;
      const delta = action.direction === 'up' ? 120 * amount : -120 * amount;
      await ps(`
        ${WIN_VIRTUAL_TYPE}
        $h = ${hwndExpr}
        $wParam = [IntPtr]::new(${delta} -shl 16)
        $lParam = [WinVirtual]::MakeLParam(${x}, ${y})
        [WinVirtual]::PostMessageA($h, [WinVirtual]::WM_MOUSEWHEEL, $wParam, $lParam) | Out-Null
      `);
      break;
    }

    case 'cursor_position':
      break;
  }

  await new Promise(r => setTimeout(r, 500));

  const { buffer } = await captureScreen();
  return buffer;
}

function mapKeyToVK(keyText: string): number {
  const keyMap: Record<string, number> = {
    'Return': 0x0D, 'Enter': 0x0D, 'Tab': 0x09,
    'Escape': 0x1B, 'BackSpace': 0x08, 'Delete': 0x2E,
    'Up': 0x26, 'Down': 0x28, 'Left': 0x25, 'Right': 0x27,
    'Home': 0x24, 'End': 0x23, 'PageUp': 0x21, 'PageDown': 0x22,
    'Space': 0x20, 'space': 0x20,
    'F1': 0x70, 'F2': 0x71, 'F3': 0x72, 'F4': 0x73,
    'F5': 0x74, 'F6': 0x75, 'F7': 0x76, 'F8': 0x77,
    'F9': 0x78, 'F10': 0x79, 'F11': 0x7A, 'F12': 0x7B,
  };
  return keyMap[keyText] ?? keyText.toUpperCase().charCodeAt(0);
}
