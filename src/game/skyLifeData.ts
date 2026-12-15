import { baseElevationAtZ, groundHeightAt, pathCenterXAtZ } from './worldData';

/**
 * Sky-life definitions and deterministic trajectories.
 *
 * Two legendary creatures inhabit the pilgrimage route as living wildlife:
 *
 *   - Yunhe Long (the Cloud-River Long): a celestial dragon that rides the
 *     spirit current above Spiritual Mountain. It crosses the valley on a long
 *     aerial route, coiling through the updrafts, and is absent for most of its
 *     cycle before returning out of the cloud sea.
 *   - Wutong Fenghuang: a Fenghuang who roosts in an old wutong grove on the
 *     Mortal Valley hillside, then leaves the perch to soar across the valley
 *     before settling back into the grove.
 *
 * This module is pure data and math (no Three.js) so the routes can be tested
 * without a renderer. The meshes and animation live in skyLife.ts.
 */

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface LongHabitat {
  kind: 'long';
  id: string;
  name: string;
  chinese: string;
  realmIndex: number;
  /** Upstream end of the flight current (higher Z, north). */
  zStart: number;
  /** Downstream end (lower Z), in the direction of the pilgrimage. */
  zEnd: number;
  /** Full sighting period in seconds. */
  cycleSeconds: number;
  /** Seconds the dragon spends crossing the valley in one cycle. */
  crossingSeconds: number;
  /** Metres of clear air above the terrain at the ends of the route. */
  clearanceLow: number;
  /** Metres of clear air above the terrain at the crest of the route. */
  clearanceHigh: number;
  /** Lateral sweep away from the path centreline, in metres. */
  sway: number;
  /** Body segment count (the tail follows the head along the same route). */
  segments: number;
  /** Distance between body segments in metres. */
  segmentSpacing: number;
  /** Body radius at the thickest point, in metres. */
  bodyRadius: number;
}

export interface FenghuangHabitat {
  kind: 'fenghuang';
  id: string;
  name: string;
  chinese: string;
  realmIndex: number;
  groveZ: number;
  /** Side of the pilgrimage road (-1 = west, +1 = east). */
  groveSide: -1 | 1;
  /** Metres from the road centreline to the wutong grove. */
  groveOffset: number;
  /** Height of the tallest wutong perch above the grove ground, in metres. */
  perchHeight: number;
  cycleSeconds: number;
  /** Seconds spent perched before taking off. */
  perchedSeconds: number;
  /** Seconds of the flight loop. */
  flightSeconds: number;
  /** Metres from the grove into the valley reached at the far side of the loop. */
  soarReach: number;
  /** Metres of climb above the perch at the top of the flight. */
  soarHeight: number;
}

export type SkyHabitat = LongHabitat | FenghuangHabitat;

/** Minimum metres the Fenghuang keeps above the hillside while soaring. */
export const FENGHUANG_TERRAIN_CLEARANCE = 7;

export const SKY_HABITATS: SkyHabitat[] = [
  {
    kind: 'long',
    id: 'yunhe-long',
    name: 'Yunhe Long',
    chinese: '云河蛟龙',
    realmIndex: 1,
    zStart: 248,
    zEnd: 42,
    cycleSeconds: 150,
    crossingSeconds: 66,
    clearanceLow: 12,
    clearanceHigh: 20,
    sway: 16,
    segments: 46,
    segmentSpacing: 1.55,
    bodyRadius: 2.05,
  },
  {
    kind: 'fenghuang',
    id: 'wutong-fenghuang',
    name: 'Wutong Fenghuang',
    chinese: '梧桐凤凰',
    realmIndex: 0,
    groveZ: 430,
    groveSide: -1,
    groveOffset: 55,
    perchHeight: 10,
    cycleSeconds: 104,
    perchedSeconds: 30,
    flightSeconds: 48,
    soarReach: 40,
    soarHeight: 15,
  },
];

