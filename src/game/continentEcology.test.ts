import assert from 'node:assert/strict';
import test from 'node:test';
import { createWildlifeAgents, stepWildlifeAgents } from './continentEcology';

test('createWildlifeAgents spawns 4 Spirit Deer and 2 Celestial Foxes with distinct habitats', () => {
  const agents = createWildlifeAgents(94, 162, 96, 406, -92, 92);
  assert.equal(agents.length, 6);
  const deer = agents.filter((a) => a.species === 'spirit_deer');
  const foxes = agents.filter((a) => a.species === 'celestial_fox');
  assert.equal(deer.length, 4);
  assert.equal(foxes.length, 2);
  for (const a of agents) {
    assert.ok(Number.isFinite(a.x) && Number.isFinite(a.z));
    assert.equal(a.detailTier, 'dormant');
  }
});

test('distant wildlife agents remain dormant and do not advance simulation state', () => {
  const agents = createWildlifeAgents(94, 162, 96, 406, -92, 92);
  const initialX = agents[0].x;
  const initialZ = agents[0].z;
  stepWildlifeAgents(agents, 0.05, 10, -500, -500, false);
  assert.equal(agents[0].detailTier, 'dormant');
  assert.equal(agents[0].x, initialX);
  assert.equal(agents[0].z, initialZ);
});

test('nearby quiet pilgrim triggers curious regard; dashing pilgrim triggers flee within habitat leash', () => {
  const agents = createWildlifeAgents(94, 162, 96, 406, -92, 92);
  const deer = agents[0];
  // Calmly stand ~9m away — deer should become curious and face the pilgrim
  stepWildlifeAgents(agents, 0.05, 1.0, deer.x + 9, deer.z, false);
  assert.equal(deer.detailTier, 'full');
  assert.equal(deer.mood, 'curious');

  // Dash within scare radius — deer should flee away from the pilgrim
  const beforeX = deer.x;
  for (let s = 0; s < 12; s++) {
    stepWildlifeAgents(agents, 0.05, 1.0 + s * 0.05, deer.x + 4, deer.z, true);
  }
  assert.equal(deer.mood, 'fleeing');
  assert.ok(deer.x < beforeX);

  // Confirm home-habitat soft leash holds even after repeated fleeing ticks
  for (let s = 0; s < 120; s++) {
    stepWildlifeAgents(agents, 0.08, 2.0 + s * 0.08, deer.x + 2, deer.z, true);
  }
  const distFromHome = Math.hypot(deer.x - deer.homeX, deer.z - deer.homeZ);
  assert.ok(distFromHome <= deer.homeRadius + 2.01);
});

test('overlapping same-species agents separate smoothly without NaN', () => {
  const agents = createWildlifeAgents(94, 162, 96, 406, -92, 92);
  agents[0].x = 94;
  agents[0].z = 162;
  agents[0].mood = 'grazing';
  agents[0].moodTimer = 10;
  agents[1].x = 94.5;
  agents[1].z = 162;
  agents[1].mood = 'grazing';
  agents[1].moodTimer = 10;

  for (let s = 0; s < 20; s++) {
    stepWildlifeAgents(agents, 0.05, 3 + s * 0.05, 120, 190, false);
  }
  const sep = Math.hypot(agents[0].x - agents[1].x, agents[0].z - agents[1].z);
  assert.ok(Number.isFinite(sep) && sep > 0.5);
});
