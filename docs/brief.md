# BoothBait – ESCAPE.EXE — The Kodee Rescue

> Project Brief / Revision 3 / 05 Dec 2026 — JetBrains student hackathon • 5–6 December 2026
>
> Markdown verzija `docs/BoothBait_Project_Brief_Rev3.pdf`. Ovo je izvor istine za projekat.
> Sadržaj je preuzet iz PDF-a bez dopuna; izbačena su samo ponovljena zaglavlja i podnožja stranica.

Implementation brief for the team and every coding agent. Build a mobile-first, offline-capable ASCII escape room. Players explore JetBrains HQ, a forest, a pond and a cave, repair a critical system, and learn whether they saved the trapped mascot. A shared booth display creates competition and attracts new players.

> **Core promise:** Scan a QR code, solve developer puzzles on your own phone, and discover your ending. No account, installation or continuous connection is required after initial caching. Target 9–12 minutes; 15-minute ceiling proposed.

## Judging criteria

| Criterion | Weight | What to demonstrate |
|---|---|---|
| Technical execution | 25% | Reliable state, recovery, offline play and score submission. |
| Gameplay & replayability | 25% | Varied, touch-based puzzles and meaningful endings. |
| JetBrains Air | 15% | Real agent contributions, review and multi-agent workflow. |
| Operator experience | 15% | Setup, reset, configuration, stats and prizes. |
| Booth fit & integration | 10% | QR entry, short rounds and practical IDE features. |
| Presentation & demo | 10% | Working game, live demo and Air walkthrough. |

## Scope rules

Air is mandatory. No hidden branches or alternate room sequences. Use tap, select and reorder controls rather than mandatory typing (numeric password is the exception). No Unit Test Challenge. Room themes change presentation only; the game mechanics remain unchanged except for the requested swap and Kotlin question.

*Basis: BoothBait_Revised_Project_Brief.pdf (Rev 2) and BoothBait_Technical_Architecture(1).pdf. Latest gameplay instructions override earlier room names, placements and endings. Proposed technical choices are identified below. No implementation or playtest is claimed.*

---

# Part I – Gameplay specification

## 1. Game flow & room plan

| Room / visual theme | PC 1 | PC 2 | PC 3 |
|---|---|---|---|
| Intro: JetBrains HQ | Tutorial / info | — | — |
| 1: Forest | Quiz: easy / medium | Binary Password | Call Stack Challenge |
| 2: Pond | Quiz: medium | Regex Firewall | Merge Conflict |
| 3: Cave (boss) | Quiz: medium / hard | Find & Fix Bug | Git Rescue + extra-hard Kotlin question (last) |

### Intro room — unchanged

Movement tutorial: tap a tile, tap a computer, interact, then reach the exit. Introduce the mascot rescue mission and explain that decisions affect the outcome. Briefly introduce JetBrains, IDE examples, code inspections, Git integration and refactoring. No competitive points or time.

### Progression and interaction

- Tap a computer to move toward it; open its challenge on arrival. One active challenge at a time. Each room contains three computers; the final computer contains two required objectives, Git Rescue followed by the extra-hard Kotlin question.
- After all required computers are completed or explicitly skipped, the exit opens. Incorrect answers do not block progression. Keep feedback short; allow unscored corrections after score lock.
- Reveal only individual feedback until the final reboot. Aggregate score and ending remain hidden. Preserve the same fixed room order for every player.

### ASCII art direction — visuals only

| Room | Presentation |
|---|---|
| Forest | Green canopy, tree glyphs, paths, leaves and wooded terminals. |
| Pond | Blue/cyan water, reeds, subtle ripples, walkable banks and terminals. |
| Cave | Rock walls, dark passages, red/glitching terminals, mascot cage and black hole in the ground. |

*Suggested product mapping: IntelliJ IDEA / general debugging in the forest; WebStorm or cross-IDE regex/merge tooling in the pond; Kotlin and IntelliJ IDEA plus Git and inspections in the cave. Product mapping is illustrative, not exclusive or a new gameplay rule.*

