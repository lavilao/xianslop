export type RealmId =
  | 'mortal'
  | 'spiritual'
  | 'xuan'
  | 'immortal'
  | 'divine'
  | 'void_sea'
  | 'ember_wastes'
  | 'tribulation'
  | 'origin_sanctum';

export interface CultivationStage {
  index: number;
  name: string;
  chinese: string;
  description: string;
  speedBonus: number;
  qiBonus: number;
}

export const CULTIVATION_STAGES: CultivationStage[] = [
  {
    index: 0,
    name: 'Qi Gathering',
    chinese: '炼气期',
    description: 'Drawing first breaths of spiritual qi along the mortal road',
    speedBonus: 0,
    qiBonus: 0,
  },
  {
    index: 1,
    name: 'Foundation Establishment',
    chinese: '筑基期',
    description: 'Anchoring a jade dao foundation amidst mountain sect mists',
    speedBonus: 0.9,
    qiBonus: 20,
  },
  {
    index: 2,
    name: 'Golden Core',
    chinese: '金丹期',
    description: 'Condensing an unbreakable golden elixir above the Xuan Abyss',
    speedBonus: 1.8,
    qiBonus: 45,
  },
  {
    index: 3,
    name: 'Nascent Soul',
    chinese: '元婴期',
    description: 'Shedding mortal gravity to walk among shattered stars and dead gods',
    speedBonus: 2.6,
    qiBonus: 75,
  },
  {
    index: 4,
    name: 'Soul Formation',
    chinese: '化神期',
    description: 'Resonating with shattered heavenly laws across the cosmic void',
    speedBonus: 3.4,
    qiBonus: 110,
  },
  {
    index: 5,
    name: 'Void Refinement',
    chinese: '炼虚期',
    description: 'Folding distance and reflection across the mirror star-sea',
    speedBonus: 4.1,
    qiBonus: 145,
  },
  {
    index: 6,
    name: 'Body Integration',
    chinese: '合体期',
    description: 'Fusing spirit and vessel amidst magma plumes and ember pagodas',
    speedBonus: 4.7,
    qiBonus: 180,
  },
  {
    index: 7,
    name: 'Tribulation Crossing',
    chinese: '渡劫期',
    description: 'Turning nine-calamity heavenly thunder into upward ascent',
    speedBonus: 5.3,
    qiBonus: 220,
  },
  {
    index: 8,
    name: 'Mahayana',
    chinese: '大乘期',
    description: 'Holding calm stillness as the upper heavens part before the Origin Sanctum',
    speedBonus: 5.9,
    qiBonus: 260,
  },
  {
    index: 9,
    name: 'Earth Immortal',
    chinese: '地仙',
    description: 'Free from decay, gliding effortlessly over jade lotus clouds',
    speedBonus: 6.4,
    qiBonus: 300,
  },
  {
    index: 10,
    name: 'Golden Immortal',
    chinese: '金仙',
    description: 'Bearing an unclouded dao halo reflecting all nine macro-realms',
    speedBonus: 6.9,
    qiBonus: 350,
  },
  {
    index: 11,
    name: 'Dao Ancestor',
    chinese: '道祖',
    description: 'Enthroned before the Origin Lotus above heavens, abyss, cosmos, and mortal dust',
    speedBonus: 7.4,
    qiBonus: 420,
  },
];

export function resolveCultivationStage(
  highestRealmReached: number,
  discoveredCount: number,
  currentZ: number,
  ascendedDivine: boolean
): CultivationStage {
  if (ascendedDivine) return CULTIVATION_STAGES[11];
  if (highestRealmReached >= 8 && currentZ <= -1840) return CULTIVATION_STAGES[10];
  if (highestRealmReached >= 8) return CULTIVATION_STAGES[9];
  if (highestRealmReached >= 7 && (currentZ <= -1600 || discoveredCount >= 22)) {
    return CULTIVATION_STAGES[8];
  }
  if (highestRealmReached >= 7 || discoveredCount >= 20) return CULTIVATION_STAGES[7];
  if (highestRealmReached >= 6 || discoveredCount >= 17) return CULTIVATION_STAGES[6];
  if (highestRealmReached >= 5 || discoveredCount >= 14) return CULTIVATION_STAGES[5];
  if (highestRealmReached >= 4 || discoveredCount >= 12) return CULTIVATION_STAGES[4];
  if (highestRealmReached >= 3 || discoveredCount >= 9) return CULTIVATION_STAGES[3];
  if (highestRealmReached >= 2 || discoveredCount >= 6) return CULTIVATION_STAGES[2];
  if (highestRealmReached >= 1 || discoveredCount >= 3) return CULTIVATION_STAGES[1];
  return CULTIVATION_STAGES[0];
}

export interface RealmConfig {
  id: RealmId;
  index: number;
  name: string;
  chineseTitle: string;
  cultivationRank: string;
  zStart: number;
  zEnd: number;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  streamColorA: string;
  streamColorB: string;
  accentHex: string;
  starVisibility: number;
  spaceMix: number;
  sunElevation: number;
  subtitle: string;
}

export interface RelicSecret {
  id: string;
  realmIndex: number;
  title: string;
  inscription: string;
  x: number;
  z: number;
  yOffset?: number;
}

export interface SpiritUpdraft {
  id: string;
  realmIndex: number;
  x: number;
  z: number;
  radius: number;
  height: number;
  liftAccel: number;
}

export interface PathWaypoint {
  x: number;
  y: number;
  z: number;
}

export interface ExplorationSite {
  id: string;
  realmIndex: number;
  name: string;
  x: number;
  z: number;
  radius: number;
  elevationDelta: number;
}

export interface AncientClue {
  id: string;
  realmIndex: number;
  siteId: string;
  title: string;
  observation: string;
  x: number;
  z: number;
}

export const WORLD_Z_MAX = 560;
export const CONTINENT_HALF_WIDTH = 140; // ~280m east–west × 1,420m north–south playable non-linear continent

export const LOST_CIVILIZATION_CANON = {
  english: 'Nine-Ring Court',
  pinyin: 'Jiuhuan Chao',
  chinese: '九环朝',
  summary:
    'A pre-sect bronze-and-jade astronomical court whose nine-ring star-script, hydraulic works, and armillary shrines bridge Mortal Valley, the Shattered Cosmos, and the Divine Court. Why its builders sealed their western tomb from within remains unspoken.',
} as const;

export interface ContinentalRoute {
  id: string;
  from: string;
  to: string;
  kind: 'main' | 'spur' | 'outer_loop';
}
export const DIVINE_COURT_Z = -840;
export const WORLD_Z_MIN = -1980;
export const APEX_ALTAR_Z = -1950;
export const APEX_ALTAR_X = 0;
export const APEX_ALTAR_RADIUS = 10.0;

