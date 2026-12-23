# Art bible

The look: **16-bit pixel art** — chunky, warm, readable at a glance on any desktop. Cheap to draw,
cheap to render.

## Hard rules (enforced by `npm run bake` unless noted)

| Rule                                      | Value                                                        |
| ----------------------------------------- | ------------------------------------------------------------ |
| Duck frame size                           | **32×32**, faces **right** (the renderer mirrors it)         |
| Accessory size                            | ≤ 32×32; any size up to 64×64 is accepted by the baker       |
| Colors per sprite                         | **≤ 16** (transparent not counted)                           |
| Anti-aliasing / gradients / partial alpha | **None** — flat colors, alpha is 0 or 255                    |
| Outline                                   | 1 px dark outline on every sprite (not enforced)             |
| Light                                     | From the **top-left**; 2–3 tones per material (not enforced) |
| Scale                                     | **Integer only**, default 3×, nearest-neighbor               |
| Anchors                                   | Inside the sprite bounds                                     |
| Names                                     | `kebab-case`; file name == `name:`                           |

Stage: the duck window is a 40×40 logical-pixel stage. The duck frame sits at (4, 8): 8 px of
headroom above for hats, 4 px on each side, 1 empty row under the feet (they touch the floor).

## `.pxl` format

Plain text, one character per pixel. Readable in a pull request.

```
# a comment (must start at column 0)
name: green-bucket-hat
size: 16x12
anchor: head 8 11           # global; zero or more
palette:
  K #1f2a1c                 # single-char key -> #rrggbb  ("." is always transparent)
  G #3f8f4a
@frame idle
anchor: head 8 10           # optional: overrides the global anchor for this frame only
................
...(12 rows of 16 chars)...
```

Palette keys can't be whitespace, `#`, `@`, `:` or `.`. Every frame has exactly `height` rows of
`width` characters. Frame names are kebab-case and unique.

## Anchors (how accessories attach)

A duck declares anchors on itself, e.g. `head 20 5` (top of the head) and `face 22 10` (the eye).
A hat or face declares the **same-named** anchor for _its own_ attachment point. The compositor
places the accessory at `duckAnchor - accessoryAnchor` (`attachOffset`). If a duck frame moves its
head (a bob, a hop), override the anchor on that frame.

