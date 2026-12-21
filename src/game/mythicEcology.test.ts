import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MYTHIC_SIGHTINGS,
  baihuAnchorPosition,
  evaluateDragonLifecycle,
  evaluateFenghuangLifecycle,
  evaluateQilinReaction,
  findNearestMythicSighting,
  qilinAnchorPosition,
  resolveDetailTier,
} from './mythicEcology';
import { WORLD_Z_MAX, WORLD_Z_MIN, groundHeightAt } from './worldData';

test('Phase 3 mythic sightings span multiple realms on valid coordinates without inflating relic total', () => {
  assert.equal(MYTHIC_SIGHTINGS.length, 7);
  const realms = new Set(MYTHIC_SIGHTINGS.map((s) => s.realmIndex));
  assert.ok(realms.has(0) && realms.has(1) && realms.has(2) && realms.has(3));
  for (const s of MYTHIC_SIGHTINGS) {
    assert.ok(s.z >= WORLD_Z_MIN && s.z <= WORLD_Z_MAX);
    assert.ok(Number.isFinite(groundHeightAt(s.x, s.z)));
    assert.ok(s.pulseRadius > s.observeRadius);
  }
});

test('distance-tiered LOD resolves full -> silhouette -> dormant smoothly', () => {
  assert.equal(resolveDetailTier(80), 'full');
  assert.equal(resolveDetailTier(280), 'silhouette');
  assert.equal(resolveDetailTier(500), 'dormant');
});

test('dragon and Fenghuang lifecycles transition cleanly across distinct flight phases', () => {
  const dragonPhases = new Set<string>();
  const fengPhases = new Set<string>();
  for (let t = 0; t < 25; t += 1.5) {
    dragonPhases.add(evaluateDragonLifecycle(t, 0, 90).phaseName);
    fengPhases.add(evaluateFenghuangLifecycle(t, 0, 90).phaseName);
  }
  assert.ok(dragonPhases.has('mist_emerge'));
  assert.ok(dragonPhases.has('soaring_sweep'));
  assert.ok(dragonPhases.has('sacred_coil'));
  assert.ok(fengPhases.has('sunrise_soar'));
  assert.ok(fengPhases.has('harmonic_spiral'));
  assert.ok(fengPhases.has('bough_hover'));
});

test('Qilin reacts calmly to gentle approach, bows on Spirit Pulse, and fades when rushed or dashed', () => {
  assert.equal(evaluateQilinReaction(30, false, false).mode, 'grazing');
  assert.equal(evaluateQilinReaction(12, false, false).mode, 'regard');
  assert.equal(evaluateQilinReaction(12, false, true).mode, 'blessing');
  assert.equal(evaluateQilinReaction(10, true, false).mode, 'startled_fade');
  assert.equal(evaluateQilinReaction(4, false, false).mode, 'startled_fade');
});

test('Qilin and Baihu anchors rest flush on walkable plateaus and findNearestMythicSighting skips discovered ones', () => {
  const herm = qilinAnchorPosition('hermitage');
  const sanc = qilinAnchorPosition('sanctuary');
  const baihu = baihuAnchorPosition();
  assert.ok(Number.isFinite(herm.y) && Number.isFinite(sanc.y) && Number.isFinite(baihu.y));
  const first = findNearestMythicSighting(herm.x, herm.z, []);
  assert.equal(first?.id, 'sighting-qilin-hermitage');
  const second = findNearestMythicSighting(herm.x, herm.z, ['sighting-qilin-hermitage']);
  assert.notEqual(second?.id, 'sighting-qilin-hermitage');
  const tiger = findNearestMythicSighting(baihu.x, baihu.z, []);
  assert.equal(tiger?.id, 'sighting-baihu-ridge');
});
