import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANCIENT_CLUES,
  APEX_ALTAR_Z,
  CONTINENTAL_ROUTES,
  CONTINENT_HALF_WIDTH,
  CULTIVATION_STAGES,
  EXPLORATION_SITES,
  LOST_CIVILIZATION_CANON,
  RELIC_SECRETS,
  REALMS,
  SPIRIT_UPDRAFTS,
  buildSoulStreamWaypoints,
  findNearestAncientClue,
  findNearestUndiscoveredRelic,
  getRealmBlendAtZ,
  getRealmIndexAtZ,
  groundHeightAt,
  pathCenterXAtZ,
  resolveCultivationStage,
} from './worldData';

test('world defines all five Xianxia realms in descending Z order across ~1420m', () => {
  assert.equal(REALMS.length, 5);
  assert.deepEqual(
    REALMS.map((r) => r.id),
    ['mortal', 'spiritual', 'xuan', 'immortal', 'divine']
  );
  for (let i = 1; i < REALMS.length; i++) {
    assert.equal(REALMS[i].zStart, REALMS[i - 1].zEnd);
  }
  assert.ok(REALMS[0].zStart - REALMS[4].zEnd >= 1400);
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

  assert.equal(resolveCultivationStage(0, 0, 545, false).name, 'Qi Gathering');
  assert.equal(resolveCultivationStage(1, 2, 210, false).name, 'Foundation Establishment');
  assert.equal(resolveCultivationStage(2, 4, -80, false).name, 'Golden Core');
  assert.equal(resolveCultivationStage(3, 7, -320, false).name, 'Nascent Soul');
  assert.equal(resolveCultivationStage(3, 11, -460, false).name, 'Soul Formation');
  assert.equal(resolveCultivationStage(4, 12, -680, false).name, 'Dao Integration');
  assert.equal(resolveCultivationStage(4, 15, APEX_ALTAR_Z, true).name, 'Almighty Sovereign');
});

test('groundHeightAt climbs monotonically along the main pilgrimage path', () => {
  const spawnY = groundHeightAt(pathCenterXAtZ(545), 545);
  const spiritualY = groundHeightAt(pathCenterXAtZ(140), 140);
  const xuanY = groundHeightAt(pathCenterXAtZ(-140), -140);
  const immortalY = groundHeightAt(pathCenterXAtZ(-420), -420);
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
  assert.ok(pts.length > 100);
  assert.ok(pts[0].z >= 540);
  assert.ok(pts[pts.length - 1].z <= APEX_ALTAR_Z);
  for (let i = 0; i < pts.length; i++) {
    assert.ok(Number.isFinite(pts[i].x) && Number.isFinite(pts[i].y) && Number.isFinite(pts[i].z));
  }
});

test('realm index and smooth blending resolve cleanly across boundaries', () => {
  assert.equal(getRealmIndexAtZ(540), 0);
  assert.equal(getRealmIndexAtZ(160), 1);
  assert.equal(getRealmIndexAtZ(-140), 2);
  assert.equal(getRealmIndexAtZ(-420), 3);
  assert.equal(getRealmIndexAtZ(-740), 4);

  const blend = getRealmBlendAtZ(292);
  assert.equal(blend.a.id, 'mortal');
  assert.equal(blend.b.id, 'spiritual');
  assert.ok(blend.t > 0 && blend.t < 1);
});

test('spirit updrafts exist across realms beyond mortal valley', () => {
  assert.ok(SPIRIT_UPDRAFTS.length >= 10);
  assert.ok(SPIRIT_UPDRAFTS.every((u) => u.liftAccel > 15 && u.radius > 3));
});

test('soul stream meanders gracefully above terrain and findNearestUndiscoveredRelic skips discovered shrines', () => {
  const pts = buildSoulStreamWaypoints();
  const sample = pts[Math.floor(pts.length * 0.25)];
  const gY = groundHeightAt(sample.x, sample.z);
  assert.ok(sample.y >= gY + 3.5);

  const first = RELIC_SECRETS[0];
  const found = findNearestUndiscoveredRelic(first.x + 2, first.z - 2, []);
  assert.equal(found?.id, first.id);

  const skipped = findNearestUndiscoveredRelic(first.x + 2, first.z - 2, [first.id]);
  assert.notEqual(skipped?.id, first.id);
});

test('branching exploration sites span all five realms on walkable plateaus including Phase 2 Mortal Antiquity ruins', () => {
  assert.ok(EXPLORATION_SITES.length >= 10);
  const ids = new Set(EXPLORATION_SITES.map((s) => s.id));
  assert.ok(ids.has('mortal-buried-city'));
  assert.ok(ids.has('mortal-sealed-necropolis'));
  assert.ok(ids.has('mortal-ancient-aqueduct'));
  for (const site of EXPLORATION_SITES) {
    const h = groundHeightAt(site.x, site.z);
    assert.ok(Number.isFinite(h) && h >= 0);
  }
});

test('Phase 2 ancient clues sit on reachable ground and findNearestAncientClue skips discovered ones', () => {
  assert.ok(ANCIENT_CLUES.length >= 5);
  for (const clue of ANCIENT_CLUES) {
    const h = groundHeightAt(clue.x, clue.z);
    assert.ok(Number.isFinite(h) && h >= 0);
  }
  const first = ANCIENT_CLUES[0];
  const found = findNearestAncientClue(first.x + 1.5, first.z - 1.5, []);
  assert.equal(found?.id, first.id);

  const skipped = findNearestAncientClue(first.x + 1.5, first.z - 1.5, [first.id]);
  assert.notEqual(skipped?.id, first.id);
});

test('non-linear continent defines Jiuhuan Chao canon, 26 valid sites, 18 clues, and connected continental routes', () => {
  assert.equal(CONTINENT_HALF_WIDTH, 140);
  assert.equal(LOST_CIVILIZATION_CANON.pinyin, 'Jiuhuan Chao');
  assert.equal(LOST_CIVILIZATION_CANON.chinese, '九环朝');
  assert.equal(EXPLORATION_SITES.length, 26);
  assert.equal(ANCIENT_CLUES.length, 18);
  assert.ok(CONTINENTAL_ROUTES.length >= 19);

  const siteIds = new Set(EXPLORATION_SITES.map((s) => s.id));
  for (const id of [
    'mortal-east-terraces',
    'mortal-west-pass',
    'spiritual-east-beastwood',
    'spiritual-west-cave',
    'xuan-east-lantern-field',
    'immortal-west-archipelago',
  ]) {
    assert.ok(siteIds.has(id), `missing outer province ${id}`);
  }

  for (const site of EXPLORATION_SITES) {
    const dx = Math.abs(site.x - pathCenterXAtZ(site.z));
    assert.ok(dx <= CONTINENT_HALF_WIDTH, `site ${site.id} outside continent bounds: dx=${dx}`);
    const h = groundHeightAt(site.x, site.z);
    assert.ok(Number.isFinite(h) && h >= 0);
  }

  for (const route of CONTINENTAL_ROUTES) {
    assert.ok(siteIds.has(route.from), `route ${route.id} has unknown origin ${route.from}`);
    assert.ok(siteIds.has(route.to), `route ${route.id} has unknown destination ${route.to}`);
  }
});


