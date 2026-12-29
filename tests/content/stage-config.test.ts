import { describe, expect, it } from 'vitest';
import { parseStageDeliveryConfig } from '../../src/content/levels/stageConfig';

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
