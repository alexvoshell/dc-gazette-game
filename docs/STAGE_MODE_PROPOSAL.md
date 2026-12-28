# Stage-Mode Architecture Proposal — Paperboy Delivery Stages

Task 0 deliverable for [PAPERBOY_PATH_PLAN.md](PAPERBOY_PATH_PLAN.md) (gates Tasks 1-5). Design only, no gameplay code.
A discriminated `brawler | delivery` stage mode with mode-typed config and state, so an invalid stage cannot mix
unrelated rules; mode access is TypeScript narrowing only — no unchecked casts. Conforms to the hard rules in
[AGENTS.md](../AGENTS.md): headless engine/content, read-only renderer, `x`/`y`/`z` coordinate convention.

## 1. Types

```ts
// src/engine/schemas.ts — per-stage config
export interface StageDef {
  /* Unchanged common fields of today's LevelDef: id, displayName, description, stageWidth,
     playfield: { minX; maxX; minY; maxY }, playerStart: { x: number; y: number }, availableCharacterIds?,
     backgroundWalkers?, layers: StageLayersSpec, musicUrl?, musicStartSeconds?,
     completionCutsceneUrl?, fallbackPalette: LevelPalette */
}
export interface BrawlerLevelDef extends StageDef {
  mode: 'brawler';
  enemyPool: readonly string[];
  waveSizes: readonly number[];
  healthCrates?: readonly { id: string; afterWave: number; offsetX: number; y: number }[];
}
export interface DeliveryLevelDef extends StageDef {
  mode: 'delivery';
  delivery: DeliveryStageConfig;
}
export type LevelDef = BrawlerLevelDef | DeliveryLevelDef;

export type DeliverySide = 'far' | 'near';
export type RoadLane = 'far' | 'mid' | 'near';
export interface DeliveryTargetConfig {
  id: string;
  x: number;
  side: DeliverySide;
}
export interface TrafficActorConfig {
  id: string;
  x: number;
  lane: RoadLane;
  direction: 1 | -1;
  speed: number;
}
export interface RivalConfig {
  startOffsetX: number;
  speed: number;
  reactionDelay: number;
}
export interface DeliveryStageConfig {
  timerSeconds?: number;
  deliveryWindowX: number;
  throwCooldown: number;
  finishX?: number;
  targets: readonly DeliveryTargetConfig[];
  traffic?: readonly TrafficActorConfig[];
  rival?: RivalConfig;
}

// src/engine/types.ts — per-tick state
export type DeliveryTargetOwner = 'open' | 'player' | 'rival' | 'contested';
export interface DeliveryTarget {
  id: string;
  x: number;
  side: DeliverySide;
  owner: DeliveryTargetOwner;
}
export interface PaperProjectile {
  id: string;
  owner: 'player' | 'rival';
  targetId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
}
export interface TrafficActor extends TrafficActorConfig {
  y: number;
  collisionCooldown: number;
}
export interface RivalRider {
  id: string;
  x: number;
  y: number;
  z: number;
  facing: Facing;
  state: ActorState;
  targetId: string | null;
  reactionTimer: number;
  throwCooldown: number;
  animTime: number;
}
export interface DeliveryModeState {
  timerSeconds: number | undefined;
  finishX: number | undefined;
  targets: DeliveryTarget[];
  papers: PaperProjectile[];
  traffic: TrafficActor[];
  rivals: RivalRider[];
  playerDeliveries: number;
  rivalDeliveries: number;
  throwCooldown: number;
  slowdownTimer: number;
  /** Set once, on the terminal tick. */
  outcome: StageOutcome | undefined;
}
export type StageOutcome =
  | { kind: 'completed' }
  | { kind: 'defeated' }
  | { kind: 'timed-out' }
  | {
      kind: 'race';
      result: 'win' | 'tie' | 'rival-wins';
      playerDeliveries: number;
      rivalDeliveries: number;
    };
export interface StageState {
  /* Unchanged common fields of today's GameState: tick, elapsed, paused, levelId, stageWidth,
     playfield: { minX; maxX; minY; maxY }, cameraX, score, randomState, hitstopTimer, shakeTimer, shakeIntensity,
     player: Player */
}
export interface BrawlerGameState extends StageState {
  mode: 'brawler';
  combatHitCount: number;
  healthPickupCount: number;
  waveIndex: number;
  waveCount: number;
  remainingEnemyIds: string[];
  awaitingWaveAdvance: boolean;
  waveAdvanceX: number;
  stageCleared: boolean;
  enemies: Enemy[];
  healthCrates: HealthCrate[];
}
export interface DeliveryGameState extends StageState {
  mode: 'delivery';
  delivery: DeliveryModeState;
}
export type GameState = BrawlerGameState | DeliveryGameState;
```

