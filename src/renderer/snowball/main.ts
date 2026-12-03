import type { Frame } from '../../core/sprite/types'
import { BURST_STEP_MS, SNOWBALL_STAGE } from '../../core/toys/snowball'
import { loadSprite } from '../shared/sprites'

async function frames(category: string, name: string): Promise<readonly Frame[]> {
  try {
    return (await loadSprite(category, name)).frames
  } catch {
    return []
  }
}

// One thrown snowball (1.3.0, see src/main/snowball-fight.ts): main moves this little window
// along the arc; the page draws the ball, then the splat when main says it landed. Click-through.
async function main(): Promise<void> {
  const canvas = document.getElementById('snowball') as HTMLCanvasElement
  canvas.width = SNOWBALL_STAGE
  canvas.height = SNOWBALL_STAGE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas is unavailable')
  const [ball, burst] = await Promise.all([
    frames('toys', 'snowball'),
    frames('emotes', 'snow-burst'),
  ])
  const draw = (frame: Frame | undefined) => {
    ctx.clearRect(0, 0, SNOWBALL_STAGE, SNOWBALL_STAGE)
    if (!frame) return
    ctx.putImageData(
      new ImageData(frame.data as Uint8ClampedArray<ArrayBuffer>, frame.width, frame.height),
      Math.floor((SNOWBALL_STAGE - frame.width) / 2),
      Math.floor((SNOWBALL_STAGE - frame.height) / 2),
    )
  }
  draw(ball[0])
  let timers: ReturnType<typeof setTimeout>[] = []
  window.buddy.snowball.onBurst((splat) => {
    for (const timer of timers) clearTimeout(timer)
    timers = []
    if (!splat) {
      draw(ball[0]) // the next ball
      return
    }
    timers = burst.map((frame, step) => setTimeout(() => draw(frame), step * BURST_STEP_MS))
    timers.push(setTimeout(() => draw(undefined), burst.length * BURST_STEP_MS))
  })
}

main().catch((error) => console.error('Snowball failed to start', error))
