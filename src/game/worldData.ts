export type RealmId = 'mortal' | 'spiritual' | 'xuan' | 'immortal' | 'divine';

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
    cultivationRank: 'Mortal Wanderer',
    zStart: 186,
    zEnd: 95,
    skyTop: '#2b3e58',
    skyHorizon: '#e8a86b',
    fogColor: '#d99e6c',
    fogDensity: 0.0085,
    sunColor: '#ffd49c',
    sunIntensity: 2.3,
    hemiSky: '#8faac9',
    hemiGround: '#594230',
    hemiIntensity: 0.75,
    streamColorA: '#7ef9e0',
    streamColorB: '#f7d87c',
    accentHex: '#e8b86d',
    starVisibility: 0.08,
    sunElevation: 0.24,
    subtitle: 'Silent village beneath an amber dusk',
  },
  {
    id: 'spiritual',
    index: 1,
    name: 'Spiritual Mountain',
    chineseTitle: '灵山旧宗',
    cultivationRank: 'Spiritual Initiate',
    zStart: 95,
    zEnd: 5,
    skyTop: '#16454a',
    skyHorizon: '#8fd1ba',
    fogColor: '#7ab9a7',
    fogDensity: 0.0095,
    sunColor: '#e9ffe8',
    sunIntensity: 2.1,
    hemiSky: '#90e0cb',
    hemiGround: '#2e4a3d',
    hemiIntensity: 0.85,
    streamColorA: '#5cffc8',
    streamColorB: '#74d7ff',
    accentHex: '#5eead4',
    starVisibility: 0.15,
    sunElevation: 0.36,
    subtitle: 'Jade mist and shattered sword formations',
  },
  {
    id: 'xuan',
    index: 2,
    name: 'Xuan Abyss',
    chineseTitle: '玄界古战',
    cultivationRank: 'Xuan Seeker',
    zStart: 5,
    zEnd: -85,
    skyTop: '#0c1026',
    skyHorizon: '#3c4375',
    fogColor: '#2d335c',
    fogDensity: 0.0105,
    sunColor: '#98aaff',
    sunIntensity: 1.7,
    hemiSky: '#636ea8',
    hemiGround: '#1a1b2b',
    hemiIntensity: 0.68,
    streamColorA: '#7b9cff',
    streamColorB: '#c88cff',
    accentHex: '#818cf8',
    starVisibility: 0.65,
    sunElevation: 0.16,
    subtitle: 'Ten thousand blades buried in twilight ash',
  },
  {
    id: 'immortal',
    index: 3,
    name: 'Immortal Cloud Sea',
    chineseTitle: '仙域云台',
    cultivationRank: 'Immortal Ascendant',
    zStart: -85,
    zEnd: -175,
    skyTop: '#2c4c7e',
    skyHorizon: '#fce1b6',
    fogColor: '#ebd0ac',
    fogDensity: 0.0068,
    sunColor: '#fff2cf',
    sunIntensity: 2.6,
    hemiSky: '#cfe4ff',
    hemiGround: '#997a5b',
    hemiIntensity: 0.95,
    streamColorA: '#ffe58f',
    streamColorB: '#7af7ff',
    accentHex: '#fbbf24',
    starVisibility: 0.25,
    sunElevation: 0.44,
    subtitle: 'Jade terraces adrift above the endless clouds',
  },
  {
    id: 'divine',
    index: 4,
    name: 'Divine Apex',
    chineseTitle: '神庭天阙',
    cultivationRank: 'Almighty Sovereign',
    zStart: -175,
    zEnd: -256,
    skyTop: '#161138',
    skyHorizon: '#ffdca8',
    fogColor: '#cfb5c9',
    fogDensity: 0.0055,
    sunColor: '#fff7de',
    sunIntensity: 2.9,
    hemiSky: '#e8d4ff',
    hemiGround: '#7a6380',
    hemiIntensity: 1.05,
    streamColorA: '#fff3b0',
    streamColorB: '#d8a6ff',
    accentHex: '#fde68a',
    starVisibility: 0.92,
    sunElevation: 0.56,
    subtitle: 'Colonnade of starlight at the roof of heaven',
  },
];

