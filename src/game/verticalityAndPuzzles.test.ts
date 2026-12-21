import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WALKABLE_PLATFORMS,
  getPlatformWorldY,
  sampleWalkableHeight,
} from './verticalityData';
import {
  SECRET_EASTER_EGGS,
  WORLD_PUZZLES,
  activatePuzzlePulse,
} from './puzzlesAndSecrets';

test('verticality platforms span all 9 realms with valid elevated heights', () => {
  const realms = new Set(WALKABLE_PLATFORMS.map((p) => p.realmIndex));
  for (let r = 0; r < 9; r++) {
    assert.ok(realms.has(r), `Missing verticality platform in realm ${r}`);
  }
  for (const p of WALKABLE_PLATFORMS) {
    assert.ok(p.halfW > 1 && p.halfD > 1);
    assert.ok(p.yOffset > 0);
  }
});

test('sampleWalkableHeight lets players walk underneath bridges and stand on top of them', () => {
  const bridge = WALKABLE_PLATFORMS.find((p) => p.id === 'mortal-aqueduct-span')!;
  const bridgeY = getPlatformWorldY(bridge);
  const groundY = bridgeY - bridge.yOffset;

  // Player standing on the road beneath the aqueduct stays on ground
  assert.equal(sampleWalkableHeight(bridge.x, bridge.z, groundY, groundY, []), groundY);
  // Player descending from above lands solidly on the aqueduct deck
  assert.equal(sampleWalkableHeight(bridge.x, bridge.z, bridgeY + 1.0, groundY, []), bridgeY);
});

test('puzzle-locked platforms stay disabled until matching puzzle is solved', () => {
  const locked = WALKABLE_PLATFORMS.find((p) => p.requiresPuzzleId === 'puzzle-sun-moon-mirrors')!;
  const topY = getPlatformWorldY(locked);
  const groundY = topY - locked.yOffset;

  assert.equal(sampleWalkableHeight(locked.x, locked.z, topY + 1.0, groundY, []), groundY);
  assert.equal(
    sampleWalkableHeight(locked.x, locked.z, topY + 1.0, groundY, ['puzzle-sun-moon-mirrors']),
    topY
  );
});

test('activatePuzzlePulse lights nodes progressively and solves puzzle on final node', () => {
  const puzzle = WORLD_PUZZLES[0];
  const lit: string[] = [];
  const solved: string[] = [];

  for (let i = 0; i < puzzle.nodes.length; i++) {
    const n = puzzle.nodes[i];
    const res = activatePuzzlePulse(n.x, n.z, lit, solved);
    assert.equal(res.activatedNodeId, n.id);
    if (i < puzzle.nodes.length - 1) {
      assert.equal(res.solvedPuzzleId, null);
    } else {
      assert.equal(res.solvedPuzzleId, puzzle.id);
    }
  }
  assert.ok(solved.includes(puzzle.id));
});

test('easter eggs include interconnected Xianxia storytelling landmarks', () => {
  const kinds = new Set(SECRET_EASTER_EGGS.map((e) => e.kind));
  assert.ok(kinds.has('green_bottle'));
  assert.ok(kinds.has('weiqi_table'));
  assert.ok(kinds.has('broken_titan_blade'));
  assert.ok(kinds.has('void_bell'));
  assert.ok(kinds.has('nine_ring_conduit'));
});
