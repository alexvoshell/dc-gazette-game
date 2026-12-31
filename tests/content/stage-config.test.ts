import { describe, expect, it } from 'vitest';
import {
  parseStageClawMachineConfig,
  parseStageDeliveryConfig,
  parseStageDonutKingConfig,
  parseStageKeyPuzzleConfig,
} from '../../src/content/levels/stageConfig';

const PLAYFIELD = { minX: 16, maxX: 944, minY: 132, maxY: 212 };

const BASE_YAML = `
deliveryWindowX: 30
throwCooldown: 0.25
targets:
  - id: target-1
    x: 160
    side: far
  - id: target-2
    x: 820
    side: near
`;

const FULL_YAML = `
timerSeconds: 28
deliveryWindowX: 30
throwCooldown: 0.25
deliveryPauseSeconds: 0.65
finishX: 920
targets:
  - id: target-1
    x: 160
    side: far
traffic:
  - id: car-1
    x: 300
    lane: mid
    direction: -1
    speed: 50
rival:
  startOffsetX: 36
  speed: 96
  reactionDelay: 0.35
`;

function expectError(source: string, fragment: string, playfield?: typeof PLAYFIELD) {
  expect(() => parseStageDeliveryConfig(source, 'stage-test', playfield)).toThrow(fragment);
}

describe('parseStageDeliveryConfig', () => {
  it('parses a minimal timed stage with omitted optional keys absent', () => {
    const config = parseStageDeliveryConfig(BASE_YAML, 'stage-test');
    expect(config).toEqual({
      deliveryWindowX: 30,
      throwCooldown: 0.25,
      targets: [
        { id: 'target-1', x: 160, side: 'far' },
        { id: 'target-2', x: 820, side: 'near' },
      ],
    });
    expect('timerSeconds' in config).toBe(false);
    expect('finishX' in config).toBe(false);
    expect('traffic' in config).toBe(false);
    expect('rival' in config).toBe(false);
  });

  it('parses the full config with timer, finish, traffic, and rival', () => {
    const config = parseStageDeliveryConfig(FULL_YAML, 'stage-test');
    expect(config).toEqual({
      timerSeconds: 28,
      deliveryWindowX: 30,
      throwCooldown: 0.25,
      deliveryPauseSeconds: 0.65,
      finishX: 920,
      targets: [{ id: 'target-1', x: 160, side: 'far' }],
      traffic: [{ id: 'car-1', x: 300, lane: 'mid', direction: -1, speed: 50 }],
      rival: { startOffsetX: 36, speed: 96, reactionDelay: 0.35 },
    });
  });

  it('rejects a negative delivery pause duration', () => {
    expectError(
      `\ndeliveryWindowX: 30\nthrowCooldown: 0.25\ndeliveryPauseSeconds: -0.1\ntargets:\n  - { id: target-1, x: 160, side: far }`,
      'deliveryPauseSeconds',
    );
  });

  it('rejects a non-positive finishX but still accepts zero startOffsetX', () => {
    expectError(
      `
finishX: 0
deliveryWindowX: 30
throwCooldown: 0.25
targets: [{ id: target-1, x: 480, side: far }]
`,
      'Stage "stage-test" must define "finishX" as a positive number.',
    );

    const config = parseStageDeliveryConfig(
      `
finishX: 920
deliveryWindowX: 30
throwCooldown: 0.25
targets: [{ id: target-1, x: 480, side: far }]
rival: { startOffsetX: 0, speed: 96, reactionDelay: 0 }
`,
      'stage-test',
    );
    expect(config.finishX).toBe(920);
    expect(config.rival?.startOffsetX).toBe(0);
    expect(config.rival?.reactionDelay).toBe(0);
  });
});

