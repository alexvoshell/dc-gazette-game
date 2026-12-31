/**
 * Key chain puzzle: a damage-free fetch-and-open challenge. Ground keys
 * sit on the stage; attacking near one picks it up (hands are empty —
 * there is no swap and no drop). Carrying a key, the player attacks
 * locked crates: the matching crate opens and reveals its single content
 * (a further key or the prize) at the crate's position; a non-matching
 * key arms a short visual flash only. Collecting the prize completes the
 * stage. All interaction happens on the same attack edge the brawler
 * pipeline uses for punches, so the player's punch animation reads the
 * action. Deterministic: no RNG, no timers beyond the authored constants.
 */
import type { KeyPuzzleStageConfig } from './schemas';
import type {
  ChallengeGameState,
  InputFrame,
  KeyPuzzleItem,
  KeyPuzzleState,
  Player,
} from './types';

/** Inclusive |dx| window (stage units) in which an interaction lands. */
export const KEY_CHAIN_INTERACT_RANGE_X = 28;
/** Inclusive |dy| lane tolerance (stage units) in which an interaction lands. */
export const KEY_CHAIN_DEPTH_TOLERANCE = 14;
/** Seconds of wrong-key visual feedback (flash only, no text). */
export const KEY_CHAIN_WRONG_KEY_FEEDBACK_SECONDS = 0.3;
/** Seconds a crate reveal effect lasts after opening. */
export const KEY_CHAIN_REVEAL_SECONDS = 0.8;

/**
 * Reachability check for an authored key chain: true when the prize id is
 * reachable from the ground keys by repeatedly opening crates whose
 * required key is already reachable. Fixed-point iteration, so cycles
 * (no ground entry) and a prize no crate produces both report false.
 */
export function keyChainReachable(config: KeyPuzzleStageConfig): boolean {
  const reachable = new Set(config.keys.map((key) => key.id));
  let grew = true;
  while (grew) {
    grew = false;
    for (const crate of config.crates) {
      if (!reachable.has(crate.requiredKeyId) || reachable.has(crate.contentId)) continue;
      reachable.add(crate.contentId);
      grew = true;
    }
  }
  return reachable.has(config.winItemId);
}

/**
 * Create the key chain puzzle sub-state for a key-puzzle challenge level.
 * All config values are snapshotted onto the state so updates are a pure
 * function of state + input.
 */
export function createKeyPuzzleState(config: KeyPuzzleStageConfig): KeyPuzzleState {
  return {
    kind: 'key-puzzle',
    keys: config.keys.map((key) => ({ id: key.id, x: key.x, y: key.y })),
    items: [],
    crates: config.crates.map((crate) => ({
      id: crate.id,
      lockId: crate.lockId,
      requiredKeyId: crate.requiredKeyId,
      contentId: crate.contentId,
      x: crate.x,
      y: crate.y,
      opened: false,
      revealTimer: 0,
    })),
    carriedKeyId: null,
    winItemId: config.winItemId,
    wrongKeyTimer: 0,
    lastWrongLockId: null,
    outcome: undefined,
  };
}

/** One in-range interaction target on the attack edge. */
type KeyPuzzleCandidate =
  | { kind: 'ground-key'; id: string; x: number; y: number }
  | { kind: 'revealed-item'; id: string; x: number; y: number }
  | {
      kind: 'locked-crate';
      id: string;
      lockId: string;
      requiredKeyId: string;
      contentId: string;
      x: number;
      y: number;
    };

/**
 * Resolve one key chain interaction, on the attack edge only. The edge is
 * `input.attackPressed && player.state === 'attack' && player.stateTimer === 0`
 * — the exact tick the simulation pipeline started a new punch (the
 * pipeline calls updatePlayer first, which resets stateTimer to exactly 0
 * only on that tick).
 *
 * Candidate eligibility: ground keys only while the hands are empty;
 * revealed items (further keys and the prize) always; locked crates only
 * while carrying a key. The single nearest in-range candidate (hypot
 * distance, lexicographic id tie-break) receives the effect; everything
 * else is left untouched:
 *
 * - ground key (hands empty): picked up, removed from the ground.
 * - revealed prize: collected (hands emptied), outcome set to completed.
 * - revealed key (hands empty): picked up, removed from the revealed items.
 * - revealed key / ground key while carrying: no-op (no swap, no drop).
 * - matching locked crate: opened, content revealed at the crate
 *   position, the carried key is consumed.
 * - non-matching locked crate: wrong-key flash armed; the key is kept.
 * - opened crate: never a candidate (re-attacks are no-ops).
 */
