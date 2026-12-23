import koffi from 'koffi'
import { logError } from './log'

const HKEY_CURRENT_USER = -2147483647 // 0x80000001 as Windows sign-extends it
const KEY_READ = 0x20019
const RRF_RT_REG_QWORD = 0x40
const MICROPHONE =
  'SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\microphone'
const MAX_APPS = 500
const MAX_NAME = 512

/**
 * Whether some app is using the microphone right now (a call, a recording): what Windows itself
 * notes for its taskbar microphone icon (a stop time of 0 means "still in use"). Only yes or no
 * leaves here, never which app. Elsewhere, or if unreadable, the answer is no.
 */
export function windowsInCall(): () => boolean {
  if (process.platform !== 'win32') return () => false
  try {
    const advapi32 = koffi.load('advapi32.dll')
    const openKey = advapi32.func(
      'int32_t __stdcall RegOpenKeyExW(intptr_t key, str16 subKey, uint32_t options, uint32_t access, _Out_ intptr_t* result)',
    )
    const enumKey = advapi32.func(
      'int32_t __stdcall RegEnumKeyExW(intptr_t key, uint32_t index, _Out_ uint16_t* name, _Inout_ uint32_t* size, void* reserved, void* type, void* typeSize, void* time)',
    )
    const getValue = advapi32.func(
      'int32_t __stdcall RegGetValueW(intptr_t key, str16 subKey, str16 value, uint32_t flags, void* type, _Out_ uint64_t* data, _Inout_ uint32_t* size)',
    )
    const closeKey = advapi32.func('int32_t __stdcall RegCloseKey(intptr_t key)')

    /** Every app under `path`: true when one has started using it and not stopped. */
    const anyUsing = (path: string, nested: string | undefined): boolean => {
      const out = [0]
      if (openKey(HKEY_CURRENT_USER, path, 0, KEY_READ, out) !== 0) return false
      const key = out[0] as number
      try {
        const name = new Uint16Array(MAX_NAME)
        for (let index = 0; index < MAX_APPS; index++) {
          const length = [MAX_NAME]
          if (enumKey(key, index, name, length, null, null, null, null) !== 0) break
          const app = String.fromCharCode(...name.subarray(0, length[0]))
          if (app === nested) continue
          const stop = [1]
          const size = [8]
          const read = getValue(key, app, 'LastUsedTimeStop', RRF_RT_REG_QWORD, null, stop, size)
          if (read === 0 && Number(stop[0]) === 0) return true
        }
        return false
      } finally {
        closeKey(key)
      }
    }
    return () =>
      anyUsing(MICROPHONE, 'NonPackaged') || anyUsing(`${MICROPHONE}\\NonPackaged`, undefined)
  } catch (error) {
    logError('Call check unavailable, calls are not noticed', error)
    return () => false
  }
}
