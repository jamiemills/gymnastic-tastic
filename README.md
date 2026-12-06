# Gymnastic-tastic

A five-apparatus gymnastics meet for phones, tablets and computers. Answer maths or spelling, trace the move, stick the landing and put your name on the global board.

**Live game:** https://80dffbfd993b2dcc.c5l2ubnmx35l.opentunnel.xyz

## The meet

Five apparatus, in order:

1. Floor
2. Beam
3. Vault
4. High bar
5. Trampoline

Each apparatus has three attempts: easy, medium and hard. Every attempt starts with a question.

- Easy and medium questions unlock the easy move.
- Hard questions unlock the hard move.
- A correct answer lets you trace the move. The shape and timing decide the judges' score.
- A wrong answer or timeout performs the coach-assisted easy version for style points only.
- Mistiming a correct attempt never fails the move; it only lowers the score.

### Moves

| Apparatus | Easy | Hard |
| --- | --- | --- |
| Floor | Standing back handspring | Round-off back handspring |
| Beam | Side aerial | Front aerial |
| Vault | Tuck | Layout |
| High bar | Flyaway | Kovacs-style release |
| Trampoline | Backflip | Frontflip |

### Scoring

- Execution: 0-10 from the judges.
- Difficulty: 2.0-3.8 from the move.
- Judges' score: execution + difficulty. The best of the three attempts counts for each apparatus.
- Meet total: the sum of the five best apparatus scores.
- Points currency: `execution × 100 + difficulty × 50 + landing bonus`. Points from all attempts are kept and can be spent on future cosmetics.
- Stars: 1 for finishing, 2 at 50+, 3 at 60+ (provisional).
- Leaderboard: all-time and weekly views, ranked by meet total, then points, then meet time.

### Try-out gym

The title screen has a **Try-out gym** button. It skips maths and spelling entirely and does not touch the leaderboard.

- Choose any of the five apparatus.
- Choose a single easy or hard move and try it as many times as you like.
- Or run a three-move apparatus routine (easy → easy → hard) and see a local judges' total.
- Try-out mode has its own apparatus picker, move cards and scorecards, so the scored meet is unchanged.

### Movement realism

The move animations are arcade-readable versions of the real skills. Each one keeps the defining phases and body shapes:

- Floor: back handspring uses sit/lean/push → tight arch → hand contact → hollow snap → landing. Round-off uses a hurdle, needle/lunge, inverted straddle and snap-down before the back handspring.
- Beam: side aerial uses a lunge/needle entry, inverted straddle and lunge landing. Front aerial uses a forward split rotation and lunge landing.
- Vault: run, hurdle, springboard, table support/block, then tuck or layout post-flight.
- High bar: flyaway uses swing → tap → hollow release → rotation → landing. Kovacs uses a backward giant, release, tucked double rotation over the bar and re-catch.
- Trampoline: set → tuck/pike rotation → opening → landing.

The coaching research and sources are in `.agents/docs/2026-12-06-movement-realism-research.md`.

### Age bands and question modes

Choose an age band before the meet:

- **Juniors (8-10):** easier question pool.
- **Seniors (11-13):** the standard pool.
- **Elite (13+):** harder question pool.

Choose a question mode:

- **Both:** 9 spelling + 6 maths.
- **Maths:** 15 maths.
- **Spelling:** 15 spelling.

Every question has a 10-second clock.

## Features

- Procedural 2.5D gym, apparatus, gymnast, chalk dust and camera zoom.
- Ten hand-built move animations with joint-based poses, shape-specific timelines and apparatus contact beats.
- Ten unique gesture trails covering swipe, tap, hold, rhythm and release timing.
- Synthesised WebAudio effects, crowd and gym music; no audio downloads.
- Global SQLite leaderboard with all-time and weekly boards, name validation, rate limits and duplicate suppression.
- Offline play and queued score retries.
- Share card as a PNG, using the Web Share API with a download fallback.
- PWA manifest and service worker.
- Responsive iPhone, iPad and desktop layouts.
- Try-out gym with single-move practice and no-question apparatus routines.

## Running locally

Requirements: Node.js 24 or newer (for `node:sqlite` and native TypeScript type stripping).

```sh
npm install
npm run build
npm start
```

Open <http://localhost:4320>.

For development:

```sh
npm run dev:all
```

Vite serves the client on <http://localhost:5173> and proxies `/api` to the Node server on port 4320.

### Database

The SQLite database defaults to:

```
~/.local/state/gymnastic-tastic/gym.db
```

Override it with `GYM_DB`:

```sh
GYM_DB=/path/to/gym.db npm start
```

The database is created automatically and lives outside the served tree.

### Tests and checks

```sh
npm run typecheck
npm test
npm run build
```

Browser smoke tests (build first with `npm run build`):

```sh
npm run smoke
npm run smoke:meet
npm run smoke:gestures
npm run smoke:pwa
npm run smoke:layout
npm run smoke:wrong
npm run smoke:tryout
npm run smoke:anim
```

The full checks are:

```sh
npm run verify
```

## API

```text
GET  /api/health
GET  /api/leaderboard?limit=50
GET  /api/leaderboard?limit=50&period=weekly
POST /api/leaderboard
```

Example score:

```json
{
  "name": "Ava Star",
  "ageBand": "11-13",
  "questionMode": "both",
  "apparatusScores": {
    "floor": 11.2,
    "beam": 10.8,
    "vault": 11.5,
    "high-bar": 10.2,
    "trampoline": 11.0
  },
  "points": 5120,
  "durationMs": 420000,
  "clientId": "device-generated-id"
}
```

The server recomputes the total and stars from the apparatus scores. Names are normalised to 2-24 graphemes, links and emails are rejected, and a small kid-safe blocklist is applied. Only a salted hash of the client/IP value is stored, for rate limiting.

## Deployment

The live service is intended to run on port 4320 behind an OpenTunnel route:

```sh
systemctl --user daemon-reload
systemctl --user enable --now gymnastic-tastic.service
opentunnel route add 4320
```

The systemd unit is `gymnastic-tastic.service`. It serves `dist/` and keeps the database at `~/.local/state/gymnastic-tastic/gym.db`.

The live hostname is:

```
https://80dffbfd993b2dcc.c5l2ubnmx35l.opentunnel.xyz
```

Existing routes on 4317, 4319 and 4180 are unaffected. Rollback is stopping this service and removing its route.

## Privacy

- No accounts, emails, passwords or analytics.
- Leaderboard names are public by design.
- The SQLite database lives outside the repository and is not committed.
- Only a salted hash of the IP/client value is stored, for rate limiting and duplicate suppression.
- No third-party tracking scripts.

## Credits

- Fonts: Baloo 2 and Nunito, SIL Open Font License. Licence files are in `public/fonts/`.
- Art, animation, audio and code: Gymnastic-tastic project.
