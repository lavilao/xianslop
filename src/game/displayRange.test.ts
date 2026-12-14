import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDynamicRangeProfile,
  nextDisplayMode,
  resolveDynamicRange,
} from './displayRange';

test('auto display mode resolves to sdr on standard displays and hdr on high-dynamic-range displays', () => {
  assert.equal(resolveDynamicRange('auto', false), 'sdr');
  assert.equal(resolveDynamicRange('auto', true), 'hdr');
  assert.equal(resolveDynamicRange('sdr', true), 'sdr');
  assert.equal(resolveDynamicRange('hdr', false), 'hdr');
});

test('sdr profile lowers exposure, bloom, envIntensity, and shader brightness compared to hdr', () => {
  const sdr = getDynamicRangeProfile('sdr');
  const hdr = getDynamicRangeProfile('hdr');

  assert.ok(sdr.toneMappingExposure < hdr.toneMappingExposure);
  assert.ok(sdr.envIntensity < hdr.envIntensity);
  assert.ok(sdr.sunMultiplier < hdr.sunMultiplier);
  assert.ok(sdr.bloomStrength < hdr.bloomStrength);
  assert.ok(sdr.shaderBrightness < hdr.shaderBrightness);
});

test('nextDisplayMode cycles auto -> sdr -> hdr -> auto', () => {
  assert.equal(nextDisplayMode('auto'), 'sdr');
  assert.equal(nextDisplayMode('sdr'), 'hdr');
  assert.equal(nextDisplayMode('hdr'), 'auto');
});
