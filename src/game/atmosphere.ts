export type WeatherKind =
  | 'clear'
  | 'mist'
  | 'petal_drift'
  | 'spirit_rain'
  | 'ember_drift'
  | 'star_dust'
  | 'void_aurora'
  | 'thunder_arc'
  | 'lotus_drift';

export const DAY_CYCLE_SECONDS = 180;

export interface AtmosphereState {
  weather: WeatherKind;
  weatherIntensity: number; // 0..1
  timeOfDayPhase: number; // 0..1 (0=dawn, 0.25=noon, 0.5=dusk, 0.75=midnight)
  sunWarmthShift: number; // 0..1
  sunAngle: number; // radians along solar arc
  daylight: number; // 0 (deep night) .. 1 (bright noon)
  nightFactor: number; // 0 (day) .. 1 (midnight)
  twilightFactor: number; // 0..1 peak at dawn & dusk
  fogMultiplier: number; // 0.85..1.35
  windX: number;
  windZ: number;
  windStrength: number; // 0..1
  rainGain: number; // 0..1
}

export function evaluateAtmosphere(
  elapsed: number,
  realmIndex: number,
  timeOfDayOffset = 0.22
): AtmosphereState {
  // Full 3-minute living Day -> Golden Dusk -> Moonlit Night -> Dawn cycle
  const timeOfDayPhase = (((elapsed / DAY_CYCLE_SECONDS) + timeOfDayOffset) % 1 + 1) % 1;
  const sunAngle = timeOfDayPhase * Math.PI * 2;
  const sunSin = Math.sin(sunAngle); // 0=dawn, +1=noon, 0=dusk, -1=midnight
  const daylight = Math.max(0, Math.min(1, (sunSin + 0.12) / 0.85));
  const nightFactor = Math.max(0, Math.min(1, (-sunSin + 0.08) / 0.62));
  const twilightFactor = Math.exp(-Math.pow(sunSin * 3.1, 2));
  const sunWarmthShift = Math.max(0, Math.min(1, twilightFactor * 0.92 + daylight * 0.08));

  // Rolling ~75s weather cadence per macro-region
  const wCycle = (elapsed / 75 + realmIndex * 0.23) % 1;
  let weather: WeatherKind = 'clear';
  let weatherIntensity = 0;
  let fogMultiplier = 1.0;
  let rainGain = 0;

  if (realmIndex === 0) {
    if (wCycle < 0.45) {
      weather = 'petal_drift';
      weatherIntensity = 0.55 + Math.sin(wCycle * Math.PI * 2) * 0.25;
      fogMultiplier = 1.02;
    } else if (wCycle < 0.72) {
      weather = 'mist';
      weatherIntensity = 0.65;
      fogMultiplier = 1.2;
    } else {
      weather = 'clear';
      weatherIntensity = 0.2;
      fogMultiplier = 0.96;
    }
  } else if (realmIndex === 1) {
    if (wCycle < 0.42) {
      weather = 'spirit_rain';
      weatherIntensity = 0.72;
      fogMultiplier = 1.24;
      rainGain = 0.65;
    } else if (wCycle < 0.78) {
      weather = 'mist';
      weatherIntensity = 0.62;
      fogMultiplier = 1.18;
    } else {
      weather = 'clear';
      weatherIntensity = 0.28;
    }
  } else if (realmIndex === 2) {
    weather = wCycle < 0.65 ? 'ember_drift' : 'mist';
    weatherIntensity = 0.58;
    fogMultiplier = 1.12;
  } else if (realmIndex === 3) {
    weather = 'star_dust';
    weatherIntensity = 0.68;
    fogMultiplier = 0.92;
  } else if (realmIndex === 4) {
    weather = wCycle < 0.6 ? 'petal_drift' : 'star_dust';
    weatherIntensity = 0.5;
    fogMultiplier = 0.95;
  } else if (realmIndex === 5) {
    weather = 'void_aurora';
    weatherIntensity = 0.78;
    fogMultiplier = 0.9;
  } else if (realmIndex === 6) {
    weather = 'ember_drift';
    weatherIntensity = 0.9;
    fogMultiplier = 1.14;
  } else if (realmIndex === 7) {
    weather = wCycle < 0.7 ? 'thunder_arc' : 'spirit_rain';
    weatherIntensity = 0.85;
    fogMultiplier = 1.1;
    rainGain = weather === 'spirit_rain' ? 0.55 : 0.22;
  } else {
    weather = 'lotus_drift';
    weatherIntensity = 0.76;
    fogMultiplier = 0.88;
  }

  const windAngle = Math.sin(elapsed * 0.08) * 1.15 + 0.4;
  const windStrength = 0.28 + 0.45 * (0.5 + 0.5 * Math.sin(elapsed * 0.14 + realmIndex));
  return {
    weather,
    weatherIntensity: Math.max(0, Math.min(1, weatherIntensity)),
    timeOfDayPhase,
    sunWarmthShift,
    sunAngle,
    daylight,
    nightFactor,
    twilightFactor,
    fogMultiplier,
    windX: Math.cos(windAngle) * windStrength,
    windZ: Math.sin(windAngle) * windStrength,
    windStrength,
    rainGain,
  };
}