The five existing stage files each gain `mode: 'brawler'`; `GameContent.levels: Readonly<Record<string, LevelDef>>`
and `registry.ts` signatures are unchanged (common `StageDef` fields only). Delivery reuses `Player` (shared
normalized movement + z hop); `updateRider` never sets `hurt`/`defeated`. Delivery stages can opt into a short post-throw pause for valid target throws.
Checked guard `asBrawlerState(s: GameState): asserts s is BrawlerGameState` (throws on mismatch) keeps brawler
tests casting-free. Stage variants (timed / traffic / race) are **data, not sub-modes**: presence of
`timerSeconds`, `traffic`, `rival` selects the rules — no variant enum.

## 2. Mode dispatch in `stepSimulation` (`simulation.ts`, new `engine/delivery.ts`)

- `createGameState`: `switch (level.mode)` — the brawler branch is the current body verbatim (plus
  `mode: 'brawler'`); the delivery branch builds `player` from `playerStart` and `delivery` from config
  (stage timer counts down from `timerSeconds`, other timers start at 0, `outcome: undefined`).
- `stepSimulation`: pause toggle and `if (state.paused) return;` stay at the top, so pausing freezes all
  delivery timers/entities automatically (none advance outside the delivery update). After shared
  tick/elapsed/shake/hitstop decay (healthCrate revealTimer decay moves into the brawler branch; `healthCrates`
  is brawler-only): the brawler branch runs `updatePlayer` → enemies → `resolveCombat` →
  `advanceWaveIfCleared` verbatim; the delivery branch calls `updateDelivery(state, input, dt, content)` on
  the narrowed `DeliveryGameState`; `updateCamera` is shared.
- `export function updateDelivery(state: DeliveryGameState, input: InputFrame, dt: number, content?: GameContent): void`
  runs `updateRider` (same normalized movement as `updatePlayer`; throwing normally preserves speed, while race stages can opt into a delivery pause; jump = hop)
  → `attemptThrow` (target chosen from rider `x`/`y` at throw time when `throwCooldown <= 0`; spawns
  `PaperProjectile`) → `updatePapers` (advance by `vx`; on arrival `claimTarget`) → `updateTraffic` (lane-fixed
  `x += direction * speed * dt` with wrap; collision only on same lane + x-overlap + `z === 0`; sets
  `slowdownTimer`, respects per-actor `collisionCooldown`) → `updateRival` (deterministic nearest-open-target
  policy, steering to its side lane, throwing in window — reusing `attemptThrow`/`claimTarget`, one delivery
  implementation) → timer/finish-line/all-delivered checks set `outcome` exactly once. Same-tick contest:
  arrivals are grouped per `targetId` before claiming; two owners on one building in one tick → `contested`,
  awarded to neither.

## 3. Outcomes → existing menu flow (`menu.ts`, `main.ts`)

- `MenuScreen` gains `'stageFailed'`; `MenuFlow` gains `outcome?: StageOutcome` and
  `failedSelection: 'retry' | 'back'`. `enterStageWon(flow, outcome)` gains the payload; new
  `enterStageFailed(flow, outcome)`. On `stageFailed`: up/down toggles Retry/Back, confirm on Retry emits the
  existing `MenuStartRequest` (same character/level), confirm on Back or `specialPressed` → `levelSelect`. Race
  outcomes render WIN/TIE/RIVAL WINS + counts from `flow.outcome` and advance the path regardless of result.
- `main.ts` transitions stay explicit and never read wave fields: brawler → current `stageCleared` →
  `enterStageWon(menuFlow, { kind: 'completed' })` (+ cutscene), unchanged; delivery →
  `outcome.kind === 'timed-out' ? enterStageFailed : enterStageWon`, then `state = null; inputTracker.reset()`.
  Retry re-enters through the same `startGame`, which already calls `inputTracker.reset()`.