describe('parseStageDeliveryConfig validation errors', () => {
  it('rejects unparseable YAML with the stage id in the message', () => {
    expectError('timerSeconds: [unclosed', 'Could not parse delivery YAML for stage "stage-test".');
  });

  it('rejects non-mapping YAML', () => {
    expectError('- just\n- a\n- list\n', 'Delivery YAML for stage "stage-test" must be a mapping.');
  });

  it('rejects a non-positive timerSeconds', () => {
    expectError(
      `${BASE_YAML}timerSeconds: 0`,
      'Stage "stage-test" must define "timerSeconds" as a positive number.',
    );
  });

  it('rejects a missing or non-positive deliveryWindowX', () => {
    expectError(
      'throwCooldown: 0.25\ntargets: [{ id: target-1, x: 160, side: far }]\n',
      'Stage "stage-test" must define "deliveryWindowX" as a positive number.',
    );
    expectError(
      'deliveryWindowX: 0\nthrowCooldown: 0.25\ntargets: [{ id: target-1, x: 160, side: far }]\n',
      'Stage "stage-test" must define "deliveryWindowX" as a positive number.',
    );
  });

  it('rejects a missing or non-positive throwCooldown', () => {
    expectError(
      'deliveryWindowX: 30\ntargets: [{ id: target-1, x: 160, side: far }]\n',
      'Stage "stage-test" must define "throwCooldown" as a positive number.',
    );
    expectError(
      'deliveryWindowX: 30\nthrowCooldown: -1\ntargets: [{ id: target-1, x: 160, side: far }]\n',
      'Stage "stage-test" must define "throwCooldown" as a positive number.',
    );
  });

  it('rejects a non-finite finishX', () => {
    expectError(
      `${BASE_YAML}finishX: abc`,
      'Stage "stage-test" must define "finishX" as a positive number.',
    );
  });

  it('requires targets as a non-empty list of mappings with unique string ids', () => {
    const header = 'deliveryWindowX: 30\nthrowCooldown: 0.25\n';
    expectError(header, 'must define "targets" as a non-empty list.');
    expectError(
      `${header}targets: []`,
      'Stage "stage-test" must define "targets" as a non-empty list.',
    );
    expectError(`${header}targets: [42]`, 'Targets for stage "stage-test" must be mappings.');
    expectError(
      `${header}targets: [{ id: '', x: 160, side: far }]`,
      'Targets for stage "stage-test" need non-empty string ids.',
    );
    expectError(
      `${header}targets: [{ id: twin, x: 200, side: far }, { id: twin, x: 300, side: near }]`,
      'Duplicate target id "twin" in stage "stage-test".',
    );
  });

  it('validates target x against the provided playfield only', () => {
    const header = 'deliveryWindowX: 30\nthrowCooldown: 0.25\n';
    // Without a playfield the position is accepted as authored.
    const loose = parseStageDeliveryConfig(
      `${header}targets: [{ id: target-1, x: 5000, side: far }]`,
      'stage-test',
    );
    expect(loose.targets[0]?.x).toBe(5000);

    expectError(
      `${header}targets: [{ id: target-1, x: 5000, side: far }]`,
      'Target "target-1" in stage "stage-test" has x 5000 outside the playfield (16..944).',
      PLAYFIELD,
    );
    expectError(
      `${header}targets: [{ id: target-1, x: -5, side: far }]`,
      'Target "target-1" in stage "stage-test" has x -5 outside the playfield (16..944).',
      PLAYFIELD,
    );
  });

  it('rejects an unknown target side', () => {
    const header = 'deliveryWindowX: 30\nthrowCooldown: 0.25\n';
    expectError(
      `${header}targets: [{ id: target-1, x: 160, side: middle }]`,
      'Target "target-1" in stage "stage-test" must use side "far" or "near".',
    );
    expectError(
      `${header}targets: [{ id: target-1, x: 160 }]`,
      'Target "target-1" in stage "stage-test" must use side "far" or "near".',
    );
  });

  it('validates traffic actors: list, ids, lane, direction, and speed', () => {
    expectError(
      `${BASE_YAML}traffic: []`,
      'Stage "stage-test" must define "traffic" as a non-empty list.',
    );
    expectError(
      `${BASE_YAML}traffic: [42]`,
      'Traffic actors for stage "stage-test" must be mappings.',
    );
    expectError(
      `${BASE_YAML}traffic: [{ id: '', x: 300, lane: mid, direction: 1, speed: 50 }]`,
      'Traffic actors for stage "stage-test" need non-empty string ids.',
    );
    expectError(
      `${BASE_YAML}traffic: [{ id: car-1, x: 300, lane: left, direction: 1, speed: 50 }]`,
      'Stage "stage-test" must define "traffic "car-1" lane" as "far", "mid", or "near".',
    );
    expectError(
      `${BASE_YAML}traffic: [{ id: car-1, x: 300, lane: mid, direction: 2, speed: 50 }]`,
      'Traffic "car-1" in stage "stage-test" must use direction 1 or -1.',
    );
    expectError(
      `${BASE_YAML}traffic: [{ id: car-1, x: 300, lane: mid, direction: 1, speed: 0 }]`,
      'Stage "stage-test" must define "traffic "car-1" speed" as a positive number.',
    );
  });

  it('rejects an actor id colliding with a target id or another actor', () => {
    expectError(
      `${BASE_YAML}traffic: [{ id: target-1, x: 300, lane: mid, direction: 1, speed: 50 }]`,
      'Duplicate actor id "target-1" in stage "stage-test".',
    );
    expectError(
      `${BASE_YAML}traffic: [{ id: car-1, x: 300, lane: mid, direction: 1, speed: 50 }, { id: car-1, x: 400, lane: near, direction: 1, speed: 50 }]`,
      'Duplicate actor id "car-1" in stage "stage-test".',
    );
  });

  it('validates finishX against the provided playfield only', () => {
    const header =
      'deliveryWindowX: 30\nthrowCooldown: 0.25\ntargets: [{ id: target-1, x: 160, side: far }]\n';
    // Without a playfield the position is accepted as authored.
    const loose = parseStageDeliveryConfig(`${header}finishX: 5000`, 'stage-test');
    expect(loose.finishX).toBe(5000);

    expectError(
      `${header}finishX: 950`,
      'Finish line in stage "stage-test" has x 950 outside the playfield (16..944).',
      PLAYFIELD,
    );
    expectError(
      `${header}finishX: 5`,
      'Finish line in stage "stage-test" has x 5 outside the playfield (16..944).',
      PLAYFIELD,
    );
  });

  it('validates traffic x against the provided playfield only', () => {
    const header =
      'deliveryWindowX: 30\nthrowCooldown: 0.25\ntargets: [{ id: target-1, x: 160, side: far }]\n';
    const loose = parseStageDeliveryConfig(
      `${header}traffic: [{ id: car-1, x: 5000, lane: mid, direction: 1, speed: 50 }]`,
      'stage-test',
    );
    expect(loose.traffic?.[0]?.x).toBe(5000);

    expectError(
      `${header}traffic: [{ id: car-1, x: 5000, lane: mid, direction: 1, speed: 50 }]`,
      'Traffic "car-1" in stage "stage-test" has x 5000 outside the playfield (16..944).',
      PLAYFIELD,
    );
  });

  it('rejects traffic actors spawning overlapping in the same lane', () => {
    expectError(
      `${BASE_YAML}traffic: [
  { id: car-1, x: 300, lane: mid, direction: 1, speed: 50 },
  { id: car-2, x: 320, lane: mid, direction: -1, speed: 50 }
]`,
      'Traffic "car-1" and "car-2" in stage "stage-test" spawn overlapping in the mid lane (x 300 vs x 320).',
    );
  });

  it('allows traffic actors one vehicle length apart or in different lanes', () => {
    const spaced = parseStageDeliveryConfig(
      `${BASE_YAML}traffic: [
  { id: car-1, x: 300, lane: mid, direction: 1, speed: 50 },
  { id: car-2, x: 336, lane: mid, direction: -1, speed: 50 }
]`,
      'stage-test',
    );
    expect(spaced.traffic).toHaveLength(2);

    const differentLanes = parseStageDeliveryConfig(
      `${BASE_YAML}traffic: [
  { id: car-1, x: 300, lane: far, direction: 1, speed: 50 },
  { id: car-2, x: 300, lane: near, direction: -1, speed: 50 }
]`,
      'stage-test',
    );
    expect(differentLanes.traffic).toHaveLength(2);
  });

  it('validates the rival block when present', () => {
    expectError(`${BASE_YAML}rival: 42`, 'Stage "stage-test" must define "rival" as a mapping.');
    expectError(
      `${BASE_YAML}rival: { speed: 96, reactionDelay: 0.35 }`,
      'Stage "stage-test" must define "rival.startOffsetX" as a finite number.',
    );
    expectError(
      `${BASE_YAML}rival: { startOffsetX: 36, speed: 0, reactionDelay: 0.35 }`,
      'Stage "stage-test" must define "rival.speed" as a positive number.',
    );
    expectError(
      `${BASE_YAML}rival: { startOffsetX: 36, speedMultiplier: 0, reactionDelay: 0.35 }`,
      'Stage "stage-test" must define "rival.speedMultiplier" as a positive number.',
    );
    expectError(
      `${BASE_YAML}rival: { startOffsetX: 36, speed: 96, speedMultiplier: 0.7, reactionDelay: 0.35 }`,
      'Stage "stage-test" must define only one of "rival.speed" and "rival.speedMultiplier".',
    );
    expectError(
      `${BASE_YAML}rival: { startOffsetX: 36, speed: 96, reactionDelay: -1 }`,
      'Stage "stage-test" must define "rival.reactionDelay" as a non-negative number.',
    );
  });
});

