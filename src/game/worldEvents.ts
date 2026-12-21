import { pathCenterXAtZ } from './worldData';

export type WorldEventId =
  | 'mortal-lantern-procession'
  | 'spiritual-boundary-clash'
  | 'xuan-seal-surge'
  | 'immortal-star-fall';

export type WorldEventPhase = 'dormant' | 'approach' | 'peak' | 'aftermath';

export interface WorldEventDef {
  id: WorldEventId;
  realmIndex: number;
  title: string;
  anchorX: number;
  anchorZ: number;
  cycleSeconds: number;
  phaseOffset: number;
  approachFrac: number;
  peakFrac: number;
  aftermathFrac: number;
}

export interface WorldEventState {
  id: WorldEventId;
  phase: WorldEventPhase;
  cycleProgress: number; // 0..1
  phaseProgress: number; // 0..1 within current phase
  intensity: number; // 0..1
  aftermathIntensity: number; // 0..1 lingering environmental trace
  detailTier: 'full' | 'distant' | 'dormant';
}

export const WORLD_EVENTS: WorldEventDef[] = [
  {
    id: 'mortal-lantern-procession',
    realmIndex: 0,
    title: 'Evening River Lantern Procession',
    anchorX: pathCenterXAtZ(496) + 12,
    anchorZ: 496,
    cycleSeconds: 48,
    phaseOffset: 0.1,
    approachFrac: 0.25,
    peakFrac: 0.35,
    aftermathFrac: 0.22,
  },
  {
    id: 'spiritual-boundary-clash',
    realmIndex: 1,
    title: 'Sect–Yao Boundary Array Flare',
    anchorX: pathCenterXAtZ(142) - 14,
    anchorZ: 142,
    cycleSeconds: 56,
    phaseOffset: 0.35,
    approachFrac: 0.2,
    peakFrac: 0.3,
    aftermathFrac: 0.25,
  },
  {
    id: 'xuan-seal-surge',
    realmIndex: 2,
    title: 'Abyssal Seal Surge',
    anchorX: pathCenterXAtZ(-222) - 34,
    anchorZ: -222,
    cycleSeconds: 52,
    phaseOffset: 0.6,
    approachFrac: 0.22,
    peakFrac: 0.28,
    aftermathFrac: 0.28,
  },
  {
    id: 'immortal-star-fall',
    realmIndex: 3,
    title: 'Astral Star-Fall Across the Void',
    anchorX: pathCenterXAtZ(-424),
    anchorZ: -424,
    cycleSeconds: 44,
    phaseOffset: 0.0,
    approachFrac: 0.18,
    peakFrac: 0.32,
    aftermathFrac: 0.3,
  },
];

export function evaluateWorldEvent(
  def: WorldEventDef,
  elapsed: number,
  playerX: number,
  playerZ: number
): WorldEventState {
  const dist = Math.hypot(playerX - def.anchorX, playerZ - def.anchorZ);
  const detailTier = dist <= 180 ? 'full' : dist <= 360 ? 'distant' : 'dormant';

  const cycleProgress = ((elapsed / def.cycleSeconds) + def.phaseOffset) % 1;
  const normalized = cycleProgress < 0 ? cycleProgress + 1 : cycleProgress;

  const endApproach = def.approachFrac;
  const endPeak = endApproach + def.peakFrac;
  const endAftermath = endPeak + def.aftermathFrac;

  let phase: WorldEventPhase = 'dormant';
  let phaseProgress = 0;
  let intensity = 0;
  let aftermathIntensity = 0;

  if (normalized < endApproach) {
    phase = 'approach';
    phaseProgress = normalized / def.approachFrac;
    intensity = phaseProgress * 0.65;
  } else if (normalized < endPeak) {
    phase = 'peak';
    phaseProgress = (normalized - endApproach) / def.peakFrac;
    intensity = 0.65 + Math.sin(phaseProgress * Math.PI) * 0.35;
  } else if (normalized < endAftermath) {
    phase = 'aftermath';
    phaseProgress = (normalized - endPeak) / def.aftermathFrac;
    intensity = (1 - phaseProgress) * 0.2;
    aftermathIntensity = 1 - phaseProgress * 0.85;
  } else {
    phase = 'dormant';
    phaseProgress = (normalized - endAftermath) / Math.max(0.01, 1 - endAftermath);
    aftermathIntensity = Math.max(0, 0.15 * (1 - phaseProgress));
  }

  return {
    id: def.id,
    phase,
    cycleProgress: normalized,
    phaseProgress,
    intensity,
    aftermathIntensity,
    detailTier,
  };
}