**Hats never cover the eye (1.2.5).** No opaque hat pixel may land on an `E` or `I` pixel of
any duck frame the hat is worn on (`tests/tools/hat-eye.test.ts` checks every hat on every
frame, with each frame's own head anchor). In practice a hat's lowest row in front of the head
sits at most one row below the head anchor (`head y + 1`); only the back of a brim may droop
lower. The big-eye frames lift the hat instead of every hat being redrawn: `stare` `head 20 4`,
`bulge` `head 19 3`, `jitter` `head 18 3`, `tilt` `head 19 4`, `bow` `head 23 9`.
`demon-hunter-helmet` and `stealth-box` hide the face on purpose and are exempt.

Current slots: `head` (hats), `face` (glasses/masks), `neck` (neckwear) and, since 1.2.0, the
**back** slot (`assets/src/back/`): the duck has no back anchor, so back items declare the `neck`
anchor and put what shows behind the body in a `<frame>-back` frame. More slots are added as
needed — the format doesn't change.

**Animated accessories (1.2.0):** code picks named frames (core/sprite/cosmetics.ts):
`sleep-mask-up`/`-down`, `windup-key-0..2`, `<cape|knit-scarf>-flutter-0/1`,
`cardboard-jetpack-flame-0/1`, `loading-halo-0..3`, `googly-eyes-wobble`, `bee-wings-0/1`; each
may have its `-back` partner. Everything else draws its first frame.

## Frames

The duck is `ducks/duck.pxl` (66 frames: redrawn for 1.0.0, 4 added in 1.2.0). Code refers to frames by name, so
**never rename one**; add new ones. Animation timing lives in code (`core/anim/clips.ts`), not in
the art files. Head anchor `head 20 5`, `face 22 10` unless the frame overrides it.

| Group | Frames |
| --- | --- |
| Standing | `idle`, `blink`, `happy` (^ eyes, cheek), `wide` (big eye), `tired` (lid), `stare` (brow), `savor`, `wag` (tail up; alternate with idle), `pet-lean` (head up into the hand, eyes shut), `bob` (1.2.0: head 1 px lower, chin to chest, ^ eyes; alternate with idle to music), `tilt` (1.2.0: curious, crown tipped back, beak up, wide eye) |
| Beak | `quack`, `yawn-small`, `yawn`, `cough`, `sneeze`, `burp` (chest out, cheeks), `foam` (white foam on the beak) |
| Walking | `step`, `walk-1..4` (waddle: out, dip, out, dip), `wide-step`, `tired-step`, `run-1..4` (leaning in, big leg swing, 4 = feet off the ground) |
| Resting | `sit` = napping **loaf** breathing out, `loaf-2` breathing in (back 1 px higher), `loaf` (1.2.0: the same pose **awake**, calm open eye, cheek), `loaf-blink` (its slow ^ blink), `crouch`, `getup-1` (half up from the loaf, sleepy), `wake` (poked awake: wide eyes, feathers puffed) |
| Watching a film | `lie` (on its belly, head up, heavy lid, cheek), `lie-blink` |
| Moved by you | `held-1`/`held-2` (dangling, feet kicking in turn, beak open), `flap-1`/`flap-2` (wings up/down, panicked eyes), `land` (squashed 2 px shorter, wider), `ouch`/`ouch-2` (sat down, swirly eyes, stars going round) |
| Fidgets | `shake-l`/`shake-r`, `stretch`, `hop`, `preen` (head turned back into the wing), `scratch` (one foot up behind the head) |
| Food | `peck` (head turned down), `peck-fast` (beak on the ground, for seeds), `bulge`/`jitter` (QUACK can: huge eyes, feathers on end; jitter moves the head 1 px), `hiccup` |
| Special | `shock` (facing the viewer) |

`shock` faces **the viewer** (wide eyes, wings stiff; no hat or glasses are drawn on it: its
anchors are for the side view). No frame may read as dead: closed eyes are curves (^ or ‿), dizzy
eyes are swirls, never X eyes or a rolled-up eye. On `preen` the head faces left, so glasses sit
only roughly; on `peck`/`peck-fast` the hat sits on the turned-down crown. Effects that go with
the special frames:
`toys/rocket` (12×24, flame frames), `emotes/boom` (32×32, 8 frames: flash, fireball, rocket bits,
smoke), `emotes/glint` (5×5, on the sunglasses), `toys/umbrella` `open-1..3` (the umbrella puffing
open above a floating duck).

**Mini friends** (`companions/mini-duck`, 16×16 = exactly half the duck at every scale): one shape,
recolored per item like skins, with palettes that differ from the duck skins. Frames: `idle`,
`blink`, `step`, `quack`, `sit`, `hop`.

After adding or changing any item or sprite, run `npm run readme-art` (the README wardrobe is
built from the catalog; a test checks its caption).

**Emotes added for 1.0.0** (not wired yet): `emotes/dream` (16×12, `dream-bread`, `dream-pond`:
a thought cloud over a nap), `emotes/swirl-stars` (21×7, 4 frames: a ring of stars round the
head), `emotes/shout` (38×15, `shout-1`, `shout-2` shaken 1 px: "QUAAACK!", never mirrored),
`emotes/speed-lines` (12×12, 2 frames, behind a running duck), `emotes/dust` (11×7, 3 frames,
braking), `emotes/husk` (4×3, a seed husk), `emotes/hic` (15×11, a "hic" bubble). Lettering is our
own 3×5 pixel font.

## Body zones (palette keys of `ducks/duck`)

Every part of the duck has its own key, so a skin can paint parts differently and still be a
pure palette swap. In the classic duck the zones are close creams, but **every hex is distinct**
(the recolor is an exact-color match; a test checks it).

| Key | Zone | Classic |
| --- | --- | --- |
| `K` | outline | `#2a1f2d` |
| `E` | eye | `#1e1620` |
| `I` | eye shine, coffee foam (leave it white unless the skin needs otherwise) | `#ffffff` |
| `H` | head: light (top-left of the crown) | `#fffaf0` |
| `A` | head: main (down to the neck) | `#f3e8d0` |
| `W` | body: main (back and sides) | `#f4e9d1` |
| `S` | body: shade (underside) | `#dcc8a0` |
| `C` | chest and belly (throat down to between the legs) | `#fbf3e0` |
| `G` | wing: main | `#ece0c3` |
| `V` | wing: feather line (lower edge, tip) | `#cdb68a` |
| `T` | tail tuft | `#f2e6cc` |
| `O` / `D` | beak and feet / their dark side | `#f2872b` / `#b8561a` |
| `Y` | stars (dizzy) | `#f7d84a` |
| `P` | cheeks, inside of the beak | `#f2a0a0` |

15 colors; one slot is free (keep it free for a marking zone, e.g. bee stripes, if a skin truly
needs one). Recipes: **mallard** = green `A`/`H`, grey `W`/`S`, brown `C`, blue `G` with dark
`V`, black `T`; **tuxedo** = black `A`/`W`/`G`/`T`, white `C`, grey `S`/`V`. Stripes or spots
that cross zones are not a palette swap: they need the free key painted into the frames, or their
own sprite (rare tiers and up may have their own silhouette). A skin that only sets the old keys
(`K W S H O D E`) leaves the zones classic cream, so new skins must set `A C G V T` too.

## Duck types (skins) and rarity

- Skins are entries in `assets/economy/catalog.json` with a `palette` of overrides. Recolor is an
  exact color match, so **every palette color in a recolorable sprite must be distinct** (a test
  checks it). That is why the duck's eye is its own key `E` (#1e1620), not the outline `K`.

- A duck type is a **palette variant** of a shared shape: override palette keys (see
  `PaletteVariant` in `src/core/sprite/recolor.ts`). Cheap to author, tiny to ship.
- Rare and above may use their own silhouette/markings; still ≤ 16 colors.
- Rarity ladder: common · uncommon · rare · epic · legendary · exotic. Rarity must never rely on
  color alone — more distinctive silhouette/detail as it rises, and the UI always shows a label.

## Skin patterns

A duck skin is a palette plus, optionally, a `pattern` in `catalog.json` (`kind`, `ink`, `ink2`),
painted by `src/core/sprite/pattern.ts`. Patterns are measured from the frame's neck anchor, so
they move with the duck, and only touch feather keys (`H A W S C G V T`): never the outline, eye or
beak. No two skins may look alike standing still (tested).

## The pixel font and the backdrops

- `assets/src/font/duck-pixel.txt` is our own heading font (capitals 7 px, small letters 5 px, one
  color). The bake builds `assets/baked/font/duck-pixel.ttf` from it. Use it at 20px or 40px only.
  A test fails when a translation uses a letter it doesn't draw.
- `assets/src/scenes/` holds still backdrops (the Home pond). They may be up to 128 px wide.

## Originality and licensing

- Everything must be **original** or under a license that allows redistribution here. Do not trace,
  recolor or "re-draw closely" another product's sprites or characters — including the commercial
  duck app that inspired this project. If a design looks derivative, change the silhouette and
  palette.
- Art and audio are published under **CC BY 4.0** (see `LICENSE`); contributors agree to that by
  submitting. Third-party material (fonts, sounds) needs a compatible license recorded in
  `assets/CREDITS.md` (added with the first third-party asset).

## Checklist before handing off art

- [ ] `npm run bake` passes (no errors)
- [ ] ≤ 16 colors, 1 px outline, light from top-left, flat colors only
- [ ] Anchors declared (and correct on every frame)
- [ ] Looks good at 1× and at the default 3×, on a light and a dark desktop background
- [ ] Original; not derivative of any existing character or product
- [ ] Listed: file names, frame names, anchors

## UI sprites added in 0.9.0

- `ui/menu-icons` (12×12): `menu` (hamburger), one per section (`nest`, `bag`, `market`,
  `flag`, `sun`, `steps`, `feather`) and `bread` (the feed button). Drawn 2× in the panel.
  The dark outline `#2a1f2d` is the only color swapped at runtime (to the panel's light ink on
  the dark theme), so the art stays one source.
- `ui/tray-head` (16×16): the duck's head only, big eye, so it reads in the tray. The shell adds
  2× and 3× copies by repeating pixels (never a smooth resize).
- `ui/points-digits` gained `m`, `a`, `x` in orange for **MAX** (same 5×7 cell and outline).

## Toys added in 1.1.0: soap bubbles

- `toys/bubble-wand` (7×10, one frame `bubble-wand`): a pink plastic wand, the stick held in the
  beak, the ring up in front of the head, a cyan glint of soap film in the ring. Drawn at
  `WAND_SPOT` (30, 8) on the duck's stage while it blows (`blow`), mirrored with the duck.
- `toys/soap-bubble` (9×9): `small` (a 5×5 ring in the middle of the cell), `medium`, `pop-1`
  (the ring breaking into bits), `pop-2` (four droplets). A blue rim with a cyan shimmer on the lit
  top-left, pink underneath, a white glint; the middle is empty, never partial alpha. Drawn in
  their own window, never mirrored (the light stays top-left whichever way the duck faces).
- Checked by eye at 10× on a dark and a light background and on screen at 3× (dark desktop);
  not checked on a light desktop on screen. Original: drawn for this project.

## Props and emotes added in 1.2.0 ("Cozy & Playful")

Props have no anchors: the code puts each one's top-left at a right-facing stage spot (duck frame
at (4, 8) unless noted) and mirrors everything when the duck faces left. Spots below are the ones
the art was drawn against; they live in `src/core/anim/spots.ts` once wired.