### Time budget (target, not measured)

Intro ~1 min; forest 2–3 min; pond 3–4 min; cave 3–5 min; ending ~30 sec. Aim for 9–12 minutes. Keep quiz prompts to one question each. The ranked timer excludes movement and intro.

## 2. Forest — computers 1–3

### PC 1 | One easy / medium quiz

Single-choice, one submitted answer, no multi-question quiz. Suggested question: *Which data structure follows LIFO order?* Options: Queue / Stack / Hash map / Binary search tree. Correct: **Stack**. Show a short explanation after submission; 5 points or zero.

### PC 2 | Binary Password

A damaged terminal displays an unsigned 16-bit binary number. Enter the decimal equivalent as a four-digit password. Generate 1000–9999 inclusive, pad to exactly 16 bits, group into four nibbles. Use a numeric keypad, require exactly four digits, optional bit-weight hint. Score first submission only.

```text
ACCESS CODE (16 BIT)
0000 0111 1110 1010
[ _ _ _ _ ] [ SUBMIT ]
Answer: 2026
```

### PC 3 | Call Stack Challenge (moved from boss)

Show a short program with a marked pause point and shuffled function-frame cards. Player builds the active call stack bottom to top by tapping or reordering cards. Specify direction and include only user-defined frames; returned calls must not appear.

```js
function main() { load(); }
function load() { check(); open(); }
function check() { validate(); }
function validate() { /* PAUSE HERE */ }
function open() { /* ... */ }

// Bottom -> top: main -> load -> check -> validate
```

Optional instructional follow-up after validate and check return: at `open()`, the active frames are main → load → open. Keep the scored task to one pause point for the demo. Award 10 points proportionally to correctly placed frames; avoid duplicate or nonexistent frames.

JetBrains connection: debugger call stack and frames; explain how to inspect active calls while paused. The puzzle is a deterministic code-tracing simulation, not an interpreter.

## 3. Pond — computers 1–3

### PC 1 | One medium quiz

Suggested question: *What is the worst-case time complexity of binary search on a sorted array with constant-time indexing?* Options: O(1), O(log n), O(n), O(n log n). Correct: **O(log n)**. Award 5 points or zero.

### PC 2 | Regex Firewall

Allow exactly two uppercase ASCII letters followed by three digits. Classify sample access codes, then choose the correct validation rule. Use predefined patterns and a small syntax legend; preview rule behavior after submission.

| Sample | Expected |
|---|---|
| AB123 | ALLOW |
| ABC123 | BLOCK |
| XY987 | ALLOW |
| AB12 | BLOCK |
| 123AB | BLOCK |

```text
A  ^[A-Z]{2}[0-9]{3}$
B  ^[A-Z]+[0-9]+$
C  ^[0-9]{3}[A-Z]{2}$
Correct: A (for the single-line inputs shown).
```

Score classification proportionally (6 points) and correct rule (6). Validate the whole input; do not execute arbitrary player-entered regex. JetBrains connection: regex search and pattern checks.

### PC 3 | Merge Conflict

The player satisfies explicit requirements by combining changes from both sides. Neither Accept Yours nor Accept Incoming can solve every block. Stack blocks vertically on narrow phones and show a live merged preview.

| Requirement | Yours | Incoming | Correct |
|---|---|---|---|
| Unlock door | `door.lock()` | `door.unlock()` | Incoming |
| Alarm OFF | `alarm.disable()` | `alarm.enable()` | Yours |
| Backup ON | `backup.start()` | `backup.stop()` | Yours |

Use 3–4 conflict blocks with mixed correct choices. Advanced variants may require both compatible lines in a block. Score normalized correct blocks × 13; one submission, then reveal. JetBrains connection: visual merge conflict resolution.

## 4. Cave — quiz & debugging

### PC 1 | One medium / hard quiz

Suggested question: *A directed graph is traversed with DFS and three node states (unvisited, visiting, finished). Which edge proves a cycle exists?* Options: edge to an unvisited node; edge to a visiting node; edge to any finished node; any outgoing edge. Correct: **edge to a visiting node** (a back edge to an active ancestor). Award 5 points or zero.

