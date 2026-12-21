import { groundHeightAt, pathCenterXAtZ } from './worldData';

export type MythicSymbol =
  | 'Qinglong'
  | 'Fenghuang'
  | 'Qilin'
  | 'Jinli'
  | 'Xuanwu'
  | 'Kun'
  | 'Baihu'
  | 'SpiritDeer'
  | 'CelestialFox';

export type CreatureDetailTier = 'full' | 'silhouette' | 'dormant';

export type QilinBehaviorMode = 'grazing' | 'regard' | 'blessing' | 'startled_fade';

export interface MythicSighting {
  id: string;
  symbol: MythicSymbol;
  realmIndex: number;
  title: string;
  chineseTitle: string;
  habitat: string;
  observation: string;
  x: number;
  z: number;
  /** Radius for peaceful proximity observation (or wider radius with Spirit Pulse [F]). */
  observeRadius: number;
  pulseRadius: number;
}

export interface DragonLifecycleState {
  phaseName: 'mist_emerge' | 'soaring_sweep' | 'sacred_coil' | 'cloud_ascent';
  speedMultiplier: number;
  altitudeOffset: number;
  swayScale: number;
  detailTier: CreatureDetailTier;
}

export interface FenghuangLifecycleState {
  phaseName: 'sunrise_soar' | 'harmonic_spiral' | 'bough_hover';
  speedMultiplier: number;
  pairSeparation: number;
  hoverHeightOffset: number;
  featherDropInterval: number;
  detailTier: CreatureDetailTier;
}

export interface QilinReactionState {
  mode: QilinBehaviorMode;
  mistOpacity: number;
  auraIntensity: number;
  headTurnWeight: number;
  stepBobScale: number;
}