export const REALMS: RealmConfig[] = [
  {
    id: 'mortal',
    index: 0,
    name: 'Mortal Valley',
    chineseTitle: '凡尘落村',
    cultivationRank: 'Qi Gathering · 炼气期',
    zStart: 560,
    zEnd: 280,
    skyTop: '#2b3e58',
    skyHorizon: '#e8a86b',
    fogColor: '#d99e6c',
    fogDensity: 0.0052,
    sunColor: '#ffd49c',
    sunIntensity: 2.3,
    hemiSky: '#8faac9',
    hemiGround: '#594230',
    hemiIntensity: 0.78,
    streamColorA: '#7ef9e0',
    streamColorB: '#f7d87c',
    accentHex: '#e8b86d',
    starVisibility: 0.08,
    spaceMix: 0.0,
    sunElevation: 0.24,
    subtitle: 'Mortals toil beneath Shendaoist shrines at dusk',
  },
  {
    id: 'spiritual',
    index: 1,
    name: 'Spiritual Mountain',
    chineseTitle: '灵山宗门',
    cultivationRank: 'Foundation Establishment · 筑基期',
    zStart: 280,
    zEnd: 0,
    skyTop: '#16454a',
    skyHorizon: '#8fd1ba',
    fogColor: '#7ab9a7',
    fogDensity: 0.0056,
    sunColor: '#e9ffe8',
    sunIntensity: 2.15,
    hemiSky: '#90e0cb',
    hemiGround: '#2e4a3d',
    hemiIntensity: 0.85,
    streamColorA: '#5cffc8',
    streamColorB: '#74d7ff',
    accentHex: '#5eead4',
    starVisibility: 0.15,
    spaceMix: 0.0,
    sunElevation: 0.36,
    subtitle: 'Jade sects drill disciples while Yao prowlers clash at the ridge',
  },
  {
    id: 'xuan',
    index: 2,
    name: 'Xuan Abyss & Underworld',
    chineseTitle: '玄渊黄泉',
    cultivationRank: 'Golden Core · 金丹期',
    zStart: 0,
    zEnd: -280,
    skyTop: '#0b0e24',
    skyHorizon: '#3c3866',
    fogColor: '#252647',
    fogDensity: 0.0048,
    sunColor: '#a3b3ff',
    sunIntensity: 1.85,
    hemiSky: '#6a74b5',
    hemiGround: '#2e1622',
    hemiIntensity: 0.72,
    streamColorA: '#7b9cff',
    streamColorB: '#e08cff',
    accentHex: '#818cf8',
    starVisibility: 0.68,
    spaceMix: 0.25,
    sunElevation: 0.16,
    subtitle: 'Xiandao and Modao duel above Yellow Springs and the Abyssal Rift',
  },
  {
    id: 'immortal',
    index: 3,
    name: 'Shattered Immortal Cosmos',
    chineseTitle: '太虚残仙',
    cultivationRank: 'Nascent Soul · 元婴期',
    zStart: -280,
    zEnd: -560,
    skyTop: '#02040d',
    skyHorizon: '#101936',
    fogColor: '#090d1f',
    fogDensity: 0.0018,
    sunColor: '#cde4ff',
    sunIntensity: 2.35,
    hemiSky: '#7d9dff',
    hemiGround: '#3d2138',
    hemiIntensity: 0.76,
    streamColorA: '#ffe58f',
    streamColorB: '#7af7ff',
    accentHex: '#fbbf24',
    starVisibility: 1.0,
    spaceMix: 1.0,
    sunElevation: 0.42,
    subtitle: 'Ruined palaces adrift in outer space amidst slain Demon Gods',
  },
  {
    id: 'divine',
    index: 4,
    name: 'Divine Apex',
    chineseTitle: '九霄神庭',
    cultivationRank: 'Dao Integration · 合道期',
    zStart: -560,
    zEnd: -860,
    skyTop: '#0b0824',
    skyHorizon: '#f6d29c',
    fogColor: '#564770',
    fogDensity: 0.0024,
    sunColor: '#fff7de',
    sunIntensity: 2.85,
    hemiSky: '#e8d4ff',
    hemiGround: '#6a5375',
    hemiIntensity: 1.0,
    streamColorA: '#fff3b0',
    streamColorB: '#d8a6ff',
    accentHex: '#fde68a',
    starVisibility: 0.96,
    spaceMix: 0.78,
    sunElevation: 0.56,
    subtitle: 'Heavenly colonnade crowning the cosmos, abyss, and mortal dust',
  },
  {
    id: 'void_sea',
    index: 5,
    name: 'Void-Refining Star Sea',
    chineseTitle: '炼虚星海',
    cultivationRank: 'Void Refinement · 炼虚期',
    zStart: -860,
    zEnd: -1140,
    skyTop: '#03081c',
    skyHorizon: '#2a6f8e',
    fogColor: '#122f4d',
    fogDensity: 0.0022,
    sunColor: '#a8f0ff',
    sunIntensity: 2.35,
    hemiSky: '#68d5f2',
    hemiGround: '#112a4a',
    hemiIntensity: 0.88,
    streamColorA: '#6ff7ff',
    streamColorB: '#a5b4fc',
    accentHex: '#38bdf8',
    starVisibility: 0.98,
    spaceMix: 0.86,
    sunElevation: 0.44,
    subtitle: 'Glassy star-mirror ocean linked by spinning spatial fold rings',
  },
  {
    id: 'ember_wastes',
    index: 6,
    name: 'Body-Integration Ember Wastes',
    chineseTitle: '合体焚原',
    cultivationRank: 'Body Integration · 合体期',
    zStart: -1140,
    zEnd: -1420,
    skyTop: '#1b070e',
    skyHorizon: '#b84b26',
    fogColor: '#4a1d19',
    fogDensity: 0.0038,
    sunColor: '#ffb570',
    sunIntensity: 2.55,
    hemiSky: '#ff9666',
    hemiGround: '#2e1010',
    hemiIntensity: 0.82,
    streamColorA: '#ff9a3c',
    streamColorB: '#ffe07d',
    accentHex: '#fb923c',
    starVisibility: 0.52,
    spaceMix: 0.3,
    sunElevation: 0.28,
    subtitle: 'Obsidian phoenix pagodas standing above roaring thermal magma plumes',
  },
  {
    id: 'tribulation',
    index: 7,
    name: 'Nine-Calamity Tribulation Peaks',
    chineseTitle: '渡劫雷峰',
    cultivationRank: 'Tribulation Crossing · 渡劫期',
    zStart: -1420,
    zEnd: -1700,
    skyTop: '#0d0626',
    skyHorizon: '#6d54a3',
    fogColor: '#2a1f4d',
    fogDensity: 0.0034,
    sunColor: '#ddd6fe',
    sunIntensity: 2.45,
    hemiSky: '#a78bfa',
    hemiGround: '#1e1633',
    hemiIntensity: 0.86,
    streamColorA: '#c4b5fd',
    streamColorB: '#67e8f9',
    accentHex: '#a78bfa',
    starVisibility: 0.88,
    spaceMix: 0.62,
    sunElevation: 0.48,
    subtitle: 'Amethyst lightning spires summoning the nine-fold heavenly storm',
  },
  {
    id: 'origin_sanctum',
    index: 8,
    name: 'Grand Dao Origin Sanctum',
    chineseTitle: '大道源庭',
    cultivationRank: 'Dao Ancestor · 道祖',
    zStart: -1700,
    zEnd: -1980,
    skyTop: '#0f132e',
    skyHorizon: '#f8e6c8',
    fogColor: '#9c8db0',
    fogDensity: 0.0019,
    sunColor: '#fffbe6',
    sunIntensity: 3.0,
    hemiSky: '#f5eaff',
    hemiGround: '#82718f',
    hemiIntensity: 1.08,
    streamColorA: '#fff5b8',
    streamColorB: '#7ef9e0',
    accentHex: '#fef08a',
    starVisibility: 0.94,
    spaceMix: 0.72,
    sunElevation: 0.62,
    subtitle: 'Pearlescent lotus void crowning all nine realms of the eternal Dao',
  },
];

/**
 * Deterministic X centerline of the winding pilgrimage path at world Z.
 */