### PC 2 | Find & Fix Bug (moved from forest)

Display a short Python snippet and concrete requirement. Tap the incorrect line, then select the replacement. No typing. Keep the original two-objective mechanic.

```python
# Requirement: the door opens with at least 3 keys.

def can_open(keys):
    return keys > 3

# Select faulty line, then choose replacement:
# A  return keys == 3
# B  return keys >= 3
# C  return keys < 3
# Correct: faulty return line, option B.
```

Award 5 points for locating the bug and 8 for selecting the correct fix. The example is intentionally compact; an equivalent variant can be chosen if needed after playtesting. Score each objective once. Explain inspections and quick-fixes where applicable; IDEs do not catch all logic bugs.

### Boss presentation and final terminal

Cave walls surround a cage above a black hole. Red/glitching ASCII effects indicate a damaged system; completed modules can turn green to signal progress without exposing the aggregate score. The final computer must be unlocked after the first two cave computers are completed or skipped. It contains Git Rescue and the extra-hard Kotlin question, which is the last scored task.

> After all required tasks are finished or skipped, enable **REBOOT SYSTEM**. Reboot triggers the earned ending; the black hole and escape sequence are narrative effects, not an extra scored challenge.

## 5. Cave — final computer

### Stage A | Git Rescue

Simulated repository. Mission: create a repair branch, stage the corrected file and commit it. Tap command cards, no real shell. Accept semantically equivalent valid orders; status is optional, staging may precede branch switching if changes carry over.

```sh
git switch -c repair
git add door.js
git commit -m "Fix door"
```

Award 5 points each for branch, stage and commit, based on valid repository state transitions and mission objectives. Track current branch, staged and modified files, and commits. JetBrains connection: integrated Git tools.

### Stage B | Extra-hard Kotlin question (last)

One selectable-answer code reasoning task. The following **proposed** demo question tests eager collections, lazy sequences, mutable data and captured variables. It replaces the earlier generic hard question.

```kotlin
var factor = 2
val nums = mutableListOf(1, 2, 3, 4)
val eager = nums.map { it * factor }.filter { it > 4 }
val lazy = nums.asSequence()
    .map { it * factor }.filter { it > 4 }
factor = 3
nums[0] = 5
println(eager.first() to lazy.first())
```

| Options | Correctness |
|---|---|
| A. (6, 6) | Incorrect |
| B. (6, 15) | Correct |
| C. (15, 15) | Incorrect |
| D. (6, 9) | Incorrect |

Explanation: eager is evaluated before factor and nums change: [6, 8]. lazy evaluates on `first()`, reading 5 and the current factor of 3, producing 15. The output is (6, 15). Award 10 points or zero. Show explanation only after score lock. The sample is reasoned through, not executed in a Kotlin runtime.

*No optional extra puzzle for MVP. Kotlin is the subject of the challenge, not a requirement to run Kotlin code or change the TypeScript application stack.*

## 6. Scoring, timer & three endings

Retain original per-minigame weights; swapping games changes room subtotals to 27 / 30 / 43. The following 100-point baseline and hint policy remain **proposed** until frozen for the ranked event.

| Room / challenge | Points | Objective scoring |
|---|---|---|
| Forest quiz | 5 | Correct or zero |
| Binary | 12 | Correct first 4-digit submission |
| Call Stack | 10 | Correct frame positions / slots × 10 |
| Pond quiz | 5 | Correct or zero |
| Regex | 12 | Classification 6; pattern 6 |
| Merge | 13 | Correct blocks / total × 13 |
| Cave quiz | 5 | Correct or zero |
| Find & Fix Bug | 13 | Locate 5; fix 8 |
| Git Rescue | 15 | Branch, stage, commit: 5 each |
| Kotlin question | 10 | Correct or zero |
| **Total** | **100** | Forest 27 / pond 30 / cave 43 |