const CLAW_HEADER = 'attempts: 3\nbounds: { minX: 120, maxX: 840, minY: 140, maxY: 204 }\n';

const CLAW_VALID_YAML = `${CLAW_HEADER}prizes:
  - { id: prize-duck, x: 220, y: 160 }
  - { id: prize-donut, x: 380, y: 190 }
  - { id: prize-key, x: 560, y: 150 }
`;

function expectClawError(source: string, fragment: string, playfield?: typeof PLAYFIELD) {
  expect(() => parseStageClawMachineConfig(source, 'stage-test', playfield)).toThrow(fragment);
}

describe('parseStageClawMachineConfig', () => {
  it('parses bounds, prizes, and attempts', () => {
    expect(parseStageClawMachineConfig(CLAW_VALID_YAML, 'stage-test')).toEqual({
      bounds: { minX: 120, maxX: 840, minY: 140, maxY: 204 },
      prizes: [
        { id: 'prize-duck', x: 220, y: 160 },
        { id: 'prize-donut', x: 380, y: 190 },
        { id: 'prize-key', x: 560, y: 150 },
      ],
      attempts: 3,
    });
  });
});

describe('parseStageClawMachineConfig validation errors', () => {
  it('rejects unparseable YAML with the stage id in the message', () => {
    expectClawError('bounds: [unclosed', 'Could not parse challenge YAML for stage "stage-test".');
  });

  it('rejects non-mapping YAML', () => {
    expectClawError(
      '- just\n- a\n- list\n',
      'Challenge YAML for stage "stage-test" must be a mapping.',
    );
  });

  it('rejects missing or inverted bounds', () => {
    const body = 'attempts: 3\nprizes: [{ id: prize-a, x: 200, y: 160 }]\n';
    expectClawError(body, 'Stage "stage-test" must define "bounds" as a mapping.');
    expectClawError(
      `${body}bounds: { minX: 840, maxX: 120, minY: 140, maxY: 204 }`,
      'Stage "stage-test" bounds require minX < maxX.',
    );
    expectClawError(
      `${body}bounds: { minX: 120, maxX: 840, minY: 204, maxY: 140 }`,
      'Stage "stage-test" bounds require minY < maxY.',
    );
  });

  it('validates bounds against the provided playfield only', () => {
    const yaml = `attempts: 3
bounds: { minX: 0, maxX: 840, minY: 140, maxY: 204 }
prizes: [{ id: prize-a, x: 200, y: 160 }]
`;
    // Without a playfield the bounds are accepted as authored.
    const loose = parseStageClawMachineConfig(yaml, 'stage-test');
    expect(loose.bounds).toEqual({ minX: 0, maxX: 840, minY: 140, maxY: 204 });

    expectClawError(yaml, 'outside the playfield', PLAYFIELD);
  });

  it('requires prizes as a non-empty list of mappings with unique in-bounds ids', () => {
    expectClawError(CLAW_HEADER, 'Stage "stage-test" must define "prizes" as a non-empty list.');
    expectClawError(
      `${CLAW_HEADER}prizes: []`,
      'Stage "stage-test" must define "prizes" as a non-empty list.',
    );
    expectClawError(
      `${CLAW_HEADER}prizes: [42]`,
      'Prizes for stage "stage-test" must be mappings.',
    );
    expectClawError(
      `${CLAW_HEADER}prizes: [{ id: '', x: 200, y: 160 }]`,
      'Prizes for stage "stage-test" need non-empty string ids.',
    );
    expectClawError(
      `${CLAW_HEADER}prizes: [{ id: twin, x: 200, y: 160 }, { id: twin, x: 500, y: 160 }]`,
      'Duplicate prize id "twin" in stage "stage-test".',
    );
    expectClawError(
      `${CLAW_HEADER}prizes: [{ id: prize-a, x: 900, y: 160 }]`,
      'Prize "prize-a" in stage "stage-test" has x 900 outside the machine bounds (120..840).',
    );
    expectClawError(
      `${CLAW_HEADER}prizes: [{ id: prize-a, x: 200, y: 250 }]`,
      'Prize "prize-a" in stage "stage-test" has y 250 outside the machine bounds (140..204).',
    );
  });

  it('rejects prizes closer than a claw footprint apart (Chebyshev)', () => {
    expectClawError(
      `${CLAW_HEADER}prizes: [
  { id: prize-a, x: 300, y: 160 },
  { id: prize-b, x: 330, y: 170 }
]`,
      'Prizes "prize-a" and "prize-b" in stage "stage-test" are closer than the claw footprint (distance 30 < 36).',
    );
    // Exactly one footprint plus a prize dimension apart is allowed.
    const spaced = parseStageClawMachineConfig(
      `${CLAW_HEADER}prizes: [
  { id: prize-a, x: 300, y: 160 },
  { id: prize-b, x: 336, y: 160 }
]`,
      'stage-test',
    );
    expect(spaced.prizes).toHaveLength(2);
  });

  it('requires attempts as a positive integer', () => {
    const body =
      'bounds: { minX: 120, maxX: 840, minY: 140, maxY: 204 }\nprizes: [{ id: prize-a, x: 200, y: 160 }]\n';
    expectClawError(body, 'Stage "stage-test" must define "attempts" as a positive integer.');
    expectClawError(
      `${body}attempts: 0`,
      'Stage "stage-test" must define "attempts" as a positive integer.',
    );
    expectClawError(
      `${body}attempts: -1`,
      'Stage "stage-test" must define "attempts" as a positive integer.',
    );
    expectClawError(
      `${body}attempts: 2.5`,
      'Stage "stage-test" must define "attempts" as a positive integer.',
    );
  });
});

