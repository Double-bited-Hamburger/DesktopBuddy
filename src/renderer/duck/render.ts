import {
  AIRBORNE_POSES,
  alternating,
  FLAP_STEP_MS,
  FLOAT_POSE,
  FRAME_SOUNDS,
  HELD_POSES,
  HELD_STEP_MS,
  LAND_MS,
  LAND_POSE,
  lieAt,
  MASKED_NAP,
  NO_FACE_POSES,
  NO_OUTFIT_POSES,
  NOD_POSE,
  SHOCK_POSE,
  SINGED_POSE,
  SIT_DOWN_MS,
  TIRED_POSES,
  TWIRL_FLIP_STEP,
  TWIRL_STEP_MS,
  turnedRound,
} from '../../core/anim/clips'
import type { MotionInput } from '../../core/anim/motion'
import { motionAt } from '../../core/anim/motion'
import { fishAt, laserAt } from '../../core/anim/play'
import {
  ARMCHAIR_SPOT,
  BEAK_NOTE_FROM_FACE,
  BLANKET_SPOT,
  BOOK_PAGE_EVERY_MS,
  BOOK_SPOT,
  BOOK_TURN_MS,
  BOOM_SPOT,
  BUZZ_SPOT,
  CATCH_SPOT,
  CONFETTI_MS,
  CONFETTI_SPOT,
  CONFETTI_STEP_MS,
  CUP_SPOT,
  DIGIT_ADVANCE,
  DIZZY_SPOT,
  DIZZY_STEP_MS,
  DREAM_FROM_HEAD,
  DRIFT_SPOT,
  DUST_SPOT,
  DUST_STEP_MS,
  ESPRESSO_SPOT,
  EXCLAIM_SPOT,
  FISHING_DUCK_SHIFT,
  FLAME_STEP_MS,
  FLOWER_SPOT,
  GLINT_SPOT,
  GLINT_STEP_MS,
  HEADPHONES_SPOT,
  HEART_SPOT,
  HIC_FROM_HEAD,
  headSpot,
  LAPTOP_SPOT,
  LASER_DOT_SPOT,
  LOOK_TURN_MS,
  MAIL_SPOT,
  mirroredX,
  NO_SMOKE_SPOT,
  NOTE_RISE_STEPS,
  NOTE_STEP_MS,
  NOTEBOOK_SPOT,
  NOTES_SPOT,
  PAPER_SPOT,
  PARASOL_SPOT,
  PARASOL_STEP_MS,
  POPCORN_SPOT,
  POPUP_INSET,
  POPUP_MS,
  POPUP_STEP_MS,
  POPUP_Y,
  PUFF_SPOT,
  QUESTION_SPOT,
  ROCKET_LIFT_PX,
  ROCKET_SPOT,
  ROD_SPOT,
  SHOUT_SPOT,
  SNACK_SPOTS,
  SNOW_SPOT,
  SNOW_STEP_MS,
  SNOWBALL_SPOT,
  SOFA_SPOT,
  SPARKLE_SPOT,
  SPARKLE_STEP_MS,
  SPEED_LINES_SPOT,
  SPEED_LINES_STEP_MS,
  STEAM_SPOT,
  SWIRL_FROM_HEAD,
  SWIRL_STEP_MS,
  UMBRELLA_SPOT,
  WAND_SPOT,
  ZZZ_FROM_HEAD,
  ZZZ_STEP_MS,
} from '../../core/anim/spots'
import { TRICK_PIVOT } from '../../core/anim/tricks'
import { isCozyNight } from '../../core/behavior/cozy'
import { dreamAt } from '../../core/behavior/dream'
import type { BehaviorState, Direction } from '../../core/behavior/machine'
import { isCocoaSeason } from '../../core/care/day'
import { listenAt } from '../../core/care/listen'
import { isRainy, needsUmbrella } from '../../core/care/weather'
import { composeLayers, mirrorX } from '../../core/sprite/compositor'
import { resolveCosmeticOverlays } from '../../core/sprite/cosmetics'
import { opaqueRects } from '../../core/sprite/shape'
import { flipY, rotateQuarter } from '../../core/sprite/transform'
import type { Frame, RgbaImage } from '../../core/sprite/types'
import { DUCK_ORIGIN, STAGE_SIZE } from '../../core/stage'
import { COMBO_BADGE_FROM } from '../../core/toys/ball'
import { breadAt } from '../../core/toys/bread'
import { smokeAt } from '../../core/toys/cigar'
import { coffeeAt, paperAt } from '../../core/toys/coffee'
import { pieceFrame } from '../../core/toys/meal'
import { fizzAt, quackAt, WOBBLE_MS } from '../../core/toys/quack'
import { BOOM_STEP_MS } from '../../core/toys/rocket'
import { seedsAt } from '../../core/toys/seeds'
import { PICKUP_MS } from '../../core/toys/snacks'
import type { Point } from '../../core/types'
import { drawDressed } from '../shared/outfit'
import { flowerView } from './flower'
import type { DuckPage } from './page'
import { treatAt, trickPose } from './page'
import type { FramePair } from './props'