Lock each objective on first submission; skips earn zero. **Proposed** hint policy: assisted objective earns 50% of its otherwise earned points. No time bonus. Use precise scores for ranking and thresholds; truncate display to one decimal.

### Ending rules — reveal at reboot

| Score | Ending | Animation / outcome |
|---|---|---|
| Below 60% | System Failure | Black hole in ground swallows player AND mascot; game ends. |
| 60% to below 90% | Survivor | Black hole swallows mascot only; player escapes. |
| 90–100% | Hero | Player rescues mascot; both escape. |

*Keep animations humorous and non-graphic. Each ending terminates gameplay and leads to results. Retain the earlier 90% success threshold; no change was requested to it.*

## 7. Player, booth & operator experience

### Competitive timing and leaderboard

Rank by weighted correctness descending, then total active computer time ascending; stable submission order for ties. Intro, walking, transitions, ending and nickname entry are excluded. Start a computer timer just before the challenge opens. Count reading, answering and pre-lock retries; stop on completion/skip. For the final computer, keep the timer running between Git and Kotlin stages; post-lock feedback is not competitive time. Backgrounding or refreshing must not reset an active timer.

Separate **proposed** 15-minute wall-clock cap starts at tutorial start (strict total session limit). On expiry, finalize completed work and count unfinished objectives as zero, show corresponding ending. This is not the ranked timer.

### Phone / player

QR → intro → forest → pond → cave → reboot / ending → nickname and result → top 10 leaderboard. Portrait layouts, large controls, tap alternatives to dragging, readable code, clear completion / skip states and replay. No aggregate score before ending.

### Shared booth display

Attract mode with animated ASCII, real join QR, rescue CTA, prize information and live leaderboard. Announce records and rescues; show last-known leaderboard labeled stale when disconnected.

| Feature | Priority |
|---|---|
| Live leaderboard, completed-run count, successful rescues | Essential |
| Recent results, new high score, mascot reactions | High |
| Live room completion / accurate live player count | Optional; require additional communication |
| Individual spectator gameplay | Avoid for MVP |

### Operator / admin

Authorized start/pause of new online runs; reset with confirmation; configure event name, difficulty, prizes and thresholds. Display QR, status, completed runs, average score/time, ending distribution and rescue rate. Optional CSV export and nickname moderation. Do not label runs as unique players without a reliable identifier. Preserve results across server restart. Offline cached clients cannot be remotely stopped.

*Booth fallback: preloaded laptop if a new phone cannot download the game. Do not fabricate live activity or counts; offline results appear only after sync.*

---

# Part II – Technical implementation

## 8. Technical architecture & stack

Consolidated from the separate architecture reference. Keep the game offline-first and the centralized competition service lightweight. Technical choices below are recommended defaults, not evidence of existing code.

| Layer | Recommended implementation |
|---|---|
| Language / build | TypeScript, Vite, WebStorm + JetBrains Air |
| Game frontend | Canvas 2D for ASCII world; vanilla HTML/CSS/TS overlays |
| Backend | Node.js + Express; shared evaluators |
| Database | SQLite with durable storage |
| Booth updates | HTTP polling every 2–3s; retain Socket.IO if already implemented |
| Offline / persistence | Service worker / Workbox or vite-plugin-pwa; localStorage snapshots and outbox (IndexedDB if needed) |
| Validation / tests | Zod or equivalent; Vitest, integration tests, Playwright |
| Deployment | Single HTTPS origin with persistent database volume |

### Component ownership

```text
PHONE: engine + Canvas + overlays + local storage
       | config / score / leaderboard (when online)
       v
HTTPS / REST --> Express --> SQLite
       ^
       | booth snapshots / authorized admin requests
BOOTH DISPLAY          ADMIN DASHBOARD
```

The client owns movement, challenges, local timing and provisional endings; the server owns official ranking, event configuration and statistics. Recalculate official score from submitted answers. No server calls for movement or puzzle progression.

### Keep dependencies small