export function pathCenterXAtZ(z: number): number {
  if (z >= 518) {
    // Straight open spawn avenue through the village gate
    const t = Math.max(0, Math.min(1, (560 - z) / 42));
    return Math.sin(t * Math.PI * 0.5) * 1.4;
  }
  if (z <= -792 && z >= -860) {
    // Straight grand ceremonial approach to the Divine Court plaza
    const t = Math.max(0, Math.min(1, (z + 860) / 68));
    return Math.sin(t * Math.PI * 0.5) * 1.2 * t;
  }
  if (z < -860) {
    // Upper-realm pilgrimage curves gently from Divine Court north star-gate to Origin Lotus Altar
    if (z <= -1900) return 0;
    const startFade = Math.min(1, Math.max(0, (-860 - z) / 42));
    const endFade = Math.min(1, Math.max(0, (z + 1900) / 65));
    return (Math.sin((z + 860) * 0.019) * 8.2 + Math.cos((z + 860) * 0.009) * 2.8) * startFade * endFade;
  }
  // Sweeping organic winding trail across sprawling valleys, canyons, and cosmic islands
  const wave1 = Math.sin(z * 0.022) * 7.2;
  const wave2 = Math.cos(z * 0.011) * 3.4;
  const endFadeTop = Math.min(1, Math.max(0, (526 - z) / 36));
  const endFadeBot = Math.min(1, Math.max(0, (z + 802) / 40));
  return (wave1 + wave2) * endFadeTop * endFadeBot;
}

/**
 * Base elevation profile along Z from Mortal Valley (y=0), through Divine Court (y=165 at z=-840),
 * up to the Grand Dao Origin Lotus Altar (y=312 at z=-1950).
 * Realms 0..4 (z >= -860) keep their exact original curve so every existing landmark remains grounded.
 */
export function baseElevationAtZ(z: number): number {
  if (z < -860) {
    const northDist = Math.max(0, Math.min(1120, -860 - z));
    const uUpper = northDist / 1120; // 0 at -860, 1 at -1980
    // Segmented calm rises: Void Sea gently climbs, Ember Wastes & Tribulation climb steeply, Sanctum levels
    const smoothClimb = uUpper * uUpper * (3 - 2 * uUpper) * 147.0;
    const ripple =
      z > -1910
        ? Math.sin(uUpper * Math.PI * 8) * 1.4
        : 0;
    if (z <= -1918) return 312.0;
    const sanctumFlat = Math.min(1, Math.max(0, (z + 1918) / 44));
    const hUpper = 165.0 + smoothClimb + ripple;
    return hUpper * sanctumFlat + 312.0 * (1 - sanctumFlat);
  }

  const u = Math.max(0, Math.min(1, (WORLD_Z_MAX - z) / (WORLD_Z_MAX - -860)));
  const linear = u * 164;
  const terraceRipple =
    Math.sin(u * Math.PI * 5 * 2) * 1.6 -
    Math.cos(u * Math.PI * 5) * 1.9;

  const spawnFlat = Math.min(1, Math.max(0, (534 - z) / 44));
  const apexFlat = Math.min(1, Math.max(0, (z + 822) / 38));

  let h = (linear + terraceRipple) * spawnFlat;
  if (z <= -824) {
    h = 165.0;
  } else if (apexFlat < 1) {
    h = h * apexFlat + 165.0 * (1 - apexFlat);
  }
  return Math.max(0, h);
}

