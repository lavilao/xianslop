// Pure procedural Xianxia music theory & adaptive mix module (decoupled from Web Audio API for unit testing)

export type FootstepSurface = 'earth' | 'stone' | 'water' | 'jade' | 'void';

export interface RealmMusicProfile {
  index: number;
  name: string;
  rootHz: number;
  /** Frequencies spanning ~2.5 octaves in pentatonic tuning */
  scale: number[];
  /** Phrase pause interval range in seconds (sparse, Journey-like breathing room) */
  phraseIntervalMin: number;
  phraseIntervalMax: number;
  /** Relative instrument weights (0..1) */
  weights: {
    guzheng: number;
    xiao: number;
    bell: number;
    pad: number;
  };
}

export interface MelodyNote {
  freq: number;
  delaySec: number;
  durationSec: number;
  velocity: number;
  /** Optional glide target ratio for expressive Xiao/Erhu ornaments */
  slideFromRatio?: number;
}

export interface DynamicMix {
  padGain: number;
  windLowGain: number;
  windHighGain: number;
  windFilterHz: number;
  rainGain: number;
  musicEnergy: number;
}

export const REALM_MUSIC_PROFILES: RealmMusicProfile[] = [
  // 0 Mortal Valley — warm D major pentatonic, pastoral guzheng & soft bamboo flute
  {
    index: 0,
    name: 'Mortal Valley',
    rootHz: 146.83,
    scale: [220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0],
    phraseIntervalMin: 5.8,
    phraseIntervalMax: 9.8,
    weights: { guzheng: 0.95, xiao: 0.85, bell: 0.35, pad: 0.65 },
  },
  // 1 Spiritual Mountain — misty airy G major pentatonic, soaring Xiao & jade chimes
  {
    index: 1,
    name: 'Spiritual Mountain',
    rootHz: 196.0,
    scale: [246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0, 987.77],
    phraseIntervalMin: 5.2,
    phraseIntervalMax: 8.8,
    weights: { guzheng: 0.85, xiao: 1.0, bell: 0.55, pad: 0.72 },
  },
  // 2 Xuan Abyss & Underworld — deep solemn C# minor pentatonic, sparse bronze bells & mournful flute
  {
    index: 2,
    name: 'Xuan Abyss',
    rootHz: 138.59,
    scale: [164.81, 207.65, 246.94, 277.18, 329.63, 369.99, 415.3, 493.88, 554.37, 659.25, 739.99],
    phraseIntervalMin: 7.4,
    phraseIntervalMax: 12.2,
    weights: { guzheng: 0.5, xiao: 0.9, bell: 0.95, pad: 0.92 },
  },
  // 3 Shattered Immortal Cosmos — radiant A major pentatonic, sparkling high harmonics
  {
    index: 3,
    name: 'Shattered Immortal Cosmos',
    rootHz: 220.0,
    scale: [277.18, 329.63, 369.99, 440.0, 493.88, 554.37, 659.25, 739.99, 880.0, 987.77, 1108.73],
    phraseIntervalMin: 6.0,
    phraseIntervalMax: 10.2,
    weights: { guzheng: 0.9, xiao: 0.8, bell: 0.88, pad: 0.95 },
  },
  // 4 Divine Apex — transcendent E major pentatonic, grand celestial pad & resonant bianzhong
  {
    index: 4,
    name: 'Divine Apex',
    rootHz: 164.81,
    scale: [246.94, 277.18, 329.63, 369.99, 415.3, 493.88, 554.37, 659.25, 739.99, 830.61, 987.77],
    phraseIntervalMin: 5.5,
    phraseIntervalMax: 9.0,
    weights: { guzheng: 0.82, xiao: 0.92, bell: 1.0, pad: 1.0 },
  },
  // 5 Void-Refining Star Sea — glassy ethereal B minor pentatonic, bell shimmer & airy zither
  {
    index: 5,
    name: 'Void-Refining Star Sea',
    rootHz: 185.0,
    scale: [246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77],
    phraseIntervalMin: 5.8,
    phraseIntervalMax: 9.6,
    weights: { guzheng: 0.92, xiao: 0.84, bell: 0.96, pad: 0.94 },
  },
  // 6 Body-Integration Ember Wastes — warm dramatic F# minor pentatonic, resonant bronze & low flute
  {
    index: 6,
    name: 'Body-Integration Ember Wastes',
    rootHz: 185.0,
    scale: [185.0, 220.0, 246.94, 277.18, 329.63, 369.99, 440.0, 493.88, 554.37, 659.25, 739.99],
    phraseIntervalMin: 5.0,
    phraseIntervalMax: 8.4,
    weights: { guzheng: 0.88, xiao: 0.78, bell: 0.94, pad: 0.88 },
  },
  // 7 Nine-Calamity Tribulation Peaks — electric solemn D minor pentatonic, deep bells & sharp arpeggios
  {
    index: 7,
    name: 'Nine-Calamity Tribulation Peaks',
    rootHz: 146.83,
    scale: [174.61, 220.0, 261.63, 293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 783.99],
    phraseIntervalMin: 4.8,
    phraseIntervalMax: 8.2,
    weights: { guzheng: 0.94, xiao: 0.86, bell: 1.0, pad: 0.96 },
  },
  // 8 Grand Dao Origin Sanctum — luminous timeless C major pentatonic, soaring Xiao & temple harmonic choir
  {
    index: 8,
    name: 'Grand Dao Origin Sanctum',
    rootHz: 130.81,
    scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5],
    phraseIntervalMin: 6.2,
    phraseIntervalMax: 10.4,
    weights: { guzheng: 0.9, xiao: 1.0, bell: 1.0, pad: 1.0 },
  },
];