Avoid React unless team expertise makes it faster; do not introduce Phaser, Unity, MongoDB, Redis, microservices, player accounts or real Git/Python/Kotlin execution for MVP. Use TypeScript modules and typed data. Inspect the existing repository before changing build layout; reuse working infrastructure.

## 9. Engine, rendering & minigames

### State machine

```text
INTRO -> ROOM_EXPLORATION -> CHALLENGE_ACTIVE
      -> CHALLENGE_FEEDBACK -> ROOM_EXPLORATION
      -> ... -> REBOOT / ENDING -> RESULTS
```

Pure TypeScript reducer; validate actions and transitions. Require all room computers complete or skipped before exit; final cave computer after other two. Never award points twice. Persist meaningful actions; UI dispatches events, never directly mutates scoring. Treat Git and Kotlin as stages of one computer, with separate objective locks.

### Shared challenge contract

```ts
type ChallengeType = "quiz" | "binary" | "call-stack"
  | "regex" | "merge" | "bug-fix" | "git-rescue"
  | "kotlin-quiz";

// Typed definitions, drafts, answers and objective results
// Evaluator: definition + submitted answer -> correctness
// Engine: score weights, hints, timer, progression
// UI: mount, restore draft, submit/skip, destroy
```

Use discriminated unions for typed definitions and answers; evaluators must be pure and shared by browser and backend. Versioned definitions include room, computer, IDs, difficulty, weights, valid choices and correct answers. Use fixed ranked content initially; shuffle choices deterministically. Add variants as data only. No actual code, shell, or arbitrary regex execution.

### ASCII rendering and mobile input

Canvas renders room maps, forest leaves, pond ripples, cave glitches, mascot, movement and endings. HTML handles code, cards, numeric keypad, selection and dialogs. Start with ~40×24 logical grid, responsive scaling and large touch targets; adjust for portrait. Use four-direction movement and BFS to a walkable tile adjacent to a computer. Interpolate movement; use requestAnimationFrame, ~30 FPS target, pause visuals when hidden but not clocks. Support reduced motion and keyboard focus.

### Evaluator rules

Binary: four digits, range and conversion; stack: unique valid frame slots; regex: predefined patterns and sample classification; merge: one valid choice per block; debug: line and replacement; Git: valid simulated state; quizzes: choice IDs. Central score module applies objective weights and hint policy. Final Kotlin evaluation uses predefined answer, not runtime execution.

## 10. Offline, persistence & clocks

### Offline lifecycle

- Load game from HTTPS. Precache hashed JS/CSS, local fonts/sounds, room data and every challenge. Mark offline-ready only when caching succeeds. No runtime CDN dependencies.
- Use validated cached configuration fallback and network-first leaderboard with stale label. Never cache admin responses. Defer service-worker updates during active runs; test production build on physical phones.
- First-time uncached visitors still need connectivity. Storage can be evicted; no absolute durability guarantee. Keep preloaded booth laptop.

### Run snapshot and persistent outbox

```text
RunState: runId, eventId, challengeVersion, frozenConfig,
    assignedChallengeIds, currentRoom, playerPosition,
    activeComputerId, activeStage, drafts, objectiveResults,
    activeStartedAt, accumulatedTimeMs, sessionStartedAt,
    completionStatus, ending

Outbox: immutable finalized payload + sync status
```

Save on room change, open, draft edits, submit, skip, timeout and finish; not every frame. Validate schema version, recover on refresh, handle corrupt state and storage errors explicitly. Prevent multi-tab double scoring; use storage abstraction. No cross-device sync in MVP.

### Clock implementation

Use `performance.now()` for elapsed time in a page session and persisted `Date.now()` anchors across reloads. Inject clock for deterministic tests; validate negative/implausible deltas. Start before showing challenge; save start immediately. Do not allow closing/reopening to reset a timer. During active final computer, elapsed time covers Git and Kotlin, except any explicit post-lock educational feedback. No timing during intro, walking, ending or nickname. A separate wall-clock deadline handles the proposed cap.

### Scoring precision and ranking

