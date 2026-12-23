import type { BrowserWindow } from 'electron'
import koffi from 'koffi'
import type { WindowLook } from '../core/care/on-top'
import { isCovered, RaiseGuard } from '../core/care/on-top'
import { logError, logInfo } from './log'

/** What the check asks Windows, by native window handle. */
export interface OnTopApi {
  /** An ordinary window is in front of this one. */
  readonly covered: (handle: Buffer) => boolean
  /** Puts it in front again, without activating or moving it. */
  readonly raise: (handle: Buffer) => void
}

const GW_HWNDPREV = 3
const GWL_EXSTYLE = -20
const WS_EX_TOPMOST = 0x8
const DWMWA_CLOAKED = 14
const HWND_TOPMOST = -1
/** NOSIZE | NOMOVE | NOACTIVATE | NOOWNERZORDER. */
const KEEP_PLACE = 0x1 | 0x2 | 0x10 | 0x200
/** The list can change while we walk it: never loop for long. */
const MAX_WINDOWS = 500

/**
 * Reads the window order through koffi: only whether a window is visible, always on top and
 * cloaked, never which app it is or its title. Undefined when unavailable (not Windows).
 */
export function windowsOnTop(): OnTopApi | undefined {
  if (process.platform !== 'win32') return undefined
  try {
    const user32 = koffi.load('user32.dll')
    const dwmapi = koffi.load('dwmapi.dll')
    const getWindow = user32.func('intptr_t __stdcall GetWindow(intptr_t hWnd, uint32_t cmd)')
    const isVisible = user32.func('bool __stdcall IsWindowVisible(intptr_t hWnd)')
    const getLong = user32.func('int32_t __stdcall GetWindowLongW(intptr_t hWnd, int32_t index)')
    const setPos = user32.func(
      'bool __stdcall SetWindowPos(intptr_t hWnd, intptr_t after, int32_t x, int32_t y, int32_t cx, int32_t cy, uint32_t flags)',
    )
    const getAttribute = dwmapi.func(
      'int32_t __stdcall DwmGetWindowAttribute(intptr_t hWnd, uint32_t attribute, _Out_ int32_t* value, uint32_t size)',
    )
    const look = (window: number): WindowLook => {
      const visible: boolean = isVisible(window)
      const topmost = (getLong(window, GWL_EXSTYLE) & WS_EX_TOPMOST) !== 0
      const value = [0]
      // Only asked when it matters: an ordinary window that claims to be visible.
      const cloaked =
        visible && !topmost && getAttribute(window, DWMWA_CLOAKED, value, 4) === 0 && value[0] !== 0
      return { visible, topmost, cloaked }
    }
    const above = function* (handle: Buffer): Generator<WindowLook> {
      let window: number = getWindow(toNumber(handle), GW_HWNDPREV)
      for (let i = 0; window && i < MAX_WINDOWS; i++) {
        yield look(window)
        window = getWindow(window, GW_HWNDPREV)
      }
    }
    return {
      covered: (handle) => isCovered(above(handle)),
      raise: (handle) => void setPos(toNumber(handle), HWND_TOPMOST, 0, 0, 0, 0, KEEP_PLACE),
    }
  } catch (error) {
    logError('Window order unavailable, the duck may end up behind other windows', error)
    return undefined
  }
}

/** A window handle always fits in 32 bits, also on 64-bit Windows. */
function toNumber(handle: Buffer): number {
  return handle.readUInt32LE(0)
}

type OnTopWindow = Pick<BrowserWindow, 'isVisible' | 'getNativeWindowHandle'>

/** Brings the duck's windows back when Windows left them behind other apps (core/care/on-top). */
export class StayOnTop {
  private readonly guard = new RaiseGuard()
  /** Still the same time behind: logged once, however many tries it takes. */
  private behind = false

  /**
   * `windows`: all that belong in front, newest first (as BrowserWindow.getAllWindows gives them).
   * Don't pick them by isAlwaysOnTop(): it says false for exactly the windows that lost their place.
   */
  constructor(
    private readonly api: OnTopApi,
    private readonly windows: () => readonly OnTopWindow[],
  ) {}

  check(now: number): void {
    const handles = this.windows()
      .filter((w) => w.isVisible())
      .map((w) => w.getNativeWindowHandle())
    const covered = handles.some((handle) => this.api.covered(handle))
    if (covered && !this.behind) logInfo('Behind other windows: coming back to the front')
    this.behind = covered
    if (!this.guard.shouldRaise(covered, now)) return
    for (const handle of handles.reverse()) this.api.raise(handle)
  }
}