interface Layer {
  frame: Frame
  offset: Point
}

const asFrame = (name: string, image: RgbaImage): Frame => ({ name, anchors: {}, ...image })
/** Racing states: capes and scarves flutter, the wind-up key spins (core/sprite/cosmetics.ts). */
const FAST_STATES: ReadonlySet<BehaviorState> = new Set([
  'run',
  'zoom',
  'turbo',
  'zoomies',
  'laser',
])
const STILL: Point = { x: 0, y: 0 }

/** A right-facing spot's x once the stage is mirrored to face `facing`. */
const xAt = (facing: Direction, spot: Point, width: number): number =>
  facing === 1 ? spot.x : mirroredX(spot.x, width, STAGE_SIZE)

/** The night blanket over each napping pose: lower over a tucked duck, whose head lies back. */
const BLANKETS: Readonly<Record<string, string>> = {
  sit: 'blanket-1',
  'loaf-2': 'blanket-2',
  tuck: 'blanket-3',
  'tuck-peek': 'blanket-3',
  'tuck-in': 'blanket-4',
}

/** Linux click-through: shape the window to what is drawn, sent only when that changes. */
export function sendShape(page: DuckPage): void {
  if (!page.config.shapeClickThrough || !page.rendered) return
  const rects = opaqueRects(page.rendered, page.scale)
  const key = JSON.stringify(rects)
  if (key === page.sentShape) return
  page.sentShape = key
  window.buddy.duck.setShape(rects)
}

function present(page: DuckPage, image: RgbaImage): void {
  page.rendered = image
  sendShape(page)
  page.ctx.putImageData(
    new ImageData(image.data as Uint8ClampedArray<ArrayBuffer>, image.width, image.height),
    0,
    0,
  )
}

/** How far the points popup has risen, or undefined once it is gone. */
function popupStep(page: DuckPage, now: number): number | undefined {
  if (!page.popup) return undefined
  const elapsed = now - page.popup.startedAt
  if (elapsed < POPUP_MS) return Math.floor(elapsed / POPUP_STEP_MS)
  page.popup = undefined
  return undefined
}

/** "+12" as layers of digit frames, left edge at x. */
function popupLayers(page: DuckPage, text: string, x: number, y: number): Layer[] {
  return [...text].flatMap((char, i) => {
    const frame = page.props.digits.frames.find(
      (f) => f.name === (char === '+' ? 'plus' : char.toLowerCase()),
    )
    return frame ? [{ frame, offset: { x: x + i * DIGIT_ADVANCE, y } }] : []
  })
}

/** The snack's frame, where it is, and any smoke, `elapsed` ms into the treat (not drinks). */
function snackView(kind: 'bread' | 'cigar' | 'seeds', elapsed: number, offset: number) {
  if (kind === 'seeds') {
    const view = seedsAt(elapsed)
    // A half-eaten pile found again shows only what is left of it.
    const frame = view && elapsed < PICKUP_MS && offset ? pieceFrame('seeds', offset) : view?.frame
    return view && { frame, onGround: true, puff: undefined, rise: 0 }
  }
  if (kind === 'bread') {
    const view = breadAt(elapsed)
    // A half-eaten slice picked up again looks half-eaten on the ground too.
    const frame = view?.onGround && offset ? pieceFrame('bread', offset) : view?.frame
    return view && { frame, onGround: view.onGround, puff: undefined, rise: 0 }
  }
  const view = smokeAt(elapsed)
  return view && { frame: 'cigar', onGround: view.onGround, puff: view.puff, rise: view.rise }
}

