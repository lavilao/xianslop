/**
 * Pure, data-driven realm mechanics and interactive environmental phenomena
 * across all 9 canonical Xianxia macro-realms.
 */

export type RealmMechanicId =
  | 'mortal'
  | 'spiritual'
  | 'xuan'
  | 'immortal'
  | 'divine'
  | 'void_sea'
  | 'ember_wastes'
  | 'tribulation'
  | 'origin_sanctum';

export interface RealmMechanicProfile {
  index: number;
  id: RealmMechanicId;
  name: string;
  chinese: string;
  mechanicTitle: string;
  mechanicCue: string;
  gravityScale: number;
  glideQiScale: number;
  glideSpeedScale: number;
  dashSpeedScale: number;
  pulseRadiusScale: number;
  freeFlight: boolean;
  groundQiBonus: number;
}

export const REALM_MECHANICS: RealmMechanicProfile[] = [
  {
    index: 0,
    id: 'mortal',
    name: 'Mortal Valley',
    chinese: '凡尘落村',
    mechanicTitle: 'Hearth Warmth & Slope Surf',
    mechanicCue: 'Hold [Shift] downhill to surf stone paths and gather lantern qi.',
    gravityScale: 1.0,
    glideQiScale: 1.0,
    glideSpeedScale: 1.0,
    dashSpeedScale: 1.0,
    pulseRadiusScale: 1.0,
    freeFlight: false,
    groundQiBonus: 0,
  },
  {
    index: 1,
    id: 'spiritual',
    name: 'Spiritual Mountain',
    chinese: '灵山宗门',
    mechanicTitle: 'Bamboo Cloud-Step Gale',
    mechanicCue: 'Lightened mountain winds cut gliding qi and boost cloud-step speed.',
    gravityScale: 0.92,
    glideQiScale: 0.72,
    glideSpeedScale: 1.24,
    dashSpeedScale: 1.12,
    pulseRadiusScale: 1.15,
    freeFlight: false,
    groundQiBonus: 1,
  },
  {
    index: 2,
    id: 'xuan',
    name: 'Xuan Abyss & Underworld',
    chinese: '玄渊黄泉',
    mechanicTitle: 'Soul-Lantern Resonance',
    mechanicCue: 'Spirit Pulse [F] reaches far further across the Yellow Springs mist.',
    gravityScale: 0.95,
    glideQiScale: 0.85,
    glideSpeedScale: 1.14,
    dashSpeedScale: 1.08,
    pulseRadiusScale: 1.55,
    freeFlight: false,
    groundQiBonus: 2,
  },
  {
    index: 3,
    id: 'immortal',
    name: 'Shattered Immortal Cosmos',
    chinese: '太虚残仙',
    mechanicTitle: 'Astral Low-Gravity Drift',
    mechanicCue: 'Shattered celestial gravity lets each leap cross wide star-voids.',
    gravityScale: 0.56,
    glideQiScale: 0.5,
    glideSpeedScale: 1.38,
    dashSpeedScale: 1.2,
    pulseRadiusScale: 1.25,
    freeFlight: false,
    groundQiBonus: 3,
  },
  {
    index: 4,
    id: 'divine',
    name: 'Divine Apex',
    chinese: '九霄神庭',
    mechanicTitle: 'Sovereign Sky-Walk',
    mechanicCue: 'Heavenly pressure gives way to swift aerial strides toward the northern void.',
    gravityScale: 0.68,
    glideQiScale: 0.42,
    glideSpeedScale: 1.32,
    dashSpeedScale: 1.25,
    pulseRadiusScale: 1.3,
    freeFlight: false,
    groundQiBonus: 4,
  },
  {
    index: 5,
    id: 'void_sea',
    name: 'Void-Refining Star Sea',
    chinese: '炼虚星海',
    mechanicTitle: 'Spatial Fold Portals',
    mechanicCue: 'Pass through spinning star-rings to fold forward across the mirror sea.',
    gravityScale: 0.52,
    glideQiScale: 0.36,
    glideSpeedScale: 1.48,
    dashSpeedScale: 1.34,
    pulseRadiusScale: 1.35,
    freeFlight: false,
    groundQiBonus: 5,
  },
  {
    index: 6,
    id: 'ember_wastes',
    name: 'Body-Integration Ember Wastes',
    chinese: '合体焚原',
    mechanicTitle: 'Thermal Ash Plumes',
    mechanicCue: 'Ride erupting golden magma vents skyward between obsidian phoenix pagodas.',
    gravityScale: 0.78,
    glideQiScale: 0.55,
    glideSpeedScale: 1.35,
    dashSpeedScale: 1.28,
    pulseRadiusScale: 1.3,
    freeFlight: false,
    groundQiBonus: 3,
  },
  {
    index: 7,
    id: 'tribulation',
    name: 'Nine-Calamity Tribulation Peaks',
    chinese: '渡劫雷峰',
    mechanicTitle: 'Lightning-Rod Resonance',
    mechanicCue: 'Pulse [F] near charged thunder spires to absorb lightning and vault upward.',
    gravityScale: 0.64,
    glideQiScale: 0.44,
    glideSpeedScale: 1.44,
    dashSpeedScale: 1.38,
    pulseRadiusScale: 1.6,
    freeFlight: false,
    groundQiBonus: 6,
  },
  {
    index: 8,
    id: 'origin_sanctum',
    name: 'Grand Dao Origin Sanctum',
    chinese: '大道源庭',
    mechanicTitle: 'Harmonic Lotus Free Flight',
    mechanicCue: 'Hold [Space] for effortless endless flight above the blooming Jade Lotuses.',
    gravityScale: 0.34,
    glideQiScale: 0.0,
    glideSpeedScale: 1.68,
    dashSpeedScale: 1.45,
    pulseRadiusScale: 2.0,
    freeFlight: true,
    groundQiBonus: 18,
  },
];

