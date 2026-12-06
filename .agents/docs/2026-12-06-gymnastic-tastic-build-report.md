# Gymnastic-tastic Build Report

Date: 2026-12-06
Status: built, verified and deployed
Live game: https://80dffbfd993b2dcc.c5l2ubnmx35l.opentunnel.xyz
Repo: `/home/jamiemills/code/projects/gynmastic-tastic`

## What shipped

- Five apparatus in order: floor, beam, vault, high bar, trampoline.
- Three attempts per apparatus, one question per attempt, 15 attempts per meet.
- Easy, medium and hard question tiers per apparatus. Easy/medium unlock the easy move; hard unlocks the hard move.
- Ten move variants:
  - Floor: standing back handspring, round-off back handspring.
  - Beam: side aerial, front aerial.
  - Vault: tuck, layout.
  - High bar: flyaway, Kovacs-style release.
  - Trampoline: backflip, frontflip, with extra-rotation bonus.
- Unique gesture mechanics for swipe, rhythm, tap, hold, release timing and apex timing.
- Correct answers produce execution + difficulty judges' scores. Mistiming only lowers the score.
- Wrong answers and timeouts perform the coach-assisted easy version for style points.
- Points currency, stars, judges' scorecard, apparatus summaries and results screen.
- Age bands 8-10, 11-13 and 13+; Both, Maths and Spelling question modes.
- Global SQLite leaderboard with all-time and weekly views, validation, rate limits, duplicate suppression and queued retries.
- Share card PNG with Web Share API and download fallback.
- PWA manifest, icons and offline service worker.
- Procedural 2.5D gym, gymnast poses, camera zoom, chalk particles and landing shake.
- Procedural WebAudio SFX, crowd and gym music.

## Deployment

- systemd user service: `gymnastic-tastic.service`
- Local port: `4320`
- Database: `~/.local/state/gymnastic-tastic/gym.db`
- OpenTunnel route: `80dffbfd993b2dcc` → `127.0.0.1:4320`
- Public URL: https://80dffbfd993b2dcc.c5l2ubnmx35l.opentunnel.xyz

Existing games and routes on 4317, 4319 and 4180 were not changed.

## Verification evidence

| Check | Result |
| --- | --- |
| `npm run typecheck` | pass |
| `npm test` | 28 tests pass |
| `npm run build` | pass |
| `npm run smoke` | pass |
| `npm run smoke:meet` | full 15-attempt meet, save, share, leaderboard pass |
| `npm run smoke:gestures` | tap, hold, release, apex and loop gestures pass |
| `npm run smoke:pwa` | manifest and service worker active; offline reload pass |
| `npm run smoke:layout` | iPhone, iPad and desktop; no horizontal overflow |
| `npm run smoke:wrong` | wrong answer and timeout style-only flows pass |
| Public `GET /api/health` | `{ ok: true }` |
| Public score POST/GET | round-trip verified; test row removed afterwards |
| Public Playwright check | title, question flow and service worker active; no console errors |

## Movement realism and try-out follow-up (2026-12-06)

The user asked for more representative movement and a no-questions practice mode.

Research:
- Coaching/technical sources were reviewed and recorded in `.agents/docs/2026-12-06-movement-realism-research.md`.
- The research covers the real phase structure and body shapes for back handspring, round-off, side aerial, front aerial, handspring vault, flyaway, Kovacs and trampoline flips.

Animation changes:
- Added shape-specific poses: hollow, lunge, needle, inverted straddle, front split, table support, release, catch, set, stick, two-foot landing and bar stick.
- Replaced the generic tuck-only timelines with skill-specific phases:
  - Back handspring: sit/lean/push, tight arch, inverted hand contact, hollow snap, feet-under-hips stick.
  - Round-off: hurdle, lunge/needle, inverted straddle, snap-down, facing flip, back handspring.
  - Beam aerials: lunge/needle, wide straight split, lunge landing with a held finish.
  - Vault: run, hurdle, board contact, table support/block, tuck/layout, controlled two-foot landing.
  - Flyaway: swing, tap, hollow release, stretched rotation, bar stick.
  - Kovacs: backward giant, release, tucked double rotation over the bar, catch and hang.
  - Trampoline: bed compression, set, tuck/pike, open, landing.
- Added apparatus contact cues: floor chalk puffs, vault board/table block, Kovacs catch sparkle, trampoline bed/landing bursts.
- Added pose crossfades instead of abrupt pose swaps; added progressive extra trampoline rotation.
- Moved apparatus sounds to contact moments (release, catch, beam landing, vault board/landing, trampoline takeoff/landing).
- High bar home position now anchors the hands at the bar; vault table framing was adjusted; round-off now flips facing for the back handspring.
- Try-out gym added:
  - Apparatus picker with single-move and three-move routine modes.
  - Easy and hard move cards.
  - Try-out scorecard with Try again / Next move / Back.
  - Routine summary with judges total and points.
  - Leaderboard isolation and HUD/timer cleanup.
  - Enter/Space on a try-out scorecard stays in try-out; it cannot open the meet results or save screen.
  - Try-out Back/exit clears gesture timeouts and animation callbacks.

Independent review:
- A read-only independent reviewer inspected the movement timelines, try-out state flow, timers, accessibility and mobile layout.
- High-priority findings addressed: high-bar hand anchoring, try-out Enter meet-flow leak, try-out timer leaks, vault table support position, round-off travel/facing, flyaway hollow release.
- Medium findings addressed: floor hand-contact timing, beam aerial distinction/landing, trampoline bed compression/open beat, skill-specific landing poses, pose crossfades, vault camera framing, animation type safety, routine Back behaviour.
- Remaining non-blocking polish: reduced-motion does not yet simplify the gymnast animation; try-out focus restoration could be richer; the try-out smoke suite now covers the happy path, Enter guard, HUD exit and leaderboard isolation but can grow further.

Verification additions:
- `npm run smoke:tryout` passes.
- `npm run smoke:anim` captures all 10 try-out animations and passes.
- `npm run verify`, basic/meet/gestures/PWA/wrong smoke suites still pass.

## Notes

- Star thresholds (1 for finishing, 2 at 50+, 3 at 60+) are provisional and can be tuned after playtesting.
- Points are stored and shown but the cosmetics shop is intentionally deferred.
- Character customisation is limited to the default look in v1; the look object is ready for more palettes.
- The database is outside the repository and is not committed.
- The repository is not a git repository, so no commit was created.
