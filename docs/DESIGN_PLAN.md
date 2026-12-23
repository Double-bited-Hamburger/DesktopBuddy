# Design plan: "a cooler duck" (started 2026-12-23)

The big duck is the quality bar (with the crown, wizard hat, frog hood, cape, floatie, bath duck
and talk notebook). Everything around it should look as good.

## Rules for every step

- Pixel style stays. All art is our own, drawn here (font included). No downloaded assets.
- Item ids never change, so nobody loses anything they own.
- Nothing new runs while idle: scenes are still pictures, patterns are painted once at load.
- `npm run check` green and a look at screenshots before a step counts as done.

## Round 1: the look

| # | Step | Fixes | Done when |
| --- | --- | --- | --- |
| 1 | **Own look for the panel**: our pixel font for headings and buttons, a readable font for text, better colors in light and dark, framed hierarchy, own scrollbar, whole-number pixel scaling | Reads like a developer tool, brown-on-brown dark theme, faint text, blurry uneven sprites | Screens match in both themes and both languages, text contrast ≥ 4.5 |
| 2 | **Pixel icons instead of emoji**, new ball icon, new app icon, light edge on music notes and "zzz" | Smooth emoji, old duck in the icon, effects invisible on dark desktops | No emoji left in the panel |
| 3 | **A little pond on Home** (day, night) | Duck floating in blank space | Duck stands in a scene at the same pixel size |
| 4 | **Real patterns for skins** (stripes, patches, seeds, knit, stars, glints) | Twin skins, names that promise more than a recolor, dull legendaries | No two skins look alike; bee has stripes |
| 5 | **Redraw glasses and unclear accessories** | Glasses of a few pixels, headphones, halo, cartridge, ogre ears, "stabbed" pencil and candy cane | Each one readable at the default 3× |
| 6 | **Redraw minis, sofa, armchair**, check front and back poses | Minis look like pigeons, flat furniture, the back seems to have a face | Minis read as ducklings of your duck |
| 7 | **Check and document**: README art, changelog, art bible, "not verified" list | | Everything green |

## Where it stands (2026-12-23)

Steps 1–7 are built and unreleased; what nobody has seen yet is in [ROADMAP.md](ROADMAP.md).
Left as they are: the robot vacuum mini (it reads fine at size) and the front view.

## Round 2: friends out of the way, messages that get seen (added 2026-12-23)

What people said: friend ducks can't be moved and cover part of the screen, so the only way is to
switch them off; messages often aren't seen (tried with a teacher); friends should interact more
and show up more; the duck gets boring.

### What the code does today

- **The visiting friend** (`main/visitor-window.ts`) never takes the mouse, so it can't be moved. It
  stays where your duck stood when the visit began, on top of everything: it is not hidden for
  fullscreen apps or when the duck is hidden.
- **Mini friends** can be picked up, but walk off again. There's no "stay here" or "give me room".
- **Messages** are put on screen only when the duck may chat (`canTalk` in `main/index.ts`). Focusing,
  fullscreen, away, a hidden duck: no bubble, only a line in the Friends screen, lost on restart.
- A bubble lasts 4.5 s. Over a visiting duck it is one line, so a long message is cut off.
- The relay passes a message only to ducks connected at that moment. The sender is never told.
- The app never checks that the relay still answers, so after sleep or a network change a message
  may go into a dead connection (suspected from the code, not reproduced).

### Steps

| # | Step | Done when |
| --- | --- | --- |
| A1 | **The visitor moves**: drag it anywhere and it stays there, otherwise it follows your duck; it hides for fullscreen and with the duck; clicking it offers Wave, Reply, Send home | It can be moved off anything, and is never over a fullscreen app |
| A2 | **One click for room**: "Friends out of the way" in the tray and the duck's menu, for the visitor and the minis; a mini can be told to stay where you put it | The screen is clear in one click, without leaving the group |
| B1 | **Messages wait to be seen**: whole text on several lines, stays until clicked, with Reply and Wave back; at a bad moment an envelope on the duck, shown after | No message disappears unseen; nothing covers a fullscreen app or a call |
| B2 | **The sender knows**: Sent, then Seen; today's messages in the Friends screen; a silent connection is noticed and reopened | Checked with two copies, including network off and sleep |
| B3 | **Messages for friends who are offline**: the relay keeps the sealed message until they connect | **Owner decides first**: the relay must be redeployed with the owner's Cloudflare login, and `FRIENDS.md` and `PRIVACY.md` change |
| C | **Friends show up**: a card on Home when a friend is around or wrote; quick reactions; the two ducks do things together (wave, hop, share a snack) | Friends can be used without opening More |
| D | **The livelier duck**: it starts things with Play / Later, small original jokes, a break reminder for one long-used app | Each can be switched off |

Order: A and B first (they are what stops people using it), then C and D. Older versions must keep
working in the same group: they drop message types they don't know, so "Seen" shows only when the
friend's app confirms. After round 2: a try-out with five people before a January release.
