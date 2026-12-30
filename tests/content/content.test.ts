import { charactersForSelection } from '../../src/engine/registry';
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
  listPaths,
  stagesForPath,
} from '../../src/engine/registry';
import { defaultHeroForLevel } from '../../src/engine/menu';
import { asBrawlerLevel } from '../../src/engine/schemas';
import { TRAFFIC_VEHICLE_LENGTH_X } from '../../src/engine/delivery';
import { createGameState, stepSimulation } from '../../src/engine/simulation';
import { asBrawlerState } from '../../src/engine/types';
import { FIXED_DT } from '../../src/engine/constants';
import { createEmptyRawInput, InputTracker } from '../../src/engine/input';

const paperboyExpectedLayers = {
  skyUrl: '/assets/stages/paperboy-neighborhood/sky.png',
  farUrl: '/assets/stages/paperboy-neighborhood/far.png',
  midUrl: '/assets/stages/paperboy-neighborhood/mid.png',
  groundUrl: '/assets/stages/paperboy-neighborhood/ground.png',
};

describe('content registry integrity', () => {
  it('resolves the default character, default path, and default level', () => {
    expect(getCharacterDef(GAME_CONTENT, GAME_CONTENT.defaultCharacterId)).toBeDefined();
    expect(GAME_CONTENT.paths[GAME_CONTENT.defaultPathId]).toBeDefined();
    expect(getLevelDef(GAME_CONTENT, GAME_CONTENT.defaultLevelId)).toBeDefined();
    expect(listLevels(GAME_CONTENT).length).toBe(Object.keys(GAME_CONTENT.levels).length);
  });

  it('validates paths: known default, non-empty ordered stages, known stages, no duplicates', () => {
    const paths = listPaths(GAME_CONTENT);
    expect(paths.length).toBeGreaterThan(0);

    const defaultPath = GAME_CONTENT.paths[GAME_CONTENT.defaultPathId];
    expect(defaultPath).toBeDefined();

    for (const path of paths) {
      // The registry key must match the path's own id.
      expect(GAME_CONTENT.paths[path.id]).toBe(path);
      expect(path.displayName.length).toBeGreaterThan(0);
      expect(path.description.length).toBeGreaterThan(0);

      // Every path has at least one stage and references only known stages.
      expect(path.levelIds.length).toBeGreaterThan(0);
      for (const levelId of path.levelIds) {
        expect(getLevelDef(GAME_CONTENT, levelId)).toBeDefined();
      }

      // A stage may appear in several paths, but only once within a path.
      expect(new Set(path.levelIds).size).toBe(path.levelIds.length);

      // Registry helpers agree with the path definition.
      expect(stagesForPath(GAME_CONTENT, path.id).map((stage) => stage.id)).toEqual(path.levelIds);
    }
  });

  it('validates that the default level is the first stage of the default path', () => {
    const defaultPath = GAME_CONTENT.paths[GAME_CONTENT.defaultPathId]!;
    expect(GAME_CONTENT.defaultLevelId).toBe(defaultPath.levelIds[0]);
  });

  it('configures the initial paths per the design', () => {
    expect(listPaths(GAME_CONTENT).map((path) => path.id)).toEqual([
      'demo',
      'night-market-campaign',
      'paperboy',
    ]);

    expect(stagesForPath(GAME_CONTENT, 'demo').map((stage) => stage.id)).toEqual([
      'stage-01-downtown',
    ]);
    expect(stagesForPath(GAME_CONTENT, 'night-market-campaign').map((stage) => stage.id)).toEqual([
      'stage-02-night-market',
      'stage-03-maduro-compound',
      'stage-04-maduro-chambers',
      'stage-05-maduro-bathroom',
    ]);
    expect(stagesForPath(GAME_CONTENT, 'paperboy').map((stage) => stage.id)).toEqual([
      'stage-06-paper-route',
      'stage-07-paper-traffic',
      'stage-08-paper-race',
    ]);
    expect(GAME_CONTENT.defaultPathId).toBe('night-market-campaign');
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

  it('validates level bounds, enemy pools, waves, and crate schedules', () => {
    for (const level of listLevels(GAME_CONTENT)) {
      expect(level.stageWidth).toBeGreaterThan(0);
      expect(level.playfield.minX).toBeLessThan(level.playfield.maxX);
      expect(level.playfield.minY).toBeLessThan(level.playfield.maxY);
      expect(level.playerStart.x).toBeGreaterThanOrEqual(level.playfield.minX);
      expect(level.playerStart.x).toBeLessThanOrEqual(level.playfield.maxX);
      expect(level.playerStart.y).toBeGreaterThanOrEqual(level.playfield.minY);
      expect(level.playerStart.y).toBeLessThanOrEqual(level.playfield.maxY);

      if (level.mode === 'delivery') {
        const { delivery } = level;
        expect(delivery.deliveryWindowX).toBeGreaterThan(0);
        expect(delivery.throwCooldown).toBeGreaterThan(0);
        if (delivery.timerSeconds !== undefined) {
          expect(delivery.timerSeconds).toBeGreaterThan(0);
        }
        expect(delivery.targets.length).toBeGreaterThan(0);
        expect(new Set(delivery.targets.map((target) => target.id)).size).toBe(
          delivery.targets.length,
        );
        for (const target of delivery.targets) {
          expect(['far', 'near']).toContain(target.side);
          expect(target.x).toBeGreaterThanOrEqual(level.playfield.minX);
          expect(target.x).toBeLessThanOrEqual(level.playfield.maxX);
        }
        if (delivery.finishX !== undefined) {
          expect(delivery.finishX).toBeGreaterThan(0);
          expect(delivery.finishX).toBeGreaterThanOrEqual(level.playfield.minX);
          expect(delivery.finishX).toBeLessThanOrEqual(level.playfield.maxX);
        }
        const traffic = delivery.traffic ?? [];
        expect(new Set(traffic.map((actor) => actor.id)).size).toBe(traffic.length);
        for (const actor of traffic) {
          expect(['far', 'mid', 'near']).toContain(actor.lane);
          expect([1, -1]).toContain(actor.direction);
          expect(actor.speed).toBeGreaterThan(0);
          expect(actor.x).toBeGreaterThanOrEqual(level.playfield.minX);
          expect(actor.x).toBeLessThanOrEqual(level.playfield.maxX);
        }
        const rival = delivery.rival;
        if (rival) {
          expect(rival.speedMultiplier ?? rival.speed).toBeGreaterThan(0);
          expect(rival.reactionDelay).toBeGreaterThanOrEqual(0);
          expect(Number.isFinite(rival.startOffsetX)).toBe(true);
          // A race ends at the finish line, so a rival stage must have one.
          expect(delivery.finishX).toBeDefined();
        }
        continue;
      }

      asBrawlerLevel(level);
      expect(level.enemyPool.length).toBeGreaterThan(0);
      for (const enemyId of level.enemyPool) {
        expect(getEnemyDef(GAME_CONTENT, enemyId)).toBeDefined();
      }
      expect(level.waveSizes.length).toBeGreaterThan(0);
      for (const waveSize of level.waveSizes) {
        expect(Number.isInteger(waveSize)).toBe(true);
        expect(waveSize).toBeGreaterThan(0);
      }
      const crates = level.healthCrates ?? [];
      expect(new Set(crates.map((crate) => crate.id)).size).toBe(crates.length);
      for (const crate of crates) {
        expect(Number.isInteger(crate.afterWave)).toBe(true);
        expect(crate.afterWave).toBeGreaterThanOrEqual(0);
        expect(crate.afterWave).toBeLessThan(level.waveSizes.length);
        expect(Number.isFinite(crate.offsetX)).toBe(true);
        expect(crate.y).toBeGreaterThanOrEqual(level.playfield.minY);
        expect(crate.y).toBeLessThanOrEqual(level.playfield.maxY);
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

  it('configures the demo, Night Market, and Maduro Compound stages', () => {
    const demoStage = getLevelDef(GAME_CONTENT, 'stage-01-downtown')!;
    const nightMarket = getLevelDef(GAME_CONTENT, 'stage-02-night-market')!;
    const compound = getLevelDef(GAME_CONTENT, 'stage-03-maduro-compound')!;
    const chambers = getLevelDef(GAME_CONTENT, 'stage-04-maduro-chambers')!;
    const bathroom = getLevelDef(GAME_CONTENT, 'stage-05-maduro-bathroom')!;
    asBrawlerLevel(demoStage);
    asBrawlerLevel(nightMarket);
    asBrawlerLevel(compound);
    asBrawlerLevel(chambers);
    asBrawlerLevel(bathroom);

    expect(demoStage.displayName).toContain('Demo Stage');
    expect(demoStage.availableCharacterIds).toEqual([
      'lars',
      'street-hero',
      'commando',
      'gwen',
      'gabe',
    ]);
    expect(new Set(demoStage?.enemyPool)).toEqual(
      new Set(
        listEnemies(GAME_CONTENT)
          .map((enemy) => enemy.id)
          .filter((id) => id !== 'maduro' && id !== 'maduro-guard' && id !== 'guard-commander'),
      ),
    );
    expect(demoStage?.waveSizes).toEqual([2, 2, 2, 2]);
    expect(nightMarket.availableCharacterIds).toEqual(['lars', 'commando']);
    expect(availableCharactersFor(GAME_CONTENT, nightMarket.id).map((hero) => hero.id)).toEqual([
      'lars',
      'commando',
    ]);
    expect(new Set(nightMarket.enemyPool)).toEqual(
      new Set(['gang-banger', 'gordo', 'jeva', 'rudo', 'street-tough']),
    );
    expect(nightMarket.enemyPool).not.toContain('maduro-guard');
    expect(nightMarket.enemyPool).not.toContain('guard-commander');
    expect(nightMarket?.waveSizes).toEqual([1, 2, 3, 3]);
    expect(compound.displayName).toBe('Stage 3: Maduro Compound');
    expect(compound.availableCharacterIds).toEqual(['commando']);
    expect(defaultHeroForLevel(GAME_CONTENT, compound.id)).toBe('commando');
    expect(compound.healthCrates).toEqual([
      { id: 'compound-crate-1', afterWave: 2, offsetX: 48, y: 158 },
      { id: 'compound-crate-2', afterWave: 3, offsetX: 48, y: 190 },
    ]);
    expect(compound.healthCrates).toHaveLength(2);
    expect(compound.healthCrates?.every((crate) => crate.afterWave >= 2)).toBe(true);
    expect(compound.enemyPool).toEqual(['maduro-guard', 'guard-commander']);
    expect(compound.enemyPool).not.toContain('brawler');
    expect(compound.enemyPool).not.toContain('sprinter');
    expect(compound.waveSizes).toEqual([2, 3, 4, 4]);

    for (const [level, title] of [
      [compound, 'Stage 3: Maduro Compound'],
      [chambers, 'Stage 4: Maduro Chambers'],
      [bathroom, 'Stage 5: Maduro Bathroom'],
    ] as const) {
      expect(level.displayName).toBe(title);
      expect(level.musicUrl).toBe(`/assets/stages/${level.id}/music.mp3`);
      expect(level.musicStartSeconds).toBe(5);
      expect(level.availableCharacterIds).toEqual(['commando']);
      expect(level.enemyPool.some((id) => nightMarket.enemyPool.includes(id))).toBe(false);
      expect(level.enemyPool).not.toContain('brawler');
      expect(level.enemyPool).not.toContain('sprinter');
      if (level.id === bathroom.id) {
        expect(level.enemyPool).toEqual(['maduro']);
        expect(level.waveSizes).toEqual([1]);
        expect(level.healthCrates).toEqual([]);
      } else {
        expect(level.enemyPool).toEqual(['maduro-guard', 'guard-commander']);
        expect(level.waveSizes).toEqual([2, 3, 4, 4]);
        expect(level.healthCrates).toHaveLength(2);
        expect(level.healthCrates?.map((crate) => crate.afterWave)).toEqual([2, 3]);
      }
      expect(level.layers).toEqual({
        ...(level.id === bathroom.id ? {} : { skyUrl: `/assets/stages/${level.id}/sky.png` }),
        farUrl: level.id === compound.id ? `/assets/stages/${level.id}/far.png` : null,
        midUrl: level.id === compound.id ? `/assets/stages/${level.id}/mid.png` : null,
        groundUrl: `/assets/stages/${level.id}/ground.png`,
        ...(level.id === compound.id ? {} : { groundFullHeight: true }),
      });
    }
    const maduroBoss = getEnemyDef(GAME_CONTENT, 'maduro')!;
    const guardCommander = getEnemyDef(GAME_CONTENT, 'guard-commander')!;
    expect(maduroBoss.maxHp).toBeGreaterThan(guardCommander.maxHp);
    expect(chambers.playfield.minY).toBe(179);
    expect(chambers.playerStart.y).toBeGreaterThanOrEqual(chambers.playfield.minY);
    expect(chambers.healthCrates?.every((crate) => crate.y >= chambers.playfield.minY)).toBe(true);
    expect(bathroom.playfield.minY).toBe(179);
    expect(bathroom.playerStart.y).toBeGreaterThanOrEqual(bathroom.playfield.minY);
  });

  it('configures the Paper Route stage per the paperboy design brief', () => {
    const paperRoute = getLevelDef(GAME_CONTENT, 'stage-06-paper-route')!;
    expect(paperRoute.mode).toBe('delivery');
    if (paperRoute.mode !== 'delivery') throw new Error('Expected a delivery level.');
    expect(paperRoute.displayName).toBe('Stage 6: Paper Route');
    expect(paperRoute.availableCharacterIds).toEqual(['gwen', 'gabe']);
    expect(paperRoute.layers).toEqual(paperboyExpectedLayers);
    expect(paperRoute.musicUrl).toBe('/assets/audio/paperboy-part-1.m4a');

    // Timed stage tuning from the brief: 28s clock, 30-unit window, 0.25s
    // throw cooldown, no traffic, no rival.
    expect(paperRoute.delivery.timerSeconds).toBe(28);
    expect(paperRoute.delivery.deliveryWindowX).toBe(30);
    expect(paperRoute.delivery.throwCooldown).toBe(0.25);
    expect(paperRoute.delivery.finishX).toBeUndefined();
    expect(paperRoute.delivery.traffic).toBeUndefined();
    expect(paperRoute.delivery.rival).toBeUndefined();

    // Six mailboxes between x=160 and x=820, alternating far/near.
    expect(paperRoute.delivery.targets.map((target) => target.id)).toEqual([
      'target-1',
      'target-2',
      'target-3',
      'target-4',
      'target-5',
      'target-6',
    ]);
    expect(paperRoute.delivery.targets.map((target) => target.x)).toEqual([
      160, 292, 424, 556, 688, 820,
    ]);
    expect(paperRoute.delivery.targets.map((target) => target.side)).toEqual([
      'far',
      'near',
      'far',
      'near',
      'far',
      'near',
    ]);
  });

  it('configures the Paper Traffic stage per the paperboy design brief', () => {
    const paperRoute = getLevelDef(GAME_CONTENT, 'stage-06-paper-route')!;
    if (paperRoute.mode !== 'delivery') throw new Error('Expected a delivery level.');
    const paperTraffic = getLevelDef(GAME_CONTENT, 'stage-07-paper-traffic')!;
    expect(paperTraffic.mode).toBe('delivery');
    if (paperTraffic.mode !== 'delivery') throw new Error('Expected a delivery level.');
    expect(paperTraffic.displayName).toBe('Stage 7: Paper Traffic');
    expect(paperTraffic.availableCharacterIds).toEqual(['gwen', 'gabe']);
    expect(paperTraffic.layers).toEqual(paperboyExpectedLayers);
    expect(paperTraffic.musicUrl).toBe('/assets/audio/paperboy-part-2.m4a');

    // Finish-line stage: no timer, the same delivery rules as Stage 1,
    // no rival yet (Task 4).
    expect(paperTraffic.delivery.timerSeconds).toBeUndefined();
    expect(paperTraffic.delivery.deliveryWindowX).toBe(30);
    expect(paperTraffic.delivery.throwCooldown).toBe(0.25);
    expect(paperTraffic.delivery.finishX).toBe(920);
    expect(paperTraffic.delivery.rival).toBeUndefined();

    // The same six mailboxes as Stage 1 — the new challenge is traffic.
    expect(paperTraffic.delivery.targets).toEqual(paperRoute.delivery.targets);

    // Six traffic actors with explicit lane, direction, and speed in the
    // 45-60 u/s band: at least one against the rider and at least one
    // with the rider.
    const traffic = paperTraffic.delivery.traffic!;
    expect(traffic).toHaveLength(6);
    expect(new Set(traffic.map((actor) => actor.id)).size).toBe(6);
    for (const actor of traffic) {
      expect(['far', 'mid', 'near']).toContain(actor.lane);
      expect([1, -1]).toContain(actor.direction);
      expect(actor.speed).toBeGreaterThanOrEqual(45);
      expect(actor.speed).toBeLessThanOrEqual(60);
      expect(actor.x).toBeGreaterThanOrEqual(paperTraffic.playfield.minX);
      expect(actor.x).toBeLessThanOrEqual(paperTraffic.playfield.maxX);
    }
    expect(traffic.some((actor) => actor.direction === -1)).toBe(true);
    expect(traffic.some((actor) => actor.direction === 1)).toBe(true);

    // Safe route per the brief: the middle lane carries no traffic, and
    // same-lane spawns are at least one vehicle length apart.
    expect(traffic.every((actor) => actor.lane !== 'mid')).toBe(true);
    for (let i = 0; i < traffic.length; i += 1) {
      for (let j = i + 1; j < traffic.length; j += 1) {
        if (traffic[i]!.lane !== traffic[j]!.lane) continue;
        expect(Math.abs(traffic[i]!.x - traffic[j]!.x)).toBeGreaterThanOrEqual(
          TRAFFIC_VEHICLE_LENGTH_X,
        );
      }
    }
  });

  it('configures the Paper Race stage per the paperboy design brief', () => {
    const paperRace = getLevelDef(GAME_CONTENT, 'stage-08-paper-race')!;
    expect(paperRace.mode).toBe('delivery');
    if (paperRace.mode !== 'delivery') throw new Error('Expected a delivery level.');
    expect(paperRace.displayName).toBe('Stage 8: Paper Race');
    expect(paperRace.availableCharacterIds).toEqual(['gwen', 'gabe']);
    expect(paperRace.layers).toEqual(paperboyExpectedLayers);
    expect(paperRace.musicUrl).toBe('/assets/audio/paperboy-part-3.m4a');

    // Race stage: no timer, no traffic, the established delivery rules,
    // and the same finish line as Stage 7.
    expect(paperRace.delivery.timerSeconds).toBeUndefined();
    expect(paperRace.delivery.traffic).toBeUndefined();
    expect(paperRace.delivery.deliveryWindowX).toBe(30);
    expect(paperRace.delivery.throwCooldown).toBe(0.25);
    expect(paperRace.delivery.finishX).toBe(920);

    // Eight mailboxes (Stage 1's six plus two more) at a steady 94u
    // spacing, alternating far/near so both riders must switch lanes.
    expect(paperRace.delivery.targets.map((target) => target.id)).toEqual([
      'target-1',
      'target-2',
      'target-3',
      'target-4',
      'target-5',
      'target-6',
      'target-7',
      'target-8',
    ]);
    expect(paperRace.delivery.targets.map((target) => target.x)).toEqual([
      160, 254, 348, 442, 536, 630, 724, 818,
    ]);
    expect(paperRace.delivery.targets.map((target) => target.side)).toEqual([
      'far',
      'near',
      'far',
      'near',
      'far',
      'near',
      'far',
      'near',
    ]);

    // Rival tuning from the brief: spawns 36u behind the player, travels
    // at the player's own base speed, with delivery pauses disabled, and
    // re-decides every 0.35s.
    expect(paperRace.delivery.deliveryPauseSeconds).toBe(0);
    const rival = paperRace.delivery.rival!;
    expect(rival.startOffsetX).toBe(-36);
    expect(rival.speedMultiplier).toBe(0.7);
    expect(rival.reactionDelay).toBe(0.35);
  });

  it('the Paper Traffic middle lane is a collision-free safe route to the finish', () => {
    const state = createGameState(GAME_CONTENT, {
      levelId: 'stage-07-paper-traffic',
      characterId: 'gwen',
    });
    if (state.mode !== 'delivery') throw new Error('Expected a delivery state.');
    const tracker = new InputTracker();
    let slowedTicks = 0;
    for (let tick = 0; tick < 900 && state.delivery.outcome === undefined; tick += 1) {
      stepSimulation(
        state,
        tracker.update({ ...createEmptyRawInput(), moveX: 1 }),
        FIXED_DT,
        GAME_CONTENT,
      );
      if (state.delivery.slowdownTimer > 0) slowedTicks += 1;
    }
    expect(slowedTicks).toBe(0);
    expect(state.delivery.outcome).toEqual({ kind: 'completed', playerDeliveries: 0 });
  });

  it('offers the configured hero rosters and spawns every enemy type in each pool', () => {
    const heroIds = new Set(listCharacters(GAME_CONTENT).map((hero) => hero.id));
    const input = new InputTracker().update(createEmptyRawInput());

    for (const level of listLevels(GAME_CONTENT)) {
      if (level.mode !== 'brawler') continue; // delivery stages are validated above
      asBrawlerLevel(level);
      expect(level.musicUrl).toBe(`/assets/stages/${level.id}/music.mp3`);
      expect(level.musicStartSeconds).toBe(5);
      const availableIds = new Set(
        availableCharactersFor(GAME_CONTENT, level.id).map((hero) => hero.id),
      );
      expect(availableIds).toEqual(new Set(level.availableCharacterIds ?? heroIds));
      expect(level.enemyPool.length).toBeGreaterThan(0);
      const state = createGameState(GAME_CONTENT, { levelId: level.id });
      asBrawlerState(state);
      const spawned = new Set<string>();
      for (let wave = 0; wave < level.waveSizes.length; wave += 1) {
        for (const enemy of state.enemies.filter((item) => item.waveIndex === wave)) {
          spawned.add(enemy.kind);
          enemy.state = 'defeated';
        }
        stepSimulation(state, input, FIXED_DT, GAME_CONTENT);
        for (let step = 0; step < 24; step += 1) {
          stepSimulation(state, { ...input, moveX: 1 }, FIXED_DT, GAME_CONTENT);
        }
      }
      expect(state.stageCleared).toBe(true);
      expect(spawned).toEqual(new Set(level.enemyPool));
    }
  });

  it('boots and steps simulation cleanly using GAME_CONTENT', () => {
    const state = createGameState(GAME_CONTENT);
    asBrawlerState(state);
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

describe('character selection order', () => {
  it('groups available Paperboy riders before locked characters', () => {
    const characters = charactersForSelection(GAME_CONTENT, 'stage-06-paper-route');
    expect(characters.slice(0, 2).map((character) => character.id)).toEqual(['gwen', 'gabe']);
    expect(characters.slice(2).map((character) => character.id)).toContain('commando');
  });
});

describe('Paperboy competitors', () => {
  it.each([
    ['gwen', 'gabe'],
    ['gabe', 'gwen'],
  ])('%s races %s at 70% speed', (player, rival) => {
    const state = createGameState(GAME_CONTENT, {
      levelId: 'stage-08-paper-race',
      characterId: player,
    });
    if (state.mode !== 'delivery') throw new Error('Expected a delivery stage');
    expect(state.delivery.rivals[0]?.characterId).toBe(rival);
    expect(state.delivery.rivals[0]?.speed).toBeCloseTo(
      GAME_CONTENT.characters[player!]!.walkSpeedX * 0.7,
    );
    expect(state.delivery.rivals[0]?.lateralSpeed).toBeCloseTo(
      GAME_CONTENT.characters[player!]!.walkSpeedY * 0.7,
    );
  });
});