export function getSkyHabitat(id: string): SkyHabitat {
  const found = SKY_HABITATS.find((h) => h.id === id);
  if (!found) throw new Error(`Unknown sky habitat: ${id}`);
  return found;
}

/** Shortest signed distance on a wrapped interval [0, period). */
function wrap(value: number, period: number): number {
  return ((value % period) + period) % period;
}

function smooth01(v: number): number {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
}

// ---------------------------------------------------------------------------
// Long (celestial dragon)
// ---------------------------------------------------------------------------

/** Route point at parameter u in [0, 1] before the swimming undulation. */
export function longRoutePoint(def: LongHabitat, u: number, out: Vec3Like = { x: 0, y: 0, z: 0 }): Vec3Like {
  const t = Math.max(0, Math.min(1, u));
  const z = def.zStart + (def.zEnd - def.zStart) * t;
  const cx = pathCenterXAtZ(z);
  const x = cx + def.sway * Math.sin(t * Math.PI * 1.6 + 0.7) + def.sway * 0.35 * Math.sin(t * Math.PI * 3.1 + 2.1);
  const clearance = def.clearanceLow + (def.clearanceHigh - def.clearanceLow) * Math.sin(Math.PI * t);
  const terrain = Math.max(baseElevationAtZ(z), groundHeightAt(x, z));
  out.x = x;
  out.y = terrain + clearance;
  out.z = z;
  return out;
}

/** Approximate length of the flight route in metres (64-step polyline). */
export function longRouteLength(def: LongHabitat): number {
  let length = 0;
  const a: Vec3Like = { x: 0, y: 0, z: 0 };
  const b: Vec3Like = { x: 0, y: 0, z: 0 };
  longRoutePoint(def, 0, a);
  const steps = 64;
  for (let i = 1; i <= steps; i++) {
    longRoutePoint(def, i / steps, b);
    length += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    a.x = b.x;
    a.y = b.y;
    a.z = b.z;
  }
  return length;
}

/**
 * Body sample for the dragon at route parameter u and time.
 * Adds a travelling serpentine undulation; the head (u of the sighting) keeps
 * a steadier line so the gaze stays on the route while the body coils behind.
 */
export function longBodyPoint(
  def: LongHabitat,
  u: number,
  elapsed: number,
  out: Vec3Like = { x: 0, y: 0, z: 0 }
): Vec3Like {
  const clamped = Math.max(0, Math.min(1, u));
  longRoutePoint(def, clamped, out);
  const wave = elapsed * 1.15 + clamped * 44;
  const amp = def.bodyRadius * 0.8;
  out.x += Math.sin(wave) * amp;
  out.y += Math.sin(wave * 0.72 + 1.4) * amp * 0.9;
  return out;
}

export interface LongSighting {
  visible: boolean;
  /** Route parameter of the head, 0..1. */
  u: number;
  /** Opacity envelope at the cloud-sea ends of the route, 0..1. */
  fade: number;
  /** Seconds into the crossing (0 when hidden). */
  crossingTime: number;
}

export function longSightingAt(def: LongHabitat, elapsed: number): LongSighting {
  const t = wrap(elapsed, def.cycleSeconds);
  if (t >= def.crossingSeconds) {
    return { visible: false, u: 0, fade: 0, crossingTime: 0 };
  }
  const u = t / def.crossingSeconds;
  const fade = smooth01(u / 0.1) * smooth01((1 - u) / 0.1);
  return { visible: true, u, fade, crossingTime: t };
}

// ---------------------------------------------------------------------------
// Fenghuang
// ---------------------------------------------------------------------------

export interface FenghuangState {
  phase: 'perched' | 'flying';
  x: number;
  y: number;
  z: number;
  /** Direction of travel on the XZ plane (unit vector). */
  headingX: number;
  headingZ: number;
  /** 0 = wings folded on the perch, 1 = wings fully spread. */
  wingOpen: number;
  /** 0..1 progress through the flight loop (0 while perched). */
  flightProgress: number;
  /** Metres above the perch (0 while perched). */
  lift: number;
}