/** The Rocket Boost, phase by phase; the window is moved by main. Returns false when not on. */
function renderRocket(page: DuckPage, now: number): boolean {
  const { rocket, props, outfits } = page
  if (!rocket || rocket.phase === 'end') return false
  const { phase } = rocket
  const elapsed = now - rocket.since
  const facing = page.machine.direction
  let image: RgbaImage | undefined
  const layers: Layer[] = []
  let key: string = phase
  if (phase === 'shock' || phase === 'lift') {
    // Facing you, eyes popping, hugging the rocket (no hat: the front frame has no hat spot).
    image = drawDressed(outfits.bare, SHOCK_POSE)
    const fire = phase === 'lift' ? (Math.floor(elapsed / FLAME_STEP_MS) % 2 === 0 ? 1 : 2) : 0
    const frame = props.rocket[fire]
    if (image) layers.push({ frame: asFrame('duck', image), offset: { x: 0, y: -ROCKET_LIFT_PX } })
    if (frame) layers.push({ frame, offset: ROCKET_SPOT })
    key += fire
  } else if (phase === 'boom') {
    image = drawDressed(outfits.dressed, SINGED_POSE) // singed, behind the fireball and the smoke
    const step = Math.floor(elapsed / BOOM_STEP_MS)
    const frame = props.boom[step]
    if (image) {
      if (facing === -1) image = mirrorX(image)
      layers.push({ frame: asFrame('duck', image), offset: { x: 0, y: 0 } })
    }
    if (frame) layers.push({ frame, offset: BOOM_SPOT })
    key += step
  } else {
    // Cool: sunglasses on, a glint, floating down.
    image = drawDressed(outfits.shades, 'idle')
    const step = Math.floor(elapsed / GLINT_STEP_MS)
    const glint = step < 4 ? props.glint[step % props.glint.length] : undefined
    if (image) {
      if (facing === -1) image = mirrorX(image)
      layers.push({ frame: asFrame('duck', image), offset: { x: 0, y: 0 } })
    }
    if (glint)
      layers.push({
        frame: glint,
        offset: { x: xAt(facing, GLINT_SPOT, glint.width), y: GLINT_SPOT.y },
      })
    key += `${glint?.name}:${facing}`
  }
  key = `rocket:${page.outfitVersion}:${key}`
  if (key === page.lastKey) return true
  page.lastKey = key
  present(page, composeLayers(STAGE_SIZE, STAGE_SIZE, layers))
  return true
}

/** Flat on the taskbar during a fullscreen video: still, but for a slow blink now and then. */
function renderLying(page: DuckPage, now: number): void {
  const facing = page.machine.direction
  const pose = lieAt(now - page.lyingSince)
  const key = `lie:${page.outfitVersion}:${facing}:${pose}`
  if (key === page.lastKey) return
  page.lastKey = key
  let image = drawDressed(page.outfits.dressed, pose)
  if (!image) return
  if (facing === -1) image = mirrorX(image)
  present(
    page,
    composeLayers(STAGE_SIZE, STAGE_SIZE, [
      { frame: asFrame('duck', image), offset: { x: 0, y: 0 } },
    ]),
  )
}

/**
 * Plays the sound that goes with a pose as it comes up (a hiccup, a sneeze) and the QUACK can's
 * shout as it starts. Each plays once: the pose (or the can) is remembered.
 */
function cueSounds(page: DuckPage, pose: string, shouting: boolean): void {
  if (pose !== page.cuedPose) {
    page.cuedPose = pose
    const cue = FRAME_SOUNDS[pose]
    if (cue && (!cue.chatty || page.prefs.chatter)) page.sound.play(cue.sound)
  }
  if (shouting && page.treat && page.shoutedFor !== page.treat.since) {
    page.shoutedFor = page.treat.since
    page.sound.play('quack')
  }
}

/** The page's motion input, refilled for `now` (core/anim/motion.ts). Shared with the loop. */
export function fillMotion(page: DuckPage, now: number): MotionInput {
  const { motion, machine, treat } = page
  motion.state = machine.state
  motion.sinceStateMs = now - page.stateSince
  const elapsed = treat?.kind === 'quack' ? treatAt(page, now) : -1
  motion.buzzMs = elapsed >= 0 && quackAt(elapsed)?.jitter ? elapsed : -1
  motion.landedMs = page.landedAt !== undefined ? now - page.landedAt : -1
  motion.snowMs = page.december ? Date.now() : -1
  return motion
}