export const EXPLORATION_SITES: ExplorationSite[] = [
  {
    id: 'mortal-river-pier',
    realmIndex: 0,
    name: 'Reed-Crossing Ferry Pier',
    x: pathCenterXAtZ(468) + 28,
    z: 468,
    radius: 15,
    elevationDelta: -0.6,
  },
  {
    id: 'mortal-ancient-aqueduct',
    realmIndex: 0,
    name: 'Collapsed Hydraulic Aqueduct & Reservoir',
    x: pathCenterXAtZ(446) + 46,
    z: 446,
    radius: 15,
    elevationDelta: 0.2,
  },
  {
    id: 'mortal-market-town',
    realmIndex: 0,
    name: 'Lantern-Crossroads Market Town',
    x: pathCenterXAtZ(496) - 30,
    z: 496,
    radius: 16,
    elevationDelta: 0.1,
  },
  {
    id: 'mortal-buried-city',
    realmIndex: 0,
    name: 'Sunken Pre-Sect Ceremonial City',
    x: pathCenterXAtZ(432) - 44,
    z: 432,
    radius: 18,
    elevationDelta: -1.1,
  },
  {
    id: 'mortal-sunken-observatory',
    realmIndex: 0,
    name: 'Sunken Bronze-Jade Observatory',
    x: pathCenterXAtZ(388) - 34,
    z: 388,
    radius: 16,
    elevationDelta: 1.8,
  },
  {
    id: 'mortal-sealed-necropolis',
    realmIndex: 0,
    name: 'Tomb Road & Sealed Vault Gate',
    x: pathCenterXAtZ(336) - 38,
    z: 336,
    radius: 16,
    elevationDelta: -0.5,
  },
  {
    id: 'spiritual-alchemy-court',
    realmIndex: 1,
    name: 'Jade Sect Archive & Alchemy Court',
    x: pathCenterXAtZ(198) - 34,
    z: 198,
    radius: 16,
    elevationDelta: 2.0,
  },
  {
    id: 'spiritual-herb-hermitage',
    realmIndex: 1,
    name: 'Cloud-Bridge Herb Hermitage',
    x: pathCenterXAtZ(165) + 32,
    z: 165,
    radius: 14,
    elevationDelta: 4.2,
  },
  {
    id: 'spiritual-sword-sect',
    realmIndex: 1,
    name: 'Iron-Sword Ridge Pavilion',
    x: pathCenterXAtZ(112) - 36,
    z: 112,
    radius: 15,
    elevationDelta: 3.4,
  },
  {
    id: 'xuan-spirit-market',
    realmIndex: 2,
    name: 'Wandering-Spirit Lantern Market',
    x: pathCenterXAtZ(-78) + 38,
    z: -78,
    radius: 15,
    elevationDelta: -5.2,
  },
  {
    id: 'xuan-memory-lake',
    realmIndex: 2,
    name: 'Lake of Still Reflections',
    x: pathCenterXAtZ(-114) - 28,
    z: -114,
    radius: 15,
    elevationDelta: -1.4,
  },
  {
    id: 'xuan-soul-pier',
    realmIndex: 2,
    name: 'Lantern Pier of Still Memory',
    x: pathCenterXAtZ(-140) - 28,
    z: -140,
    radius: 14,
    elevationDelta: -1.5,
  },
  {
    id: 'xuan-judgment-court',
    realmIndex: 2,
    name: 'Hall of the Soul Registry',
    x: pathCenterXAtZ(-188) + 38,
    z: -188,
    radius: 16,
    elevationDelta: -4.8,
  },
  {
    id: 'xuan-chained-peak',
    realmIndex: 2,
    name: 'Chained Abyssal Seal Mountain',
    x: pathCenterXAtZ(-222) - 34,
    z: -222,
    radius: 15,
    elevationDelta: 1.5,
  },
  {
    id: 'immortal-sanctuary-isle',
    realmIndex: 3,
    name: 'Unbroken Jade Sanctuary Isle',
    x: pathCenterXAtZ(-410) + 34,
    z: -410,
    radius: 15,
    elevationDelta: 1.4,
  },
  {
    id: 'immortal-star-archive',
    realmIndex: 3,
    name: 'Celestial Star-Archive Isle',
    x: pathCenterXAtZ(-468) + 34,
    z: -468,
    radius: 15,
    elevationDelta: 1.2,
  },
  {
    id: 'divine-archives-w',
    realmIndex: 4,
    name: 'Western Silent Celestial Archive',
    x: pathCenterXAtZ(-668) - 32,
    z: -668,
    radius: 15,
    elevationDelta: 0.4,
  },
  {
    id: 'divine-archives-e',
    realmIndex: 4,
    name: 'Eastern Cardinal Bell Archive',
    x: pathCenterXAtZ(-668) + 32,
    z: -668,
    radius: 15,
    elevationDelta: 0.4,
  },
  {
    id: 'divine-star-garden-w',
    realmIndex: 4,
    name: 'Western Star-Lotus Garden',
    x: pathCenterXAtZ(-720) - 32,
    z: -720,
    radius: 16,
    elevationDelta: 0.4,
  },
  {
    id: 'divine-star-garden-e',
    realmIndex: 4,
    name: 'Eastern Star-Lotus Garden',
    x: pathCenterXAtZ(-720) + 32,
    z: -720,
    radius: 16,
    elevationDelta: 0.4,
  },
  // --- OUTER-CONTINENT NON-LINEAR PROVINCES (beyond the old ±74m corridor) ---
  {
    id: 'mortal-east-terraces',
    realmIndex: 0,
    name: 'Cloud-Step Rice Hamlets',
    x: pathCenterXAtZ(406) + 96,
    z: 406,
    radius: 18,
    elevationDelta: 2.2,
  },
  {
    id: 'mortal-west-pass',
    realmIndex: 0,
    name: 'Jiuhuan Chao Outer Watchtower',
    x: pathCenterXAtZ(362) - 96,
    z: 362,
    radius: 17,
    elevationDelta: 3.8,
  },
  {
    id: 'spiritual-east-beastwood',
    realmIndex: 1,
    name: 'Spirit-Mist Beastwood Sanctuary',
    x: pathCenterXAtZ(162) + 94,
    z: 162,
    radius: 20,
    elevationDelta: 2.6,
  },
  {
    id: 'spiritual-west-cave',
    realmIndex: 1,
    name: 'Cliffside Cave of Enlightenment',
    x: pathCenterXAtZ(92) - 92,
    z: 92,
    radius: 17,
    elevationDelta: 5.2,
  },
  {
    id: 'xuan-east-lantern-field',
    realmIndex: 2,
    name: 'Lantern Marsh & Ferryman Hamlet',
    x: pathCenterXAtZ(-148) + 92,
    z: -148,
    radius: 18,
    elevationDelta: -2.6,
  },
  {
    id: 'immortal-west-archipelago',
    realmIndex: 3,
    name: 'Broken Sovereign Observatory Isle',
    x: pathCenterXAtZ(-392) - 90,
    z: -392,
    radius: 18,
    elevationDelta: 2.0,
  },
  // --- REALM 5: VOID-REFINING STAR SEA (-860..-1140) ---
  {
    id: 'void-mirror-atoll',
    realmIndex: 5,
    name: 'Star-Mirror Jade Atoll',
    x: -36,
    z: -955,
    radius: 18,
    elevationDelta: 0.6,
  },
  {
    id: 'void-folded-gate',
    realmIndex: 5,
    name: 'Folded Horizon Torus Gate',
    x: 36,
    z: -1028,
    radius: 18,
    elevationDelta: 1.2,
  },
  {
    id: 'void-moon-pavilion',
    realmIndex: 5,
    name: 'Inverted Crescent Pavilion',
    x: -30,
    z: -1095,
    radius: 17,
    elevationDelta: 1.0,
  },
  // --- REALM 6: BODY-INTEGRATION EMBER WASTES (-1140..-1420) ---
  {
    id: 'ember-phoenix-pagoda',
    realmIndex: 6,
    name: 'Obsidian Phoenix Pagoda',
    x: 30,
    z: -1235,
    radius: 18,
    elevationDelta: 2.4,
  },
  {
    id: 'ember-ash-caldera',
    realmIndex: 6,
    name: 'Vermilion Ash Caldera',
    x: -30,
    z: -1298,
    radius: 18,
    elevationDelta: 1.8,
  },
  {
    id: 'ember-molten-forge',
    realmIndex: 6,
    name: 'Sun-Tempering Crucible Mesa',
    x: 34,
    z: -1365,
    radius: 18,
    elevationDelta: 3.0,
  },
  // --- REALM 7: NINE-CALAMITY TRIBULATION PEAKS (-1420..-1700) ---
  {
    id: 'trib-thunder-terrace',
    realmIndex: 7,
    name: 'First-Calamity Thunder Terrace',
    x: -32,
    z: -1488,
    radius: 18,
    elevationDelta: 2.5,
  },
  {
    id: 'trib-amethyst-spire',
    realmIndex: 7,
    name: 'Amethyst Chain-Spire Outcrop',
    x: 32,
    z: -1565,
    radius: 19,
    elevationDelta: 3.5,
  },
  {
    id: 'trib-nine-fold-gate',
    realmIndex: 7,
    name: 'Nine-Fold Sky-Breaking Arch',
    x: -28,
    z: -1648,
    radius: 18,
    elevationDelta: 2.8,
  },
  // --- REALM 8: GRAND DAO ORIGIN SANCTUM (-1700..-1980) ---
  {
    id: 'origin-lotus-east',
    realmIndex: 8,
    name: 'Eastern First-Light Lotus Terrace',
    x: 38,
    z: -1788,
    radius: 20,
    elevationDelta: 0.5,
  },
  {
    id: 'origin-lotus-west',
    realmIndex: 8,
    name: 'Western Taiji Reflection Dais',
    x: -38,
    z: -1852,
    radius: 20,
    elevationDelta: 0.5,
  },
  {
    id: 'origin-ancestral-altar',
    realmIndex: 8,
    name: 'Origin Lotus Throne Platform',
    x: 0,
    z: -1950,
    radius: 26,
    elevationDelta: 0.0,
  },
];

export const CONTINENTAL_ROUTES: ContinentalRoute[] = [
  { id: 'r-mortal-market', from: 'mortal-market-town', to: 'mortal-buried-city', kind: 'spur' },
  { id: 'r-mortal-east-1', from: 'mortal-ancient-aqueduct', to: 'mortal-east-terraces', kind: 'outer_loop' },
  { id: 'r-mortal-east-2', from: 'mortal-east-terraces', to: 'spiritual-herb-hermitage', kind: 'outer_loop' },
  { id: 'r-mortal-west-1', from: 'mortal-buried-city', to: 'mortal-west-pass', kind: 'outer_loop' },
  { id: 'r-mortal-west-2', from: 'mortal-west-pass', to: 'mortal-sealed-necropolis', kind: 'spur' },
  { id: 'r-mortal-obs', from: 'mortal-buried-city', to: 'mortal-sunken-observatory', kind: 'spur' },
  { id: 'r-mortal-tomb', from: 'mortal-sunken-observatory', to: 'mortal-sealed-necropolis', kind: 'spur' },
  { id: 'r-mortal-west-north', from: 'mortal-west-pass', to: 'spiritual-alchemy-court', kind: 'outer_loop' },
  { id: 'r-spirit-east', from: 'spiritual-herb-hermitage', to: 'spiritual-east-beastwood', kind: 'outer_loop' },
  { id: 'r-spirit-west', from: 'spiritual-sword-sect', to: 'spiritual-west-cave', kind: 'outer_loop' },
  { id: 'r-spirit-to-xuan-e', from: 'spiritual-east-beastwood', to: 'xuan-spirit-market', kind: 'outer_loop' },
  { id: 'r-xuan-east', from: 'xuan-spirit-market', to: 'xuan-east-lantern-field', kind: 'outer_loop' },
  { id: 'r-xuan-east-n', from: 'xuan-east-lantern-field', to: 'xuan-judgment-court', kind: 'outer_loop' },
  { id: 'r-xuan-west', from: 'xuan-memory-lake', to: 'xuan-soul-pier', kind: 'spur' },
  { id: 'r-xuan-west-n', from: 'xuan-soul-pier', to: 'xuan-chained-peak', kind: 'spur' },
  { id: 'r-immortal-west', from: 'xuan-chained-peak', to: 'immortal-west-archipelago', kind: 'outer_loop' },
  { id: 'r-immortal-east', from: 'immortal-sanctuary-isle', to: 'immortal-star-archive', kind: 'outer_loop' },
  { id: 'r-divine-w', from: 'divine-archives-w', to: 'divine-star-garden-w', kind: 'spur' },
  { id: 'r-divine-e', from: 'divine-archives-e', to: 'divine-star-garden-e', kind: 'spur' },
  { id: 'r-void-main', from: 'void-mirror-atoll', to: 'void-folded-gate', kind: 'outer_loop' },
  { id: 'r-void-north', from: 'void-folded-gate', to: 'void-moon-pavilion', kind: 'spur' },
  { id: 'r-ember-e', from: 'ember-phoenix-pagoda', to: 'ember-molten-forge', kind: 'outer_loop' },
  { id: 'r-ember-w', from: 'ember-ash-caldera', to: 'ember-phoenix-pagoda', kind: 'spur' },
  { id: 'r-trib-main', from: 'trib-thunder-terrace', to: 'trib-amethyst-spire', kind: 'outer_loop' },
  { id: 'r-trib-north', from: 'trib-amethyst-spire', to: 'trib-nine-fold-gate', kind: 'spur' },
  { id: 'r-origin-east', from: 'origin-lotus-east', to: 'origin-ancestral-altar', kind: 'main' },
  { id: 'r-origin-west', from: 'origin-lotus-west', to: 'origin-ancestral-altar', kind: 'main' },
];