Use one deterministic representation shared by client and server (e.g. exact rational objective weights, or fixed integer units with a defined allocation rule). Compare the canonical score before display truncation. Sort by `score DESC, time_ms ASC, id ASC`. Test exact 60 and 90 boundaries and values immediately below. A faster 95% run never beats a 98% run.

## 11. Backend, API & security

### SQLite and idempotent submissions

| Table | Suggested fields |
|---|---|
| events | id, name, difficulty, prize_text, challenge_version, settings_json, created_at |
| app_settings | id, active_event_id (FK), game_enabled, updated_at |
| runs | id, run_id, event_id (FK), nickname, score, time_ms, ending, challenge_version, answers_json, received_at |

Enable foreign keys, WAL where supported, parameterized queries, migrations and short transactions. `UNIQUE(event_id, run_id)`, leaderboard index. Generate UUID once; optionally issue ranked ID/assignment server-side. Persist final result before sending. Retry on launch/reconnect with bounded backoff; exact retry returns prior result, conflicting payload returns conflict. Permanent errors stop retrying. Reset creates a new event; archive or reject old queued submissions, never mix versions.

### Proposed API

| Method / path | Purpose |
|---|---|
| `GET /api/config` | Active event and frozen scoring/content config |
| `POST /api/runs` | Optional ranked registration and assignment |
| `POST /api/score` | Submit run ID, event ID, version, answers, hints, durations, nickname |
| `GET /api/leaderboard` | Top entries |
| `GET /api/booth` | Counters, leaderboard and recent activity |
| `POST /api/admin/login`, `/logout` | Operator session (under /api/admin) |
| `GET /api/admin/stats`, `/export` | Stats / CSV (under /api/admin) |
| `PUT /api/admin/config` | Change settings; new ranked version if material |
| `POST /api/admin/reset` | Create new event |
| `GET /health` | Health check |

### Security boundaries

Do not trust claimed points or ending. Server validates version, assignment, objective IDs, completeness, bounded timings and raw answers, then recomputes score and ending. Offline JavaScript cannot be cheat-proof; supervise prize winners if necessary. Validate payload size, rate limit, render nicknames as text, use server-side admin authorization with environment-provided credentials, secure cookies and CSRF protection. Never put secrets in frontend bundle.

## 12. Repository, deployment & booth sync

### Suggested repo structure (adapt to existing code)

```text
boothbait/
  apps/web/src/
    game/{engine,renderer,movement,rooms}/
    game/minigames/{quiz,binary,call-stack,regex,
                    merge,bug-fix,git-rescue,kotlin-quiz}/
    booth/ admin/ persistence/ network/ ui/
  apps/web/public/      vite.config.ts
  apps/server/src/
    routes/ services/ database/ repositories/ middleware/
    server.ts
  packages/shared/src/
    types/ schemas/ challenges/ evaluators/ scoring/ endings/
  tests/{unit,integration,e2e}/
  docs/ AGENTS.md README.md .env.example
  package.json
```

Small npm-workspaces monorepo if starting fresh; no Nx/Turborepo. Keep shared code free of browser/Node-only imports. Define contracts first. Document actual build, run, test and deploy commands after inspecting the repo.

### Booth communication

Poll `/api/booth` every 2–3 seconds from the booth screen, not every phone. Schedule next poll after completion, back off on error, use activity IDs to avoid replaying announcements. If Socket.IO is already working, retain it and fetch an authoritative snapshot on reconnect. No fake active counts. `/booth` and `/admin` do not need the full game engine.

### Deployment

One HTTPS origin: `/`, `/booth`, `/admin` and `/api/*`. Serve Vite production build through Express, ensure unknown API routes return API errors rather than HTML. Use configurable SQLite path on a durable volume including WAL sidecars. Verify data survives restart; a free ephemeral filesystem is not durable. Deploy early and test Node/SQLite package compatibility. Cloud with persistent disk is preferred; VPS or HTTPS tunnel are fallback options. Plain LAN HTTP on phones is not sufficient for reliable service worker caching.