export const MYTHIC_SIGHTINGS: MythicSighting[] = [
  {
    id: 'sighting-jinli-gate',
    symbol: 'Jinli',
    realmIndex: 0,
    title: 'Spirit Carp of the Reed Ford',
    chineseTitle: '锦鲤跃津',
    habitat: 'Mortal Valley Riverbend & Stone Arch Bridge',
    observation:
      'Gilded river carp leap through cold spray beneath the stone arch, echoing the old saying that a thousand leaps awaken a dragon vein.',
    x: pathCenterXAtZ(476) + 22,
    z: 476,
    observeRadius: 13,
    pulseRadius: 24,
  },
  {
    id: 'sighting-fenghuang-bough',
    symbol: 'Fenghuang',
    realmIndex: 1,
    title: 'Paired Fenghuang Over the Sunrise Ridge',
    chineseTitle: '凤凰于飞',
    habitat: 'Mortal–Spiritual Sunrise Crest & Sacred Pines',
    observation:
      'Feng and Huang wheel in silent harmony above the dawn ridges, shedding warm amber motes where qi first thickens in the valley air.',
    x: pathCenterXAtZ(265),
    z: 265,
    observeRadius: 26,
    pulseRadius: 48,
  },
  {
    id: 'sighting-qilin-hermitage',
    symbol: 'Qilin',
    realmIndex: 1,
    title: 'Jade Qilin of the Herb Terrace',
    chineseTitle: '瑞麟踏青',
    habitat: 'Cloud-Bridge Herb Hermitage',
    observation:
      'An elusive antlered Qilin steps lightly upon phantom lotus-ripples beside the alchemy garden, bowing only when greeted with calm spirit resonance.',
    x: pathCenterXAtZ(173.5) + 39.5,
    z: 173.5,
    observeRadius: 11,
    pulseRadius: 24,
  },
  {
    id: 'sighting-qinglong-waterfall',
    symbol: 'Qinglong',
    realmIndex: 1,
    title: 'Azure Long of the Cloud-Sea Peaks',
    chineseTitle: '青龙行云',
    habitat: 'Spiritual Mountain Waterfalls & Cloud Gorge',
    observation:
      'Without wings yet riding the mountain mist, the Eastern Azure Dragon coils between waterfall spray and high karst spires.',
    x: pathCenterXAtZ(150),
    z: 150,
    observeRadius: 32,
    pulseRadius: 58,
  },
  {
    id: 'sighting-xuanwu-springs',
    symbol: 'Xuanwu',
    realmIndex: 2,
    title: 'Ancient Xuanwu in Yellow Springs Mist',
    chineseTitle: '玄武潜渊',
    habitat: 'Eastern Yellow Springs River & Naihe Mist',
    observation:
      'In the jade mist of Yellow Springs between the Naihe arches, a mountain-backed tortoise entwined with an abyssal serpent surfaces silently.',
    x: pathCenterXAtZ(-140) + 14,
    z: -152,
    observeRadius: 24,
    pulseRadius: 48,
  },
  {
    id: 'sighting-kun-cosmos',
    symbol: 'Kun',
    realmIndex: 3,
    title: 'Astral Kun Beyond the Broken Isles',
    chineseTitle: '星渊玄鲲',
    habitat: 'Shattered Immortal Cosmos Void',
    observation:
      'A colossal luminous leviathan of the outer dark swims serenely beneath the drifting jade sanctuaries, older than the shattered palaces above it.',
    x: pathCenterXAtZ(-410) + 18,
    z: -410,
    observeRadius: 34,
    pulseRadius: 62,
  },
  {
    id: 'sighting-baihu-ridge',
    symbol: 'Baihu',
    realmIndex: 2,
    title: 'White Tiger of the Western Basalt Crest',
    chineseTitle: '白虎镇西',
    habitat: 'Western Ridge Overlooking Xuan Battlefield',
    observation:
      'An ivory-striped guardian tiger paces silently along the obsidian western rim, watching the rusted swords and chained peak below with unblinking golden eyes.',
    x: pathCenterXAtZ(-84) - 24,
    z: -84,
    observeRadius: 15,
    pulseRadius: 30,
  },
  {
    id: 'sighting-spirit-deer',
    symbol: 'SpiritDeer',
    realmIndex: 1,
    title: 'Mist-Antlered Spirit Deer Herd',
    chineseTitle: '灵鹿栖岚',
    habitat: 'Spirit-Mist Beastwood Sanctuary (Outer East)',
    observation:
      'Beyond the Jade Sect terraces, a herd of jade-antlered Spirit Deer roams the outer mistwood—scattering softly if rushed, grazing quietly when watched from afar.',
    x: pathCenterXAtZ(162) + 94,
    z: 162,
    observeRadius: 18,
    pulseRadius: 34,
  },
  {
    id: 'sighting-celestial-fox',
    symbol: 'CelestialFox',
    realmIndex: 0,
    title: 'Ivory Fox of the Old Terraces',
    chineseTitle: '玉狐巡田',
    habitat: 'Cloud-Step Rice Hamlets & Western Ridge Cave',
    observation:
      'A slender ivory-and-crimson fox pauses atop the outer irrigation walls, ears turned toward passing wind-chimes before slipping effortlessly into the high grass.',
    x: pathCenterXAtZ(406) + 98,
    z: 406,
    observeRadius: 15,
    pulseRadius: 28,
  },
];

export function resolveDetailTier(distToPlayer: number): CreatureDetailTier {
  if (distToPlayer <= 220) return 'full';
  if (distToPlayer <= 420) return 'silhouette';
  return 'dormant';
}

export function evaluateDragonLifecycle(
  elapsed: number,
  phaseOffset: number,
  distToPlayer: number
): DragonLifecycleState {
  const cycle = (elapsed * 0.045 + phaseOffset) % 1;
  let phaseName: DragonLifecycleState['phaseName'] = 'soaring_sweep';
  let speedMultiplier = 1.0;
  let altitudeOffset = 0;
  let swayScale = 1.0;

  if (cycle < 0.22) {
    phaseName = 'mist_emerge';
    const local = cycle / 0.22;
    speedMultiplier = 0.85;
    altitudeOffset = -4.5 + Math.sin(local * Math.PI * 0.5) * 4.5;
    swayScale = 0.82;
  } else if (cycle < 0.58) {
    phaseName = 'soaring_sweep';
    speedMultiplier = 1.12;
    altitudeOffset = Math.sin((cycle - 0.22) * 8.5) * 2.2;
    swayScale = 1.05;
  } else if (cycle < 0.82) {
    phaseName = 'sacred_coil';
    const local = (cycle - 0.58) / 0.24;
    speedMultiplier = 0.72;
    altitudeOffset = -2.4 * Math.sin(local * Math.PI);
    swayScale = 1.24;
  } else {
    phaseName = 'cloud_ascent';
    const local = (cycle - 0.82) / 0.18;
    speedMultiplier = 0.96;
    altitudeOffset = Math.sin(local * Math.PI * 0.5) * 5.2;
    swayScale = 0.92;
  }

  return {
    phaseName,
    speedMultiplier,
    altitudeOffset,
    swayScale,
    detailTier: resolveDetailTier(distToPlayer),
  };
}

