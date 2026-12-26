import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import {
  availableCharactersFor,
  getCharacterDef,
  getEnemyDef,
  getLevelDef,
  listCharacters,
  listEnemies,
  listLevels,
} from '../../src/engine/registry';
import { defaultHeroForLevel } from '../../src/engine/menu';
import { createGameState, stepSimulation } from '../../src/engine/simulation';
import { FIXED_DT } from '../../src/engine/constants';
import { createEmptyRawInput, InputTracker } from '../../src/engine/input';

describe('content registry integrity', () => {
  it('resolves default character, level, and all stageOrder entries', () => {
    expect(getCharacterDef(GAME_CONTENT, GAME_CONTENT.defaultCharacterId)).toBeDefined();
    expect(getLevelDef(GAME_CONTENT, GAME_CONTENT.defaultLevelId)).toBeDefined();
    expect(listLevels(GAME_CONTENT).length).toBe(GAME_CONTENT.stageOrder.length);
  });

  it('validates all characters have positive dimensions, HP, and valid attack windows', () => {
    const characters = listCharacters(GAME_CONTENT);
    expect(characters.length).toBeGreaterThan(0);

    for (const c of characters) {
      expect(c.maxHp).toBeGreaterThan(0);
      expect(c.walkSpeedX).toBeGreaterThan(0);
      expect(c.walkSpeedY).toBeGreaterThan(0);
      expect(c.body.width).toBeGreaterThan(0);
      expect(c.body.height).toBeGreaterThan(0);
      expect(c.body.depth).toBeGreaterThan(0);

      expect(c.primaryAttack.duration).toBeGreaterThan(0);
      expect(c.primaryAttack.activeStart).toBeGreaterThanOrEqual(0);
      expect(c.primaryAttack.activeEnd).toBeGreaterThanOrEqual(c.primaryAttack.activeStart);
      expect(c.primaryAttack.activeEnd).toBeLessThanOrEqual(c.primaryAttack.duration);
      expect(c.primaryAttack.damage).toBeGreaterThan(0);
      expect(c.sprite.sheetUrl.startsWith('/assets/')).toBe(true);
    }
  });

  it('validates all enemies have positive stats, score, and valid attack windows', () => {
    const enemies = listEnemies(GAME_CONTENT);
    expect(enemies.length).toBeGreaterThan(0);

    for (const e of enemies) {
      expect(e.maxHp).toBeGreaterThan(0);
      expect(e.scoreValue).toBeGreaterThan(0);
      expect(e.body.width).toBeGreaterThan(0);
      expect(e.body.height).toBeGreaterThan(0);
      expect(e.body.depth).toBeGreaterThan(0);
      expect(e.primaryAttack.activeEnd).toBeLessThanOrEqual(e.primaryAttack.duration);
      expect(e.sprite.sheetUrl.startsWith('/assets/')).toBe(true);
    }
  });

  it('validates every level has in-bounds playerStart, unique spawn IDs, and known enemies', () => {
    for (const level of listLevels(GAME_CONTENT)) {
      expect(level.stageWidth).toBeGreaterThan(0);
      expect(level.playfield.minX).toBeLessThan(level.playfield.maxX);
      expect(level.playfield.minY).toBeLessThan(level.playfield.maxY);
      expect(level.playerStart.x).toBeGreaterThanOrEqual(level.playfield.minX);
      expect(level.playerStart.x).toBeLessThanOrEqual(level.playfield.maxX);
      expect(level.playerStart.y).toBeGreaterThanOrEqual(level.playfield.minY);
      expect(level.playerStart.y).toBeLessThanOrEqual(level.playfield.maxY);

      const seenSpawnIds = new Set<string>();
      for (const spawn of level.spawns) {
        expect(seenSpawnIds.has(spawn.id)).toBe(false);
        seenSpawnIds.add(spawn.id);

        expect(getEnemyDef(GAME_CONTENT, spawn.enemyId)).toBeDefined();
        expect(spawn.x).toBeGreaterThanOrEqual(level.playfield.minX);
        expect(spawn.x).toBeLessThanOrEqual(level.playfield.maxX);
        expect(spawn.y).toBeGreaterThanOrEqual(level.playfield.minY);
        expect(spawn.y).toBeLessThanOrEqual(level.playfield.maxY);
      }
    }
  });

  it('validates level character whitelists reference known characters with at least one hero', () => {
    const characterIds = Object.keys(GAME_CONTENT.characters);

    for (const level of listLevels(GAME_CONTENT)) {
      if (level.availableCharacterIds) {
        expect(level.availableCharacterIds.length).toBeGreaterThan(0);
        for (const id of level.availableCharacterIds) {
          expect(characterIds).toContain(id);
        }
      }

      expect(availableCharactersFor(GAME_CONTENT, level.id).length).toBeGreaterThan(0);
    }
  });

  it('resolves a default hero that is actually available for every level', () => {
    for (const level of listLevels(GAME_CONTENT)) {
      const hero = defaultHeroForLevel(GAME_CONTENT, level.id);
      const available = availableCharactersFor(GAME_CONTENT, level.id);
      expect(available.some((c) => c.id === hero)).toBe(true);
    }
  });

  it('keeps every enemy in the demo stage and restricts Night Market to Lars without brawlers or sprinters', () => {
    const demoStage = getLevelDef(GAME_CONTENT, 'stage-01-downtown');
    const nightMarket = getLevelDef(GAME_CONTENT, 'stage-02-night-market');

    expect(demoStage?.displayName).toContain('Demo Stage');
    expect(new Set(demoStage?.spawns.map((spawn) => spawn.enemyId))).toEqual(
      new Set(listEnemies(GAME_CONTENT).map((enemy) => enemy.id)),
    );
    expect(nightMarket?.availableCharacterIds).toEqual(['lars']);
    expect(nightMarket?.spawns.some((spawn) => spawn.enemyId === 'brawler')).toBe(false);
    expect(nightMarket?.spawns.some((spawn) => spawn.enemyId === 'sprinter')).toBe(false);
  });

  it('boots and steps simulation cleanly using GAME_CONTENT', () => {
    const state = createGameState(GAME_CONTENT);
    expect(state.player.characterId).toBe(GAME_CONTENT.defaultCharacterId);
    expect(state.levelId).toBe(GAME_CONTENT.defaultLevelId);

    const tracker = new InputTracker();
    stepSimulation(
      state,
      tracker.update({ ...createEmptyRawInput(), moveX: 1 }),
      FIXED_DT,
      GAME_CONTENT,
    );
    expect(state.tick).toBe(1);
    expect(state.enemies.length).toBeGreaterThan(0);
  });
});
