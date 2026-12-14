import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialSimulation,
  stepSimulation,
  type PlayerInputState,
} from './simulation';
import { APEX_ALTAR_Z, RELIC_SECRETS, groundHeightAt } from './worldData';

function idleInput(): PlayerInputState {
  return {
    forward: false,
    backward: false,
    left: false,
    right: false,
    jumpHeld: false,
    jumpJustPressed: false,
    dashJustPressed: false,
    pulseJustPressed: false,
    cameraYaw: 0,
  };
}

test('simulation starts cleanly at Mortal Village facing open path (-Z) and survives idle frames', () => {
  const sim = createInitialSimulation('playing');
  const startZ = sim.z;
  for (let i = 0; i < 60; i++) {
    stepSimulation(sim, idleInput(), 0.016);
  }
  assert.equal(sim.grounded, true);
  assert.equal(sim.realmIndex, 0);
  assert.equal(sim.z, startZ);
});

test('holding forward moves pilgrim northward (-Z) along the open avenue', () => {
  const sim = createInitialSimulation('playing');
  const input = idleInput();
  input.forward = true;
  const startZ = sim.z;
  for (let i = 0; i < 40; i++) {
    stepSimulation(sim, input, 0.016);
  }
  assert.ok(sim.z < startZ - 4);
  assert.ok(sim.strideDistance > 4);
});

test('jumping and holding space activates Qi Glide and consumes Qi slowly', () => {
  const sim = createInitialSimulation('playing');
  const jumpStart = idleInput();
  jumpStart.jumpJustPressed = true;
  jumpStart.jumpHeld = true;
  const events = stepSimulation(sim, jumpStart, 0.016);
  assert.ok(events.some((e) => e.type === 'jump'));
  assert.equal(sim.grounded, false);

  const glideInput = idleInput();
  glideInput.jumpHeld = true;
  for (let i = 0; i < 45; i++) {
    stepSimulation(sim, glideInput, 0.016);
  }
  assert.equal(sim.gliding, true);
  assert.ok(sim.qi < sim.maxQi);
});

test('discovering a relic increases maxQi, lengthens scarf, and triggers relic toast', () => {
  const sim = createInitialSimulation('playing');
  const firstRelic = RELIC_SECRETS[0];
  sim.x = firstRelic.x;
  sim.z = firstRelic.z;
  sim.y = groundHeightAt(sim.x, sim.z);

  const events = stepSimulation(sim, idleInput(), 0.016);
  assert.ok(events.some((e) => e.type === 'relic' && e.relicId === firstRelic.id));
  assert.equal(sim.discoveredRelicIds.length, 1);
  assert.equal(sim.scarfSegments, 6);
  assert.ok(sim.maxQi > 100);
  assert.ok(sim.activeRelicToast !== null);
});

test('crossing realm boundary updates realmIndex and triggers breakthrough event', () => {
  const sim = createInitialSimulation('playing');
  assert.equal(sim.cultivationStageName, 'Qi Gathering');
  sim.z = 93;
  sim.x = 0;
  sim.y = groundHeightAt(0, 93);
  const events = stepSimulation(sim, idleInput(), 0.016);
  assert.equal(sim.realmIndex, 1);
  assert.equal(sim.cultivationStageName, 'Foundation Establishment');
  assert.ok(sim.maxQi >= 120);
  assert.ok(events.some((e) => e.type === 'realm' && e.realmIndex === 1));
  assert.ok(events.some((e) => e.type === 'breakthrough' && e.cultivationStageIndex === 1));
  assert.ok(sim.activeRealmBanner?.name === 'Spiritual Mountain');
});

test('starting directly in Shattered Immortal Cosmos initializes Nascent Soul stage', () => {
  const sim = createInitialSimulation('playing', 3);
  assert.equal(sim.realmIndex, 3);
  assert.equal(sim.cultivationStageName, 'Nascent Soul');
  assert.ok(sim.maxQi >= 175);
});

test('reaching the Divine Apex Altar triggers victory and transitions to gameover phase', () => {
  const sim = createInitialSimulation('playing');
  sim.x = 0;
  sim.z = APEX_ALTAR_Z;
  sim.y = groundHeightAt(0, APEX_ALTAR_Z);
  sim.grounded = true;
  const events = stepSimulation(sim, idleInput(), 0.016);
  assert.equal(sim.ascendedDivine, true);
  assert.equal(sim.cultivationStageName, 'Almighty Sovereign');
  assert.equal(sim.phase, 'gameover');
  assert.ok(events.some((e) => e.type === 'victory'));
});
