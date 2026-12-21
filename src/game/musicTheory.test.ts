import assert from 'node:assert/strict';
import test from 'node:test';
import {
  REALM_MUSIC_PROFILES,
  computeDynamicMix,
  pickGuzhengArpeggio,
  pickXiaoPhrase,
  resolveFootstepSurface,
} from './musicTheory';

test('all nine realms define distinct pentatonic musical profiles with valid frequencies', () => {
  assert.equal(REALM_MUSIC_PROFILES.length, 9);
  for (let i = 0; i < REALM_MUSIC_PROFILES.length; i++) {
    const p = REALM_MUSIC_PROFILES[i];
    assert.equal(p.index, i);
    assert.ok(p.rootHz > 100 && p.rootHz < 300);
    assert.ok(p.scale.length >= 10);
    assert.ok(p.phraseIntervalMax > p.phraseIntervalMin);
    for (let k = 1; k < p.scale.length; k++) {
      assert.ok(p.scale[k] > p.scale[k - 1]);
    }
  }
});

test('pickGuzhengArpeggio and pickXiaoPhrase generate deterministic valid pentatonic motifs', () => {
  const g1 = pickGuzhengArpeggio(0, 4.2, 0.3);
  const g2 = pickGuzhengArpeggio(0, 4.2, 0.3);
  assert.deepEqual(g1, g2);
  assert.ok(g1.length >= 3 && g1.length <= 6);
  for (const n of g1) {
    assert.ok(REALM_MUSIC_PROFILES[0].scale.includes(n.freq));
    assert.ok(n.durationSec > 0 && n.velocity > 0);
  }

  const xiao = pickXiaoPhrase(2, 7.1);
  assert.ok(xiao.length >= 2 && xiao.length <= 4);
  for (const n of xiao) {
    assert.ok(REALM_MUSIC_PROFILES[2].scale.includes(n.freq));
    assert.ok(n.durationSec >= 1.5);
  }
});

test('resolveFootstepSurface classifies water, stone, jade, earth, and cosmic void accurately', () => {
  assert.equal(resolveFootstepSurface(0, 28, 468), 'water');
  assert.equal(resolveFootstepSurface(0, -30, 496), 'stone');
  assert.equal(resolveFootstepSurface(0, 0, 540), 'earth');
  assert.equal(resolveFootstepSurface(1, 0, 150), 'jade');
  assert.equal(resolveFootstepSurface(1, 94, 162), 'earth');
  assert.equal(resolveFootstepSurface(3, 0, -400), 'void');
  assert.equal(resolveFootstepSurface(4, 0, -700), 'jade');
});

test('computeDynamicMix swells wind and musical energy when gliding or inside an updraft and softens when paused', () => {
  const idle = computeDynamicMix(0, false, false, false, 0.3, 0.2);
  const soaring = computeDynamicMix(16, true, true, false, 0.6, 0.2);
  const paused = computeDynamicMix(10, true, false, true, 0.5, 0.5);

  assert.ok(soaring.musicEnergy > idle.musicEnergy);
  assert.ok(soaring.windHighGain > idle.windHighGain);
  assert.ok(soaring.windFilterHz > idle.windFilterHz);
  assert.ok(paused.padGain < idle.padGain);
  assert.equal(paused.windHighGain, 0);
});
