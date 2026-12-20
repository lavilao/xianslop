import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialSimulation,
  stepSimulation,
  type PlayerInputState,
} from './simulation';
import { MYTHIC_SIGHTINGS } from './mythicEcology';
import { ANCIENT_CLUES, APEX_ALTAR_Z, RELIC_SECRETS, groundHeightAt } from './worldData';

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

test('crossing realm boundary updates realmIndex without emitting intrusive realm banner', () => {
  const sim = createInitialSimulation('playing');
  assert.equal(sim.cultivationStageName, 'Qi Gathering');
  sim.z = 275;
  sim.x = 0;
  sim.y = groundHeightAt(0, 275);
  const events = stepSimulation(sim, idleInput(), 0.016);
  assert.equal(sim.realmIndex, 1);
  assert.equal(sim.cultivationStageName, 'Foundation Establishment');
  assert.ok(sim.maxQi >= 120);
  assert.ok(events.some((e) => e.type === 'realm' && e.realmIndex === 1));
  assert.ok(events.some((e) => e.type === 'breakthrough' && e.cultivationStageIndex === 1));
  assert.equal(sim.activeRealmBanner, null);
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

test('Cloud-Step mid-air leap is locked in Qi Gathering and unlocks at Foundation Establishment', () => {
  // Stage 0: Qi Gathering -> mid-air jump should NOT emit cloudStep
  const stage0 = createInitialSimulation('playing', 0);
  stage0.grounded = false;
  stage0.coyoteTimer = 0;
  stage0.y += 4;
  stage0.vy = -1;
  const midAirInput = idleInput();
  midAirInput.jumpJustPressed = true;
  midAirInput.jumpHeld = true;
  const events0 = stepSimulation(stage0, midAirInput, 0.016);
  assert.equal(events0.some((e) => e.type === 'cloudStep'), false);

  // Stage 1: Foundation Establishment -> mid-air jump emits cloudStep once and consumes Qi
  const stage1 = createInitialSimulation('playing', 1);
  stage1.grounded = false;
  stage1.coyoteTimer = 0;
  stage1.y += 4;
  stage1.vy = -1;
  const qiBefore = stage1.qi;
  const events1 = stepSimulation(stage1, midAirInput, 0.016);
  assert.ok(events1.some((e) => e.type === 'cloudStep'));
  assert.equal(stage1.cloudStepAvailable, false);
  assert.ok(stage1.vy > 8);
  assert.ok(stage1.qi < qiBefore);

  // Second consecutive mid-air press before landing is blocked
  const events2 = stepSimulation(stage1, midAirInput, 0.016);
  assert.equal(events2.some((e) => e.type === 'cloudStep'), false);
});

test('Spirit Pulse near Mortal Antiquity clue records field observation without inflating relic count', () => {
  const sim = createInitialSimulation('playing', 0);
  const tombClue = ANCIENT_CLUES.find((c) => c.id === 'clue-sealed-tomb-gate')!;
  sim.x = tombClue.x + 6;
  sim.z = tombClue.z;
  sim.y = groundHeightAt(sim.x, sim.z);

  const pulseInput = idleInput();
  pulseInput.pulseJustPressed = true;
  const events = stepSimulation(sim, pulseInput, 0.016);

  assert.ok(events.some((e) => e.type === 'clue' && e.clueId === tombClue.id));
  assert.deepEqual(sim.discoveredClueIds, [tombClue.id]);
  assert.equal(sim.discoveredRelicIds.length, 0);
  assert.equal(sim.activeRelicToast?.id, tombClue.id);
});

test('Spirit Pulse near Qilin or distant mythic creature records Bestiary Sighting cleanly', () => {
  const sim = createInitialSimulation('playing', 1);
  const qilinSighting = MYTHIC_SIGHTINGS.find((s) => s.id === 'sighting-qilin-hermitage')!;
  sim.x = qilinSighting.x - 14;
  sim.z = qilinSighting.z;
  sim.y = groundHeightAt(sim.x, sim.z);

  const pulseInput = idleInput();
  pulseInput.pulseJustPressed = true;
  const events = stepSimulation(sim, pulseInput, 0.016);

  assert.ok(events.some((e) => e.type === 'sighting' && e.sightingId === qilinSighting.id));
  assert.ok(sim.discoveredSightingIds.includes(qilinSighting.id));
  assert.equal(sim.discoveredRelicIds.length, 0);
});