export function evaluateFenghuangLifecycle(
  elapsed: number,
  phaseOffset: number,
  distToPlayer: number
): FenghuangLifecycleState {
  const cycle = (elapsed * 0.055 + phaseOffset) % 1;
  if (cycle < 0.52) {
    return {
      phaseName: 'sunrise_soar',
      speedMultiplier: 1.05,
      pairSeparation: 3.4,
      hoverHeightOffset: 0,
      featherDropInterval: 0.26,
      detailTier: resolveDetailTier(distToPlayer),
    };
  }
  if (cycle < 0.8) {
    const local = (cycle - 0.52) / 0.28;
    return {
      phaseName: 'harmonic_spiral',
      speedMultiplier: 0.78,
      pairSeparation: 2.2 + Math.sin(local * Math.PI * 2) * 0.65,
      hoverHeightOffset: Math.sin(local * Math.PI) * 2.6,
      featherDropInterval: 0.18,
      detailTier: resolveDetailTier(distToPlayer),
    };
  }
  const local = (cycle - 0.8) / 0.2;
  return {
    phaseName: 'bough_hover',
    speedMultiplier: 0.34,
    pairSeparation: 1.75,
    hoverHeightOffset: -3.2 * Math.sin(local * Math.PI),
    featherDropInterval: 0.42,
    detailTier: resolveDetailTier(distToPlayer),
  };
}

export function evaluateQilinReaction(
  distToPlayer: number,
  playerDashing: boolean,
  pulseActive: boolean
): QilinReactionState {
  if (playerDashing && distToPlayer < 14.0) {
    return {
      mode: 'startled_fade',
      mistOpacity: 0.28,
      auraIntensity: 0.25,
      headTurnWeight: 0.0,
      stepBobScale: 1.55,
    };
  }
  if (distToPlayer < 5.5) {
    return {
      mode: 'startled_fade',
      mistOpacity: 0.34,
      auraIntensity: 0.3,
      headTurnWeight: 0.15,
      stepBobScale: 1.4,
    };
  }
  if (pulseActive && distToPlayer <= 24.0) {
    return {
      mode: 'blessing',
      mistOpacity: 1.0,
      auraIntensity: 1.0,
      headTurnWeight: 1.0,
      stepBobScale: 0.35,
    };
  }
  if (distToPlayer <= 17.0) {
    return {
      mode: 'regard',
      mistOpacity: 1.0,
      auraIntensity: 0.62,
      headTurnWeight: 0.85,
      stepBobScale: 0.2,
    };
  }
  return {
    mode: 'grazing',
    mistOpacity: 1.0,
    auraIntensity: 0.35,
    headTurnWeight: 0.0,
    stepBobScale: 0.9,
  };
}

export function findNearestMythicSighting(
  x: number,
  z: number,
  discoveredIds: string[]
): MythicSighting | null {
  let best: MythicSighting | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < MYTHIC_SIGHTINGS.length; i++) {
    const s = MYTHIC_SIGHTINGS[i];
    if (discoveredIds.includes(s.id)) continue;
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

export function qilinAnchorPosition(site: 'hermitage' | 'sanctuary'): { x: number; y: number; z: number } {
  if (site === 'hermitage') {
    const z = 173.5;
    const x = pathCenterXAtZ(z) + 39.5;
    return { x, y: groundHeightAt(x, z), z };
  }
  const z = -403.5;
  const x = pathCenterXAtZ(z) + 39.5;
  return { x, y: groundHeightAt(x, z), z };
}

export function baihuAnchorPosition(): { x: number; y: number; z: number } {
  const z = -84;
  const x = pathCenterXAtZ(z) - 24;
  return { x, y: groundHeightAt(x, z), z };
}
