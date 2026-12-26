import type { CharacterDef } from '../../engine/schemas';
import { commando } from './commando';
import { lars } from './lars';
import { streetHero } from './street-hero';

export const DEFAULT_CHARACTER_ID = lars.id;

export const CHARACTER_REGISTRY: Readonly<Record<string, CharacterDef>> = {
  [lars.id]: lars,
  [streetHero.id]: streetHero,
  [commando.id]: commando,
};
