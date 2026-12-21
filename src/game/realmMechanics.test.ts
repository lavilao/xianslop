import assert from 'node:assert/strict';
import test from 'node:test';
import {
  REALM_MECHANICS,
  SPATIAL_FOLD_RINGS,
  THERMAL_PLUMES,
  TRIBULATION_SPIRES,
  evaluateThermalPlumeIntensity,
  evaluateTribulationSpirePhase,
  getRealmMechanic,
} from './realmMechanics.ts';
import {
  createInitialSimulation,
  stepSimulation,
  type PlayerInputState,
} from './simulation.ts';
import { groundHeightAt, REALMS } from './worldData.ts';

function idleInput(overrides: Partial<PlayerInputState> = {}): PlayerInputState {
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
    ...overrides,
  };
}

test('defines distinct realm mechanics for all 9 Xianxia macro-realms', () => {
  assert.equal(REALM_MECHANICS.length, REALMS.length);
  for (let i = 0; i < REALMS.length; i++) {
    const m = getRealmMechanic(i);
    assert.equal(m.index, i);
    assert.equal(m.id, REALMS[i].id);
    assert.ok(m.mechanicTitle.length > 0);
    assert.ok(m.mechanicCue.length > 0);
  }
  assert.equal(getRealmMechanic(8).freeFlight, true);
  assert.equal(getRealmMechanic(8).glideQiScale, 0);
});

test('thermal plumes erupt cyclically between simmering and roaring states', () => {
  const pl = THERMAL_PLUMES[0];
  let minVal = 1;
  let maxVal = 0;
  for (let i = 0; i < 40; i++) {
    const v = evaluateThermalPlumeIntensity((i / 40) * pl.period, pl);
    assert.ok(Number.isFinite(v) && v >= 0 && v <= 1);
    minVal = Math.min(minVal, v);
    maxVal = Math.max(maxVal, v);
  }
  assert.ok(minVal < 0.35 && maxVal > 0.85, `Expected clear eruption swing, got ${minVal}..${maxVal}`);
});

test('tribulation spires cycle through charging, ready, striking, and calm phases', () => {
  const sp = TRIBULATION_SPIRES[0];
  const seen = new Set<string>();
  for (let i = 0; i < 60; i++) {
    seen.add(evaluateTribulationSpirePhase((i / 60) * sp.period, sp).phase);
  }
  assert.deepEqual(
    ['charging', 'ready', 'striking', 'calm'].every((p) => seen.has(p)),
    true
  );
});

test('Spatial Fold Ring boosts forward velocity and restores Qi in Realm 5', () => {
  const fr = SPATIAL_FOLD_RINGS[0];
  const sim = createInitialSimulation('playing', 5, fr.z, fr.x);
  sim.y = groundHeightAt(fr.x, fr.z) + fr.yOffset - 0.8;
  sim.grounded = false;
  sim.qi = 20;
  const events = stepSimulation(sim, idleInput({ forward: true }), 0.016);
  assert.ok(events.some((e) => e.type === 'spatialFold'), 'Expected spatialFold event');
  assert.equal(sim.qi, sim.maxQi);
  assert.ok(sim.vz < -15, `Expected strong forward surge, got vz=${sim.vz}`);
});

test('Harmonic Lotus Free Flight ascends with zero Qi drain in Realm 8', () => {
  const sim = createInitialSimulation('playing', 8, -1760, 0);
  const startY = sim.y;
  const startQi = sim.qi;
  for (let i = 0; i < 30; i++) {
    stepSimulation(sim, idleInput({ jumpHeld: true }), 0.016);
  }
  assert.ok(sim.y > startY + 2.0, `Expected effortless ascent, startY=${startY}, y=${sim.y}`);
  assert.ok(sim.qi >= startQi, 'Expected zero Qi loss during Origin Sanctum free flight');
});