export const ANCIENT_CLUES: AncientClue[] = [
  {
    id: 'clue-reused-village-stone',
    realmIndex: 0,
    siteId: 'mortal-village',
    title: 'Reused Basalt Foundation',
    observation:
      'Set sideways beneath newer village brickwork lies a carved basalt block bearing nine-ringed star script older than any mortal genealogy.',
    x: pathCenterXAtZ(510) - 10.2,
    z: 510,
  },
  {
    id: 'clue-market-ledger',
    realmIndex: 0,
    siteId: 'mortal-market-town',
    title: 'Merchant’s Unread Tally Weight',
    observation:
      'A grain merchant balances tea bricks against a dark bronze counterweight unearthed beside the old canal; its nine-ring notches predate imperial coin.',
    x: pathCenterXAtZ(496) - 28,
    z: 496,
  },
  {
    id: 'clue-aqueduct-sluice',
    realmIndex: 0,
    siteId: 'mortal-ancient-aqueduct',
    title: 'Dry Sluice of the Old Canal',
    observation:
      'Moss-choked stone arches and toothed bronze sluice-gates once channeled mountain meltwater across this valley long before wooden cottages stood by the ford.',
    x: pathCenterXAtZ(446) + 43.5,
    z: 446,
  },
  {
    id: 'clue-buried-city-altar',
    realmIndex: 0,
    siteId: 'mortal-buried-city',
    title: 'Bronze Mask of the Nine-Ring Court',
    observation:
      'Twin square-browed bronze masks stare from a sunken court of the Jiuhuan Chao (九环朝), predating Shendao and Sect alike; the bronze ding still carries unreadable celestial counts.',
    x: pathCenterXAtZ(432) - 44,
    z: 432,
  },
  {
    id: 'clue-defaced-guardians',
    realmIndex: 0,
    siteId: 'mortal-sealed-necropolis',
    title: 'Chiseled-Flat Guardians',
    observation:
      'Six processional statues stand in silent ranks along the western ridge; every face and chest crest of the Jiuhuan Chao was deliberately hammered smooth before moss claimed them.',
    x: pathCenterXAtZ(336) - 27,
    z: 342,
  },
  {
    id: 'clue-sealed-tomb-gate',
    realmIndex: 0,
    siteId: 'mortal-sealed-necropolis',
    title: 'Nine-Ring Vault Sealed from Within',
    observation:
      'Under spirit resonance, nine-ringed star-glyphs of the Jiuhuan Chao wake across the basalt lintel—parting the stone seam onto a lantern-lit subterranean orrery chamber.',
    x: pathCenterXAtZ(336) - 44,
    z: 335,
  },
  {
    id: 'clue-alchemy-recipe',
    realmIndex: 1,
    siteId: 'spiritual-alchemy-court',
    title: 'Scorched Pill-Furnace Record',
    observation:
      'Disciples of the Jade Sect refine calming spirit elixirs beside bamboo scroll shelves that preserve warnings from the older mountain masters.',
    x: pathCenterXAtZ(198) - 31,
    z: 198,
  },
  {
    id: 'clue-iron-sword-oath',
    realmIndex: 1,
    siteId: 'spiritual-sword-sect',
    title: 'Unadorned Slate Oath',
    observation:
      'Unlike the Jade Sect’s jade eaves, the Iron-Sword Ridge disciples carve stark stone vows into grey slate—valuing stillness and steel above ornament.',
    x: pathCenterXAtZ(112) - 32,
    z: 112,
  },
  {
    id: 'clue-spirit-market-lamp',
    realmIndex: 2,
    siteId: 'xuan-spirit-market',
    title: 'Paper Coin of the Crossing',
    observation:
      'Shades waiting before Naihe trade fading mortal memories and painted lanterns for quiet passage across the misted Yellow Springs.',
    x: pathCenterXAtZ(-78) + 34,
    z: -78,
  },
  {
    id: 'clue-memory-lake-mirror',
    realmIndex: 2,
    siteId: 'xuan-memory-lake',
    title: 'Reflection Without Wind',
    observation:
      'No breeze ripples the black basin beneath the hanging lanterns; even drifting clouds pause overhead like ink held in suspension.',
    x: pathCenterXAtZ(-114) - 26,
    z: -114,
  },
  {
    id: 'clue-chained-seal',
    realmIndex: 2,
    siteId: 'xuan-chained-peak',
    title: 'Runes of the Bound Crag',
    observation:
      'Colossal iron links bind this obsidian spire to ruined stone anchors—not to guard treasure, but to keep whatever sleeps below from waking.',
    x: pathCenterXAtZ(-222) - 30,
    z: -222,
  },
  {
    id: 'clue-star-archive-tablet',
    realmIndex: 3,
    siteId: 'immortal-star-archive',
    title: 'Intact Star-Chart Ring',
    observation:
      'Though the surrounding heavens broke apart, this circular bronze armillary still aligns precisely with the Jiuhuan Chao observatory far down in Mortal Valley.',
    x: pathCenterXAtZ(-468) + 30,
    z: -468,
  },
  {
    id: 'clue-divine-four-markers',
    realmIndex: 4,
    siteId: 'divine-archives-e',
    title: 'Cardinal Alignment Plinth',
    observation:
      'Four bronze-jade compass tablets mark Azure East, Vermilion South, White West, and Black North—repeating the very nine-ring cadence of the Jiuhuan Chao.',
    x: pathCenterXAtZ(-668) + 29,
    z: -668,
  },
  // --- OUTER-CONTINENT NON-LINEAR CLUES ---
  {
    id: 'clue-east-terrace-sluice',
    realmIndex: 0,
    siteId: 'mortal-east-terraces',
    title: 'Old-Channel Rice Stones',
    observation:
      'Farmers far east of the main road still plow straight along sunken Jiuhuan Chao irrigation lines that no valley elder remembers digging.',
    x: pathCenterXAtZ(406) + 92,
    z: 406,
  },
  {
    id: 'clue-west-watchtower',
    realmIndex: 0,
    siteId: 'mortal-west-pass',
    title: 'Beacon of the Nine-Ring Border',
    observation:
      'From this western basalt bastion, unbroken sightlines link the Sunken City, the outer tomb ridge, and the distant mountain cave north along one ancient meridian.',
    x: pathCenterXAtZ(362) - 92,
    z: 362,
  },
  {
    id: 'clue-beastwood-moss',
    realmIndex: 1,
    siteId: 'spiritual-east-beastwood',
    title: 'Antler-Scratched Boundary Stone',
    observation:
      'Outer sect disciples leave this misty eastern forest unharvested; wild Spirit Deer graze undisturbed beside moss-covered boundary chimes.',
    x: pathCenterXAtZ(162) + 89,
    z: 162,
  },
  {
    id: 'clue-enlightenment-cave',
    realmIndex: 1,
    siteId: 'spiritual-west-cave',
    title: 'Unfinished Meditation Mural',
    observation:
      'Faint ochre brushwork inside the western cave traces nine concentric rings turning around an empty center—signed only by a nameless wandering hermit.',
    x: pathCenterXAtZ(92) - 88,
    z: 92,
  },
  {
    id: 'clue-immortal-west-orrery',
    realmIndex: 3,
    siteId: 'immortal-west-archipelago',
    title: 'Sovereign Meridian Ring',
    observation:
      'Even snapped free of the central causeway, this western floating observatory still angles downward straight toward the Jiuhuan Chao border watchtower.',
    x: pathCenterXAtZ(-392) - 86,
    z: -392,
  },
];

