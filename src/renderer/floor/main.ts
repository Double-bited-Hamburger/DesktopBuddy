import type { Frame } from '../../core/sprite/types'
import { FLOOR_STRIP_PX } from '../../core/toys/snowfield'
import type { FloorView } from '../../shared/ipc'
import { loadSprite } from '../shared/sprites'

/** The fallen snow's colors: a white crust on top, pale blue snow, a cooler shade underneath. */
const CRUST = '#ffffff'
const SNOW = '#e4ecf7'
const SHADE = '#c3d0e6'
/** The snow burst of a knocked-over snowman: one frame this long each. */
const BURST_STEP_MS = 140

async function frames(category: string, name: string): Promise<readonly Frame[]> {
  try {
    return (await loadSprite(category, name)).frames
  } catch {
    return [] // not baked yet: drawn without it
  }
}

// The floor strip (1.2.5): a wide, short window along the bottom of the duck's screen, on the
// taskbar. It draws what main sends (the snow, the laser dot, snowmen) and nothing else: no
// timers, no animation of its own except a snowman's short burst. Click-through, except that the
// cursor over a snowman makes main let it take clicks (Windows and macOS forward mouse moves).
async function main(): Promise<void> {
  const canvas = document.getElementById('floor') as HTMLCanvasElement
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas is unavailable')
  // Listen before loading anything: main sends the first view as soon as the page has loaded, and
  // on a screen without the duck the next one may be a minute away.
  let early: FloorView | undefined
  let show = (next: FloorView) => {
    early = next
  }
  window.buddy.floor.onView((next) => show(next))
  const [dotFrames, snowmanFrames, burstFrames] = await Promise.all([
    frames('toys', 'laser-dot'),
    frames('toys', 'snowman'),
    frames('emotes', 'snow-burst'),
  ])
  const dot = dotFrames[0]
  const snowman = snowmanFrames.find((f) => f.name === 'snowman') ?? snowmanFrames[0]
  const waving = snowmanFrames.find((f) => f.name === 'snowman-wave') ?? snowman
  let view: FloorView = { scale: 3, snow: [], dot: null, snowmen: [], burst: null }
  let burst: { x: number; step: number } | undefined
  let burstTimer: ReturnType<typeof setTimeout> | undefined
  let over = false

  const stamp = (frame: Frame | undefined, x: number, y: number) => {
    if (!frame) return
    const image = new ImageData(
      frame.data as Uint8ClampedArray<ArrayBuffer>,
      frame.width,
      frame.height,
    )
    // putImageData would wipe the snow under the sprite's empty pixels: go through a bitmap.
    const off = new OffscreenCanvas(frame.width, frame.height)
    off.getContext('2d')?.putImageData(image, 0, 0)
    ctx.drawImage(off, Math.round(x), Math.round(y))
  }

  /** The duck's scale (main sends it): Windows may make the window a few px bigger than asked
   * at fractional DPI, so the canvas is sized exactly, from the top-left, never stretched. */
  const scale = () => Math.max(1, view.scale)
  const columns = () => Math.max(1, Math.floor(window.innerWidth / scale()))
  const snowmanLeft = (x: number) => x - Math.floor((snowman?.width ?? 0) / 2)

  const draw = () => {
    const width = columns()
    if (canvas.width !== width || canvas.height !== FLOOR_STRIP_PX) {
      canvas.width = width
      canvas.height = FLOOR_STRIP_PX
    }
    canvas.style.width = `${width * scale()}px`
    canvas.style.height = `${FLOOR_STRIP_PX * scale()}px`
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    // Snowmen first: the snow in front buries their feet a little.
    for (const man of view.snowmen) {
      const frame = man.wave ? waving : snowman
      if (frame) stamp(frame, snowmanLeft(man.x), FLOOR_STRIP_PX - frame.height)
    }
    const snow = view.snow
    for (let x = 0; x < snow.length && x < width; x++) {
      const h = snow[x] ?? 0
      if (h <= 0) continue
      const top = FLOOR_STRIP_PX - h
      ctx.fillStyle = CRUST
      ctx.fillRect(x, top, 1, 1)
      if (h > 1) {
        ctx.fillStyle = SNOW
        ctx.fillRect(x, top + 1, 1, h - 1)
      }
      if (h > 2) {
        ctx.fillStyle = SHADE
        ctx.fillRect(x, FLOOR_STRIP_PX - 1, 1, 1)
      }
    }
    if (burst) {
      const frame = burstFrames[burst.step]
      if (frame)
        stamp(frame, burst.x - Math.floor(frame.width / 2), FLOOR_STRIP_PX - frame.height - 2)
    }
    if (view.dot !== null && dot) stamp(dot, view.dot - 1, FLOOR_STRIP_PX - dot.height - 1)
  }

  const nextBurst = () => {
    if (!burst) return
    burst = burst.step + 1 < burstFrames.length ? { ...burst, step: burst.step + 1 } : undefined
    draw()
    burstTimer = burst ? setTimeout(nextBurst, BURST_STEP_MS) : undefined
  }

  show = (next) => {
    view = next
    if (next.burst !== null && burstFrames.length > 0) {
      clearTimeout(burstTimer)
      burst = { x: next.burst, step: 0 }
      burstTimer = setTimeout(nextBurst, BURST_STEP_MS)
    }
    if (view.snowmen.length === 0) setOver(false)
    draw()
  }

  /** The snowman under a window point, by its box. */
  const snowmanAt = (clientX: number, clientY: number): number => {
    if (!snowman) return -1
    const x = clientX / scale()
    const y = clientY / scale()
    return view.snowmen.findIndex((man) => {
      const frame = man.wave ? waving : snowman
      const left = snowmanLeft(man.x)
      return (
        frame !== undefined &&
        x >= left &&
        x < left + frame.width &&
        y >= FLOOR_STRIP_PX - frame.height
      )
    })
  }
  const setOver = (next: boolean) => {
    if (next === over) return
    over = next
    window.buddy.floor.hover(next)
  }
  document.addEventListener('mousemove', (e) => {
    setOver(view.snowmen.length > 0 && snowmanAt(e.clientX, e.clientY) >= 0)
  })
  document.addEventListener('mouseleave', () => setOver(false))
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    const index = snowmanAt(e.clientX, e.clientY)
    if (index >= 0) window.buddy.floor.pop(index)
  })
  window.addEventListener('resize', draw)
  if (early) show(early)
  else draw()
}

main().catch((error) => console.error('Floor failed to start', error))
