import type { CharacterDef } from '../../engine/schemas';
import { streetHero } from './street-hero';

export const DEFAULT_CHARACTER_ID = streetHero.id;

export const CHARACTER_REGISTRY: Readonly<Record<string, CharacterDef>> = {
  [streetHero.id]: streetHero,
};