/**
 * Deterministic terrain height at any (x, z) world position.
 * Opens sweeping valleys, terraced side-destinations, and floating side-islands
 * instead of pinching the world into a narrow canyon corridor.
 */
export function groundHeightAt(x: number, z: number): number {
  const cx = pathCenterXAtZ(z);
  const dx = Math.abs(x - cx);
  const baseY = baseElevationAtZ(z);

  // Check optional branching exploration plateaus / islands first for smooth walkable blending
  let siteBlendWeight = 0;
  let siteTargetY = baseY;
  for (let i = 0; i < EXPLORATION_SITES.length; i++) {
    const s = EXPLORATION_SITES[i];
    const dist = Math.hypot(x - s.x, z - s.z);
    if (dist < s.radius + 7) {
      const t = dist <= s.radius ? 1 : Math.max(0, 1 - (dist - s.radius) / 7);
      const smooth = t * t * (3 - 2 * t);
      if (smooth > siteBlendWeight) {
        siteBlendWeight = smooth;
        siteTargetY = baseElevationAtZ(s.z) + s.elevationDelta;
      }
    }
  }

  // Immortal realm (z in [-556, -286]) has floating main archipelago + optional side Sanctuary Isle
  const inImmortal = z < -286 && z > -556;
  if (inImmortal) {
    const islandWidth = 17.5 + Math.sin(z * 0.085) * 3.8;
    let mainY: number;
    if (dx <= islandWidth) {
      const edgeDrop = Math.max(0, dx - 10.5) * 0.11;
      const micro =
        Math.sin(x * 0.22) * Math.cos(z * 0.22) * 0.26 * Math.min(1, Math.max(0, (dx - 5) / 6));
      mainY = baseY - edgeDrop + micro;
    } else {
      mainY = baseY - 17 - (dx - islandWidth) * 0.85;
    }
    return siteBlendWeight > 0
      ? mainY * (1 - siteBlendWeight) + siteTargetY * siteBlendWeight
      : mainY;
  }

  // Xuan Abyss & Underworld (z in [-276, -4]): wide Yellow Springs basin flanking the road
  const inXuanChasm = z < -4 && z > -276;
  const xuanThreshold = x > cx ? 13.5 : 19.0;
  if (inXuanChasm && dx > xuanThreshold) {
    const abyssDrop = Math.min(24, (dx - xuanThreshold) * (x > cx ? 1.85 : 1.15));
    const jag = Math.sin(x * 0.18 + z * 0.12) * (x > cx ? 0.65 : 1.2);
    const chasmY = baseY - abyssDrop + jag;
    return siteBlendWeight > 0
      ? chasmY * (1 - siteBlendWeight) + siteTargetY * siteBlendWeight
      : chasmY;
  }

  // Wide open valley basins (Mortal Valley & Divine Apex wide; Spiritual Mountain broad terraced flanks)
  const rIdx = getRealmIndexAtZ(z);
  const pathClearance = rIdx === 0 || rIdx === 4 ? 16.5 : 11.5;
  const offPath = Math.max(0, dx - pathClearance);
  const ridgeBlend = Math.min(1, offPath / 28);
  const ridgeScale = rIdx === 0 ? 0.55 : rIdx === 4 ? 0.42 : 0.88;
  const ridgeHeight =
    (Math.sin(x * 0.055 + z * 0.024) * 4.4 +
      Math.cos(x * 0.11 - z * 0.04) * 2.5 +
      Math.pow(offPath * 0.085, 1.3) * 1.2) *
    ridgeBlend *
    ridgeScale;

  const gentlePocket = Math.min(1, Math.max(0, (dx - (pathClearance + 14)) / 18));
  const softSide =
    (Math.sin(x * 0.14 + z * 0.08) * 0.65 + offPath * 0.05) *
    Math.min(1, offPath / 7) *
    (1 - gentlePocket);

  const terrainY = baseY + softSide + ridgeHeight * gentlePocket;
  return siteBlendWeight > 0
    ? terrainY * (1 - siteBlendWeight) + siteTargetY * siteBlendWeight
    : terrainY;
}