/** Ground position and perch height of the wutong grove. */
export function fenghuangGrove(def: FenghuangHabitat): { x: number; y: number; z: number } {
  const x = pathCenterXAtZ(def.groveZ) + def.groveSide * def.groveOffset;
  return { x, y: groundHeightAt(x, def.groveZ), z: def.groveZ };
}

export function fenghuangStateAt(def: FenghuangHabitat, elapsed: number, out: FenghuangState): FenghuangState {
  const grove = fenghuangGrove(def);
  const cycleTime = wrap(elapsed, def.cycleSeconds);
  const flightStart = def.perchedSeconds;
  const flightEnd = def.perchedSeconds + def.flightSeconds;
  const perchedX = grove.x;
  const perchedY = grove.y + def.perchHeight;
  const perchedZ = grove.z;

  if (cycleTime < flightStart || cycleTime >= flightEnd) {
    const sing = elapsed * 0.23;
    out.phase = 'perched';
    out.x = perchedX + Math.sin(elapsed * 0.9) * 0.08;
    out.y = perchedY;
    out.z = perchedZ + Math.cos(elapsed * 0.7) * 0.06;
    out.headingX = def.groveSide;
    out.headingZ = 0.05;
    out.wingOpen = 0;
    out.flightProgress = 0;
    out.lift = 0;
    // Keep the perched breathe subtle but deterministic.
    out.y += Math.sin(sing) * 0.03;
    return out;
  }

  const s = (cycleTime - flightStart) / def.flightSeconds;
  const theta = s * Math.PI * 2;
  // Loop basis: u points away from the road into the open side valley, v runs along Z.
  const ul = def.groveSide;
  const uz = 0.16;
  const ulLen = Math.hypot(ul, uz);
  const ux = ul / ulLen;
  const uzN = uz / ulLen;
  const vx = -uzN;
  const vz = ux;

  const toward = def.soarReach * (1 - Math.cos(theta)) * 0.5;
  const along = def.soarReach * Math.sin(theta) * 1.15;
  const liftProfile = Math.sin(Math.PI * s);
  const lift = def.soarHeight * Math.pow(Math.max(0, liftProfile), 0.9) + Math.sin(theta * 3) * 1.2 * liftProfile;

  out.phase = 'flying';
  out.x = perchedX + ux * toward + vx * along;
  out.z = perchedZ + uzN * toward + vz * along;
  // Follow the hillside: the bird never clips the slope as it sweeps past.
  const terrain = groundHeightAt(out.x, out.z);
  out.y = Math.max(perchedY + lift, terrain + FENGHUANG_TERRAIN_CLEARANCE);

  // Tangent of the loop for heading; falls back to the valley direction at the ends.
  const dToward = def.soarReach * 0.5 * Math.sin(theta);
  const dAlong = def.soarReach * 1.15 * Math.cos(theta);
  let hx = ux * dToward + vx * dAlong;
  let hz = uzN * dToward + vz * dAlong;
  const hLen = Math.hypot(hx, hz);
  if (hLen < 0.2) {
    hx = def.groveSide;
    hz = 0.1;
    const fallback = Math.hypot(hx, hz);
    hx /= fallback;
    hz /= fallback;
  } else {
    hx /= hLen;
    hz /= hLen;
  }
  out.headingX = hx;
  out.headingZ = hz;

  // Wings open quickly after launch and fold just before landing.
  out.wingOpen = Math.min(smooth01(s / 0.1), smooth01((1 - s) / 0.1));
  out.flightProgress = s;
  out.lift = out.y - perchedY;
  return out;
}

/**
 * True when a viewer at z can plausibly see the creature's habitat, used to
 * skip animation and drawing entirely for distant regions.
 */
export function skyHabitatInView(def: SkyHabitat, viewerZ: number): boolean {
  if (def.kind === 'long') {
    return viewerZ > def.zEnd - 170 && viewerZ < def.zStart + 150;
  }
  return Math.abs(viewerZ - def.groveZ) < 230;
}
