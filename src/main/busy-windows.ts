import koffi from 'koffi'
import { BUSY_STATES } from '../core/care/fullscreen'
import type { Rect } from '../core/types'
import { win32Foreground } from './foreground-windows'
import { logError } from './log'

/** One fullscreen look: Windows' notification state, the foreground app and its window (px). */
export interface FullscreenLook {
  readonly state: number
  readonly process: string | undefined
  /** In physical screen pixels (main turns it into DIPs with screen.screenToDipRect). */
  readonly rect: Rect | undefined
  /** That window's rectangle again later, or undefined once it is closed or hidden. */
  readonly again?: () => Rect | undefined
}

/**
 * For the fullscreen settings: the notification state, and only when it says "busy" the
 * foreground window's rectangle and process name (`GetWindowRect`; no titles, ever). Undefined
 * when unavailable (not Windows, or the calls failed to load).
 */
export function windowsFullscreen(): (() => FullscreenLook) | undefined {
  if (process.platform !== 'win32') return undefined
  try {
    const shell32 = koffi.load('shell32.dll')
    const user32 = koffi.load('user32.dll')
    const query = shell32.func(
      'int32_t __stdcall SHQueryUserNotificationState(_Out_ int32_t* state)',
    )
    // Registers the struct type by name for the signature below.
    koffi.struct('DUCK_RECT', {
      left: 'int32_t',
      top: 'int32_t',
      right: 'int32_t',
      bottom: 'int32_t',
    })
    const getWindowRect = user32.func(
      'bool __stdcall GetWindowRect(void* hWnd, _Out_ DUCK_RECT* rect)',
    )
    const isWindowVisible = user32.func('bool __stdcall IsWindowVisible(void* hWnd)')
    const win32 = win32Foreground()
    if (!win32) return undefined
    const rectOf = (window: unknown): Rect | undefined => {
      const r = { left: 0, top: 0, right: 0, bottom: 0 }
      return window && getWindowRect(window, r)
        ? { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top }
        : undefined
    }
    return () => {
      const out = [0]
      const state = query(out) === 0 ? (out[0] ?? 1) : 1
      if (!BUSY_STATES.has(state)) return { state, process: undefined, rect: undefined }
      const window = win32.window()
      return {
        state,
        process: win32.processOf(window),
        rect: rectOf(window),
        again: () => (window && isWindowVisible(window) ? rectOf(window) : undefined),
      }
    }
  } catch (error) {
    logError('Fullscreen check unavailable, the duck stays as it is', error)
    return undefined
  }
}

/**
 * Asks Windows whether this is a bad moment to pop something up, with one shell32 call through
 * koffi: `SHQueryUserNotificationState`, the same check Windows uses for its own toasts. Reads
 * nothing about which app it is. Elsewhere, or if the call is unavailable, it is never busy.
 */
export function windowsBusy(): () => boolean {
  if (process.platform !== 'win32') return () => false
  try {
    const shell32 = koffi.load('shell32.dll')
    const query = shell32.func(
      'int32_t __stdcall SHQueryUserNotificationState(_Out_ int32_t* state)',
    )
    return () => {
      const state = [0]
      if (query(state) !== 0) return false
      return BUSY_STATES.has(state[0] ?? 0)
    }
  } catch (error) {
    logError('Fullscreen check unavailable, the break buddy may ask during games', error)
    return () => false
  }
}
