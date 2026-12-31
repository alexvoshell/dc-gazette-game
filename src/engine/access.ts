import type { CharacterDef, GameContent, LevelDef, PathDef } from './schemas';
import { availableCharactersFor, listCharacters, listPaths } from './registry';

/**
 * URL-selected access profile (Phase 1). The profile is read exactly once,
 * at the browser boundary in `src/main.ts` (see `parseProfileFromSearch`),
 * and only this plain value crosses into the engine.
 *
 * - `default`: the public paths only, each stage respecting its authored
 *   `availableCharacterIds` roster.
 * - `unlock`: the public paths only, with exactly `UNLOCK_CHARACTER_IDS`
 *   selectable on every stage of them (rosters ignored).
 * - `dev`: every registered path (including the Demo path) and every
 *   registered character on every stage.
 *
 * The policy is a READ-ONLY view over `GameContent`: it never mutates
 * content, registries, or stage rosters. Menu visibility, stage-start
 * validation, and progression all agree because they all query these
 * functions with the flow's profile.
 */
export type AccessProfile = 'default' | 'unlock' | 'dev';

/** Query parameter name carrying the profile in the page URL. */
export const PROFILE_PARAMETER = 'profile';

/**
 * Stable IDs of the public paths visible to the `default` and `unlock`
 * profiles. The Demo path is hidden from both and only exposed by `dev`.
 */
export const PUBLIC_PATH_IDS: readonly string[] = ['night-market-campaign', 'paperboy'];

/**
 * Stable IDs of the heroes selectable on every stage of a public path
 * under the `unlock` profile, regardless of the stage's authored roster.
 */
export const UNLOCK_CHARACTER_IDS: readonly string[] = ['lars', 'gwen', 'gabe', 'commando'];

/**
 * Resolves the `profile` query parameter of a browser search string (e.g.
 * `?profile=dev`) to an access profile. A missing or empty parameter, and
 * any unknown value — including case mismatches such as `?profile=Dev` —
 * fall back to `default`. Pure string function so it runs headless.
 */
export function parseProfileFromSearch(search: string): AccessProfile {
  const value = new URLSearchParams(search).get(PROFILE_PARAMETER);
  return value === 'default' || value === 'unlock' || value === 'dev' ? value : 'default';
}

/**
 * Paths visible to a profile, in registry order. `dev` sees every
 * registered path (paths added in later phases are included automatically);
 * `default` and `unlock` see the public paths only.
 */
export function visiblePathsForProfile(content: GameContent, profile: AccessProfile): PathDef[] {
  if (profile === 'dev') return listPaths(content);
  return listPaths(content).filter((path) => PUBLIC_PATH_IDS.includes(path.id));
}

/**
 * Stages of a path visible to a profile, in path order. A path that is not
 * visible to the profile, or unknown, yields no stages; unknown stage
 * references are skipped so invalid content degrades gracefully instead of
 * throwing into the menu loop.
 */
export function visibleStagesForPath(
  content: GameContent,
  profile: AccessProfile,
  pathId: string,
): LevelDef[] {
  if (!visiblePathsForProfile(content, profile).some((path) => path.id === pathId)) return [];
  const path = content.paths[pathId];
  if (!path) return [];
  return path.levelIds
    .map((id) => content.levels[id])
    .filter((level): level is LevelDef => level !== undefined);
}

/** Whether `levelId` belongs to a path visible to the `unlock` profile. */
function inPublicPath(content: GameContent, levelId: string): boolean {
  return visiblePathsForProfile(content, 'unlock').some((path) => path.levelIds.includes(levelId));
}

/**
 * Characters playable on a level for a profile, in registry order:
 * - `default`: the level's authored roster (every character when omitted).
 * - `unlock`: exactly `UNLOCK_CHARACTER_IDS` on every stage of a visible
 *   (public) path, ignoring the authored roster; no characters anywhere else.
 * - `dev`: every registered character, on every stage.
 *
 * Unknown levels yield an empty list (graceful degradation, never throws).
 */
export function charactersAvailableForProfile(
  content: GameContent,
  profile: AccessProfile,
  levelId: string,
): CharacterDef[] {
  if (profile === 'dev') {
    return content.levels[levelId] ? listCharacters(content) : [];
  }
  if (profile === 'unlock') {
    if (!inPublicPath(content, levelId)) return [];
    const ids = new Set(UNLOCK_CHARACTER_IDS);
    return listCharacters(content).filter((character) => ids.has(character.id));
  }
  return availableCharactersFor(content, levelId);
}

/**
 * Hero selected when a level is confirmed, for a profile: the game-wide
 * default when it is available for the level, otherwise the first available
 * character in registry order, otherwise the game-wide default (the
 * invalid-content guard for an empty roster).
 */
export function defaultHeroForProfileLevel(
  content: GameContent,
  profile: AccessProfile,
  levelId: string,
): string {
  const available = charactersAvailableForProfile(content, profile, levelId);
  if (available.some((character) => character.id === content.defaultCharacterId)) {
    return content.defaultCharacterId;
  }
  return available[0]?.id ?? content.defaultCharacterId;
}

/**
 * Keep the roster stable within each group: the profile's playable heroes
 * first, then the rest (rendered LOCKED) in registry order. The menu's
 * hero select and the renderer share this single ordering rule.
 */
export function charactersForSelectionForProfile(
  content: GameContent,
  profile: AccessProfile,
  levelId: string,
): CharacterDef[] {
  const playable = charactersAvailableForProfile(content, profile, levelId);
  const ids = new Set(playable.map((character) => character.id));
  return [...playable, ...listCharacters(content).filter((character) => !ids.has(character.id))];
}
