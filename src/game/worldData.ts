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
    speedBonus: 0.7,
    qiBonus: 20,
  },
  {
    index: 2,
    name: 'Golden Core',
    chinese: '金丹期',
    description: 'Condensing an unbreakable golden elixir above the Xuan Abyss',
    speedBonus: 1.4,
    qiBonus: 45,
  },
  {
    index: 3,
    name: 'Nascent Soul',
    chinese: '元婴期',
    description: 'Shedding mortal gravity to walk among shattered stars and dead gods',
    speedBonus: 2.1,
    qiBonus: 75,
  },
  {
    index: 4,
    name: 'Soul Formation',
    chinese: '化神期',
    description: 'Resonating with shattered heavenly laws across the cosmic void',
    speedBonus: 2.8,
    qiBonus: 110,
  },
  {
    index: 5,
    name: 'Dao Integration',
    chinese: '合道期',
    description: 'Merging breath and spirit with the eternal Soulstream',
    speedBonus: 3.4,
    qiBonus: 150,
  },
  {
    index: 6,
    name: 'Almighty Sovereign',
    chinese: '神庭至尊',
    description: 'Crowned atop the Divine Apex above heavens, abyss, and cosmos',
    speedBonus: 4.0,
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
  if (highestRealmReached >= 3 && (currentZ <= -132 || discoveredCount >= 11)) {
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

export const WORLD_Z_MAX = 186;
export const WORLD_Z_MIN = -256;
export const APEX_ALTAR_Z = -242;
export const APEX_ALTAR_X = 0;
export const APEX_ALTAR_RADIUS = 7.5;

export const REALMS: RealmConfig[] = [
  {
    id: 'mortal',
    index: 0,
    name: 'Mortal Valley',
    chineseTitle: '凡尘落村',
    cultivationRank: 'Qi Gathering · 炼气期',
    zStart: 186,
    zEnd: 95,
    skyTop: '#2b3e58',
    skyHorizon: '#e8a86b',
    fogColor: '#d99e6c',
    fogDensity: 0.008,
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
    zStart: 95,
    zEnd: 5,
    skyTop: '#16454a',
    skyHorizon: '#8fd1ba',
    fogColor: '#7ab9a7',
    fogDensity: 0.0086,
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
    zStart: 5,
    zEnd: -85,
    skyTop: '#0b0e24',
    skyHorizon: '#3c3866',
    fogColor: '#252647',
    fogDensity: 0.0075,
    sunColor: '#a3b3ff',
    sunIntensity: 1.8,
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
    zStart: -85,
    zEnd: -175,
    skyTop: '#02040d',
    skyHorizon: '#101936',
    fogColor: '#090d1f',
    fogDensity: 0.0024,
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
    zStart: -175,
    zEnd: -256,
    skyTop: '#0b0824',
    skyHorizon: '#f6d29c',
    fogColor: '#564770',
    fogDensity: 0.0036,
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
];

export const RELIC_SECRETS: RelicSecret[] = [
  // Realm 0: Mortal
  {
    id: 'mortal-hearth',
    realmIndex: 0,
    title: 'Shendao Incense Altar',
    inscription: 'Villagers tend the harvest lanterns and bow to the Shendaoist herald, trading mortal grain for a spark of peaceful longevity.',
    x: -9.5,
    z: 162,
  },
  {
    id: 'mortal-spear',
    realmIndex: 0,
    title: 'Broken Plough & Spear',
    inscription: 'When spiritual qi first surged through this valley, iron ploughs rusted beside ancient spears—reminding farmers of an older war.',
    x: 11.5,
    z: 129,
  },
  {
    id: 'mortal-stele',
    realmIndex: 0,
    title: 'Shendaoist Wayfarer Stele',
    inscription: 'To step from Qi Gathering to Foundation Establishment, shed earthly haste; every lantern above marks a sect elder who walked before.',
    x: -7.5,
    z: 105,
  },
  // Realm 1: Spiritual
  {
    id: 'spiritual-slip',
    realmIndex: 1,
    title: 'Outer Gate Sword Manual',
    inscription: 'Three thousand Jade Sect disciples drill in unison beneath the bamboo canopy, honing sword-qi before the mountain beasts descend.',
    x: 10,
    z: 74,
  },
  {
    id: 'spiritual-array',
    realmIndex: 1,
    title: 'Yao-Bane Boundary Array',
    inscription: 'Ancient Yao spirit-beasts surge from the untamed peaks; sect cultivators hold the jade formations day and night to guard the pass.',
    x: -11.5,
    z: 42,
  },
  {
    id: 'spiritual-spring',
    realmIndex: 1,
    title: 'Nine-Turn Core Basin',
    inscription: 'Pure mountain qi condenses here to temper the Golden Core, before the road plunges toward the Xuan Abyss.',
    x: 9.5,
    z: 19,
  },
  // Realm 2: Xuan Abyss & Underworld
  {
    id: 'xuan-hilt',
    realmIndex: 2,
    title: 'Sword-Tomb of the Two Paths',
    inscription: 'For ten millennia Xiandaoists and Modaoists bled across these obsidian ridges; their fallen banners still crackle with rival qi.',
    x: -12.5,
    z: -18,
  },
  {
    id: 'xuan-tome',
    realmIndex: 2,
    title: 'Ledger of the Yellow Springs',
    inscription: 'Peer past the eastern cliff: the River of Yellow Springs winds beneath Naihe Bridge, ferrying unquiet souls across the Underworld.',
    x: 13.5,
    z: -45,
  },
  {
    id: 'xuan-dial',
    realmIndex: 2,
    title: 'Seal of the Abyssal Maw',
    inscription: 'Below the western chasm yawns the Demon Abyss—cracked open when a fallen star pierced the world and shattered the sky ladder.',
    x: -8.5,
    z: -71,
  },
  // Realm 3: Shattered Immortal Cosmos (Outer Space)
  {
    id: 'immortal-sandal',
    realmIndex: 3,
    title: 'Record of the Shattered Heavens',
    inscription: 'The Immortal Realm was never a gentle cloudscape—it was a continent of jade palaces torn apart in outer space during the Godfall War.',
    x: 10.5,
    z: -102,
  },
  {
    id: 'immortal-bell',
    realmIndex: 3,
    title: 'Eulogy of the Nine Sovereigns',
    inscription: 'When Outer Demon Gods breached the astral dome, Nine Immortal Emperors shattered their own Nascent Souls to sever the titan corpses in void.',
    x: -11.5,
    z: -132,
  },
  {
    id: 'immortal-lotus',
    realmIndex: 3,
    title: 'Spear-Bone of the Void Demon',
    inscription: 'Look into the starfield: those drifting titan skulls and severed obsidian ribs still leak cold abyssal fire into the broken palaces.',
    x: 10.0,
    z: -158,
  },
  // Realm 4: Divine Apex
  {
    id: 'divine-crown',
    realmIndex: 4,
    title: 'Crown of the First Sovereign',
    inscription: 'Above Mortal Dust, Spirit Sects, Underworld Springs, and Astral Ruins stands the Divine Court—waiting for one who comprehends all five.',
    x: -10.5,
    z: -194,
  },
  {
    id: 'divine-chart',
    realmIndex: 4,
    title: 'Astrolabe of the Three Realms',
    inscription: 'Heaven, Abyss, and Yellow Springs turn upon one wheel; neither Xian nor Mo alone could mend the sky without balance.',
    x: 10.5,
    z: -216,
  },
  {
    id: 'divine-heart',
    realmIndex: 4,
    title: 'Heart of the Eternal Soulstream',
    inscription: 'From Qi Gathering to Dao Integration, every soul that walked this pilgrimage became a star guiding those still climbing below.',
    x: 0,
    z: -231,
  },
];

export const SPIRIT_UPDRAFTS: SpiritUpdraft[] = [
  { id: 'upd-1', realmIndex: 1, x: 0.5, z: 62, radius: 4.5, height: 15, liftAccel: 22 },
  { id: 'upd-2', realmIndex: 1, x: -1.5, z: 10, radius: 5.0, height: 18, liftAccel: 24 },
  { id: 'upd-3', realmIndex: 2, x: 1.5, z: -60, radius: 5.0, height: 20, liftAccel: 25 },
  { id: 'upd-4', realmIndex: 2, x: 0.0, z: -83, radius: 5.5, height: 22, liftAccel: 26 },
  { id: 'upd-5', realmIndex: 3, x: -1.0, z: -116, radius: 5.5, height: 22, liftAccel: 27 },
  { id: 'upd-6', realmIndex: 3, x: 1.0, z: -146, radius: 5.5, height: 24, liftAccel: 28 },
  { id: 'upd-7', realmIndex: 3, x: 0.0, z: -173, radius: 6.0, height: 24, liftAccel: 28 },
];

/**
 * Deterministic X centerline of the winding pilgrimage path at world Z.
 */
export function pathCenterXAtZ(z: number): number {
  if (z >= 158) {
    // Straight open spawn avenue through the village gate
    const t = Math.max(0, Math.min(1, (186 - z) / 28));
    return Math.sin(t * Math.PI * 0.5) * 1.4;
  }
  if (z <= -225) {
    // Straight grand ceremonial approach to the Apex Altar
    const t = Math.max(0, Math.min(1, (z + 256) / 31));
    return Math.sin(t * Math.PI * 0.5) * 1.2 * (1 - (1 - t));
  }
  // Gentle organic winding trail across valleys and ridges
  const wave1 = Math.sin(z * 0.038) * 5.2;
  const wave2 = Math.cos(z * 0.017) * 2.4;
  // Blend smoothly near ends
  const endFadeTop = Math.min(1, Math.max(0, (164 - z) / 18));
  const endFadeBot = Math.min(1, Math.max(0, (z + 234) / 22));
  return (wave1 + wave2) * endFadeTop * endFadeBot;
}

/**
 * Base elevation profile along Z from Mortal Valley (y=0) up to Divine Apex (y=92).
 */
export function baseElevationAtZ(z: number): number {
  // Normalized journey progress u in [0, 1] from z=186 to z=-256
  const u = Math.max(0, Math.min(1, (186 - z) / (186 - -256)));
  // Smooth terraced ascent with gentle plateaus at village, sect, battlefield, cloud islands, apex
  const linear = u * 90;
  const terraceRipple =
    Math.sin(u * Math.PI * 5 * 2) * 0.9 -
    Math.cos(u * Math.PI * 5) * 1.1;

  // Flatten slightly around spawn (z > 155) and Apex Altar (z < -232)
  const spawnFlat = Math.min(1, Math.max(0, (172 - z) / 22));
  const apexFlat = Math.min(1, Math.max(0, (z + 240) / 18));

  let h = (linear + terraceRipple) * spawnFlat;
  if (z <= -234) {
    h = 91.5;
  } else if (apexFlat < 1) {
    h = h * apexFlat + 91.5 * (1 - apexFlat);
  }
  return Math.max(0, h);
}

/**
 * Deterministic terrain height at any (x, z) world position.
 * Keeps the winding main pilgrimage path smooth & flat across +-5.5m,
 * while raising dramatic ridges, bamboo hills, and canyon walls on the flanks.
 */
export function groundHeightAt(x: number, z: number): number {
  const cx = pathCenterXAtZ(z);
  const dx = Math.abs(x - cx);
  const baseY = baseElevationAtZ(z);

  // Immortal realm (z in [-175, -88]) has floating island gap drops off-path!
  const inImmortal = z < -88 && z > -173;
  // Keep path corridor smooth (width ~11m)
  const pathClearance = 5.5;

  if (inImmortal) {
    // Check if near a relic or bridge terrace
    const islandWidth = 15.5 + Math.sin(z * 0.14) * 3.5;
    if (dx <= islandWidth) {
      const edgeDrop = Math.max(0, dx - 9) * 0.12;
      const micro = Math.sin(x * 0.25) * Math.cos(z * 0.25) * 0.25 * Math.min(1, Math.max(0, (dx - 4) / 6));
      return baseY - edgeDrop + micro;
    }
    // Off floating island -> mist cloud abyss below
    return baseY - 14 - (dx - islandWidth) * 0.8;
  }

  // Xuan Abyss & Underworld (z in [-80, 0]): dramatic flanking chasms down to Yellow Springs & Abyssal Rift!
  const inXuanChasm = z < 2 && z > -82;
  if (inXuanChasm && dx > 14.2) {
    const abyssDrop = Math.min(26, (dx - 14.2) * 1.55);
    const jag = Math.sin(x * 0.28 + z * 0.19) * 1.4;
    return baseY - abyssDrop + jag;
  }

  // Natural rolling hills & canyon ridges outside the walkable corridor
  const offPath = Math.max(0, dx - pathClearance);
  const ridgeBlend = Math.min(1, offPath / 14);
  const ridgeHeight =
    (Math.sin(x * 0.08 + z * 0.04) * 4.5 +
      Math.cos(x * 0.14 - z * 0.07) * 2.8 +
      Math.pow(offPath * 0.14, 1.35) * 1.4) *
    ridgeBlend;

  // Keep playable side-pockets (for relics up to dx ~ 16) gently sloped
  const gentlePocket = Math.min(1, Math.max(0, (dx - 16) / 14));
  const softSide =
    (Math.sin(x * 0.18 + z * 0.11) * 0.7 + offPath * 0.08) *
    Math.min(1, offPath / 5) *
    (1 - gentlePocket);

  return baseY + softSide + ridgeHeight * gentlePocket;
}

/**
 * Generates waypoints for the Soul Stream spline from Mortal Spawn to Divine Apex.
 */
export function buildSoulStreamWaypoints(): PathWaypoint[] {
  const pts: PathWaypoint[] = [];
  for (let z = 180; z >= -244; z -= 8) {
    const cx = pathCenterXAtZ(z);
    const groundY = groundHeightAt(cx, z);
    // Gentle floating height above ground, arching higher over updrafts/gaps
    const arch = 2.1 + Math.sin(z * 0.09) * 0.65;
    pts.push({
      x: cx + Math.sin(z * 0.12) * 0.9,
      y: groundY + arch,
      z,
    });
  }
  // Final vertical rise above the Apex Altar
  const apexY = groundHeightAt(0, APEX_ALTAR_Z);
  pts.push({ x: 0, y: apexY + 6.5, z: APEX_ALTAR_Z });
  pts.push({ x: 0, y: apexY + 18, z: APEX_ALTAR_Z - 2 });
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
  // Smooth blend across the final 18 meters before each realm boundary
  const transitionBand = 18;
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
