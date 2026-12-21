import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSimulation } from './simulation';
import { parseSavedProgress, serializeProgress } from './persistence';

test('serializeProgress and parseSavedProgress round-trip discoveries and checkpoint cleanly', () => {
  const sim = createInitialSimulation('playing', 1, 210, 4.5);
  sim.elapsedSeconds = 142.4;
  sim.discoveredRelicIds = ['mortal-hearth', 'spiritual-slip', 'mortal-hearth'];
  sim.discoveredClueIds = ['clue-reused-village-stone'];
  sim.discoveredSightingIds = ['sighting-jinli-gate'];
  sim.highestRealmReached = 1;

  const saved = serializeProgress(sim, '2026-12-20T00:00:00.000Z');
  const raw = JSON.stringify(saved);
  const parsed = parseSavedProgress(raw);

  assert.ok(parsed);
  assert.equal(parsed.x, 4.5);
  assert.equal(parsed.z, 210);
  assert.equal(parsed.elapsedSeconds, 142);
  assert.equal(parsed.highestRealmReached, 1);
  assert.deepEqual(parsed.discoveredRelicIds, ['mortal-hearth', 'spiritual-slip']);
  assert.deepEqual(parsed.discoveredClueIds, ['clue-reused-village-stone']);
  assert.deepEqual(parsed.discoveredSightingIds, ['sighting-jinli-gate']);
});

test('parseSavedProgress safely rejects corrupted, out-of-bounds, or wrong-version payloads', () => {
  assert.equal(parseSavedProgress(null), null);
  assert.equal(parseSavedProgress('{bad json'), null);
  assert.equal(parseSavedProgress(JSON.stringify({ version: 2, x: 0, z: 100 })), null);
  assert.equal(parseSavedProgress(JSON.stringify({ version: 1, x: 0, z: 9999 })), null);
  assert.equal(parseSavedProgress(JSON.stringify({ version: 1, x: 500, z: 100 })), null);
});
