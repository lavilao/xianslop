export type RealmId = 'mortal' | 'spiritual' | 'xuan' | 'immortal' | 'divine';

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
    speedBonus: 2.7,
    qiBonus: 75,
  },
  {
    index: 4,
    name: 'Soul Formation',
    chinese: '化神期',
    description: 'Resonating with shattered heavenly laws across the cosmic void',
    speedBonus: 3.5,
    qiBonus: 110,
  },
  {
    index: 5,
    name: 'Dao Integration',
    chinese: '合道期',
    description: 'Merging breath and spirit with the eternal Soulstream',
    speedBonus: 4.2,
    qiBonus: 150,
  },
  {
    index: 6,
    name: 'Almighty Sovereign',
    chinese: '神庭至尊',
    description: 'Crowned atop the Divine Apex above heavens, abyss, and cosmos',
    speedBonus: 4.8,
    qiBonus: 200,
  },
];

export function resolveCultivationStage(
  highestRealmReached: number,
  discoveredCount: number,
  currentZ: number,
  ascendedDivine: boolean
): CultivationStage {
  if (ascendedDivine) return CULTIVATION_STAGES[6];
  if (highestRealmReached >= 4) return CULTIVATION_STAGES[5];
  if (highestRealmReached >= 3 && (currentZ <= -420 || discoveredCount >= 11)) {
    return CULTIVATION_STAGES[4];
  }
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

export const WORLD_Z_MAX = 560;
export const WORLD_Z_MIN = -860;
export const APEX_ALTAR_Z = -840;
export const APEX_ALTAR_X = 0;
export const APEX_ALTAR_RADIUS = 8.5;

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
    fogDensity: 0.0042,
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
    fogDensity: 0.0042,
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
    skyTop: '#07091c',
    skyHorizon: '#4b3f78',
    fogColor: '#1b1c38',
    fogDensity: 0.0034,
    sunColor: '#b9c6ff',
    sunIntensity: 2.0,
    hemiSky: '#7f86d8',
    hemiGround: '#2e1226',
    hemiIntensity: 0.8,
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
    skyTop: '#01020a',
    skyHorizon: '#0c1730',
    fogColor: '#03040b',
    fogDensity: 0.00035,
    sunColor: '#cfdcff',
    sunIntensity: 1.2,
    hemiSky: '#7e9bff',
    hemiGround: '#241230',
    hemiIntensity: 0.38,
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
    fogColor: '#6f5f8a',
    fogDensity: 0.0012,
    sunColor: '#fff7de',
    sunIntensity: 2.35,
    hemiSky: '#e8d4ff',
    hemiGround: '#5d4a68',
    hemiIntensity: 0.8,
    streamColorA: '#fff3b0',
    streamColorB: '#d8a6ff',
    accentHex: '#fde68a',
    starVisibility: 0.96,
    spaceMix: 0.78,
    sunElevation: 0.56,
    subtitle: 'Heavenly colonnade crowning the cosmos, abyss, and mortal dust',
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
  if (z <= -792) {
    // Straight grand ceremonial approach to the Apex Altar
    const t = Math.max(0, Math.min(1, (z + 860) / 68));
    return Math.sin(t * Math.PI * 0.5) * 1.2 * t;
  }
  // Grand meanders: the road sweeps 40+ metres across each valley in long
  // S-curves, so the pilgrimage bends through the land instead of running
  // straight down the middle of it.
  const wave1 = Math.sin(z * 0.0105 + 0.6) * 31;
  const wave2 = Math.cos(z * 0.0242 - 1.1) * 13;
  const wave3 = Math.sin(z * 0.052 + 2.2) * 4.5;
  const endFadeTop = Math.min(1, Math.max(0, (526 - z) / 36));
  const endFadeBot = Math.min(1, Math.max(0, (z + 802) / 40));
  return (wave1 + wave2 + wave3) * endFadeTop * endFadeBot;
}

/**
 * Side trails: short paths that leave the main road and end at a wayside
 * shrine, so the world is a network of places rather than one line.
 */
export interface SpurTrail {
  z: number;
  side: -1 | 1;
  length: number;
  seed: number;
}

export const SPUR_TRAILS: SpurTrail[] = [
  { z: 470, side: -1, length: 26, seed: 0.7 },
  { z: 396, side: 1, length: 30, seed: 1.9 },
  { z: 236, side: -1, length: 24, seed: 3.1 },
  { z: 128, side: 1, length: 30, seed: 4.3 },
  { z: -62, side: 1, length: 26, seed: 5.6 },
  { z: -198, side: -1, length: 28, seed: 6.9 },
  { z: -360, side: 1, length: 24, seed: 8.2 },
  { z: -650, side: -1, length: 26, seed: 9.4 },
  { z: -742, side: 1, length: 24, seed: 10.8 },
];

