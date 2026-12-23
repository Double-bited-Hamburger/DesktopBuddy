# Round 2, state on 2026-12-23 (after the pause)

Plan: [DESIGN_PLAN.md](DESIGN_PLAN.md). A1, A2, B1, B2, B3, C and D are built and committed, **not pushed**.
`npm run check` green.

## Waiting for the owner

- **Redeploying the relay** (`npm run relay:deploy`, the owner's Cloudflare login) so offline
  messages (B3) work for real. The owner decided (2026-12-23): **at release**, not before.
- Pushing round 2 (committed, not pushed).

## Not checked

See "Not verified yet" in [ROADMAP.md](ROADMAP.md). In short: everything was driven by scripts on a
local relay; no real mouse, call, fullscreen app, sleep or Wi-Fi drop, no real 1.2.8 friend.

## Small things noticed, not fixed

- A fullscreen app ending during "Hide for 1 hour" brings the snacks and ball back.
- A visiting duck dragged to a second screen is not hidden for a fullscreen video there (only the
  duck's screen is looked at), so a message card over it could cover that video.
- Two early test runs went to the real relay by mistake (test ducks only). One test room was
  emptied; one still holds two encrypted test statuses that nobody can read.
- CPU at rest measured 1.62% on a PC in use (see ARCHITECTURE.md): measure again when quiet.

## Testing with two copies

The app reads settings from `<BUDDY_DATA_DIR>/data/settings.json`. Set `friends.relay` there to
`ws://127.0.0.1:8787` before starting, and run `npm run relay:dev`.