## 13. Build sequence, Air & verification

### Build order — preserve a runnable demo

- Agree shared challenge/state contracts and room maps. Implement end-to-end path with placeholder UI, score, timer and all three endings first.
- Implement forest quiz/binary/stack; pond quiz/regex/merge; cave quiz/debug/Git/Kotlin. Add visual polish only after game works.
- Add snapshots, PWA caching and outbox; test refresh and airplane mode. Build Express/SQLite, leaderboard, booth and admin. Deploy and verify persistence.
- Polish forest, pond and cave ASCII effects, ending animations, mobile layout and timing. Do not add optional boss tasks before the core path passes tests.

### Air workstreams

| Stream | Ownership |
|---|---|
| A — Renderer / UI | Tamara (original assignment): ASCII rooms, character, movement, effects, attract display; coordinate ending animations. |
| B — Engine / puzzles | State, shared definitions, evaluators, scores, timers, minigames. |
| C — Server / operator | API, SQLite, security, operator services, deployment. |
| D — Integration / review | Offline, booth/admin UI coordination, regression and E2E. |

Agree file boundaries and interfaces; use independent branches/worktrees. Compare two agents on a bounded task (e.g. pond ripple or Git simulator), inspect diffs, steer and test. Save real screenshots/notes of corrections for mandatory Air walkthrough. Do not claim unperformed work.

### Acceptance gates

- **Unit:** binary range; regex full input; mixed merge; stack order; bug objectives; valid/invalid Git sequences; Kotlin answer; first-lock, skips, hints and 60/90 boundaries.
- **Engine:** invalid transitions, duplicate submit, final PC ordering, timer excludes movement, recovery and timeout. **E2E:** all rooms, three endings, leaderboard tie-break, offline refresh/finish, reconnect exactly once.
- **API/DB:** malformed answers, auth, duplicate/conflicting payloads, concurrent submissions, restart persistence, reset with stale results. Physical Android Chrome and iPhone Safari, small screens, actual HTTPS production build.
- **Demo:** QR on phones, booth activity, admin reset/stats, live result and Air walkthrough. No unmeasured capacity or reliability claims.

## 14. Decisions & implementation checklist

| Decision | Baseline for implementation |
|---|---|
| Room styles and order | **Confirmed:** intro unchanged → forest → pond → cave. |
| Game swap | **Confirmed:** Call Stack in forest; Find & Fix Bug in cave. |
| Quiz structure | **Confirmed:** one per room; easy/medium, medium, medium/hard; final extra-hard Kotlin. |
| Endings | **Confirmed** animations; below 60% both swallowed; 60–<90% mascot only; ≥90% both escape. Retain prior 90% cutoff. |
| Score allocation | **Proposed:** unchanged per-game weights; room subtotals 27/30/43, total 100. |
| Final PC order | **Implementation choice:** Git first, Kotlin last; retain both original objectives. |
| Quiz wording | Examples in this brief are proposed demo content; test difficulty with target students. |
| Hint policy / cap | **Proposed:** 50% assisted objective; 15-minute cap from tutorial start. |
| Stack / transport | **Recommended:** vanilla TS, localStorage, polling; reuse existing Socket.IO if working. |
| Ranked registration | **Open:** server-issued assignment vs client-generated UUID; clarify practice mode policy. |
| Content / team | Freeze version and assignments, exact product mapping and final owners before ranked event. |

### Definition of done

A player can scan the QR, complete the tutorial and all three rooms without network after caching, encounter the requested ending, and submit an idempotent result on reconnect. The booth display updates; the operator can configure and reset safely. The team can demonstrate real reviewed Air contributions. All scoring, content and configuration used for a ranked event are frozen.

*Source references: BoothBait_Revised_Project_Brief.pdf (Revision 2, 5 Dec 2026); BoothBait_Technical_Architecture(1).pdf (5 Dec 2026). This document supersedes their conflicting gameplay placements, old room styles and ending descriptions. Technical recommendations have been consolidated, not independently implemented or tested.*