| Sprite | Size | Frames | Spot (stage, right-facing) | Drawn against |
| --- | --- | --- | --- | --- |
| `toys/fishing-rod` | 20×32 | `rod-cast`, `rod-wait-1`, `rod-wait-2`, `rod-bite`, `rod-reel` | (20, 8), all frames | `loaf` drawn at **(0, 8)** (4 px left) |
| `toys/catches` | 8×8 | `pixel-carp`, `shiny-cap`, `tiny-crab`, `rubber-fish`, `golden-clip`, `sunken-seed`, `unknown` | (32, 21) on `rod-reel`; 2–3× in the log | — |
| `toys/junk` | 8×8 | `soggy-boot`, `tangled-seaweed`, `corrupt-floppy` | (32, 21) on `rod-reel` | — |
| `toys/laptop` | 12×11 | `laptop-1`, `laptop-2` (code scrolls a line) | (28, 28) | `loaf` |
| `toys/popcorn` | 10×18 | `popcorn`, `popcorn-munch` (a kernel at the beak tip) | (29, 21) | `loaf` |
| `toys/cocoa` | 8×7 | `cocoa` (hugged at the chest), `cocoa-sip` (tipped, like coffee-sip) | (26, 24); sip (32, 13) | `idle` / `savor` |
| `toys/water-cup` | 7×7 | `cup`, `cup-sip` | (26, 24); sip (32, 13) | `idle` / `savor` |
| `toys/blanket` | 27×19 | `blanket-1`, `blanket-2` | (4, 20), both | `sit`, `loaf-2` |
| `toys/laser-dot` | 3×3 | `laser-dot` (no outline: it is light) | wherever it is | — |
| `toys/beak-note` | 7×6 | `beak-note` | duck `face` anchor + (7, 1) | any frame with a `face` anchor |
| `emotes/question` | 6×10 | `question` | e.g. (31, 2) by the head; never mirrored | `tilt` |
| `emotes/exclaim` | 4×10 | `exclaim` | e.g. (32, 2); never mirrored | — |
| `emotes/confetti` | 16×10 | `confetti-1..3` (pop, spread, flutter down) | e.g. (14, 0) over the head | — |