## 4. Renderer (`canvasRenderer.ts`, `menuRenderer.ts`)

- `renderGame` branches once on `state.mode`: `renderBrawlerStage` is the current body moved verbatim;
  `renderDeliveryStage` draws the placeholder bike around `state.player`, target markers (open outline → bright
  delivered marker, owner-colored), papers (z-arc derived read-only from x-progress), traffic, rival, and a
  delivery HUD (stage name, `n / total`, timer or counts, result text), reading `state.delivery` strictly
  read-only — `src/render/` still never mutates `GameState`. `drawStageLayers` is unchanged (common fields only).

## 5. Config — per-stage YAML in `src/content/levels/stageConfig.ts`

- `parseStageDeliveryConfig(source: string, stageId: string): DeliveryStageConfig` beside
  `parseStageCombatConfig`; each stage dir gets `delivery.yaml` + `index.ts` (same `?raw` pattern) building a
  `DeliveryLevelDef` with `availableCharacterIds: ['street-hero']` for the single-hero fast path:

```yaml
timerSeconds: 28
deliveryWindowX: 30
throwCooldown: 0.25
finishX: 920 # traffic/race stages only
targets: [{ id: target-1, x: 160, side: far }]
traffic: [{ id: car-1, x: 300, lane: mid, direction: -1, speed: 50 }] # stage 2+
rival: { startOffsetX: 36, speed: 96, reactionDelay: 0.35 } # stage 3
```

- Errors (stage-ID-scoped): non-mapping YAML, empty/duplicate target ids, side not `far|near`, target x outside
  playfield, non-positive `deliveryWindowX`/`throwCooldown`/`timerSeconds`, lane not `far|mid|near`, non-positive
  `speed`, traffic spawn overlap. Rules stay in engine TS; YAML is data only.

## 6. Brawler compatibility and file list per task

- **Unchanged:** `updatePlayer`/`updateEnemy`/`resolveCombat`/`advanceWaveIfCleared` bodies; wave, crate, score,
  camera, and wave-HUD behavior; `Player`/`Enemy` shapes; brawler menu flow; brawler defeat stays the HUD
  “REFRESH TO RETRY” overlay (`stageFailed` is delivery-only). `BrawlerLevelDef` keeps `enemyPool`/`waveSizes`
  required.
- **Files by task** — T1 foundation: `engine/{schemas,types,simulation,menu}.ts`, `engine/delivery.ts` (new),
  `content/levels/stageConfig.ts`, `main.ts`, `render/{canvasRenderer,menuRenderer}.ts`, `mode: 'brawler'` in the
  5 stage dirs, brawler guards + new delivery tests + existing brawler test updates (`menu.test.ts` for the
  `enterStageWon` payload; guards in `simulation.test.ts`, `content.test.ts`, and `stage-clear.test.ts`). T2 Paper Route: `stage-06-paper-route/`
  (`delivery.yaml` + `index.ts`), `content/levels/index.ts`, `content/paths.ts` (paperboy path, Stage 1 only),
  `delivery.ts` (throw/cooldown/projectile/timeout/completion), delivery drawing + HUD + result, new
  `tests/engine/delivery.test.ts` + `tests/render/delivery.test.ts`. T3 Traffic: `stageConfig.ts` traffic
  validation, `delivery.ts` traffic/collision/finish, `stage-07-paper-traffic/`, render + tests + manual
  checklist. T4 Race: `delivery.ts` rival + same-tick contest, `stageConfig.ts` rival validation,
  `stage-08-paper-race/`, stageWon race display, tests. T5 Integration: `paths.ts` (all three stages), docs
  (`README.md`, `docs/GDD.md`, `docs/ARCHITECTURE.md`, `docs/CONTRIBUTING.md`, asset guidance), `npm run check`,
  playtest notes.
- **Brawler regression protection (must keep passing):** `tests/engine/simulation.test.ts` (deterministic waves,
  movement, jump, combat, hitstop, pause), `combat`/`health-crates`/`commando-wave`/`background-walkers`/`loop`
  tests, `menu.test.ts` (flow, stageWon progression, single-hero fast start), `content.test.ts` (registry/paths/
  level validation + boot-and-step with `GAME_CONTENT`), the menu render tests `stage-clear`, `stage-won`,
  `level-select`, `path-select`, and `tests/input/touch.test.ts`.