export interface SpatialFoldRing {
  id: string;
  x: number;
  z: number;
  yOffset: number;
  radius: number;
  boostSpeed: number;
  liftVelocity: number;
}

export const SPATIAL_FOLD_RINGS: SpatialFoldRing[] = [
  { id: 'fold-1', x: 0, z: -905, yOffset: 6.45, radius: 7.0, boostSpeed: 28, liftVelocity: 8.2 },
  { id: 'fold-2', x: 8, z: -955, yOffset: 6.75, radius: 7.0, boostSpeed: 30, liftVelocity: 8.8 },
  { id: 'fold-3', x: -7, z: -1005, yOffset: 6.95, radius: 7.2, boostSpeed: 32, liftVelocity: 9.2 },
  { id: 'fold-4', x: 6, z: -1055, yOffset: 6.85, radius: 7.0, boostSpeed: 30, liftVelocity: 8.6 },
  { id: 'fold-5', x: -4, z: -1102, yOffset: 6.65, radius: 7.2, boostSpeed: 30, liftVelocity: 8.8 },
  { id: 'fold-side', x: -34, z: -985, yOffset: 6.75, radius: 7.4, boostSpeed: 34, liftVelocity: 10.5 },
];

export interface ThermalPlume {
  id: string;
  x: number;
  z: number;
  radius: number;
  maxHeight: number;
  period: number;
  phase: number;
  liftAccel: number;
}