- Fishing: the puddle (8×4, its bottom on the duck's floor row, stage y 38) is part of every rod
  frame. On `rod-reel` the rod tip is at stage (36, 18) and the line drops two pixels; a catch's
  top-left goes at **(32, 21)** so the line meets its top middle, one pixel clear of the beak.
- The blanket hugs the loaf one pixel out (the duck's own silhouette grown by 1 px), so only the
  tail tip, the head with its closed eye and the beak show; blanket-2 is a pixel taller on top.
- Steam over the hugged cocoa (emotes/steam at about (27, 19)) overlaps the chin; the sip pose
  can use the coffee's STEAM_SPOT instead.
- Checked by eye at 6–8× on a dark and a light background (and once at 3×) in a throwaway
  compositor that draws the prop over the source frames; not checked in the running app, and
  not checked mirrored on screen. Original: drawn for this project.

## Christmas items and props added in 1.2.5

Outline `#2a1f2d` like everything else; snow is white `#ffffff` highlight, `#e6f2fa` body,
`#a9c3d6` shade (bottom-right). Props have no anchors (top-left at a stage spot, mirrored with
the duck unless noted).

| Sprite | Size | Frames | Notes |
| --- | --- | --- | --- |
| `hats/reindeer-antlers` | 21×10 | `reindeer-antlers` | `head 10 8`; red band, gold jingle bell at its front end |
| `hats/elf-hat` | 17×12 | `elf-hat` | `head 9 10`; tip curls back (away from the beak) to a gold bell |
| `neck/fairy-lights` | 13×7 | `fairy-lights` | `neck 10 2`; one frame, no flutter |
| `back/candy-cane` | 27×23 | `candy-cane` (empty), `candy-cane-back` | `neck 26 15`, same convention as `giant-pencil` |
| `toys/snowball-roll` | 8×8 | `snowball-1..4` (≈3, 4, 6, 8 px) | ball **bottom-left** aligned in every frame |
| `toys/snowman` | 12×16 | `snowman`, `snowman-wave` (front twig arm up) | bottom row = the ground; carrot points right |
| `toys/snowball` | 4×4 | `snowball` | thrown |
| `emotes/snow-burst` | 11×11 | `snow-burst-1..3` | centred on the hit (5, 5); flakes unoutlined like `emotes/snow`; never mirrored |

1.2.5 also raised `bucket-hat`, `fishing-hat`, `santa-hat` and `viking-helmet` (they sat over
the eye) and moved the `studio-headphones` cup up the head. Checked by eye at 5–10× on a light
and a dark background in a throwaway compositor over the source frames; not checked in the
running app or mirrored on screen. Original: drawn for this project.

## New Year items added in 1.2.6

Outline `#2a1f2d`; shared festive colors: gold `#fff3a8` / `#f2c230` / `#b8861b`, magenta
`#ff8ac8` / `#e0408a` / `#9c2463`, teal and blue for small accents. Sparks are light, so they
have no outline (like `emotes/snow`); orange and red spark tips keep them readable on a light
desktop.

| Sprite | Size | Frames | Notes |
| --- | --- | --- | --- |
| `hats/star-tiara` | 15×12 | `star-tiara` | `head 7 10`; a thin gold band hugging the crown, ends one row below the anchor; one star in the middle, two twinkles beside it |
| `faces/party-horn` | 14×12 | `party-horn`, `party-horn-away` | `face 0 2`; mouthpiece at the beak tip, a 2 px striped tube that turns down and curls back (a J), a teal/blue fringe on top; the curl ends at the stage edge (duck x 35). On `peck`, `peck-fast` and `bow` the beak points down and the horn could not fit, so it is taken out (the empty `party-horn-away` frame, picked in core/sprite/cosmetics.ts); tests/tools/face-stage.test.ts keeps every face item on the stage |
| `neck/streamers` | 16×11 | `streamers` | `neck 12 2`; one frame, no flutter; gold, magenta, teal, blue twists from the nape to the chest, curly tails down the back and off the chest |
| `back/sparkler` | 27×23 | `sparkler` (empty), `sparkler-back` | `neck 26 15`, same convention as `candy-cane`; one frame (a flicker would need a cosmetic-synergy line in code) |

Checked by eye at 3× and 8–10× on a light and a dark background in a throwaway compositor over
the source frames (and mirrored at 3×); not checked in the running app. Original: drawn for this
project.
