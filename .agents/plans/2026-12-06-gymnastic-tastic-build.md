# Gymnastic-tastic Build Plan

Status: built, verified and deployed on 2026-12-06. Implementation complete.
Date: 2026-12-06
Repo: `/home/jamiemills/code/projects/gynmastic-tastic`
Stack: TypeScript + Vite client, Node 24 server, `node:sqlite`, procedural Canvas 2D art, WebAudio.
Live game: https://80dffbfd993b2dcc.c5l2ubnmx35l.opentunnel.xyz

## Build result

All phases and tasks were implemented. `npm run verify` passes, all browser smoke suites pass, and the game is deployed on port 4320 behind the OpenTunnel route `80dffbfd993b2dcc`. The database is at `~/.local/state/gymnastic-tastic/gym.db`. See `.agents/docs/2026-12-06-gymnastic-tastic-build-report.md` for evidence.

## Follow-up: movement realism and try-out mode (2026-12-06)

After the first deployed build, the user asked for more representative movement and a no-questions practice mode. This was implemented as a follow-up:

- Research recorded in `.agents/docs/2026-12-06-movement-realism-research.md`.
- Added shape-specific poses and skill-specific timelines for all 10 moves.
- Added apparatus contact cues, pose crossfades, progressive extra trampoline rotation, skill-specific landings and contact-timed audio.
- Added Try-out Gym: apparatus picker, single move, three-move routine, try-out scorecards and summary, no leaderboard writes, guarded Enter/Space and timer cleanup.
- An independent read-only reviewer critiqued the changes; high and medium findings were addressed and the remaining polish is recorded in the build report.

## Locked decisions from discussion

1. Five apparatus, played in this order: floor → beam → vault → high bar → trampoline.
2. Three attempts per apparatus, one question per attempt. A meet is 15 questions/attempts.
3. Player chooses one of three age bands before the meet: 8-10, 11-13, 13+. The age band changes only the question difficulty pool; timing windows and judging stay the same.
4. Question mode is chosen before the meet:
   - Both: 9 spelling + 6 maths.
   - Maths: 15 maths.
   - Spelling: 15 spelling.
