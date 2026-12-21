import test from 'node:test';
import assert from 'node:assert/strict';
import { DAY_CYCLE_SECONDS, evaluateAtmosphere } from './atmosphere';

test('evaluateAtmosphere produces valid regional weather, wind bounds, and fog modulation across all five realms', () => {
  for (let realm = 0; realm < 5; realm++) {
    const weathers = new Set<string>();
    for (let t = 0; t <= 80; t += 10) {
      const a = evaluateAtmosphere(t, realm);
      weathers.add(a.weather);
      assert.ok(a.weatherIntensity >= 0 && a.weatherIntensity <= 1);
      assert.ok(a.windStrength >= 0 && a.windStrength <= 1);
      assert.ok(a.fogMultiplier >= 0.85 && a.fogMultiplier <= 1.35);
      assert.ok(a.rainGain >= 0 && a.rainGain <= 1);
    }
    assert.ok(weathers.size >= 1);
  }
});

test('Spiritual Mountain includes gentle spirit rain with non-zero rain ambience gain', () => {
  let sawRain = false;
  for (let t = 0; t < 75; t += 2) {
    const a = evaluateAtmosphere(t, 1);
    if (a.weather === 'spirit_rain' && a.rainGain > 0.3) sawRain = true;
  }
  assert.ok(sawRain);
});

test('day-night cycle transitions cleanly from bright noon to deep moonlit night', () => {
  const noon = evaluateAtmosphere(0, 0, 0.25);
  const night = evaluateAtmosphere(DAY_CYCLE_SECONDS * 0.5, 0, 0.25);
  assert.ok(noon.daylight > 0.9);
  assert.ok(noon.nightFactor < 0.05);
  assert.ok(night.nightFactor > 0.9);
  assert.ok(night.daylight < 0.05);
});
