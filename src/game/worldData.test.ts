import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APEX_ALTAR_Z,
  CULTIVATION_STAGES,
  RELIC_SECRETS,
  REALMS,
  SPIRIT_UPDRAFTS,
  buildSoulStreamWaypoints,
  getRealmBlendAtZ,
  getRealmIndexAtZ,
  groundHeightAt,
  pathCenterXAtZ,
  resolveCultivationStage,
} from './worldData';

test('world defines all five Xianxia realms in descending Z order', () => {
  assert.equal(REALMS.length, 5);
  assert.deepEqual(
    REALMS.map((r) => r.id),
    ['mortal', 'spiritual', 'xuan', 'immortal', 'divine']
  );
  for (let i = 1; i < REALMS.length; i++) {
    assert.equal(REALMS[i].zStart, REALMS[i - 1].zEnd);
  }
  assert.equal(REALMS[3].spaceMix, 1.0);
  assert.equal(REALMS[3].starVisibility, 1.0);
});

test('cultivation stages progress naturally from Qi Gathering to Almighty Sovereign', () => {
  assert.equal(CULTIVATION_STAGES[0].name, 'Qi Gathering');
  assert.equal(CULTIVATION_STAGES[1].name, 'Foundation Establishment');
  assert.equal(CULTIVATION_STAGES[2].name, 'Golden Core');
  assert.equal(CULTIVATION_STAGES[3].name, 'Nascent Soul');
  assert.equal(CULTIVATION_STAGES[4].name, 'Soul Formation');
  assert.equal(CULTIVATION_STAGES[5].name, 'Dao Integration');
  assert.equal(CULTIVATION_STAGES[6].name, 'Almighty Sovereign');

  assert.equal(resolveCultivationStage(0, 0, 176, false).name, 'Qi Gathering');
  assert.equal(resolveCultivationStage(1, 2, 70, false).name, 'Foundation Establishment');
  assert.equal(resolveCultivationStage(2, 4, -20, false).name, 'Golden Core');
  assert.equal(resolveCultivationStage(3, 7, -100, false).name, 'Nascent Soul');
  assert.equal(resolveCultivationStage(3, 11, -145, false).name, 'Soul Formation');
  assert.equal(resolveCultivationStage(4, 12, -200, false).name, 'Dao Integration');
  assert.equal(resolveCultivationStage(4, 15, -242, true).name, 'Almighty Sovereign');
});

test('groundHeightAt climbs monotonically along the main pilgrimage path', () => {
  const spawnY = groundHeightAt(pathCenterXAtZ(176), 176);
  const spiritualY = groundHeightAt(pathCenterXAtZ(50), 50);
  const xuanY = groundHeightAt(pathCenterXAtZ(-40), -40);
  const immortalY = groundHeightAt(pathCenterXAtZ(-130), -130);
  const divineY = groundHeightAt(pathCenterXAtZ(APEX_ALTAR_Z), APEX_ALTAR_Z);

  assert.ok(spawnY < spiritualY);
  assert.ok(spiritualY < xuanY);
  assert.ok(xuanY < immortalY);
  assert.ok(immortalY < divineY);
});

test('all 15 relic secrets sit on reachable ground heights', () => {
  assert.equal(RELIC_SECRETS.length, 15);
  for (const relic of RELIC_SECRETS) {
    const h = groundHeightAt(relic.x, relic.z);
    assert.ok(Number.isFinite(h));
    assert.ok(h >= 0);
  }
});

test('soul stream spline spans from spawn to divine apex continuously', () => {
  const pts = buildSoulStreamWaypoints();
  assert.ok(pts.length > 40);
  assert.ok(pts[0].z >= 175);
  assert.ok(pts[pts.length - 1].z <= APEX_ALTAR_Z);
  for (let i = 0; i < pts.length; i++) {
    assert.ok(Number.isFinite(pts[i].x) && Number.isFinite(pts[i].y) && Number.isFinite(pts[i].z));
  }
});

test('realm index and smooth blending resolve cleanly across boundaries', () => {
  assert.equal(getRealmIndexAtZ(175), 0);
  assert.equal(getRealmIndexAtZ(60), 1);
  assert.equal(getRealmIndexAtZ(-30), 2);
  assert.equal(getRealmIndexAtZ(-130), 3);
  assert.equal(getRealmIndexAtZ(-230), 4);

  const blend = getRealmBlendAtZ(96);
  assert.equal(blend.a.id, 'mortal');
  assert.equal(blend.b.id, 'spiritual');
  assert.ok(blend.t > 0 && blend.t < 1);
});

test('spirit updrafts exist across realms beyond mortal valley', () => {
  assert.ok(SPIRIT_UPDRAFTS.length >= 5);
  assert.ok(SPIRIT_UPDRAFTS.every((u) => u.liftAccel > 15 && u.radius > 3));
});