function fracNoise(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates an expressive Guzheng plucked-zither pentatonic arpeggio motif.
 */
export function pickGuzhengArpeggio(
  realmIndex: number,
  seed: number,
  energy: number
): MelodyNote[] {
  const profile = REALM_MUSIC_PROFILES[Math.max(0, Math.min(REALM_MUSIC_PROFILES.length - 1, realmIndex))];
  const scale = profile.scale;
  const count = Math.max(3, Math.min(6, Math.round(3 + fracNoise(seed + 1.3) * 2 + energy * 1.4)));
  const ascending = fracNoise(seed + 4.7) > 0.35;
  const startIdx = Math.floor(fracNoise(seed + 2.1) * (scale.length - count));

  const notes: MelodyNote[] = [];
  let t = 0;
  for (let i = 0; i < count; i++) {
    const offset = ascending ? i : count - 1 - i;
    const idx = Math.max(0, Math.min(scale.length - 1, startIdx + offset));
    const stepGap = 0.24 + fracNoise(seed + i * 3.9) * 0.22 - energy * 0.05;
    notes.push({
      freq: scale[idx],
      delaySec: t,
      durationSec: 1.9 + fracNoise(seed + i * 7.2) * 1.1,
      velocity: (0.48 + fracNoise(seed + i * 5.1) * 0.35) * profile.weights.guzheng,
    });
    t += Math.max(0.16, stepGap);
  }
  return notes;
}

/**
 * Generates a slow, lyrical Xiao/Dizi bamboo flute phrase with natural breathing rests.
 */
export function pickXiaoPhrase(realmIndex: number, seed: number): MelodyNote[] {
  const profile = REALM_MUSIC_PROFILES[Math.max(0, Math.min(REALM_MUSIC_PROFILES.length - 1, realmIndex))];
  const scale = profile.scale;
  const count = 2 + Math.floor(fracNoise(seed + 9.4) * 3); // 2..4 notes
  let idx = 3 + Math.floor(fracNoise(seed + 3.2) * Math.max(1, scale.length - 6));

  const notes: MelodyNote[] = [];
  let t = 0;
  for (let i = 0; i < count; i++) {
    const step = fracNoise(seed + i * 11.7) < 0.5 ? 1 : -1;
    const jump = fracNoise(seed + i * 15.1) > 0.72 ? 2 : 1;
    idx = Math.max(2, Math.min(scale.length - 2, idx + (i === 0 ? 0 : step * jump)));
    const dur = 1.65 + fracNoise(seed + i * 6.3) * 1.45;
    const grace = i === 0 || fracNoise(seed + i * 8.8) > 0.65;
    notes.push({
      freq: scale[idx],
      delaySec: t,
      durationSec: dur,
      velocity: (0.42 + fracNoise(seed + i * 4.4) * 0.28) * profile.weights.xiao,
      slideFromRatio: grace ? (step > 0 ? 0.94 : 1.045) : undefined,
    });
    t += dur * (0.82 + fracNoise(seed + i * 2.9) * 0.24);
  }
  return notes;
}

/**
 * Classifies ground material for terrain-matched Xianxia footstep foley.
 */
export function resolveFootstepSurface(
  realmIndex: number,
  x: number,
  z: number
): FootstepSurface {
  // Shallow river crossing near Mortal Reed-Crossing Ferry
  if (realmIndex === 0 && z > 452 && z < 484 && x > 18 && x < 42) return 'water';
  // Stepped terraces / market town / buried ruins flagstones in Mortal Valley
  if (
    realmIndex === 0 &&
    ((z > 488 && z < 508 && x < -18) ||
      (z > 418 && z < 446 && x < -26) ||
      (z > 328 && z < 344 && x < -42) ||
      (z > 394 && z < 418 && x > 82))
  ) {
    return 'stone';
  }
  if (realmIndex === 0) return 'earth';
  if (realmIndex === 1) {
    return Math.abs(x) < 16 || (x < -24 && z > 100 && z < 210) ? 'jade' : 'earth';
  }
  if (realmIndex === 2) {
    if (z > -160 && z < -130 && x > 10) return 'water';
    return 'stone';
  }
  if (realmIndex === 3 || realmIndex === 5) return 'void';
  if (realmIndex === 6 || realmIndex === 7) return 'stone';
  return 'jade';
}

/**
 * Computes smooth adaptive mix gains driven by locomotion, gliding, updrafts, and pause state.
 */
export function computeDynamicMix(
  speed: number,
  gliding: boolean,
  inUpdraft: boolean,
  paused: boolean,
  envWind: number,
  rainIntensity: number
): DynamicMix {
  const clampedSpeed = Math.max(0, Math.min(22, speed));
  const motionNorm = clampedSpeed / 22;
  const energy = paused ? 0 : Math.min(1, motionNorm * 0.65 + (gliding ? 0.35 : 0) + (inUpdraft ? 0.25 : 0));

  return {
    padGain: paused ? 0.025 : 0.075 + energy * 0.055,
    windLowGain: paused ? 0.018 : 0.07 + envWind * 0.065 + motionNorm * 0.08 + (gliding ? 0.06 : 0),
    windHighGain: paused ? 0 : (gliding ? 0.095 : motionNorm * 0.04) + (inUpdraft ? 0.06 : 0),
    windFilterHz: 240 + clampedSpeed * 24 + envWind * 180 + (gliding ? 280 : 0) + (inUpdraft ? 220 : 0),
    rainGain: paused ? 0.015 : Math.max(0, Math.min(0.2, rainIntensity * 0.16)),
    musicEnergy: energy,
  };
}