export function resolveKeyPuzzleInteraction(
  puzzle: KeyPuzzleState,
  player: Player,
  input: InputFrame,
): void {
  if (puzzle.outcome !== undefined) return;
  if (!input.attackPressed || player.state !== 'attack' || player.stateTimer !== 0) return;

  const candidates: KeyPuzzleCandidate[] = [];
  if (puzzle.carriedKeyId === null) {
    for (const key of puzzle.keys) {
      candidates.push({ kind: 'ground-key', id: key.id, x: key.x, y: key.y });
    }
  }
  for (const item of puzzle.items) {
    candidates.push({ kind: 'revealed-item', id: item.id, x: item.x, y: item.y });
  }
  if (puzzle.carriedKeyId !== null) {
    for (const crate of puzzle.crates) {
      if (crate.opened) continue;
      candidates.push({
        kind: 'locked-crate',
        id: crate.id,
        lockId: crate.lockId,
        requiredKeyId: crate.requiredKeyId,
        contentId: crate.contentId,
        x: crate.x,
        y: crate.y,
      });
    }
  }
  if (candidates.length === 0) return;

  const inRange = candidates.filter(
    (candidate) =>
      Math.abs(candidate.x - player.x) <= KEY_CHAIN_INTERACT_RANGE_X &&
      Math.abs(candidate.y - player.y) <= KEY_CHAIN_DEPTH_TOLERANCE,
  );
  if (inRange.length === 0) return;

  inRange.sort((a, b) => {
    const distanceA = Math.hypot(a.x - player.x, a.y - player.y);
    const distanceB = Math.hypot(b.x - player.x, b.y - player.y);
    if (distanceA !== distanceB) return distanceA - distanceB;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  const target = inRange[0]!;

  switch (target.kind) {
    case 'ground-key':
      if (puzzle.carriedKeyId === null) {
        puzzle.carriedKeyId = target.id;
        puzzle.keys = puzzle.keys.filter((key) => key.id !== target.id);
      }
      break;
    case 'revealed-item':
      if (target.id === puzzle.winItemId) {
        puzzle.items = puzzle.items.filter((item) => item.id !== target.id);
        puzzle.carriedKeyId = null;
        puzzle.outcome = { kind: 'completed' };
      } else if (puzzle.carriedKeyId === null) {
        puzzle.carriedKeyId = target.id;
        puzzle.items = puzzle.items.filter((item) => item.id !== target.id);
      }
      break;
    case 'locked-crate':
      if (puzzle.carriedKeyId === target.requiredKeyId) {
        const crate = puzzle.crates.find((candidate) => candidate.id === target.id);
        if (crate) {
          crate.opened = true;
          crate.revealTimer = KEY_CHAIN_REVEAL_SECONDS;
          puzzle.carriedKeyId = null;
          const item: KeyPuzzleItem = { id: target.contentId, x: crate.x, y: crate.y };
          puzzle.items.push(item);
        }
      } else {
        puzzle.wrongKeyTimer = KEY_CHAIN_WRONG_KEY_FEEDBACK_SECONDS;
        puzzle.lastWrongLockId = target.lockId;
      }
      break;
  }
}

/**
 * Per-tick key chain puzzle update. Decays the wrong-key feedback and the
 * crate reveal timers first (so the exact feedback duration is observed
 * on the attempt tick), then resolves the interaction on the attack
 * edge. No-ops once the stage has an outcome (terminal freeze).
 */
export function updateKeyPuzzle(state: ChallengeGameState, input: InputFrame, dt: number): void {
  if (state.challenge.kind !== 'key-puzzle') {
    throw new Error(
      `Expected a key puzzle challenge state, found kind "${state.challenge.kind}" for level "${state.levelId}".`,
    );
  }
  const puzzle = state.challenge;
  if (puzzle.outcome !== undefined) return;

  puzzle.wrongKeyTimer = Math.max(0, puzzle.wrongKeyTimer - dt);
  for (const crate of puzzle.crates) {
    crate.revealTimer = Math.max(0, crate.revealTimer - dt);
  }

  resolveKeyPuzzleInteraction(puzzle, state.player, input);
}