function smooth01(v: number): number {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
}

/**
 * Cleared stages beside the road: two living vignettes plus one story ruin
 * per realm. Scatter props skip these so the scene stays readable.
 */
export interface VignetteSpot {
  id: string;
  z: number;
  side: -1 | 1;
  offset: number;
  radius: number;
}

/**
 * Stage placement is solved in screen space, not hand-placed in metres.
 *
 * Every stage is described by the angle it should sit at from the camera axis
 * and the distance ahead of the camera. The world position is derived from the
 * road point where the player stands (VIGNETTE_ANCHOR_Z), so the trio spreads
 * sideways at close depth instead of stacking along the view axis, and it
 * re-solves when that road point moves.
 */
export const VIGNETTE_ANCHOR_Z: Record<string, number> = {
  mortal: 520,
  spirit: 272,
  xuan: -124,
  immortal: -300,
  divine: -652,
};

export const CAMERA_DIST = 9.5;

const STAGE_PLAN: [id: string, angleDeg: number, depth: number, clear: number][] = [
  // id, screen angle from the camera axis, distance ahead of the camera, clear radius
  ['mortal-bell-ruin', 8, 22, 40],
  ['mortal-fields', 26, 22, 40],
  ['mortal-sermon', 38, 22, 40],
  ['spirit-gate-ruin', 8, 22, 40],
  ['spirit-drill', 26, 22, 40],
  ['spirit-yao', 38, 22, 40],
  ['xuan-gate-ruin', 38, 22, 40],
  ['xuan-standoff', 8, 22, 40],
  ['xuan-ferry', 26, 22, 40],
  ['immortal-gate-ruin', 8, 22, 40],
  ['immortal-kneel', 26, 22, 40],
  ['immortal-scholar', 38, 22, 40],
  ['divine-throne-ruin', 8, 22, 40],
  ['divine-sermon', 26, 22, 40],
  ['divine-procession', 38, 22, 40],
];

export const VIGNETTE_SPOTS: VignetteSpot[] = STAGE_PLAN.map(([id, angleDeg, depth, clear]) => {
  const anchorZ = VIGNETTE_ANCHOR_Z[id.split('-')[0]] ?? 0;
  const angle = (angleDeg * Math.PI) / 180;
  return {
    id,
    z: anchorZ + CAMERA_DIST - depth,
    side: angle >= 0 ? 1 : -1,
    offset: Math.abs(Math.tan(angle) * depth),
    radius: clear,
  };
});

/**
 * Every stage of a realm is placed from the same road point, so the trio stays
 * locked to the camera instead of drifting with the meandering spline.
 */


export function vignetteAnchorX(spotId: string, fallbackZ: number): number {
  const prefix = spotId.split('-')[0];
  const anchorZ = VIGNETTE_ANCHOR_Z[prefix];
  return pathCenterXAtZ(anchorZ === undefined ? fallbackZ : anchorZ);
}

/** True when a point is inside a cleared vignette stage. */
export function isVignetteClear(x: number, z: number): boolean {
  for (let i = 0; i < VIGNETTE_SPOTS.length; i++) {
    const spot = VIGNETTE_SPOTS[i];
    if (Math.abs(z - spot.z) > spot.radius + 2) continue;
    const cx = vignetteAnchorX(spot.id, spot.z) + spot.side * spot.offset;
    const dx = x - cx;
    const dz = z - spot.z;
    if (dx * dx + dz * dz < spot.radius * spot.radius) return true;
  }
  return false;
}

/**
 * True when a point sits on a side trail, so scatter props can leave the
 * trail walkable and clear instead of growing through it.
 */
export function isOnSpur(x: number, z: number, margin = 4.2): boolean {
  for (let i = 0; i < SPUR_TRAILS.length; i++) {
    const spur = SPUR_TRAILS[i];
    if (Math.abs(z - spur.z) > 10) continue;
    const cx = pathCenterXAtZ(spur.z);
    if (Math.sign(x - cx) !== spur.side) continue;
    const dx = Math.abs(x - cx);
    if (dx < 7.5 || dx > 8.4 + spur.length + 6) continue;
    const u = Math.min(1, (dx - 8.4) / spur.length);
    const centreZ = spur.z + Math.sin(u * 2.6 + spur.seed) * 3.0;
    if (Math.abs(z - centreZ) < margin) return true;
  }
  return false;
}