export const RELIC_SECRETS: RelicSecret[] = [
  // Realm 0: Mortal Valley (560..280)
  {
    id: 'mortal-hearth',
    realmIndex: 0,
    title: 'Shendao Incense Altar',
    inscription:
      'Villagers tend the harvest lanterns and bow to the Shendaoist herald, trading mortal grain for a spark of peaceful longevity.',
    x: pathCenterXAtZ(514) + 9.2,
    z: 514,
  },
  {
    id: 'mortal-spear',
    realmIndex: 0,
    title: 'Broken Plough & Spear',
    inscription:
      'When spiritual qi first surged through this valley, iron ploughs rusted beside ancient spears—reminding farmers of an older war.',
    x: pathCenterXAtZ(420) + 10.5,
    z: 420,
  },
  {
    id: 'mortal-stele',
    realmIndex: 0,
    title: 'Shendaoist Wayfarer Stele',
    inscription:
      'To step from Qi Gathering to Foundation Establishment, shed earthly haste; every lantern above marks a sect elder who walked before.',
    x: pathCenterXAtZ(322) - 8.5,
    z: 322,
  },
  // Realm 1: Spiritual Mountain (280..0)
  {
    id: 'spiritual-slip',
    realmIndex: 1,
    title: 'Outer Gate Sword Manual',
    inscription:
      'Three thousand Jade Sect disciples drill in unison beneath the bamboo canopy, honing sword-qi before the mountain beasts descend.',
    x: pathCenterXAtZ(236) + 10.0,
    z: 236,
  },
  {
    id: 'spiritual-array',
    realmIndex: 1,
    title: 'Yao-Bane Boundary Array',
    inscription:
      'Ancient Yao spirit-beasts surge from the untamed peaks; sect cultivators hold the jade formations day and night to guard the pass.',
    x: pathCenterXAtZ(142) - 11.2,
    z: 142,
  },
  {
    id: 'spiritual-spring',
    realmIndex: 1,
    title: 'Nine-Turn Core Basin',
    inscription:
      'Pure mountain qi condenses here to temper the Golden Core, before the road plunges toward the Xuan Abyss.',
    x: pathCenterXAtZ(48) + 9.5,
    z: 48,
  },
  // Realm 2: Xuan Abyss & Underworld (0..-280)
  {
    id: 'xuan-hilt',
    realmIndex: 2,
    title: 'Sword-Tomb of the Two Paths',
    inscription:
      'For ten millennia Xiandaoists and Modaoists bled across these obsidian ridges; their fallen banners still crackle with rival qi.',
    x: pathCenterXAtZ(-46) - 10.5,
    z: -46,
  },
  {
    id: 'xuan-tome',
    realmIndex: 2,
    title: 'Ledger of the Yellow Springs',
    inscription:
      'Peer past the eastern cliff: the River of Yellow Springs winds beneath Naihe Bridge, ferrying unquiet souls across the Underworld.',
    x: pathCenterXAtZ(-140) + 11.0,
    z: -140,
  },
  {
    id: 'xuan-dial',
    realmIndex: 2,
    title: 'Seal of the Abyssal Maw',
    inscription:
      'Below the western chasm yawns the Demon Abyss—cracked open when a fallen star pierced the world and shattered the sky ladder.',
    x: pathCenterXAtZ(-236) - 9.5,
    z: -236,
  },
  // Realm 3: Shattered Immortal Cosmos (-280..-560)
  {
    id: 'immortal-sandal',
    realmIndex: 3,
    title: 'Ancient God Star-Brow Stele',
    inscription:
      'In the forgotten starry void drift the petrified colossi of Ancient Gods—their six-starred brows still burning beside shattered Star-Teleportation Gates.',
    x: pathCenterXAtZ(-332) + 10.5,
    z: -332,
  },
  {
    id: 'immortal-bell',
    realmIndex: 3,
    title: 'Eulogy of the Fallen True Immortals',
    inscription:
      'When Outer Demon Gods tore open the cosmic sky, True Immortal Sovereigns shattered their own Dao halos and plunged through the void beside broken sky-pagodas.',
    x: pathCenterXAtZ(-424) - 10.8,
    z: -424,
  },
  {
    id: 'immortal-lotus',
    realmIndex: 3,
    title: 'Void-Cleaved Celestial Bridge',
    inscription:
      'Between drifting Demon skulls and severed Ancient God limbs, snapped jade bridges still point toward the lost Immortal Continent.',
    x: pathCenterXAtZ(-514) + 10.0,
    z: -514,
  },
  // Realm 4: Divine Apex (-560..-860)
  {
    id: 'divine-crown',
    realmIndex: 4,
    title: 'Edict of Nantianmen',
    inscription:
      'Beyond the Southern Heavenly Gate stand armored Heavenly Generals beneath turning Bagua arrays, guarding the cloud-road of the Divine Court.',
    x: pathCenterXAtZ(-628) - 10.5,
    z: -628,
  },
  {
    id: 'divine-chart',
    realmIndex: 4,
    title: 'Mirror of the Yaochi Jade Pools',
    inscription:
      'Star-Lord palaces and luminous Yaochi pools flank the white-jade avenue; Heaven, Abyss, and Yellow Springs turn upon one balanced Dao.',
    x: pathCenterXAtZ(-720) + 10.5,
    z: -720,
  },
  {
    id: 'divine-heart',
    realmIndex: 4,
    title: 'Throne Seal of Lingxiao Jade Palace',
    inscription:
      'Ahead rise the triple-eaved golden roofs of Lingxiao Baodian and the Nine-Dragon Jade Throne—beyond which the Northern Star-Gate opens into the Void-Refining Star Sea.',
    x: pathCenterXAtZ(-805) + 6.8,
    z: -805,
  },
  // Realm 5: Void-Refining Star Sea (-860..-1140)
  {
    id: 'void-mirror-shard',
    realmIndex: 5,
    title: 'Mirror Shard of the First Sky',
    inscription:
      'Beneath the pilgrim’s feet, stars swim upside down across glassy jade water; step through the spinning Spatial Fold Rings to cross empty distance in a single breath.',
    x: pathCenterXAtZ(-920) + 9.2,
    z: -920,
  },
  {
    id: 'void-folded-compass',
    realmIndex: 5,
    title: 'Folded-Space Brass Astrolabe',
    inscription:
      'The Jiuhuan Chao mapped these nine-ring fold portals ages before sects learned to fly on swords.',
    x: pathCenterXAtZ(-1008) - 9.8,
    z: -1008,
  },
  {
    id: 'void-crescent-stele',
    realmIndex: 5,
    title: 'Stele of Still Reflection',
    inscription:
      'He who walks without hurrying discovers that both sky and reflection meet at the same horizon.',
    x: pathCenterXAtZ(-1096) + 9.0,
    z: -1096,
  },
  // Realm 6: Body-Integration Ember Wastes (-1140..-1420)
  {
    id: 'ember-phoenix-feather',
    realmIndex: 6,
    title: 'Ash-Gilded Fenghuang Feather',
    inscription:
      'Here ancient fire-cultivators tempered spirit and flesh together inside eruptions of golden earth-qi.',
    x: pathCenterXAtZ(-1192) - 9.4,
    z: -1192,
  },
  {
    id: 'ember-pagoda-edict',
    realmIndex: 6,
    title: 'Edict of the Obsidian Pagoda',
    inscription:
      'Wait for the earth-vein to exhale, ride the rising thermal plume skyward, and look across the ember caldera.',
    x: pathCenterXAtZ(-1275) + 10.2,
    z: -1275,
  },
  {
    id: 'ember-crucible-seal',
    realmIndex: 6,
    title: 'Seal of Integrated Form',
    inscription:
      'Flame destroys nothing truly eternal; it only separates mortal dross from golden marrow.',
    x: pathCenterXAtZ(-1362) - 9.6,
    z: -1362,
  },
  // Realm 7: Nine-Calamity Tribulation Peaks (-1420..-1700)
  {
    id: 'trib-first-seal',
    realmIndex: 7,
    title: 'Banner of the First Thunder',
    inscription:
      'Cultivators dread the purple calamity bolts, yet resonance [F] beside a charged spire turns sky-wrath into ascent.',
    x: pathCenterXAtZ(-1472) + 9.8,
    z: -1472,
  },
  {
    id: 'trib-chain-oath',
    realmIndex: 7,
    title: 'Chained Peak Resonance Tablet',
    inscription:
      'Nine bronze-amethyst rods stand across these ridges like tuning forks struck by heaven itself.',
    x: pathCenterXAtZ(-1562) - 9.6,
    z: -1562,
  },
  {
    id: 'trib-sky-verdict',
    realmIndex: 7,
    title: 'Broken Cloud-Verdict Arch',
    inscription:
      'Beyond the final thunder ridge waits quiet pearl-white air where gravity forgets to pull downward.',
    x: pathCenterXAtZ(-1654) + 9.4,
    z: -1654,
  },
  // Realm 8: Grand Dao Origin Sanctum (-1700..-1980)
  {
    id: 'origin-taiji-ring',
    realmIndex: 8,
    title: 'First Taiji Turning Glyph',
    inscription:
      'Dark abyss and bright heaven turn smoothly around one unmoving center—here effortless flight awakens.',
    x: pathCenterXAtZ(-1770) - 10.2,
    z: -1770,
  },
  {
    id: 'origin-lotus-sutra',
    realmIndex: 8,
    title: 'Unwritten Jade Lotus Tablet',
    inscription:
      'Nine realms walked in quiet attention require no final weapon; only stillness remains.',
    x: pathCenterXAtZ(-1860) + 10.4,
    z: -1860,
  },
  {
    id: 'origin-ancestral-crown',
    realmIndex: 8,
    title: 'Seal of the Dao Ancestor',
    inscription:
      'From dusk dust in Mortal Valley to the bloom of the Origin Lotus above nine skies, the pilgrimage closes its eternal circle.',
    x: 0,
    z: -1924,
  },
];

