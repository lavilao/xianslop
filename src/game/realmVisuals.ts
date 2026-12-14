import * as THREE from 'three';
import { getRealmBlendAtZ } from './worldData';

/**
 * Per-realm cinematography: sun placement, exposure, bloom and grade.
 * Blended continuously by player Z so realm crossings feel like weather change.
 */

export interface RealmVisual {
  /** Sun azimuth (radians, 0 = +X, PI/2 = +Z... we derive direction). */
  sunAzimuth: number;
  /** Sun elevation 0..1 (0 horizon, 1 zenith). */
  sunElevation: number;
  /** Sun disc size in dome shader (angular). */
  sunDiscSize: number;
  /** ACES exposure multiplier. */
  exposure: number;
  /** UnrealBloom strength. */
  bloomStrength: number;
  /** Grade saturation multiplier. */
  saturation: number;
  /** Warm/cool lift applied in the grade pass. */
  lift: THREE.Vector3;
  /** Dome cloud density. */
  cloudAmount: number;
  /** Star visibility 0..1. */
  stars: number;
  /** Nebula visibility 0..1. */
  nebula: number;
  /** Ghost aurora band visibility (xuan signature). */
  aurora: number;
  /** Moon instead of sun disc. */
  moon: number;
}

export const REALM_VISUALS: RealmVisual[] = [
  {
    // Mortal dusk - low warm sun, long shadows
    sunAzimuth: -0.9,
    sunElevation: 0.13,
    sunDiscSize: 0.0125,
    exposure: 1.02,
    bloomStrength: 0.42,
    saturation: 1.04,
    lift: new THREE.Vector3(0.012, 0.0, -0.01),
    cloudAmount: 0.55,
    stars: 0.05,
    nebula: 0,
    aurora: 0,
    moon: 0,
  },
  {
    // Spiritual morning mist - soft high sun
    sunAzimuth: 2.3,
    sunElevation: 0.34,
    sunDiscSize: 0.008,
    exposure: 1.06,
    bloomStrength: 0.5,
    saturation: 0.98,
    lift: new THREE.Vector3(-0.006, 0.004, 0.006),
    cloudAmount: 0.42,
    stars: 0.1,
    nebula: 0,
    aurora: 0,
    moon: 0,
  },
  {
    // Xuan night - cold moonlight, aurora
    sunAzimuth: -1.8,
    sunElevation: 0.42,
    sunDiscSize: 0.007,
    exposure: 0.94,
    bloomStrength: 0.66,
    saturation: 1.06,
    lift: new THREE.Vector3(-0.012, -0.004, 0.02),
    cloudAmount: 0.3,
    stars: 0.85,
    nebula: 0.18,
    aurora: 1,
    moon: 1,
  },
  {
    // Immortal void - distant astral glow
    sunAzimuth: 0.6,
    sunElevation: 0.25,
    sunDiscSize: 0.004,
    exposure: 1.12,
    bloomStrength: 0.78,
    saturation: 1.1,
    lift: new THREE.Vector3(0.004, -0.002, 0.012),
    cloudAmount: 0,
    stars: 1,
    nebula: 1,
    aurora: 0,
    moon: 0,
  },
  {
    // Divine radiance - crowned sun
    sunAzimuth: 0.1,
    sunElevation: 0.62,
    sunDiscSize: 0.02,
    exposure: 1.16,
    bloomStrength: 0.62,
    saturation: 1.08,
    lift: new THREE.Vector3(0.02, 0.012, -0.006),
    cloudAmount: 0.2,
    stars: 0.55,
    nebula: 0.3,
    aurora: 0,
    moon: 0,
  },
];

export interface BlendedVisual {
  sunDir: THREE.Vector3;
  visual: RealmVisual;
}

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();

/** Sun direction for a realm visual (normalized, pointing FROM sun TO scene is -dir). */
function sunDirOf(v: RealmVisual, out: THREE.Vector3): THREE.Vector3 {
  const elev = v.sunElevation;
  const az = v.sunAzimuth;
  const horiz = Math.sqrt(Math.max(0.0001, 1 - elev * elev));
  out.set(Math.cos(az) * horiz, elev, Math.sin(az) * horiz).normalize();
  return out;
}

export function blendedVisualAtZ(z: number, outSun: THREE.Vector3): RealmVisual {
  const { a, b, t } = getRealmBlendAtZ(z);
  const va = REALM_VISUALS[a.index];
  const vb = REALM_VISUALS[b.index];
  const lerp = (x: number, y: number) => x + (y - x) * t;
  sunDirOf(va, tmpA);
  sunDirOf(vb, tmpB);
  outSun.copy(tmpA).lerp(tmpB, t).normalize();
  return {
    sunAzimuth: lerp(va.sunAzimuth, vb.sunAzimuth),
    sunElevation: lerp(va.sunElevation, vb.sunElevation),
    sunDiscSize: lerp(va.sunDiscSize, vb.sunDiscSize),
    exposure: lerp(va.exposure, vb.exposure),
    bloomStrength: lerp(va.bloomStrength, vb.bloomStrength),
    saturation: lerp(va.saturation, vb.saturation),
    lift: new THREE.Vector3(
      lerp(va.lift.x, vb.lift.x),
      lerp(va.lift.y, vb.lift.y),
      lerp(va.lift.z, vb.lift.z)
    ),
    cloudAmount: lerp(va.cloudAmount, vb.cloudAmount),
    stars: lerp(va.stars, vb.stars),
    nebula: lerp(va.nebula, vb.nebula),
    aurora: lerp(va.aurora, vb.aurora),
    moon: lerp(va.moon, vb.moon),
  };
}