/** Centre line of one side trail at parameter u (0 = main road, 1 = end). */
export function spurPointAt(spur: SpurTrail, u: number): { x: number; y: number; z: number } {
  const t = Math.max(0, Math.min(1, u));
  const z = spur.z + Math.sin(t * 2.6 + spur.seed) * 3.0;
  const x = pathCenterXAtZ(spur.z) + spur.side * (8.4 + t * spur.length);
  const y = baseElevationAtZ(spur.z) + t * t * 1.2;
  return { x, y, z };
}

/**
 * Base elevation profile along Z from Mortal Valley (y=0) up to Divine Apex (y=165).
 */
export function baseElevationAtZ(z: number): number {
  const u = Math.max(0, Math.min(1, (WORLD_Z_MAX - z) / (WORLD_Z_MAX - WORLD_Z_MIN)));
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

/**
 * Deterministic terrain height at any (x, z) world position.
 * Keeps the winding main pilgrimage path smooth & flat across +-5.5m,
 * while raising dramatic ridges, bamboo hills, and canyon walls on the flanks.
 */
/**
 * Level ground pads under and in front of every vignette stage. A ridge of
 * hill between the road and a stage used to hide the figures completely, and
 * sloped ground sank them; the pad makes the stage and its approach flat.
 */
const STAGE_PADS = VIGNETTE_SPOTS.map((s) => ({
  x: vignetteAnchorX(s.id, s.z) + s.side * s.offset,
  z: s.z,
  y: baseElevationAtZ(VIGNETTE_ANCHOR_Z[s.id.split('-')[0]] ?? s.z) + 0.05,
}));

function applyStagePad(x: number, z: number, h: number): number {
  let bestY = 0;
  let bestT = 0;
  for (let i = 0; i < STAGE_PADS.length; i++) {
    const pad = STAGE_PADS[i];
    const dx = x - pad.x;
    const dz = z - pad.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d > 15) continue;
    const t = d <= 11 ? 1 : 1 - (d - 11) / 4;
    if (t > bestT) {
      bestT = t;
      bestY = pad.y;
    }
  }
  if (bestT <= 0) return h;
  const eased = bestT * bestT * (3 - 2 * bestT);
  return h * (1 - eased) + bestY * eased;
}

export function groundHeightAt(x: number, z: number): number {
  const cx = pathCenterXAtZ(z);
  const dx = Math.abs(x - cx);
  const baseY = baseElevationAtZ(z);

  // Immortal realm (z in [-556, -286]) has floating island gap drops off-path in outer space!
  const inImmortal = z < -286 && z > -556;
  const pathClearance = 8.4;

  if (inImmortal) {
    const islandWidth = 15.8 + Math.sin(z * 0.085) * 3.5;
    if (dx <= islandWidth) {
      const edgeDrop = Math.max(0, dx - 9.2) * 0.12;
      const micro =
        Math.sin(x * 0.22) * Math.cos(z * 0.22) * 0.28 * Math.min(1, Math.max(0, (dx - 4) / 6));
      return applyStagePad(x, z, baseY - edgeDrop + micro);
    }
    return applyStagePad(x, z, baseY - 16 - (dx - islandWidth) * 0.85);
  }

  // Xuan Abyss & Underworld (z in [-276, -4]): dramatic flanking chasms down to Yellow Springs & Abyssal Rift!
  const inXuanChasm = z < -4 && z > -276;
  if (inXuanChasm && dx > 14.5) {
    const abyssDrop = Math.min(28, (dx - 14.5) * 1.55);
    const jag = Math.sin(x * 0.24 + z * 0.14) * 1.6;
    return applyStagePad(x, z, baseY - abyssDrop + jag);
  }

  // Natural rolling hills & canyon ridges outside the walkable corridor
  const offPath = Math.max(0, dx - pathClearance);
  const ridgeBlend = Math.min(1, offPath / 20);
  const ridgeHeight =
    (Math.sin(x * 0.07 + z * 0.028) * 5.2 +
      Math.cos(x * 0.13 - z * 0.05) * 3.1 +
      Math.pow(offPath * 0.14, 1.35) * 1.45) *
    ridgeBlend;

  const gentlePocket = Math.min(1, Math.max(0, (dx - 16) / 22));
  const softSide =
    (Math.sin(x * 0.16 + z * 0.09) * 0.75 + offPath * 0.08) *
    Math.min(1, offPath / 5) *
    (1 - gentlePocket);

  let h = baseY + softSide + ridgeHeight * gentlePocket;

  // Carve the side trails into the hillside so each detour is walkable
  for (let i = 0; i < SPUR_TRAILS.length; i++) {
    const spur = SPUR_TRAILS[i];
    if (Math.abs(z - spur.z) > 9) continue;
    if (dx < pathClearance - 1) continue;
    if (Math.sign(x - cx) !== spur.side) continue;
    const u = Math.min(1, (dx - pathClearance) / spur.length);
    const centreZ = spur.z + Math.sin(u * 2.6 + spur.seed) * 3.0;
    const w = 1 - smooth01((Math.abs(z - centreZ) - 3.2) / 4.6);
    if (w <= 0.01) continue;
    const target = baseElevationAtZ(spur.z) + u * u * 1.2;
    h = h * (1 - w) + target * w;
  }

  return applyStagePad(x, z, h);
}