export const SPIRIT_UPDRAFTS: SpiritUpdraft[] = [
  { id: 'upd-1', realmIndex: 1, x: pathCenterXAtZ(215), z: 215, radius: 5.0, height: 18, liftAccel: 24 },
  { id: 'upd-2', realmIndex: 1, x: pathCenterXAtZ(122) + 1.0, z: 122, radius: 5.2, height: 19, liftAccel: 25 },
  { id: 'upd-3', realmIndex: 1, x: pathCenterXAtZ(28) - 1.0, z: 28, radius: 5.5, height: 20, liftAccel: 26 },
  { id: 'upd-4', realmIndex: 2, x: pathCenterXAtZ(-78) + 1.2, z: -78, radius: 5.5, height: 22, liftAccel: 27 },
  { id: 'upd-5', realmIndex: 2, x: pathCenterXAtZ(-175) - 1.0, z: -175, radius: 5.5, height: 22, liftAccel: 27 },
  { id: 'upd-6', realmIndex: 2, x: pathCenterXAtZ(-268), z: -268, radius: 6.0, height: 24, liftAccel: 28 },
  { id: 'upd-7', realmIndex: 3, x: pathCenterXAtZ(-322), z: -322, radius: 6.0, height: 24, liftAccel: 28 },
  { id: 'upd-8', realmIndex: 3, x: pathCenterXAtZ(-392) + 1.0, z: -392, radius: 6.0, height: 25, liftAccel: 29 },
  { id: 'upd-9', realmIndex: 3, x: pathCenterXAtZ(-468) - 1.0, z: -468, radius: 6.0, height: 25, liftAccel: 29 },
  { id: 'upd-10', realmIndex: 3, x: pathCenterXAtZ(-548), z: -548, radius: 6.5, height: 26, liftAccel: 30 },
  { id: 'upd-11', realmIndex: 4, x: pathCenterXAtZ(-660), z: -660, radius: 6.5, height: 26, liftAccel: 30 },
  { id: 'upd-12', realmIndex: 4, x: pathCenterXAtZ(-760), z: -760, radius: 6.5, height: 26, liftAccel: 30 },
  // Outer-continent updrafts connecting non-linear regional loops effortlessly
  { id: 'upd-outer-mortal-w', realmIndex: 0, x: pathCenterXAtZ(362) - 70, z: 362, radius: 6.2, height: 22, liftAccel: 26 },
  { id: 'upd-outer-spirit-e', realmIndex: 1, x: pathCenterXAtZ(162) + 64, z: 162, radius: 6.5, height: 24, liftAccel: 28 },
  { id: 'upd-outer-xuan-e', realmIndex: 2, x: pathCenterXAtZ(-148) + 66, z: -148, radius: 6.5, height: 26, liftAccel: 28 },
  { id: 'upd-outer-immortal-w', realmIndex: 3, x: pathCenterXAtZ(-392) - 54, z: -392, radius: 7.2, height: 28, liftAccel: 30 },
  // Upper-realm updrafts guiding players across Void Sea, Ember Wastes, Tribulation Peaks & Origin Sanctum
  { id: 'upd-13', realmIndex: 5, x: pathCenterXAtZ(-880), z: -880, radius: 7.0, height: 28, liftAccel: 32 },
  { id: 'upd-14', realmIndex: 5, x: pathCenterXAtZ(-1040), z: -1040, radius: 7.0, height: 28, liftAccel: 32 },
  { id: 'upd-15', realmIndex: 6, x: pathCenterXAtZ(-1160), z: -1160, radius: 7.0, height: 30, liftAccel: 34 },
  { id: 'upd-16', realmIndex: 6, x: pathCenterXAtZ(-1390), z: -1390, radius: 7.2, height: 32, liftAccel: 34 },
  { id: 'upd-17', realmIndex: 7, x: pathCenterXAtZ(-1440), z: -1440, radius: 7.4, height: 32, liftAccel: 35 },
  { id: 'upd-18', realmIndex: 7, x: pathCenterXAtZ(-1685), z: -1685, radius: 7.8, height: 34, liftAccel: 36 },
  { id: 'upd-19', realmIndex: 8, x: pathCenterXAtZ(-1800), z: -1800, radius: 8.5, height: 38, liftAccel: 36 },
];

/**
 * Generates subtle high-drifting meandering waypoints for the Soul Stream from Mortal Spawn to Origin Lotus Altar.
 * Sweeps overhead and gently curves across valleys/passes so it guides without cutting down screen center.
 */
export function buildSoulStreamWaypoints(): PathWaypoint[] {
  const pts: PathWaypoint[] = [];
  for (let z = 552; z >= -1940; z -= 20) {
    const cx = pathCenterXAtZ(z);
    const groundY = groundHeightAt(cx, z);
    // Gentle lateral S-curves weaving across mountain flanks while staying visible in the distance
    const wideWeave = Math.sin(z * 0.017) * 7.8 + Math.cos(z * 0.0085) * 4.2;
    const arch = 6.4 + Math.sin(z * 0.032) * 2.2;
    pts.push({
      x: cx + wideWeave,
      y: groundY + arch,
      z,
    });
  }
  const apexY = groundHeightAt(APEX_ALTAR_X, APEX_ALTAR_Z);
  pts.push({ x: APEX_ALTAR_X, y: apexY + 9.5, z: APEX_ALTAR_Z });
  pts.push({ x: APEX_ALTAR_X, y: apexY + 28, z: APEX_ALTAR_Z - 4 });
  return pts;
}

/**
 * Returns the nearest undiscovered relic within maxDist, or null.
 */
export function findNearestUndiscoveredRelic(
  x: number,
  z: number,
  discoveredIds: string[],
  maxDist = 110
): RelicSecret | null {
  let best: RelicSecret | null = null;
  let bestDist = maxDist;
  for (let i = 0; i < RELIC_SECRETS.length; i++) {
    const r = RELIC_SECRETS[i];
    if (discoveredIds.includes(r.id)) continue;
    const d = Math.hypot(r.x - x, r.z - z);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}

/**
 * Returns the nearest undiscovered ancient clue within maxDist, or null.
 */
export function findNearestAncientClue(
  x: number,
  z: number,
  discoveredClueIds: string[],
  maxDist = 14
): AncientClue | null {
  let best: AncientClue | null = null;
  let bestDist = maxDist;
  for (let i = 0; i < ANCIENT_CLUES.length; i++) {
    const c = ANCIENT_CLUES[i];
    if (discoveredClueIds.includes(c.id)) continue;
    const d = Math.hypot(c.x - x, c.z - z);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

/**
 * Returns the realm index (0..4) for a given Z coordinate.
 */
export function getRealmIndexAtZ(z: number): number {
  for (let i = 0; i < REALMS.length; i++) {
    if (z >= REALMS[i].zEnd) return i;
  }
  return REALMS.length - 1;
}

/**
 * Smoothly interpolated realm atmosphere blend factor (realmA, realmB, t) at Z.
 */
export function getRealmBlendAtZ(z: number): { a: RealmConfig; b: RealmConfig; t: number } {
  const idx = getRealmIndexAtZ(z);
  const current = REALMS[idx];
  const next = REALMS[Math.min(REALMS.length - 1, idx + 1)];
  if (idx === REALMS.length - 1) {
    return { a: current, b: current, t: 0 };
  }
  const transitionBand = 38;
  const distToEnd = z - current.zEnd;
  if (distToEnd < transitionBand) {
    const rawT = Math.max(0, Math.min(1, 1 - distToEnd / transitionBand));
    const smoothT = rawT * rawT * (3 - 2 * rawT);
    return { a: current, b: next, t: smoothT };
  }
  return { a: current, b: current, t: 0 };
}

/**
 * Nearest point on the main pilgrimage path for guiding / proximity checks.
 */
export function distanceToSoulStreamPath(x: number, z: number): number {
  const clampedZ = Math.max(WORLD_Z_MIN, Math.min(WORLD_Z_MAX, z));
  const cx = pathCenterXAtZ(clampedZ);
  return Math.abs(x - cx);
}