/** Draws the duck as it is right now. A no-op when nothing visible changed since the last call. */
export function render(page: DuckPage): void {
  const now = performance.now()
  if (renderRocket(page, now)) return
  if (page.lying) {
    renderLying(page, now)
    return
  }
  const { machine, clock, props, treat } = page
  const calm = !page.dragging && !page.falling
  const sinceState = now - page.stateSince
  const elapsed = treatAt(page, now)
  const drinking =
    !calm || !treat
      ? undefined
      : treat.kind === 'coffee'
        ? coffeeAt(elapsed)
        : treat.kind === 'quack'
          ? quackAt(elapsed)
          : undefined
  // A half-drunk mug picked up again shows what is left in it while it is pecked up.
  const cup =
    drinking?.at === 'ground' && treat?.offset
      ? { ...drinking, mug: pieceFrame(treat.kind, treat.offset) as typeof drinking.mug }
      : drinking
  const talk =
    calm && page.listening && machine.state === 'listen' ? listenAt(now, page.listening) : undefined
  const floating = page.falling && page.floatingSince !== undefined
  // Under the open umbrella only in the rain; the umbrella hat is its own parachute.
  const opening = floating && needsUmbrella(page.weather) ? now - (page.floatingSince ?? now) : -1
  const canopy =
    opening >= 0
      ? props.parasol[Math.min(props.parasol.length - 1, Math.floor(opening / PARASOL_STEP_MS))]
      : undefined
  const moved = now - page.movedSince
  const landed = calm && page.landedAt !== undefined ? now - page.landedAt : -1
  // A trick (core/anim/tricks.ts): its own pose, maybe upside down, turned or nudged.
  const move = calm ? trickPose(page, now) : undefined
  // 1.2.0: fishing and the laser draw their own poses (core/anim/play.ts).
  const fishing =
    calm && page.fish && machine.state === 'fish'
      ? fishAt(page.fish.phase, now - page.fish.since, page.fish.item)
      : undefined
  const chasing =
    calm && page.laser && machine.state === 'laser'
      ? laserAt(page.laser.pose, now - page.laser.since, clock.frameName)
      : undefined
  const playPose = fishing?.pose ?? chasing?.pose
  const base = page.dragging
    ? alternating(HELD_POSES, moved, HELD_STEP_MS) // dangling, feet kicking
    : floating
      ? FLOAT_POSE
      : page.falling
        ? alternating(AIRBORNE_POSES, moved, FLAP_STEP_MS) // flapping wildly
        : landed >= 0 && landed < LAND_MS
          ? LAND_POSE // squashed for a moment on landing
          : (cup?.pose ?? (talk?.pose ? NOD_POSE : (playPose ?? move?.frame ?? clock.frameName)))
  const tiredOr = (page.tired && TIRED_POSES[base]) || base
  // Someone who bought the sleep mask wants to see it: then it naps sitting up, not tucked in.
  const pose = (page.outfits.dressed.face?.id === 'sleep-mask' && MASKED_NAP[tiredOr]) || tiredOr
  cueSounds(page, pose, calm && cup !== undefined && 'shout' in cup && cup.shout !== undefined)
  if (move !== page.cuedMove) {
    page.cuedMove = move
    if (move?.sound) page.sound.play(move.sound)
  }
  const motion = calm ? motionAt(fillMotion(page, now)) : STILL
  const lookingBack =
    calm &&
    machine.state === 'look' &&
    sinceState >= LOOK_TURN_MS &&
    machine.msUntilDecision > LOOK_TURN_MS
  // The twirl turns round: one step faces the other way.
  const twirledBack =
    calm && machine.state === 'twirl' && Math.floor(sinceState / TWIRL_STEP_MS) === TWIRL_FLIP_STEP
  // At the edge it hops round halfway through the turn, then walks off that way.
  const hoppedRound = calm && machine.state === 'turn' && turnedRound(sinceState)
  const facing: Direction = hoppedRound
    ? machine.turningTo
    : lookingBack || twirledBack || move?.flipX
      ? machine.direction === 1
        ? -1
        : 1
      : machine.direction
  // A trick's nudge is drawn facing right: it mirrors with the duck. Fishing sits it further back.
  const ox =
    motion.x + (move ? facing * move.offset.x : 0) + (fishing ? facing * FISHING_DUCK_SHIFT : 0)
  const oy = motion.y + (move ? move.offset.y : 0)
  const transformed = move !== undefined && (move.flipY || move.turns !== 0)
  // Storytime: the book (a page turns now and then) and a sparkle; the song: a rising note.
  const story = calm && machine.state === 'story'
  const book = story
    ? sinceState % BOOK_PAGE_EVERY_MS >= BOOK_PAGE_EVERY_MS - BOOK_TURN_MS
      ? 'book-turn'
      : 'book-open'
    : ''
  const sparkle = story
    ? props.sparkle[Math.floor(sinceState / SPARKLE_STEP_MS) % props.sparkle.length]
    : undefined
  const noteStep = calm && machine.state === 'song' ? Math.floor(sinceState / NOTE_STEP_MS) : -1
  const note = noteStep >= 0 ? props.notes[noteStep % props.notes.length] : undefined
  const noteRise = noteStep >= 0 ? noteStep % NOTE_RISE_STEPS : 0
  const newspaper = calm && machine.state === 'read' ? paperAt(sinceState) : ''
  const speaking = calm && machine.state === 'quack' && props.bubble !== undefined
  const loved =
    calm && (machine.state === 'happy' || machine.state === 'dance') && props.heart !== undefined
  const dizzy =
    calm && machine.state === 'cough'
      ? props.dizzy[Math.floor(sinceState / DIZZY_STEP_MS) % props.dizzy.length]
      : undefined
  const sleepingFor = calm && machine.state === 'sleep' ? sinceState - SIT_DOWN_MS : -1
  // Now and then a dream instead of the Zzz.
  const dream = sleepingFor >= 0 ? dreamAt(page.dream, sleepingFor) : undefined
  const zzz =
    sleepingFor >= 0 && !dream
      ? props.zzz[Math.floor(sleepingFor / ZZZ_STEP_MS) % props.zzz.length]
      : undefined
  // The sugar crash: stars going round while it sways, a "hic" bubble with every hiccup.
  const crashing = calm && machine.state === 'crash'
  const hic = crashing && pose === 'hiccup' ? props.hic : undefined
  const swirl =
    crashing && sinceState < WOBBLE_MS
      ? props.swirl[Math.floor(sinceState / SWIRL_STEP_MS) % props.swirl.length]
      : undefined
  const shout =
    cup && 'shout' in cup && cup.shout ? props.shout.find((f) => f.name === cup.shout) : undefined
  // Turbo: speed lines behind it; bouncing off an edge while racing: a puff of dust.
  const lines =
    calm && machine.state === 'turbo'
      ? `speed-lines-${(Math.floor(sinceState / SPEED_LINES_STEP_MS) % 2) + 1}`
      : undefined
  const dustStep =
    calm && page.dustSince !== undefined && (machine.state === 'turbo' || machine.state === 'zoom')
      ? Math.floor((now - page.dustSince) / DUST_STEP_MS)
      : -1
  const dust = dustStep >= 0 && dustStep < props.dust.right.length ? `dust-${dustStep + 1}` : ''
  const sheltered =
    calm &&
    needsUmbrella(page.weather) &&
    machine.state !== 'read' &&
    !talk &&
    !transformed && // upside down or turned, the umbrella would float off on its own
    props.umbrella
  const declining = calm && machine.state === 'refuse' && props.noSmoke !== undefined
  const rise = popupStep(page, now)
  const snack =
    calm && treat && treat.kind !== 'coffee' && treat.kind !== 'quack'
      ? snackView(treat.kind, elapsed, treat.offset)
      : undefined
  const fizz = calm && machine.state === 'turbo' ? fizzAt(sinceState) : undefined
  const sipping = calm && machine.state === 'espresso'
  const wired = calm && machine.state === 'focus'
  const snowy = page.december && calm && !newspaper && !talk
  const flake = snowy ? props.snow[Math.floor(now / SNOW_STEP_MS) % props.snow.length] : undefined
  const { popup } = page
  // A flower grown from a seed left behind, while it is out (it blinks out at the end).
  const bloomed = calm && flowerView(page, now) === 'shown'
  const flowerFrame = bloomed ? props.flower.right[0] : undefined
  page.flowerBox = flowerFrame && {
    x: xAt(facing, FLOWER_SPOT, flowerFrame.width),
    y: FLOWER_SPOT.y,
    width: flowerFrame.width,
    height: flowerFrame.height,
  }
  // Soap bubbles: the wand in its beak while it blows (the bubbles have their own window).
  const blowing = calm && machine.state === 'blow'
  // 1.2.0 props: cocoa, the water cup, the laptop, popcorn, a night blanket, the note, emotes.
  const sipNow = clock.frameName === 'savor'
  const mug =
    calm && machine.state === 'cocoa'
      ? { pair: props.cocoa, name: sipNow ? 'cocoa-sip' : 'cocoa', at: sipNow ? 'sip' : 'held' }
      : calm && machine.state === 'care-water'
        ? { pair: props.cup, name: sipNow ? 'cup-sip' : 'cup', at: sipNow ? 'sip' : 'held' }
        : undefined
  const laptop =
    calm && machine.state === 'laptop'
      ? `laptop-${(Math.floor(sinceState / 1000) % 2) + 1}`
      : undefined
  const popcorn =
    calm && machine.state === 'popcorn'
      ? pose === 'peck'
        ? 'popcorn-munch'
        : 'popcorn'
      : undefined
  const hour = new Date().getHours()
  const blanket =
    sleepingFor >= 0 && (isCozyNight(hour) || page.december)
      ? BLANKETS[pose]
      : // 1.2.5: the cozy December loaf (after a hot chocolate) is under the blanket too.
        calm && page.december && (pose === 'loaf' || pose === 'loaf-blink')
        ? 'blanket-1'
        : undefined
  const bobNote =
    calm && machine.state === 'headbob'
      ? props.notes[Math.floor(sinceState / 1000) % props.notes.length]
      : undefined
  const asking =
    calm && (machine.state === 'think' || machine.state === 'curious' || chasing?.question === true)
  const biting = calm && fishing?.exclaim === true
  const dot = calm && machine.state === 'laser' && page.laser?.dot === true
  const beakBusy =
    !calm ||
    treat !== undefined ||
    mug !== undefined ||
    blowing ||
    sipping ||
    machine.state === 'fish' ||
    NO_OUTFIT_POSES.has(pose) ||
    transformed
  const noteShown = page.note && !beakBusy
  const comboShown =
    page.combo && page.combo.value >= COMBO_BADGE_FROM ? `x${page.combo.value}` : undefined
  const partyStep =
    page.partySince !== undefined && now - page.partySince < CONFETTI_MS
      ? Math.floor((now - page.partySince) / CONFETTI_STEP_MS) % props.confetti.length
      : -1
  const sparkleStep =
    page.sparklesSince !== undefined && now - page.sparklesSince < CONFETTI_MS
      ? Math.floor((now - page.sparklesSince) / CONFETTI_STEP_MS)
      : -1
  const overlays = resolveCosmeticOverlays({
    state: machine.state,
    pose,
    nowMs: now,
    moving:
      machine.state === 'walk' || machine.state === 'turn'
        ? 'walk'
        : FAST_STATES.has(machine.state)
          ? 'fast'
          : 'still',
    airborne: !calm || page.rocket !== undefined,
    raining: isRainy(page.weather),
    sinceWakeMs: page.wokeAt === undefined ? -1 : now - page.wokeAt,
    items: {
      hat: page.outfits.dressed.hat?.id,
      face: page.outfits.dressed.face?.id,
      neck: page.outfits.dressed.neck?.id,
      back: page.outfits.dressed.back?.id,
    },
  })
  const extraKey = `${JSON.stringify(overlays)}:${JSON.stringify(fishing)}:${JSON.stringify(chasing)}:${mug?.name}:${laptop}:${popcorn}:${blanket}:${bobNote?.name}:${asking}:${biting}:${dot}:${noteShown}:${comboShown}:${partyStep}:${sparkleStep}:${page.devSpecs}:${page.snowball}:${page.mail}`
  // Everything that changes the picture is in the key: an unchanged key skips the redraw.
  const key = `${extraKey}:${blowing}:${bloomed}:${book}:${sparkle?.name}:${note?.name}:${noteRise}:${page.outfitVersion}:${ox}:${oy}:${move?.flipY}:${move?.turns}:${move?.hatOff}:${dream}:${Boolean(hic)}:${swirl?.name}:${shout?.name}:${lines}:${dust}:${wired}:${fizz}:${sipping}:${flake?.name}:${pose}:${facing}:${speaking}:${loved}:${dizzy?.name}:${zzz?.name}:${Boolean(sheltered)}:${declining}:${popup?.text}:${rise}:${treat?.kind}:${snack?.frame}:${snack?.onGround}:${snack?.puff}:${snack?.rise}:${newspaper}:${JSON.stringify(cup)}:${talk?.notebook}:${canopy?.name}`
  if (key === page.lastKey) return
  const offset = ox === motion.x && oy === motion.y ? motion : { x: ox, y: oy }
  const worn = talk ? page.outfits.specs : page.devSpecs ? page.outfits.dev : page.outfits.dressed
  // Upside down, a hat would stick into the floor: it comes off for that pose.
  const outfit = move?.hatOff ? { ...worn, hat: undefined } : worn
  // Preening turns the head back into the wing: glasses would float in front of it.
  // Seen from the front or the back, no hat or glasses fit (like the rocket's shock).
  let image = drawDressed(
    NO_OUTFIT_POSES.has(pose)
      ? page.outfits.bare
      : NO_FACE_POSES.has(pose)
        ? { ...outfit, face: undefined }
        : outfit,
    pose,
    overlays,
  )
  if (!image) return
  page.lastKey = key

  // A trick's transform goes on the dressed duck, before it is mirrored to face its way.
  if (move?.flipY) image = flipY(image)
  if (move?.turns) image = rotateQuarter(image, move.turns, TRICK_PIVOT)
  if (facing === -1) image = mirrorX(image)
  // Bubbles, hearts and the points popup go on after mirroring so text never reads backwards.
  // The bubble and heart sit above the head on the side the duck faces, the popup on the other.
  // The duck itself is drawn at the motion offset (core/anim/motion.ts).
  const layers: Layer[] = [{ frame: asFrame('stage', image), offset }]
  /** In front of the duck, at a right-facing spot. */
  const front = (frame: Frame | undefined, spot: Point, lift = 0): void => {
    if (frame)
      layers.push({ frame, offset: { x: xAt(facing, spot, frame.width), y: spot.y - lift } })
  }
  /** Behind the duck. */
  const behind = (frame: Frame | undefined, spot: Point): void => {
    if (frame) layers.unshift({ frame, offset: { x: xAt(facing, spot, frame.width), y: spot.y } })
  }
  /** A frame from a right/left pair, mirrored with the duck. */
  const pick = (pair: FramePair, name: string | undefined): Frame | undefined => {
    const index = pair.right.findIndex((f) => f.name === name)
    return (facing === 1 ? pair.right : pair.left)[index]
  }
  const place = (pair: FramePair, name: string | undefined, spot: Point): void =>
    front(pick(pair, name), spot)
  /** A right-facing spot that follows the head of the frame drawn, and the motion with it. */
  const onHead = (from: Point): Point => {
    const spot = headSpot(outfit.duck.frames.find((f) => f.name === pose)?.anchors.head, from)
    return { x: spot.x + (facing === 1 ? offset.x : -offset.x), y: spot.y + offset.y }
  }

  if (sheltered) behind(sheltered, UMBRELLA_SPOT)
  behind(canopy, PARASOL_SPOT)
  if (lines) behind(pick(props.speedLines, lines), SPEED_LINES_SPOT)
  if (flake) layers.unshift({ frame: flake, offset: SNOW_SPOT })
  if (snowy && props.drift) layers.push({ frame: props.drift, offset: DRIFT_SPOT })
  // Reading: the sofa's back goes behind the duck, its seat and the newspaper in front.
  if (newspaper && props.sofaBack && props.sofaFront) {
    layers.unshift({ frame: props.sofaBack, offset: SOFA_SPOT })
    layers.push({ frame: props.sofaFront, offset: SOFA_SPOT })
    place(props.paper, newspaper, PAPER_SPOT)
  }
  // Listening: the armchair's back behind the duck, its arms and seat in front, then the notebook.
  if (talk && props.armchairBack && props.armchairFront) {
    layers.unshift({ frame: props.armchairBack, offset: ARMCHAIR_SPOT })
    layers.push({ frame: props.armchairFront, offset: ARMCHAIR_SPOT })
    place(props.notebook, talk.notebook, NOTEBOOK_SPOT)
  }
  if (book) place(props.storybook, book, BOOK_SPOT)
  front(sparkle, SPARKLE_SPOT)
  front(note, NOTES_SPOT, noteRise)
  if (dust) place(props.dust, dust, DUST_SPOT)
  if (speaking && props.bubble) front(props.bubble, { x: STAGE_SIZE - props.bubble.width, y: 0 })
  if (loved) front(props.heart, HEART_SPOT)
  front(dizzy, DIZZY_SPOT)
  if (zzz) front(zzz, onHead(ZZZ_FROM_HEAD))
  if (dream) place(props.dream, dream, onHead(DREAM_FROM_HEAD))
  if (swirl) front(swirl, onHead(SWIRL_FROM_HEAD))
  if (hic) front(hic, onHead(HIC_FROM_HEAD))
  if (declining) front(props.noSmoke, NO_SMOKE_SPOT)
  if (treat && snack) {
    place(
      props.snacks[treat.kind],
      snack.frame,
      SNACK_SPOTS[treat.kind][snack.onGround ? 'ground' : 'beak'],
    )
    if (snack.puff)
      front(
        props.puffs.find((f) => f.name === snack.puff),
        PUFF_SPOT,
        snack.rise,
      )
  }
  if (cup) {
    const drink = treat?.kind === 'quack' ? 'quack' : 'coffee'
    // 1.2.5: December's hot chocolate: its own mug, and a calm duck after it (no sparks).
    const cocoa = drink === 'coffee' && isCocoaSeason(new Date())
    place(cocoa ? props.hotCocoa : props.snacks[drink], cup.mug, SNACK_SPOTS[drink][cup.at])
    place(props.steam, cup.steam, STEAM_SPOT)
    if (!cocoa) place(props.buzz, cup.buzz, BUZZ_SPOT)
  }
  place(props.buzz, fizz, BUZZ_SPOT)
  if (bloomed) place(props.flower, 'flower', FLOWER_SPOT)
  if (blowing) place(props.wand, 'bubble-wand', WAND_SPOT)
  if (wired) place(props.headphones, 'headphones', HEADPHONES_SPOT)
  if (sipping) {
    const tipped = clock.frameName === 'blink'
    place(
      props.espresso,
      tipped ? 'espresso-sip' : 'espresso',
      ESPRESSO_SPOT[tipped ? 'tipped' : 'beak'],
    )
  }
  // 1.2.0 layers.
  if (fishing) {
    place(props.rod, fishing.rod, ROD_SPOT)
    if (fishing.hanging) place(props.catches, fishing.hanging, CATCH_SPOT)
  }
  if (dot && props.laserDot) front(props.laserDot, LASER_DOT_SPOT)
  // 1.2.5: the snowball it is pushing, while it is on its feet.
  if (page.snowball > 0 && calm && !NO_OUTFIT_POSES.has(pose))
    place(props.snowball, `snowball-${page.snowball}`, SNOWBALL_SPOT)
  if (chasing?.dust) place(props.dust, 'dust-1', DUST_SPOT)
  if (mug) place(mug.pair, mug.name, CUP_SPOT[mug.at as 'held' | 'sip'])
  if (mug && mug.at === 'held' && machine.state === 'cocoa')
    place(props.steam, 'steam-1', STEAM_SPOT)
  if (laptop) place(props.laptop, laptop, LAPTOP_SPOT)
  if (popcorn) place(props.popcorn, popcorn, POPCORN_SPOT)
  if (blanket) place(props.blanket, blanket, BLANKET_SPOT)
  front(bobNote, NOTES_SPOT, Math.floor(sinceState / 250) % NOTE_RISE_STEPS)
  if (noteShown) {
    const face = outfit.duck.frames.find((f) => f.name === pose)?.anchors.face
    const paper = pick(props.beakNote, 'beak-note')
    if (face && paper) {
      // Right-facing spot from the face anchor, mirrored with the duck, then moved with it.
      const spot = {
        x: DUCK_ORIGIN.x + face.x + BEAK_NOTE_FROM_FACE.x,
        y: DUCK_ORIGIN.y + face.y + BEAK_NOTE_FROM_FACE.y,
      }
      layers.push({
        frame: paper,
        offset: { x: xAt(facing, spot, paper.width) + offset.x, y: spot.y + offset.y },
      })
    }
  }
  if (sparkleStep >= 0 && bloomed)
    front(props.sparkle[sparkleStep % props.sparkle.length], { x: 31, y: 24 })
  if (partyStep >= 0)
    layers.push({ frame: props.confetti[partyStep] as Frame, offset: CONFETTI_SPOT })
  // Glyphs read one way: never mirrored, on the side the duck faces.
  if (asking && props.question)
    layers.push({
      frame: props.question,
      offset: { x: xAt(facing, QUESTION_SPOT, props.question.width), y: QUESTION_SPOT.y },
    })
  if (biting && props.exclaim)
    layers.push({
      frame: props.exclaim,
      offset: { x: xAt(facing, EXCLAIM_SPOT, props.exclaim.width), y: EXCLAIM_SPOT.y },
    })
  if (comboShown)
    layers.push(
      ...popupLayers(
        page,
        comboShown,
        xAt(facing, { x: 24, y: 0 }, comboShown.length * DIGIT_ADVANCE + 1),
        0,
      ),
    )
  if (page.mail && props.envelope)
    layers.push({
      frame: props.envelope,
      offset: { x: xAt(facing, MAIL_SPOT, props.envelope.width), y: MAIL_SPOT.y },
    })
  // The QUAAACK! is text: never mirrored, on top of everything.
  if (shout) layers.push({ frame: shout, offset: SHOUT_SPOT })
  if (popup && rise !== undefined) {
    const width = popup.text.length * DIGIT_ADVANCE + 1
    const x = xAt(facing, { x: POPUP_INSET, y: 0 }, width)
    layers.push(...popupLayers(page, popup.text, x, POPUP_Y - rise))
  }
  if (layers.length > 1 || offset.x !== 0 || offset.y !== 0)
    image = composeLayers(STAGE_SIZE, STAGE_SIZE, layers)
  present(page, image)
}
