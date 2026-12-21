import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_EVENTS, evaluateWorldEvent } from './worldEvents';

test('autonomous world events cycle cleanly through approach, peak, aftermath, and dormant without player input', () => {
  for (const def of WORLD_EVENTS) {
    const phases = new Set<string>();
    for (let t = 0; t <= def.cycleSeconds; t += def.cycleSeconds / 24) {
      const state = evaluateWorldEvent(def, t, def.anchorX, def.anchorZ);
      phases.add(state.phase);
      assert.ok(state.intensity >= 0 && state.intensity <= 1);
      assert.ok(state.aftermathIntensity >= 0 && state.aftermathIntensity <= 1);
      assert.equal(state.detailTier, 'full');
    }
    assert.ok(phases.has('approach'), `${def.id} should visit approach`);
    assert.ok(phases.has('peak'), `${def.id} should visit peak`);
    assert.ok(phases.has('aftermath'), `${def.id} should visit aftermath`);
    assert.ok(phases.has('dormant'), `${def.id} should visit dormant`);
  }
});

test('world events throttle simulation tier accurately by distance', () => {
  const def = WORLD_EVENTS[0];
  assert.equal(evaluateWorldEvent(def, 0, def.anchorX, def.anchorZ).detailTier, 'full');
  assert.equal(evaluateWorldEvent(def, 0, def.anchorX + 260, def.anchorZ).detailTier, 'distant');
  assert.equal(evaluateWorldEvent(def, 0, def.anchorX + 520, def.anchorZ).detailTier, 'dormant');
});