export const RELIC_SECRETS: RelicSecret[] = [
  // Realm 0: Mortal
  {
    id: 'mortal-hearth',
    realmIndex: 0,
    title: 'Hearthstone of Dust',
    inscription: 'The lanterns still hold faint warmth, though every villager took to the mountain road centuries ago.',
    x: -9.5,
    z: 162,
  },
  {
    id: 'mortal-spear',
    realmIndex: 0,
    title: 'Broken Plough & Spear',
    inscription: 'When spiritual qi first fractured this valley, iron bowed beside jade and never rose again.',
    x: 11.5,
    z: 129,
  },
  {
    id: 'mortal-stele',
    realmIndex: 0,
    title: 'Boundary Stele of the Fallen',
    inscription: 'Here ends mortal soil; beyond the mist, only those who shed fear may climb.',
    x: -7.5,
    z: 105,
  },
  // Realm 1: Spiritual
  {
    id: 'spiritual-slip',
    realmIndex: 1,
    title: 'Outer Gate Jade Slip',
    inscription: 'Three thousand disciples once meditated beneath these bamboo eaves, listening to the mountain breathe.',
    x: 10,
    z: 74,
  },
  {
    id: 'spiritual-array',
    realmIndex: 1,
    title: 'Shattered Sword Array',
    inscription: 'To seal the abyssal fissure, the Sect Elders forged their own spirit blades into a wall of light.',
    x: -11.5,
    z: 42,
  },
  {
    id: 'spiritual-spring',
    realmIndex: 1,
    title: 'Spirit Spring Vessel',
    inscription: 'Pure mountain qi pooled inside this basin until the sky cracked; now only quiet echoes remain.',
    x: 9.5,
    z: 19,
  },
  // Realm 2: Xuan
  {
    id: 'xuan-hilt',
    realmIndex: 2,
    title: 'Colossal Sword Hilt',
    inscription: 'Neither demon nor sage could lift this titan blade after the Sky-Shattering War.',
    x: -12.5,
    z: -18,
  },
  {
    id: 'xuan-tome',
    realmIndex: 2,
    title: 'Ash-Stained Dao Tome',
    inscription: 'We carved our names in Xuan obsidian so heaven might remember we stood our ground.',
    x: 13.5,
    z: -45,
  },
  {
    id: 'xuan-dial',
    realmIndex: 2,
    title: 'Fractured Star-Dial',
    inscription: 'Even in the deepest Xuan night, the Soul Stream bends upward toward an unseen dawn.',
    x: -8.5,
    z: -71,
  },
  // Realm 3: Immortal
  {
    id: 'immortal-sandal',
    realmIndex: 3,
    title: 'Cloud-Stepping Terrace',
    inscription: 'Those who shed mortal weight walked upon mist as though it were carved white marble.',
    x: 10.5,
    z: -102,
  },
  {
    id: 'immortal-bell',
    realmIndex: 3,
    title: 'Echo of the Jade Bell',
    inscription: 'One strike of this bell rang across nine provinces; its final resonance still guides lost souls home.',
    x: -11.5,
    z: -132,
  },
  {
    id: 'immortal-lotus',
    realmIndex: 3,
    title: 'Lotus of Unbroken Qi',
    inscription: 'Immortals raised these sky terraces not to flee the earth, but to mend the bridge to heaven.',
    x: 10.0,
    z: -158,
  },
  // Realm 4: Divine
  {
    id: 'divine-crown',
    realmIndex: 4,
    title: 'Crown of the First Sovereign',
    inscription: 'No ruler ever kept this crown; every sovereign dissolved into the guiding stream.',
    x: -10.5,
    z: -194,
  },
  {
    id: 'divine-chart',
    realmIndex: 4,
    title: 'Star-Chart Monolith',
    inscription: 'Five realms are not a ladder of conquest, but one breath drawn from dust to starlight.',
    x: 10.5,
    z: -216,
  },
  {
    id: 'divine-heart',
    realmIndex: 4,
    title: 'Heart of the Soulstream',
    inscription: 'Every spark you followed was a pilgrim before you—and now your light joins the eternal stream.',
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