5. Every apparatus has an easy and a hard move variant. The game chooses the variant from the question tier; the player does not choose a move manually.
6. Each apparatus uses one easy, one medium and one hard question, in that order. Easy/medium questions unlock the easy variant; hard questions unlock the hard variant.
7. The question card shows the difficulty and the move at stake before the player answers.
8. A correct answer unlocks the attempt. The player performs a unique gesture/timing check. Mistiming only lowers the judges' score; it never fails the move.
9. A wrong answer or timeout automatically performs the easy variant for style points. The attempt is still used.
10. Each move variant has a unique gesture. The game shows the target trail; the player traces it. Scoring is based on how closely the gesture matches the target and how well the secondary timing/hold/rhythm check is performed.
11. Judges' score per attempt = execution (0-10) + difficulty (2.0-3.8). The best attempt per apparatus counts. Meet judges' total = sum of the five apparatus scores.
12. Points are a separate spendable currency. Points per attempt = execution × 100 + difficulty × 50 + landing bonus. Points from all 15 attempts accumulate. The leaderboard ranks judges' total, not points.
13. Wrong-answer auto-easy moves earn style points only (no judges' score).
14. Stars come from the judges' total: finish = 1 star, 50+ = 2 stars, 60+ = 3 stars (provisional; tune after playtest).
15. Global SQLite leaderboard with all-time and weekly views. Share card shows total, stars, apparatus scores, points and gymnast.
16. Presentation is a 2.5D side-on gym: parallax crowd/banners/lighting, apparatus stations, foreground mats, camera pan/zoom for flips and landings.
17. One procedural gymnast across all apparatus, joint-based poses adapted from `../seb-fighter/src/game/fighter-art.ts`. Leotard/hair customisation is a later extension.
18. All audio is synthesised with WebAudio; no audio files.
19. TypeScript + Vite for the client. Node 24 runs the server TypeScript directly via native type stripping. `node:sqlite` is the database driver.
20. Deployment: Node service on port 4320 behind an OpenTunnel route. Existing games and routes on 4317, 4319 and 4180 are not touched.

## Goals

- Build a complete, polished, mobile-first gymnastics meet game with the five requested moves.
- Make the quiz the gate and the gesture the performance: correct answers unlock the move; gesture quality earns the judges' score.
- Make every move feel distinct through a different gesture and a different secondary skill check (release, line, hold, rhythm, apex).
- Support the three age bands and three question modes without duplicating gameplay systems.
- Ship a global SQLite leaderboard with all-time and weekly boards, offline score queueing, and a share card.
- Produce a game that runs well on iPhone, iPad and desktop, with placeholder-free procedural art and audio.
- Keep the codebase small and direct: no UI framework, no state library, no backend framework.

## Non-goals

- Real gymnastics coaching, safety instruction or physically accurate simulation.
- Accounts, email collection, passwords, chat, multiplayer, ads or payments.
- A character roster, cosmetics shop or unlock economy in v1. Points accumulate but the shop is deferred.
- Practice mode, daily challenge, achievements or tournaments in v1.
- Admin/moderation UI. Name moderation is server-side validation plus manual database cleanup if needed.
- Cloudflare Workers/D1 migration. The JSON API is designed so it could move later.
- Editing or redeploying the three existing games.

## Acceptance criteria

1. A player can start a meet, answer 15 questions, perform all five apparatus moves, see judges' scores, finish with a total and stars, and submit a name to the leaderboard.
2. All 10 move variants animate: floor standing/round-off back handspring, beam side/front aerial, vault tuck/layout, high bar flyaway/Kovacs, trampoline backflip/frontflip.
3. The game chooses the variant from question tier and shows the move card before the answer.
4. Correct answers require a gesture and produce execution, difficulty, judges' score, landing result and points.
5. Wrong answers automatically perform the easy variant, award style points, award no judges' score, and consume the attempt.
6. The judges' total uses the best attempt per apparatus. Points accumulate from every attempt.
7. All-time and weekly leaderboards work against SQLite, survive a server restart, validate names, rate-limit posts and suppress duplicates.
8. The share card generates a PNG with the meet result and uses `navigator.share` with a download fallback.
9. The game is playable at iPhone portrait, iPad portrait and desktop viewports with no console errors and no horizontal overflow.
10. `npm run typecheck`, `npm test` and `npm run build` pass. A full-meet Playwright test passes.
11. The deployed service answers `/api/health` locally and through its OpenTunnel URL.

## Current baseline and evidence

- The repo is empty: no `package.json`, no source, no git repository.
- Node `v24.15.0`, npm `12.2.0`. Node reports TypeScript type stripping as `strip`, so the server can run `.ts` directly.
- `node:sqlite` is already used by `../dino-jump/enhanced/server/leaderboard.js` and `../football-school/server/leaderboard.js`; both target Node 24+.
- `../seb-fighter` is the TypeScript/Vite reference: Vite 8.4.1, TypeScript 5.9.3, `sql.js` local leaderboard, Playwright, service worker, joint/pose fighter art in `src/game/fighter-art.ts`.
- `../football-school` is the question-flow reference: 3-choice question overlay, 10-second timer, maths/spelling generator, Node server with rate limits and validation, SQLite schema, weekly board.
- `../dino-jump/enhanced` is the share/audio/leaderboard reference: 1080×1350 share card, `navigator.share` with file fallback, scene-driven WebAudio music, global SQLite board with queued posts.
- There is no `../goalie` directory. The user confirmed `../football-school` ("Penalty Heroes") is the goalie-game reference.
- Existing OpenTunnel routes and ports must be preserved:
  - `4317` Koala Jump.
  - `4319` Penalty Heroes.
  - `4180` Seb Fighter preview.
  - New game uses `4320`.

## Architecture

### Runtime and deployment

- Client: Vite + TypeScript, no framework. Canvas 2D for the gym and gymnast; DOM/CSS for HUD, question overlay, scorecards, leaderboard and share flow.
- Server: Node 24 + TypeScript ESM, run directly with `node server/server.ts`. `node:sqlite` (`DatabaseSync`) with WAL and prepared statements.
- Dev:
  - `npm run dev` starts Vite on 5173 and proxies `/api` to `http://127.0.0.1:4320`.
  - `npm run dev:server` runs `node --watch server/server.ts --port 4320`.
  - Or use one `npm run dev:all` script with two child processes.
- Production:
  - `npm run build` runs `tsc --noEmit && vite build`, output to `dist/`.
  - `npm start` runs `node server/server.ts --port 4320 --root dist`.
  - The Node server serves `dist/` and `/api/*` from the same origin.
- Database:
  - Default path `~/.local/state/gymnastic-tastic/gym.db`, override with `GYM_DB`.
  - Created automatically; directory outside the repo and outside `dist/`.
- Deployment:
  - systemd user service `gymnastic-tastic.service`.
  - `opentunnel route add 4320` creates a random route after local verification.
  - Do not modify the existing `koala-jump.service`, `penalty-heroes.service` or existing routes.
- Rollback:
  - Stop the new service and remove the new route; existing games are unaffected.
  - The database can stay in place for a retry; it is not shared with other games.

### Project layout

```
gynmastic-tastic/
  index.html
  package.json
  tsconfig.json
  vite.config.ts
  public/
    manifest.webmanifest
    sw.js
    favicon.svg
    icons/
    fonts/
  src/
    main.ts
    app/
      app.ts
      state.ts
      screens.ts
      transitions.ts
    data/
      apparatus.ts
      age-bands.ts
      moves.ts
      question-modes.ts
      scoring.ts
    questions/
      math.ts
      spelling.ts
      spelling-words.ts
      engine.ts
      rng.ts
    game/
      meet.ts
      attempt.ts
      gesture.ts
      timing.ts
      score.ts
      results.ts
    art/
      canvas.ts
      camera.ts
      layers.ts
      gym.ts
      apparatus.ts
      gymnast.ts
      poses.ts
      particles.ts
      debug.ts
      share-card.ts
    audio/
      engine.ts
      sfx.ts
      music.ts
    ui/
      dom.ts
      title.ts
      question.ts
      hud.ts
      scorecard.ts
      results.ts
      leaderboard.ts
      settings.ts
    net/
      leaderboard.ts
      queue.ts
    storage/
      local.ts
  server/
    server.ts
    static.ts
    leaderboard.ts
    validate.ts
    db.ts
  test/
    unit/
      questions.test.ts
      scoring.test.ts
      gestures.test.ts
      validation.test.ts
    server/
      health.test.ts
      leaderboard.test.ts
      static.test.ts
    e2e/
      title.spec.ts
      question.spec.ts
      floor.spec.ts
      wrong-answer.spec.ts
      meet.spec.ts
      results.spec.ts
      leaderboard.spec.ts
      share.spec.ts
      pwa.spec.ts
  scripts/
    generate-icons.mjs
  .agents/plans/
```

Server imports use explicit `.ts` extensions so Node type stripping can resolve them. Client imports are extensionless and bundled by Vite.

### Data model

```ts
type ApparatusId = 'floor' | 'beam' | 'vault' | 'high-bar' | 'trampoline';
type MoveVariant = 'easy' | 'hard';
type QuestionMode = 'both' | 'math' | 'spelling';
type AgeBand = '8-10' | '11-13' | '13+';
type QuestionTier = 'easy' | 'medium' | 'hard';

interface MoveDef {
  id: string;
  apparatus: ApparatusId;
  variant: MoveVariant;
  name: string;
  difficulty: number;        // 2.0-3.8
  gesture: GestureDef;
  skill: 'release' | 'line' | 'hold' | 'rhythm' | 'apex';
  animation: string;
  easyFallback: boolean;     // true for the easy variant used on wrong answers
}

interface Question {
  id: string;
  type: 'math' | 'spelling';
  tier: QuestionTier;
  prompt: string;
  choices: [string, string, string];
  answer: string;
  difficulty: number;        // 1-5 within the tier/age band
}

interface AttemptResult {
  correct: boolean;
  moveId: string | null;
  execution: number;         // 0-10
  difficulty: number;        // 2.0-3.8
  judgesScore: number;       // execution + difficulty
  landing: 'stuck' | 'step' | 'hand-touch' | 'style-only';
  points: number;
}
```

### SQLite schema

```sql
CREATE TABLE IF NOT EXISTS scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  age_band TEXT NOT NULL,
  question_mode TEXT NOT NULL,
  floor_score REAL NOT NULL DEFAULT 0,
  beam_score REAL NOT NULL DEFAULT 0,
  vault_score REAL NOT NULL DEFAULT 0,
  high_bar_score REAL NOT NULL DEFAULT 0,
  trampoline_score REAL NOT NULL DEFAULT 0,
  total_score REAL NOT NULL,
  stars INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ip_hash TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_scores_top
  ON scores(total_score DESC, points DESC, duration_ms ASC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_scores_recent
  ON scores(created_at DESC, total_score DESC, points DESC, duration_ms ASC);
```

- `total_score` is recomputed by the server from the five apparatus scores; a mismatch is rejected.
- `stars` is recomputed by the server from `total_score` thresholds.
- Only `ip_hash` is stored for rate limiting/dedupe; never a raw IP.
- Weekly view is `created_at >= Monday 00:00 UTC`.

### API

`GET /api/health`
```json
{ "ok": true, "time": "2026-12-06T00:00:00.000Z" }
```

`GET /api/leaderboard?period=all|weekly&limit=50`
```json
{
  "period": "all",
  "updatedAt": "2026-12-06T00:00:00.000Z",
  "entries": [
    {
      "rank": 1,
      "name": "Ava",
      "ageBand": "11-13",
      "questionMode": "both",
      "apparatusScores": {
        "floor": 11.2,
        "beam": 10.8,
        "vault": 11.5,
        "highBar": 10.2,
        "trampoline": 11.0
      },
      "totalScore": 54.7,
      "stars": 2,
      "points": 5120,
      "durationMs": 420000,
      "createdAt": "2026-12-06T00:00:00.000Z"
    }
  ]
}
```

`POST /api/leaderboard`
```json
{
  "name": "Ava",
  "ageBand": "11-13",
  "questionMode": "both",
  "apparatusScores": {
    "floor": 11.2,
    "beam": 10.8,
    "vault": 11.5,
    "highBar": 10.2,
    "trampoline": 11.0
  },
  "points": 5120,
  "durationMs": 420000,
  "clientId": "device-generated-id"
}
```

- Success: `201 { rank, entry }`.
- Duplicate: `200 { rank, entry }` for the same name + scores + points inside 60 seconds.
- `400` validation, `429` rate limited, `503` writes disabled/unavailable.
- Body limit 8 KB; JSON only.

Validation:
- Name: NFKC, strip control/zero-width characters, 2-24 graphemes, letters/numbers/marks/space/apostrophe/hyphen/underscore/# only, reject URLs/emails, small kid-safe blocklist.
- Age band allowlist; question mode allowlist.
- Each apparatus score: finite number 0-13.8.
- Total: server computes the sum; reject if it differs by more than 0.15 from the submitted total if one is sent.
- Stars: server computes from total: 1 for any finished meet, 2 at 50+, 3 at 60+ (provisional).
- Points: integer 0-30000.
- Duration: integer 45,000-1,800,000 ms.
- Rate limit: 1 post per 15 seconds and 30 per hour per `clientId` or IP.
- Dedupe: same name + apparatus scores + points inside 60 seconds returns the existing row.
- Static server denies dotfiles, `node_modules`, `server`, `test`, `package.json`, `package-lock.json`, path traversal and absolute paths.

### Question engine

- Maths: adapt `../football-school/questions.js` `mathRound` into typed functions with difficulty 1-5, three unique choices, no negative answers, deterministic seeded RNG for tests.
- Spelling: bundle 150-250 entries in `spelling-words.ts` with `word`, `clue`, `wrong[]`, `difficulty` 1-5. Reuse content from `../football-school/data.js` and `../dino-jump/enhanced/server/spelling-seed.js`; tag by word length/commonness.
- Age bands change the pool, not the tier structure:
  - 8-10: maths mostly add/subtract, simple times; spelling shorter/common words.
  - 11-13: mixed add/subtract/times/missing number; medium words.
  - 13+: times/divide/missing number; longer/trickier words.
- Each apparatus gets exactly one easy, one medium and one hard question, in that order.
- Both mode: 9 spelling + 6 maths, distributed across the 15 slots so every apparatus gets a mix; exact per-apparatus distribution can vary but totals must hold.
- Easy/medium → easy move variant. Hard → hard move variant.
- The question card shows tier, type, prompt, three choices, 10-second bar, and the move card (name, difficulty, target gesture trail, max points).
- Keyboard `1`/`2`/`3` and `A`/`B`/`C` select answers.

### Move roster and gestures

| Apparatus | Easy variant | Gesture | Hard variant | Gesture | Secondary skill |
| --- | --- | --- | --- | --- | --- |
| Floor | Standing back handspring | Swipe backward, then forward on rebound | Round-off back handspring | Diagonal forward swipe, then backward swipe | Rhythm/connection |
| Beam | Side aerial | Diagonal swipe along the beam | Front aerial | Up-forward V swipe | Line + landing wobble |
| Vault | Tuck | Short up swipe, then tuck tap | Layout | Long up swipe, then hold still | Takeoff timing + body tightness |
| High bar | Flyaway | Straight up swipe inside release window | Kovacs-style release and catch | Backward loop swipe, then re-catch | Release timing + catch quality |
| Trampoline | Backflip | Backward circle at apex | Frontflip | Forward circle at apex | Apex timing; optional extra rotation |

Gesture model:
- The game knows the target variant, so recognition is not a free-form classifier. The player traces a displayed target trail; the score compares path similarity, direction and timing.
- Pointer events only; support mouse and touch. Sample points, simplify, compare to the target polyline with a tolerance.
- The target trail is drawn on the canvas and on the move card, so the player always knows what to do.
- Secondary checks:
  - High bar: swipe must begin inside the release window.
  - Beam: swipe angle error and post-landing wobble meter; tap/hold to steady.
  - Vault: hold duration/steadiness after the up swipe; tapping early becomes a tuck-quality deduction.
  - Floor: interval between the two swipes.
  - Trampoline: apex timing; repeated circles add rotations and points but shrink the window.
- Mistiming or a poor trace only lowers execution; it never ends the move.

### Scoring

Execution:
- Start at 10.0 for a correct answer.
- Deduct for gesture path error, timing error, wobble, extra step or hand touch.
- Clamp 5.0-10.0. A correct answer always produces a judges' score.
- Landing: stuck = no deduction + 50 point bonus; small step = 0.3-0.8 deduction + 20 points; hand touch = 1.5-2.5 deduction + 0 points.

Difficulty:
- Floor standing 2.0; floor round-off 2.4.
- Beam side aerial 2.8; front aerial 3.1.
- Vault tuck 2.6; layout 3.2.
- High bar flyaway 3.0; Kovacs 3.8.
- Trampoline backflip 2.8; frontflip 3.0; each extra rotation +0.8.
- Numbers are provisional and live in one `moves.ts` table for tuning.

Attempt score:
- `judgesScore = execution + difficulty`.
- `points = round(execution * 100 + difficulty * 50 + landingBonus)`.
- Wrong-answer auto-easy: `points = 100 + round(difficulty * 25)`, no judges' score, landing considered style-only.
- Best judges' score per apparatus counts; all points accumulate.
- Meet total = sum of five best judges' scores.
- Stars from meet total: finish = 1, 50+ = 2, 60+ = 3 (provisional).
- Leaderboard ranks total score desc, points desc, duration asc, created_at asc.

### Client flow

1. Boot: load fonts, settings, queued scores, name.
2. Title: choose age band, question mode, name; sound toggle; leaderboard button; start.
3. Meet intro: apparatus order and rules.
4. Apparatus intro: name, easy/hard move cards, current score.
5. Attempt loop, three times:
   - Show question card with tier, move at stake and gesture preview.
   - Answer within 10 seconds.
   - Correct: transition to canvas attempt; show target trail/timing cue; capture gesture; animate; judges' scorecard; points.
   - Wrong/timeout: auto easy variant animation; style points popup; no judges' score; next attempt.
6. Best-of-three apparatus summary.
7. After trampoline: results screen with total, stars, points, per-apparatus scores, name submit, share, play again, leaderboard.
8. Leaderboard overlay: all-time/weekly tabs, top 50, current rank, loading/error states.

State is a single typed `AppState` object. Screens are functions that render DOM overlays; the canvas renderer runs continuously for the current apparatus scene. No router.

### Rendering

- Canvas 2D, DPR capped at 2, resize observer + orientation handling.
- Renderer holds camera `{ x, y, zoom }`; layers have parallax factors.
- 2.5D gym layers: far wall/sky, banners, crowd, apparatus, gymnast, foreground mats/railings, particles/chalk.
- Apparatus stations share a gym palette; camera pans between stations rather than hard-cutting, or fades if simpler.
- Gymnast rig:
  - Adapt `computeJoints`, `lerpPose`, tapered/bent limb helpers and pose interpolation from `../seb-fighter/src/game/fighter-art.ts`.
  - New pose set: stand, ready, swing, release, tuck, layout, handspring, aerial, trampoline bounce, landing, celebrate, bail.
  - Colors: skin, leotard, trim, hair; default palette plus a few selectable leotard colors stored in localStorage.
- Apparatus art:
  - Floor: mat, judge table, crowd, chalk dust.
  - Beam: beam on legs, landing mat, wobble cue.
  - Vault: runway, springboard, vault table, landing mat, distance markers.
  - High bar: two posts, bar, chalk, mat, swing arc indicator.
  - Trampoline: frame, springs, bed, safety pads, bounce highlight.
- Effects: chalk poofs, landing dust, star sparkles, slow-mo on hard-variant flips, screen shake on landing, judge reaction bubbles.
- Reduced motion: respect `prefers-reduced-motion`; disable camera shake/slow-mo but keep gameplay timing.

### Audio

- One audio engine with lazy unlock on first pointer/key, master gain + compressor, SFX/music/ambient buses, generated noise buffer, `navigator.audioSession.type = 'playback'` on iOS.
- SFX: click, tick, correct chime, wrong buzz, whoosh, bar clang, beam thud, trampoline boing, vault landing, judge bell, crowd cheer/sigh, fanfare.
- Music: one gym theme with intensity layers; optional per-apparatus variation via tempo/timbre. 16/32-step lookahead scheduler; no audio files.
- Mute/volume persisted in localStorage; `M` toggles mute.
- Wrong answer sound is soft/comedic, not harsh.

### Share card

- 1080×1350 offscreen canvas rendered after `document.fonts.ready`.
- Background: gym scene/gradient; gymnast victory pose; score panel with total, stars, points, apparatus breakdown, name, date, game title.
- Convert to PNG data URL → `File` → `navigator.share({ files, title, text })` when `navigator.canShare({ files })`.
- Fallback: `<a download>` of the PNG.
- Cache the last share card URL per meet; rebuild on results.

### Leaderboard client

- Fetch top 50 on title/results; weekly tab uses `period=weekly`.
- Submit after results; show rank and highlight the player's row.
- Failed submissions queue in localStorage (last 5) and retry on next boot.
- Name remembered in localStorage; server remains source of truth for validation.
- Client-generated `clientId` persisted in localStorage and sent with posts.

### PWA

- `manifest.webmanifest`: name, short_name, description, start_url, scope, display standalone, theme/background, icons.
- `sw.js`: precache app shell/icons/fonts; runtime cache hashed assets; network-first for navigation; offline fallback to index.
- Register only in production builds.
- Offline play works because questions are bundled; leaderboard submissions queue.

## Build sequence

Build a vertical slice first, then widen. Each phase ends with its acceptance gate.

### Phase 0 — Scaffold

- Vite + TypeScript project, strict tsconfig, `package.json` scripts, Vite config with `/api` proxy.
- Copy Baloo 2/Nunito fonts and OFL licenses from a sibling game; add favicon/icons via `scripts/generate-icons.mjs`.
- Node server skeleton with static serving and `/api/health`.
- Verify Node type stripping for `server/server.ts`.
- Gate: `npm run typecheck`, `npm run build`, health test.

### Phase 1 — Core rules

- Data tables: apparatus, age bands, question modes, move roster, difficulty/points.
- Question engine: maths, spelling, tiers, age-band pools, Both/Maths/Spelling distribution.
- Scoring engine: execution, difficulty, judges, points, landing, best-of-three, stars.
- Gesture scoring pure functions: path similarity, timing, rhythm, hold, apex.
- Gate: unit tests for all pure logic.

### Phase 2 — Server and leaderboard

- SQLite store with schema, WAL, prepared statements, top/weekly/rank/insert/close.
- Validation, rate limiting, dedupe, name cleaning, clientId.
- API routes and static server integration.
- Client network module + offline queue.
- Gate: server integration tests with temporary database.

### Phase 3 — Vertical slice

- Canvas renderer with DPR/resize/camera/parallax skeleton.
- Floor apparatus + gymnast standing/back-handspring/landing poses.
- Title → question → floor easy attempt → judges' scorecard → result placeholder.
- Gate: Playwright floor test completes the slice.

### Phase 4 — Full gym and apparatus art

- Five apparatus stations, layered gym, camera transitions, effects.
- Debug station selector for visual review.
- Gate: screenshot/pass for all five stations at three viewports.

### Phase 5 — Full move roster

- All 10 variants, pose sequences, secondary skill cues, landing variants.
- Trampoline extra-rotation chaining.
- High bar release/catch, vault hold, beam wobble, floor rhythm.
- Gate: debug pose gallery + full-meet Playwright test.

### Phase 6 — Full attempt loop

- Correct/wrong/timeout flows, auto-easy style points, attempt consumption.
- Judges' scorecard after every attempt; apparatus summary; best-of-three.
- Gate: wrong-answer and full-meet tests.

### Phase 7 — Audio

- Audio engine, SFX, music, crowd, mute/volume, iOS unlock.
- Debug audio buttons.
- Gate: audio controls work with no console errors; mute persists across reload.

### Phase 8 — Results, leaderboard and share

- Results screen with total, stars, points, apparatus breakdown.
- Name submit, rank, all-time/weekly board, queued retries.
- Share card + Web Share + download fallback.
- Gate: results/leaderboard/share Playwright tests.

### Phase 9 — PWA and polish

- Manifest, service worker, icons, offline shell.
- Responsive pass for iPhone portrait, iPad portrait and desktop.
- Reduced motion, keyboard controls, focus states, aria labels.
- Performance pass: DPR cap, particle budget, no layout thrash.
- Gate: PWA test, three-viewport pass, typecheck/build/test.

### Phase 10 — Deployment

- Create systemd unit `gymnastic-tastic.service` with `GYM_DB` outside the repo.
- Run local health check, then `opentunnel route add 4320`.
- Verify public URL loads and posts a score to SQLite.
- Write a short README with local run, tests, DB path and deployment notes.
- Gate: local and public health checks; one score round-trip; route list shows 4320.

## Numbered plan

| ID | Task | Depends on | Owned scope | Acceptance signal |
| --- | --- | --- | --- | --- |
| T001 | Scaffold Vite + TypeScript + Node server | none | `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `server/server.ts` | `npm run typecheck` and `npm run build` exit 0; `dist/index.html` exists |
| T002 | Static server + health route | T001 | `server/server.ts`, `server/static.ts`, `test/server/health.test.ts` | `node --test test/server/health.test.ts` passes |
| T003 | Core types, apparatus, age bands, move roster | T001 | `src/data/*`, `src/game/*` types | `node --test test/unit/moves.test.ts` passes |
| T004 | Question engine | T003 | `src/questions/*`, `test/unit/questions.test.ts` | `node --test test/unit/questions.test.ts` passes |
| T005 | Scoring engine | T003 | `src/game/score.ts`, `src/game/results.ts`, `test/unit/scoring.test.ts` | `node --test test/unit/scoring.test.ts` passes |
| T006 | Gesture/timing scoring | T003 | `src/game/gesture.ts`, `src/game/timing.ts`, `test/unit/gestures.test.ts` | `node --test test/unit/gestures.test.ts` passes |
| T007 | SQLite store | T002 | `server/db.ts`, `server/leaderboard.ts`, `test/server/leaderboard-store.test.ts` | `node --test test/server/leaderboard-store.test.ts` passes |
| T008 | Validation, rate limit, dedupe | T007 | `server/validate.ts`, `test/unit/validation.test.ts` | `node --test test/unit/validation.test.ts` passes |
| T009 | Leaderboard API + static integration | T007, T008 | `server/server.ts`, `test/server/leaderboard.test.ts`, `test/server/static.test.ts` | `node --test test/server/leaderboard.test.ts test/server/static.test.ts` passes |
| T010 | App state machine + title setup | T001 | `src/app/*`, `src/ui/title.ts`, `src/storage/local.ts` | `npx playwright test test/e2e/title.spec.ts` passes |
| T011 | Question overlay + move card | T004, T010 | `src/ui/question.ts`, `src/ui/dom.ts` | `npx playwright test test/e2e/question.spec.ts` passes |
| T012 | Canvas renderer + camera/parallax | T001 | `src/art/canvas.ts`, `src/art/camera.ts`, `src/art/layers.ts` | `npx playwright test test/e2e/render.spec.ts` passes |
| T013 | Gym + five apparatus stations | T012 | `src/art/gym.ts`, `src/art/apparatus.ts`, `src/art/debug.ts` | debug station canvas loads for all five stations at iPhone/iPad/desktop |
| T014 | Gymnast rig + 10 variant animations | T012, T013 | `src/art/gymnast.ts`, `src/art/poses.ts`, `src/art/particles.ts` | debug pose gallery loads for all 10 variants; `npm run typecheck` passes |
| T015 | Floor vertical slice integration | T005, T006, T011, T014 | `src/game/attempt.ts`, `src/app/transitions.ts`, `test/e2e/floor.spec.ts` | `npx playwright test test/e2e/floor.spec.ts` passes |
| T016 | Full meet: all apparatus + 15 attempts | T015 | `src/game/meet.ts`, `src/app/transitions.ts`, `test/e2e/meet.spec.ts` | `npx playwright test test/e2e/meet.spec.ts` passes |
| T017 | Wrong-answer auto-easy + style points | T015 | `src/game/attempt.ts`, `src/ui/scorecard.ts`, `test/e2e/wrong-answer.spec.ts` | `npx playwright test test/e2e/wrong-answer.spec.ts` passes |
| T018 | Audio engine + SFX + music | T001 | `src/audio/*` | debug audio page buttons produce no console errors; mute persists across reload |
| T019 | Judges' scorecard + results screen | T017 | `src/ui/scorecard.ts`, `src/ui/results.ts` | `npx playwright test test/e2e/results.spec.ts` passes |
| T020 | Leaderboard UI + offline queue | T009, T019 | `src/net/leaderboard.ts`, `src/net/queue.ts`, `src/ui/leaderboard.ts` | `npx playwright test test/e2e/leaderboard.spec.ts` passes |
| T021 | Share card + Web Share fallback | T019 | `src/art/share-card.ts`, `src/ui/results.ts` | `npx playwright test test/e2e/share.spec.ts` verifies PNG data URL and download fallback |
| T022 | PWA manifest + service worker + icons | T001 | `public/manifest.webmanifest`, `public/sw.js`, icons | `npx playwright test test/e2e/pwa.spec.ts` passes |
| T023 | Accessibility, responsive, performance | T016, T019, T022 | `src/style.css`, `src/ui/*`, `src/art/canvas.ts` | three-viewport Playwright pass: 390×844, 820×1180, 1440×900; no console errors |
| T024 | Deployment: systemd + OpenTunnel + README | T009, T023 | `gymnastic-tastic.service`, `README.md` | `curl http://127.0.0.1:4320/api/health` returns `ok:true`; `opentunnel route list` shows 4320; public URL returns 200 |
| T025 | Final verification | all | `test/e2e/*`, `README.md` | `npm test`, `npm run typecheck`, `npm run build` pass; full-meet e2e passes; one public score round-trip verified |

## Verification strategy

Cheapest first, per task:
1. `npm run typecheck` after every TypeScript change.
2. `node --test test/unit/*.test.ts` for pure logic.
3. `node --test test/server/*.test.ts` for server/database integration with temporary DBs.
4. `npx playwright test test/e2e/*.spec.ts` for screens, gestures and the full meet.
5. `npm run build` before deployment.
6. Manual real-device pass: iPhone Safari portrait, iPad portrait, desktop Chrome.
7. Public verification: `/api/health`, one score submit, leaderboard refresh, share sheet, offline queue.

Test data:
- Server tests use `fs.mkdtempSync` and a temporary SQLite file; never the real DB.
- Unit tests use fixed seeds for question generation and fixed point arrays for gesture scoring.
- Playwright uses a temporary DB and a test port; it must not write to the live DB.
- Test names are stable and assert one behavior each.

## Risks and recovery

| Risk | Mitigation |
| --- | --- |
| Gesture feels unreliable on phones | The game shows the target trail and knows the expected variant; scoring is similarity-based, not classification. Use generous tolerances and no fail state. Add a debug overlay showing path error. |
| 10 animations are a lot of art work | Build the floor back handspring first as a vertical slice; reuse joint/pose helpers; add one apparatus at a time with a debug gallery. |
| Node TypeScript server runtime quirks | Prove `node server/server.ts` in T001/T002 before building the API; keep server imports explicit and erasable-only TypeScript. |
| Audio autoplay policies | Lazy `ensure()` on first gesture; mute/volume persisted; `navigator.audioSession` on iOS; no autoplay before interaction. |
| Leaderboard abuse | Server-side validation, rate limits, dedupe, name blocklist, salted IP/client hash, body limits, no raw HTML. |
| 15-attempt meet feels long | Fast transitions, skippable celebration text, no forced waits longer than the animation. Add a quick-meet option later if playtests ask. |
| Share sheet unsupported | Detect `navigator.canShare`; fall back to PNG download. Test both paths. |
| Port conflict / route collision | Use 4320, verify with `ss -ltnp` before deploy, add a new OpenTunnel route only after local health passes. |
| Existing games disturbed | Never modify 4317/4319/4180 services or routes; new service and DB are separate. |
| Type/font loading in share card | Await `document.fonts.ready`; preload Baloo 2 and Nunito; fall back to system fonts. |
| Service worker caching stale builds | Version the cache; network-first for navigation; delete old caches on activate. |

Rollback:
- Stop `gymnastic-tastic.service`; the game is out of service.
- Remove the new OpenTunnel route if needed.
- Existing games and databases are untouched.
- The new SQLite DB is isolated at `~/.local/state/gymnastic-tastic/gym.db`; delete it only with explicit user approval.

## Open decisions and deferred work

- Final game title (working title: Gymnastic-tastic).
- Exact star thresholds and points tuning after playtesting.
- Leotard/hair customisation depth in v1. Default palette is enough to ship; more options later.
- Whether to add practice mode, daily challenge, unlock shop, achievements.
- Final music style and per-apparatus variation.
- Whether Playwright lives in CI or is run manually.
- Whether to initialize a git repository; the current directory is not a git repo.

## References

- `../football-school/questions.js` — maths/spelling generator, 3-choice rounds, difficulty tiers.
- `../football-school/server/` — Node static server, SQLite leaderboard, validation, rate limits, weekly board.
- `../football-school/game.js` — question timer, result flow, leaderboard client.
- `../dino-jump/enhanced/audio.js` — scene-driven WebAudio music and ambient beds.
- `../dino-jump/enhanced/game.js` — share card, `navigator.share` file flow, queued score posts.
- `../dino-jump/enhanced/server/` — `node:sqlite` store, weekly ranking, static server.
- `../seb-fighter/src/game/fighter-art.ts` — pose/joint rig, limb drawing, pose interpolation.
- `../seb-fighter/src/game/renderer.ts` — camera, DPR, cached background, particles.
- `../seb-fighter/public/sw.js` — service worker caching model.
- `../seb-fighter/package.json`, `vite.config.ts`, `tsconfig.json` — TypeScript/Vite baseline.