export const THERMAL_PLUMES: ThermalPlume[] = [
  { id: 'plume-1', x: -3, z: -1178, radius: 6.2, maxHeight: 28, period: 7.2, phase: 0.0, liftAccel: 38 },
  { id: 'plume-2', x: 9, z: -1222, radius: 6.4, maxHeight: 30, period: 6.8, phase: 0.35, liftAccel: 40 },
  { id: 'plume-3', x: -10, z: -1266, radius: 6.5, maxHeight: 32, period: 7.6, phase: 0.65, liftAccel: 42 },
  { id: 'plume-4', x: 5, z: -1310, radius: 6.5, maxHeight: 30, period: 7.0, phase: 0.15, liftAccel: 40 },
  { id: 'plume-5', x: -6, z: -1356, radius: 6.8, maxHeight: 34, period: 6.5, phase: 0.5, liftAccel: 44 },
  { id: 'plume-6', x: 28, z: -1290, radius: 7.2, maxHeight: 32, period: 7.4, phase: 0.25, liftAccel: 42 },
  { id: 'plume-7', x: -28, z: -1245, radius: 7.2, maxHeight: 32, period: 7.8, phase: 0.8, liftAccel: 42 },
];

export interface TribulationSpire {
  id: string;
  x: number;
  z: number;
  radius: number;
  period: number;
  phase: number;
  boostLift: number;
  boostForward: number;
}

export const TRIBULATION_SPIRES: TribulationSpire[] = [
  { id: 'spire-1', x: -6, z: -1458, radius: 13.5, period: 8.5, phase: 0.0, boostLift: 17.5, boostForward: 24 },
  { id: 'spire-2', x: 10, z: -1506, radius: 13.5, period: 8.2, phase: 0.4, boostLift: 18.0, boostForward: 25 },
  { id: 'spire-3', x: -9, z: -1556, radius: 14.0, period: 9.0, phase: 0.72, boostLift: 19.0, boostForward: 26 },
  { id: 'spire-4', x: 7, z: -1606, radius: 13.5, period: 8.4, phase: 0.2, boostLift: 18.5, boostForward: 25 },
  { id: 'spire-5', x: -3, z: -1658, radius: 14.5, period: 8.0, phase: 0.55, boostLift: 20.0, boostForward: 26 },
  { id: 'spire-side', x: 30, z: -1540, radius: 15.0, period: 8.8, phase: 0.3, boostLift: 21.0, boostForward: 28 },
];

export function getRealmMechanic(realmIndex: number): RealmMechanicProfile {
  const clamped = Math.max(0, Math.min(REALM_MECHANICS.length - 1, realmIndex));
  return REALM_MECHANICS[clamped];
}

/**
 * Evaluates cyclical eruption intensity (0 = simmering, 1 = full roaring plume).
 */
export function evaluateThermalPlumeIntensity(elapsed: number, plume: ThermalPlume): number {
  const u = ((elapsed / plume.period) + plume.phase) % 1;
  if (u < 0.28) return 0.16 + 0.14 * Math.sin((u / 0.28) * Math.PI);
  if (u < 0.42) return 0.3 + ((u - 0.28) / 0.14) * 0.7;
  if (u < 0.78) return Math.min(1.0, 0.88 + 0.12 * Math.sin(((u - 0.42) / 0.36) * Math.PI));
  return Math.max(0.16, 1.0 - ((u - 0.78) / 0.22) * 0.84);
}

/**
 * Evaluates cyclical tribulation spire state:
 * charging -> ready (player can resonate [F] for super-leap!) -> striking -> cooldown.
 */
export function evaluateTribulationSpirePhase(
  elapsed: number,
  spire: TribulationSpire
): { phase: 'charging' | 'ready' | 'striking' | 'calm'; charge: number; strikeFlash: number } {
  const u = ((elapsed / spire.period) + spire.phase) % 1;
  if (u < 0.38) {
    return { phase: 'charging', charge: u / 0.38, strikeFlash: 0 };
  }
  if (u < 0.72) {
    return { phase: 'ready', charge: 1.0, strikeFlash: 0.2 + 0.18 * Math.sin(elapsed * 14) };
  }
  if (u < 0.84) {
    const local = (u - 0.72) / 0.12;
    return {
      phase: 'striking',
      charge: 1.0,
      strikeFlash: Math.exp(-Math.pow((local - 0.25) * 6, 2)),
    };
  }
  return { phase: 'calm', charge: Math.max(0, 1 - (u - 0.84) / 0.16), strikeFlash: 0 };
}
