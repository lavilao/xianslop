import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Deterministic PRNG (mulberry32) - identical world on every run. */
export function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Deterministic value noise in [0,1]. */
export function noise2(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  const u = smooth(xf);
  const v = smooth(yf);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

/** Fractal brownian motion, 4 octaves, output in [0,1]. */
export function fbm2(x: number, y: number, octaves = 4): number {
  let value = 0;
  let amplitude = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += noise2(x * freq, y * freq) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    freq *= 2.03;
  }
  return value / norm;
}

/** Triplanar-ish fbm sample for terrain coloring. */
export function terrainNoise(x: number, z: number, scale = 0.06): number {
  return fbm2(x * scale, z * scale, 4);
}

export interface ColoredGeometry {
  geometry: THREE.BufferGeometry;
  /** sRGB hex color painted across all vertices. */
  color: number | string;
}

/** Paints every vertex of a geometry with an sRGB color (converted to linear). */
export function paintGeometry(geometry: THREE.BufferGeometry, color: number | string): THREE.BufferGeometry {
  const count = geometry.attributes.position.count;
  const c = new THREE.Color(color);
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geometry;
}

/** Applies a matrix transform and vertex color, returning a prepared geometry. */
export function prepareGeom(
  geometry: THREE.BufferGeometry,
  matrix: THREE.Matrix4,
  color: number | string,
  shadeVariance = 0
): THREE.BufferGeometry {
  const geo = geometry.clone();
  geo.applyMatrix4(matrix);
  paintGeometry(geo, color);
  if (shadeVariance > 0) {
    // Deterministic per-geometry brightness jitter so scattered props don't clone-stamp.
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = geo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const n = 1 + (noise2(pos.getX(i) * 3.1, pos.getZ(i) * 2.7) - 0.5) * 2 * shadeVariance;
      col.setXYZ(i, col.getX(i) * n, col.getY(i) * n, col.getZ(i) * n);
    }
  }
  return geo;
}

/** Merges colored geometries into one; returns null when the list is empty. */
export function mergeColored(entries: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  const cleaned = entries.map((g) => {
    const geo = g.index ? g.toNonIndexed() : g;
    // Keep only attributes present on all inputs.
    const keep = ['position', 'normal', 'color', 'uv'];
    for (const key of Object.keys(geo.attributes)) {
      if (!keep.includes(key)) geo.deleteAttribute(key);
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    return geo;
  });
  if (cleaned.length === 0) return null;
  const merged = mergeGeometries(cleaned, false);
  return merged;
}

/** Convenience transform builder. */
export function mat4(
  x: number,
  y: number,
  z: number,
  ry = 0,
  s = 1,
  rx = 0,
  rz = 0
): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  const e = new THREE.Euler(rx, ry, rz, 'YXZ');
  m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(s, s, s));
  return m;
}

export function mat4v(
  pos: THREE.Vector3,
  ry: number,
  scale: THREE.Vector3
): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  const e = new THREE.Euler(0, ry, 0, 'YXZ');
  m.compose(pos, new THREE.Quaternion().setFromEuler(e), scale);
  return m;
}

/** Clamps a value into [min, max]. */
export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Smooth lerp helper. */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}
