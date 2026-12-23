import { HEADPHONES_SPOT, SNACK_SPOTS } from '../../core/anim/spots'
import { alphaAt, composeLayers, mirrorX } from '../../core/sprite/compositor'
import type { Frame } from '../../core/sprite/types'
import { STAGE_SIZE } from '../../core/stage'
import type { Loadout, VisitorView } from '../../shared/ipc'
import type { DressedDuck } from '../shared/outfit'
import { drawDressed, loadDressedDuck } from '../shared/outfit'
import { loadSprite } from '../shared/sprites'

/** A blink now and then, the visitor's only timer. */
const BLINK_EVERY_MS = 4500
const BLINK_MS = 180

const canvas = document.getElementById('stage') as HTMLCanvasElement
const say = document.getElementById('say') as HTMLParagraphElement
const tag = document.getElementById('tag') as HTMLParagraphElement
canvas.width = STAGE_SIZE
canvas.height = STAGE_SIZE
const ctx = canvas.getContext('2d')

/** What is on the canvas, for the hit-test: only the duck's own pixels take the mouse. */
let shownImage: Frame | undefined
let dressed: DressedDuck | undefined
let dressedFor = ''
let headphones: Frame | undefined
let view: VisitorView | undefined
let blinking = false
/** A shared snack: the bread and how many pecks are left (odd = head down). */
let bread: Frame | undefined
let pecks = 0
let played = 0

async function dress(look: Loadout): Promise<void> {
  const key = JSON.stringify(look)
  if (key === dressedFor) return
  dressedFor = key
  dressed = await loadDressedDuck(look)
  headphones ??= (await loadSprite('toys', 'headphones')).frames[0]
  bread ??= (await loadSprite('toys', 'bread')).frames[0]
}

function draw(): void {
  if (!ctx || !dressed || !view) return
  const pose = pecks % 2 ? 'peck' : view.away ? 'sit' : blinking ? 'blink' : 'idle'
  const image = drawDressed(dressed, pose) ?? drawDressed(dressed, 'idle')
  if (!image) return
  let frame: Frame = { name: 'visitor', anchors: {}, ...image }
  if (view.music && headphones)
    frame = {
      name: 'visitor',
      anchors: {},
      ...composeLayers(STAGE_SIZE, STAGE_SIZE, [
        { frame, offset: { x: 0, y: 0 } },
        { frame: headphones, offset: HEADPHONES_SPOT },
      ]),
    }
  if (pecks > 0 && bread)
    frame = {
      name: 'visitor',
      anchors: {},
      ...composeLayers(STAGE_SIZE, STAGE_SIZE, [
        { frame, offset: { x: 0, y: 0 } },
        { frame: bread, offset: SNACK_SPOTS.bread.ground },
      ]),
    }
  // It faces left, towards your duck.
  const shown = mirrorX(frame)
  shownImage = { ...frame, ...shown }
  ctx.putImageData(
    new ImageData(shown.data as Uint8ClampedArray<ArrayBuffer>, shown.width, shown.height),
    0,
    0,
  )
}

function blink(): void {
  setTimeout(
    () => {
      blinking = true
      draw()
      setTimeout(() => {
        blinking = false
        draw()
        blink()
      }, BLINK_MS)
    },
    BLINK_EVERY_MS * (0.6 + Math.random() * 0.8),
  )
}

// --- together with your duck -------------------------------------------------------------
const PECK_MS = 260
function perform(kind: 'hop' | 'snack'): void {
  if (kind === 'hop') {
    canvas.classList.remove('hop')
    void canvas.offsetWidth // start the animation over
    canvas.classList.add('hop')
    return
  }
  const running = pecks > 0
  pecks = 9
  draw()
  if (running) return
  const step = setInterval(() => {
    pecks--
    draw()
    if (pecks <= 0) clearInterval(step)
  }, PECK_MS)
}

// --- picked up with the mouse -------------------------------------------------------------
// The window is click-through except on the duck's own pixels and its name.
let over = false
let holding = false
const isOver = (e: MouseEvent): boolean => {
  const box = tag.getBoundingClientRect()
  if (e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top) {
    if (e.clientY <= box.bottom) return true
  }
  const at = canvas.getBoundingClientRect()
  if (!shownImage || at.width === 0) return false
  const scale = at.width / STAGE_SIZE
  const x = Math.floor((e.clientX - at.left) / scale)
  const y = Math.floor((e.clientY - at.top) / scale)
  return alphaAt(shownImage, x, y) > 0
}
const setOver = (next: boolean) => {
  if (next === over) return
  over = next
  document.body.classList.toggle('over', next)
  window.buddy.visitor.hover(next)
}
document.addEventListener('pointermove', (e) => {
  if (!holding) setOver(isOver(e))
})
document.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !isOver(e)) return
  holding = true
  ;(e.target as Element).setPointerCapture(e.pointerId)
  window.buddy.visitor.grab()
})
const letGo = () => {
  if (!holding) return
  holding = false
  window.buddy.visitor.drop()
}
document.addEventListener('pointerup', letGo)
document.addEventListener('pointercancel', letGo)
document.addEventListener('contextmenu', (e) => {
  e.preventDefault()
  if (isOver(e)) window.buddy.visitor.menu()
})
document.documentElement.addEventListener('pointerleave', () => {
  if (!holding) setOver(false)
})

window.buddy.visitor.onShow(async (next, scale) => {
  view = next
  const size = `${STAGE_SIZE * scale}px`
  canvas.style.width = size
  canvas.style.height = size
  // At a screen's edge the duck goes all the way, the texts stay on screen.
  canvas.style.transform = `translateX(${next.shift ?? 0}px)`
  tag.style.transform = canvas.style.transform
  tag.textContent = `${next.music ? '♪ ' : ''}${next.name || '?'}`
  tag.classList.toggle('away', next.away)
  const line = next.say ?? (next.music?.song ? `♪ ${next.music.song}` : '')
  say.textContent = line
  say.hidden = !line
  await dress(next.look)
  draw()
  if (next.act && next.act.n !== played) {
    played = next.act.n
    perform(next.act.kind)
  }
})
blink()