export const RELIC_SECRETS: RelicSecret[] = [
  // Realm 0: Mortal Valley (560..280)
  {
    id: 'mortal-hearth',
    realmIndex: 0,
    title: 'Shendao Incense Altar',
    inscription:
      'Villagers tend the harvest lanterns and bow to the Shendaoist herald, trading mortal grain for a spark of peaceful longevity.',
    x: pathCenterXAtZ(524) - 9.5,
    z: 524,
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
    title: 'Record of the Shattered Heavens',
    inscription:
      'The Immortal Realm was never a gentle cloudscape—it was a continent of jade palaces torn apart in outer space during the Godfall War.',
    x: pathCenterXAtZ(-332) + 10.5,
    z: -332,
  },
  {
    id: 'immortal-bell',
    realmIndex: 3,
    title: 'Eulogy of the Nine Sovereigns',
    inscription:
      'When Outer Demon Gods breached the astral dome, Nine Immortal Emperors shattered their own Nascent Souls to sever the titan corpses in void.',
    x: pathCenterXAtZ(-424) - 10.8,
    z: -424,
  },
  {
    id: 'immortal-lotus',
    realmIndex: 3,
    title: 'Spear-Bone of the Void Demon',
    inscription:
      'Look into the starfield: those drifting titan skulls and severed obsidian ribs still leak cold abyssal fire into the broken palaces.',
    x: pathCenterXAtZ(-514) + 10.0,
    z: -514,
  },
  // Realm 4: Divine Apex (-560..-860)
  {
    id: 'divine-crown',
    realmIndex: 4,
    title: 'Crown of the First Sovereign',
    inscription:
      'Above Mortal Dust, Spirit Sects, Underworld Springs, and Astral Ruins stands the Divine Court—waiting for one who comprehends all five.',
    x: pathCenterXAtZ(-628) - 10.5,
    z: -628,
  },
  {
    id: 'divine-chart',
    realmIndex: 4,
    title: 'Astrolabe of the Three Realms',
    inscription:
      'Heaven, Abyss, and Yellow Springs turn upon one wheel; neither Xian nor Mo alone could mend the sky without balance.',
    x: pathCenterXAtZ(-720) + 10.5,
    z: -720,
  },
  {
    id: 'divine-heart',
    realmIndex: 4,
    title: 'Heart of the Eternal Soulstream',
    inscription:
      'From Qi Gathering to Dao Integration, every soul that walked this pilgrimage became a star guiding those still climbing below.',
    x: pathCenterXAtZ(-805),
    z: -805,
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
];

/**
 * Generates waypoints for the Soul Stream spline from Mortal Spawn to Divine Apex.
 */
export function buildSoulStreamWaypoints(): PathWaypoint[] {
  const pts: PathWaypoint[] = [];
  for (let z = 552; z >= -844; z -= 12) {
    const cx = pathCenterXAtZ(z);
    // Drift beside the road, not down its middle: the souls should be a quiet
    // companion at the edge of the path, not a line drawn through the camera.
    const sideDrift = 4.1 + Math.sin(z * 0.045 + 0.6) * 1.7;
    const sx = cx + sideDrift;
    const groundY = groundHeightAt(sx, z);
    const arch = 1.35 + Math.sin(z * 0.05) * 0.38;
    pts.push({
      x: sx,
      y: groundY + arch,
      z,
    });
  }
  const apexY = groundHeightAt(APEX_ALTAR_X, APEX_ALTAR_Z);
  pts.push({ x: APEX_ALTAR_X, y: apexY + 7.5, z: APEX_ALTAR_Z });
  pts.push({ x: APEX_ALTAR_X, y: apexY + 22, z: APEX_ALTAR_Z - 3 });
  return pts;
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