const DONUT_VALID_YAML = `targetHoldSeconds: 8
snatch:
  rangeX: 32
  rangeY: 24
  cooldown: 0.3
initialHolder: ground
donutStart:
  x: 560
  y: 176
rival:
  startOffsetX: -36
  speedMultiplier: 0.7
  reactionDelay: 0.35
  stealCooldown: 0.8
  keepOutRadius: 24
`;

function expectDonutError(source: string, fragment: string, playfield?: typeof PLAYFIELD): void {
  expect(() => parseStageDonutKingConfig(source, 'stage-test', playfield)).toThrow(fragment);
}

describe('parseStageDonutKingConfig', () => {
  it('parses a valid Donut King challenge YAML', () => {
    const config = parseStageDonutKingConfig(DONUT_VALID_YAML, 'stage-test', PLAYFIELD);
    expect(config).toEqual({
      targetHoldSeconds: 8,
      snatch: { rangeX: 32, rangeY: 24, cooldown: 0.3 },
      initialHolder: 'ground',
      donutStart: { x: 560, y: 176 },
      rival: {
        startOffsetX: -36,
        speedMultiplier: 0.7,
        reactionDelay: 0.35,
        stealCooldown: 0.8,
        keepOutRadius: 24,
      },
    });
  });

  describe('validation errors', () => {
    it('rejects unparseable YAML', () => {
      expectDonutError('targetHoldSeconds: [unclosed', 'Could not parse challenge YAML');
    });

    it('rejects a non-mapping document', () => {
      expectDonutError('- just\n- a\n- list\n', 'must be a mapping');
    });

    it('requires positive targetHoldSeconds', () => {
      expectDonutError(
        DONUT_VALID_YAML.replace('targetHoldSeconds: 8', 'targetHoldSeconds: 0'),
        'must define "targetHoldSeconds" as a positive number',
      );
      expectDonutError(
        DONUT_VALID_YAML.replace('targetHoldSeconds: 8', 'targetHoldSeconds: -4'),
        'must define "targetHoldSeconds" as a positive number',
      );
    });

    it.each([
      ['rangeX: 32', 'rangeX: 0', 'snatch.rangeX'],
      ['rangeY: 24', 'rangeY: -24', 'snatch.rangeY'],
      ['cooldown: 0.3', 'cooldown: 0', 'snatch.cooldown'],
    ])('requires positive %s', (from, to, field) => {
      expectDonutError(
        DONUT_VALID_YAML.replace(from, to),
        `must define "${field}" as a positive number`,
      );
    });

    it('requires a valid initialHolder', () => {
      expectDonutError(
        DONUT_VALID_YAML.replace('initialHolder: ground', 'initialHolder: moon'),
        'must define "initialHolder" as "player", "rival", or "ground"',
      );
    });

    it('bounds-checks donutStart against the playfield', () => {
      expectDonutError(
        DONUT_VALID_YAML.replace('  x: 560', '  x: 1200'),
        'is outside the playfield',
        PLAYFIELD,
      );
      // Loose parse without a playfield accepts the out-of-bounds position.
      const loose = parseStageDonutKingConfig(
        DONUT_VALID_YAML.replace('  x: 560', '  x: 1200'),
        'stage-test',
      );
      expect(loose.donutStart.x).toBe(1200);
    });

    it('rejects defining both rival speed fields', () => {
      expectDonutError(
        DONUT_VALID_YAML.replace('  keepOutRadius: 24', '  keepOutRadius: 24\n  speed: 50'),
        'must define only one of "rival.speed" and "rival.speedMultiplier"',
      );
    });

    it('requires one rival speed field', () => {
      expectDonutError(
        DONUT_VALID_YAML.replace('  speedMultiplier: 0.7\n', ''),
        'must define "rival.speed" or "rival.speedMultiplier"',
      );
    });

    it('rejects a missing rival block', () => {
      expectDonutError(DONUT_VALID_YAML.split('rival:')[0]!, 'must define "rival" as a mapping');
    });

    it('requires a positive rival.stealCooldown', () => {
      expectDonutError(
        DONUT_VALID_YAML.replace('  stealCooldown: 0.8', '  stealCooldown: -0.8'),
        'must define "rival.stealCooldown" as a positive number',
      );
    });

    it('requires non-negative rival.reactionDelay and rival.keepOutRadius', () => {
      expectDonutError(
        DONUT_VALID_YAML.replace('  reactionDelay: 0.35', '  reactionDelay: -0.35'),
        'must define "rival.reactionDelay" as a non-negative number',
      );
      expectDonutError(
        DONUT_VALID_YAML.replace('  keepOutRadius: 24', '  keepOutRadius: -24'),
        'must define "rival.keepOutRadius" as a non-negative number',
      );
    });
  });
});

