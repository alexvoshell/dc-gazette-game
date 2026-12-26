import type { Box2D5, HealthCrate } from './types';

export const HEALTH_CRATE_HITS = 2;
export const HEALTH_CRATE_HEAL = 35;
export const HEALTH_CRATE_REVEAL_SECONDS = 1.2;

export function getHealthCrateBox(crate: HealthCrate): Box2D5 {
  return { x: crate.x, y: crate.y, z: 0, width: 28, height: 26, depth: 10 };
}

/** Returns true only on the hit that breaks the crate. */
export function hitHealthCrate(
  crate: HealthCrate,
  recipient: { hp: number; maxHp: number },
): boolean {
  if (crate.hitsRemaining <= 0) return false;
  crate.hitsRemaining -= 1;
  if (crate.hitsRemaining > 0) return false;
  recipient.hp = Math.min(recipient.maxHp, recipient.hp + HEALTH_CRATE_HEAL);
  crate.revealTimer = HEALTH_CRATE_REVEAL_SECONDS;
  return true;
}
