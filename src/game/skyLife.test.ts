import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SKY_HABITATS,
  fenghuangGrove,
  fenghuangStateAt,
  getSkyHabitat,
  longBodyPoint,
  longRouteLength,
  longRoutePoint,
  longSightingAt,
  skyHabitatInView,
  type FenghuangHabitat,
  type FenghuangState,
  type LongHabitat,
} from './skyLifeData';
import { REALMS, groundHeightAt, pathCenterXAtZ } from './worldData';

const long: LongHabitat = getSkyHabitat('yunhe-long') as LongHabitat;
const fenghuang: FenghuangHabitat = getSkyHabitat('wutong-fenghuang') as FenghuangHabitat;

test('sky habitats cover both a Long and a Fenghuang inside their realms', () => {
  assert.equal(SKY_HABITATS.length, 2);
  assert.ok(SKY_HABITATS.some((h) => h.kind === 'long'));
  assert.ok(SKY_HABITATS.some((h) => h.kind === 'fenghuang'));

  const longRealm = REALMS[long.realmIndex];
  assert.ok(long.zStart <= longRealm.zStart && long.zEnd >= longRealm.zEnd);
  assert.ok(long.cycleSeconds > long.crossingSeconds);

  assert.equal(REALMS[fenghuang.realmIndex].id, 'mortal');
  assert.ok(fenghuang.groveZ < REALMS[0].zStart && fenghuang.groveZ > REALMS[0].zEnd);
});

test('the dragon route clears the terrain and sways away from the road', () => {
  const length = longRouteLength(long);
  assert.ok(length > 180 && length < 420);
  let maxOffset = 0;
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const p = longRoutePoint(long, u);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
    assert.ok(p.y >= groundHeightAt(p.x, p.z) + long.clearanceLow - 0.5);
    maxOffset = Math.max(maxOffset, Math.abs(p.x - pathCenterXAtZ(p.z)));
  }
  assert.ok(maxOffset > 8, 'route should sweep across the valley');
});

test('the dragon keeps a real sighting cycle with an absent phase', () => {
  const unseen = longSightingAt(long, long.crossingSeconds + 10);
  assert.equal(unseen.visible, false);

  const mid = longSightingAt(long, long.crossingSeconds * 0.5);
  assert.equal(mid.visible, true);
  assert.ok(mid.u > 0.45 && mid.u < 0.55);
  assert.equal(mid.fade, 1);

  const start = longSightingAt(long, 0);
  assert.equal(start.fade, 0);
  const end = longSightingAt(long, long.crossingSeconds - 0.001);
  assert.ok(end.fade < 0.01);

  // Wraps to the next cycle.
  const next = longSightingAt(long, long.cycleSeconds + long.crossingSeconds * 0.5);
  assert.equal(next.visible, true);
  assert.ok(Math.abs(next.u - mid.u) < 1e-6);
});

test('the dragon body trails the head and undulates deterministically', () => {
  const head = longBodyPoint(long, 0.5, 40);
  const tail = longBodyPoint(long, 0.3, 40);
  const dist = Math.hypot(head.x - tail.x, head.y - tail.y, head.z - tail.z);
  assert.ok(dist > 30, 'body should span tens of metres');

  const a = longBodyPoint(long, 0.5, 40);
  const b = longBodyPoint(long, 0.5, 40.5);
  assert.notEqual(a.x, b.x);
  assert.ok(Math.abs(a.z - b.z) < 1e-9);
});

test('the Fenghuang roosts in a wutong grove off the road and soars through the valley', () => {
  const grove = fenghuangGrove(fenghuang);
  const offset = Math.abs(grove.x - pathCenterXAtZ(grove.z));
  assert.ok(offset > 20 && offset < 60);
  assert.ok(Math.abs(grove.y - groundHeightAt(grove.x, grove.z)) < 1e-6);

  const state: FenghuangState = {
    phase: 'perched',
    x: 0,
    y: 0,
    z: 0,
    headingX: 0,
    headingZ: 1,
    wingOpen: 0,
    flightProgress: 0,
    lift: 0,
  };

  // Perched at the start of the cycle.
  fenghuangStateAt(fenghuang, 1, state);
  assert.equal(state.phase, 'perched');
  assert.equal(state.wingOpen, 0);
  assert.ok(Math.abs(state.y - (grove.y + fenghuang.perchHeight)) < 0.2);

  // Mid-flight the bird is aloft, wings open and far from the grove.
  fenghuangStateAt(fenghuang, fenghuang.perchedSeconds + fenghuang.flightSeconds * 0.5, state);
  assert.equal(state.phase, 'flying');
  assert.ok(state.wingOpen > 0.95);
  assert.ok(state.y > grove.y + fenghuang.perchHeight + fenghuang.soarHeight * 0.85);
  const away = Math.hypot(state.x - grove.x, state.z - grove.z);
  assert.ok(away > 25, 'bird should soar away over the valley');

  // The flight loop starts and ends on the perch.
  fenghuangStateAt(fenghuang, fenghuang.perchedSeconds + 0.001, state);
  assert.ok(Math.hypot(state.x - grove.x, state.z - grove.z) < 0.2);
  assert.ok(Math.abs(state.y - (grove.y + fenghuang.perchHeight)) < 0.3);
  fenghuangStateAt(fenghuang, fenghuang.perchedSeconds + fenghuang.flightSeconds - 0.001, state);
  assert.ok(Math.hypot(state.x - grove.x, state.z - grove.z) < 0.2);
  assert.ok(state.wingOpen < 0.05);

  // Back on the perch after the flight loop.
  fenghuangStateAt(fenghuang, fenghuang.cycleSeconds - 2, state);
  assert.equal(state.phase, 'perched');
});

test('sky habitats are only activated near their region', () => {
  assert.equal(skyHabitatInView(long, 520), false);
  assert.equal(skyHabitatInView(long, 140), true);
  assert.equal(skyHabitatInView(fenghuang, 420), true);
  assert.equal(skyHabitatInView(fenghuang, -400), false);
});