const KEYCHAIN_VALID_YAML = `keys:
  - id: key-a
    x: 896
    y: 182
crates:
  - id: crate-1
    lockId: lock-1
    requiredKeyId: key-a
    contentId: key-b
    x: 160
    y: 156
  - id: crate-3
    lockId: lock-3
    requiredKeyId: key-b
    contentId: key-c
    x: 480
    y: 190
  - id: crate-2
    lockId: lock-2
    requiredKeyId: key-c
    contentId: gazette-crown
    x: 320
    y: 170
prize:
  id: gazette-crown
winItemId: gazette-crown
`;

function expectKeyError(source: string, fragment: string, playfield?: typeof PLAYFIELD): void {
  expect(() => parseStageKeyPuzzleConfig(source, 'stage-test', playfield)).toThrow(fragment);
}

describe('parseStageKeyPuzzleConfig', () => {
  it('parses a valid key chain challenge YAML', () => {
    const config = parseStageKeyPuzzleConfig(KEYCHAIN_VALID_YAML, 'stage-test', PLAYFIELD);
    expect(config).toEqual({
      keys: [{ id: 'key-a', x: 896, y: 182 }],
      crates: [
        {
          id: 'crate-1',
          lockId: 'lock-1',
          requiredKeyId: 'key-a',
          contentId: 'key-b',
          x: 160,
          y: 156,
        },
        {
          id: 'crate-3',
          lockId: 'lock-3',
          requiredKeyId: 'key-b',
          contentId: 'key-c',
          x: 480,
          y: 190,
        },
        {
          id: 'crate-2',
          lockId: 'lock-2',
          requiredKeyId: 'key-c',
          contentId: 'gazette-crown',
          x: 320,
          y: 170,
        },
      ],
      prize: { id: 'gazette-crown' },
      winItemId: 'gazette-crown',
    });
  });

  describe('validation errors (spec 5.7)', () => {
    it('rejects a requiredKeyId no ground key or crate content provides', () => {
      expectKeyError(
        KEYCHAIN_VALID_YAML.replace('requiredKeyId: key-a', 'requiredKeyId: key-mystery'),
        'which no ground key or crate content provides',
      );
    });

    it('rejects a prize no crate produces', () => {
      expectKeyError(
        KEYCHAIN_VALID_YAML.replace('contentId: gazette-crown', 'contentId: other-key'),
        'must be produced by exactly one crate',
      );
    });

    it('rejects the prize id being reused as a ground key', () => {
      expectKeyError(
        KEYCHAIN_VALID_YAML.replace(
          'keys:\n',
          'keys:\n  - id: gazette-crown\n    x: 200\n    y: 174\n',
        ),
        'defines id "gazette-crown" more than once',
      );
    });

    it.each([
      // A crate reuses a ground key id as its content.
      ['contentId: key-b', 'contentId: key-a'],
      // Two crates share an id.
      ['- id: crate-3', '- id: crate-1'],
      // Two locks share a lockId.
      ['lockId: lock-3', 'lockId: lock-1'],
    ])('rejects duplicate ids in the shared namespace (%s)', (from, to) => {
      expectKeyError(KEYCHAIN_VALID_YAML.replace(from, to), 'more than once');
    });

    it('rejects a crate with a second content definition', () => {
      expectKeyError(
        KEYCHAIN_VALID_YAML.replace('contentId: key-b\n', 'contentId: key-b\n    content: key-b\n'),
        'one content item per container',
      );
    });

    // Spec 5.7's unreachable-cycle category is subsumed by the single
    // requirer rule: with at most one crate per required key and at most
    // one producer per content, a closed key cycle with the prize hung off
    // it always forces some cycle key to be required twice, so this YAML
    // fails at "at most one crate may require a key" before reachability
    // is consulted. The pure reachability logic (cycles, dead ends) is
    // unit-tested on hand-built configs in tests/engine/key-chain.test.ts.
    it('rejects an unreachable key cycle (via the single-requirer rule)', () => {
      const cycleYaml = `keys:
  - id: key-a
    x: 896
    y: 182
crates:
  - id: crate-1
    lockId: lock-1
    requiredKeyId: key-b
    contentId: key-c
    x: 160
    y: 156
  - id: crate-3
    lockId: lock-3
    requiredKeyId: key-c
    contentId: key-b
    x: 480
    y: 190
  - id: crate-2
    lockId: lock-2
    requiredKeyId: key-b
    contentId: gazette-crown
    x: 320
    y: 170
prize:
  id: gazette-crown
winItemId: gazette-crown
`;
      expectKeyError(cycleYaml, 'at most one crate may require a key');
    });

    it('rejects a key required by two crates', () => {
      expectKeyError(
        KEYCHAIN_VALID_YAML.replace('requiredKeyId: key-b', 'requiredKeyId: key-a'),
        'at most one crate may require a key',
      );
    });

    it('rejects positions outside the playfield', () => {
      expectKeyError(
        KEYCHAIN_VALID_YAML.replace('    x: 896', '    x: 1200'),
        'is outside the playfield',
        PLAYFIELD,
      );
      expectKeyError(
        KEYCHAIN_VALID_YAML.replace('    y: 190', '    y: 40'),
        'is outside the playfield',
        PLAYFIELD,
      );
    });

    it('rejects a winItemId that does not match the prize id', () => {
      expectKeyError(
        KEYCHAIN_VALID_YAML.replace('winItemId: gazette-crown', 'winItemId: golden-key'),
        'must match prize.id',
      );
    });

    it('rejects empty lists and malformed documents', () => {
      expectKeyError(
        `keys: []\ncrates:\n  - id: crate-1\n    lockId: lock-1\n    requiredKeyId: key-a\n    contentId: key-b\n    x: 160\n    y: 156\nprize:\n  id: gazette-crown\nwinItemId: gazette-crown\n`,
        'must define "keys" as a non-empty list',
      );
      expectKeyError(
        `${KEYCHAIN_VALID_YAML.split('crates:')[0]!}crates: []\nprize:\n  id: gazette-crown\nwinItemId: gazette-crown\n`,
        'must define "crates" as a non-empty list',
      );
      expectKeyError('keys: [unclosed', 'Could not parse challenge YAML');
      expectKeyError('- just\n- a\n- list\n', 'must be a mapping');
    });
  });
});
