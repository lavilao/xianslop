import * as THREE from 'three';
import {
  APEX_ALTAR_Z,
  getRealmBlendAtZ,
  groundHeightAt,
  pathCenterXAtZ,
} from './worldData';
import { makeRng, noise2 } from './geoutils';

/**
 * The Soulstream: a river of spirit-light that flows along the pilgrim road,
 * guiding the player from the mortal village to the Divine Apex.
 *
 * Three layers, all deterministic:
 *  1. Ribbon     — additive flowing light-tube along a meandering spine.
 *  2. Swimmers   — motes orbiting the spine, drifting toward the apex.
 *  3. Ambience   — a soft cloud of dust that follows the player.
 * Plus an event pool (bursts) and pulse rings for feedback moments.
 */

export interface SoulStreamSystem {
  group: THREE.Group;
  spawnBurst: (x: number, y: number, z: number, colorHex: number, count?: number) => void;
  triggerPulseWave: (x: number, y: number, z: number, colorHex: number) => void;
  update: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    pulseAge: number,
    brightnessScale: number
  ) => void;
  dispose: () => void;
}

// Per-realm stream tints (hex); rendered HDR via multiplier in update.
const STREAM_COLORS: number[] = [
  0xffd9a0, // mortal: harvest gold
  0x9efbe6, // spirit: jade qi
  0x9a7dff, // xuan: ghostfire violet
  0x8fd8ff, // immortal: starlight blue
  0xffe9b8, // divine: radiant gold-white
];

const SPINE_START_Z = 188;
const SPINE_STEP = 1.35;

interface SpinePoint {
  x: number;
  y: number;
  z: number;
  s: number; // cumulative arc length
}

function buildSpine(): SpinePoint[] {
  const pts: SpinePoint[] = [];
  let s = 0;
  let prev: SpinePoint | null = null;
  for (let z = SPINE_START_Z; z >= APEX_ALTAR_Z - 3; z -= SPINE_STEP) {
    const cx = pathCenterXAtZ(z);
    // Meander: broad noise sweep + fine wiggle, so the stream snakes like a river.
    const meander = noise2(z * 0.035, 7.7) * 6.4 - 3.2;
    const wiggle = Math.sin(z * 0.21 + noise2(z * 0.05, 3.3) * 6.0) * 0.8;
    const x = cx + meander + wiggle;
    const groundY = groundHeightAt(x, z);
    // The stream floats above the terrain, arching over chasms and rising
    // into the sky near the apex altar.
    const gap = groundY < -6 ? 5.2 : 2.3;
    const arch = gap + Math.sin(z * 0.08 + 1.2) * 0.75 + noise2(z * 0.03, 11.1) * 1.4;
    const apexLift = z < -236 ? (-236 - z) * 2.8 : 0;
    const p: SpinePoint = { x, y: groundY + arch + apexLift, z, s: 0 };
    if (prev) {
      s += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z);
      p.s = s;
    }
    pts.push(p);
    prev = p;
  }
  // Terminal rise above the altar (vertical column of light).
  const apexX = pathCenterXAtZ(APEX_ALTAR_Z);
  const apexGround = groundHeightAt(apexX, APEX_ALTAR_Z);
  const tail: Array<[number, number]> = [
    [apexX, apexGround + 4.5],
    [apexX, apexGround + 9],
    [apexX, apexGround + 14],
  ];
  for (const [tx, ty] of tail) {
    const last = pts[pts.length - 1];
    const p: SpinePoint = { x: tx, y: ty, z: APEX_ALTAR_Z - 2.5, s: 0 };
    s += Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z);
    p.s = s;
    pts.push(p);
  }
  return pts;
}

const SPINE = buildSpine();
const TOTAL_S = SPINE[SPINE.length - 1].s;

function spineAt(s: number, out: THREE.Vector3): THREE.Vector3 {
  // Spine arc length is monotonic; binary search for the segment.
  let lo = 0;
  let hi = SPINE.length - 1;
  if (s <= 0) {
    out.set(SPINE[0].x, SPINE[0].y, SPINE[0].z);
    return out;
  }
  if (s >= TOTAL_S) {
    const t = SPINE[SPINE.length - 1];
    out.set(t.x, t.y, t.z);
    return out;
  }
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (SPINE[mid].s <= s) lo = mid;
    else hi = mid;
  }
  const a = SPINE[lo];
  const b = SPINE[hi];
  const t = (s - a.s) / Math.max(0.0001, b.s - a.s);
  out.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
  return out;
}

/** Project a world position onto the spine's arc-length parameter. */
function projectS(x: number, _y: number, z: number): number {
  // Spine z is monotonic decreasing: walk from a cached index for O(1) typical.
  let best = 0;
  let bestD = Infinity;
  // Coarse scan every 8th point, then refine.
  const step = 8;
  let i = 0;
  for (; i < SPINE.length; i += step) {
    const d = Math.abs(SPINE[i].z - z);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const from = Math.max(0, best - step);
  const to = Math.min(SPINE.length - 1, best + step);
  for (let j = from; j <= to; j++) {
    const d = Math.abs(SPINE[j].z - z) + Math.abs(SPINE[j].x - x) * 0.15;
    if (d < bestD) {
      bestD = d;
      best = j;
    }
  }
  return SPINE[best].s;
}

// ---------------------------------------------------------------------------
// Shared point shader (used by swimmers, ambience and bursts)
// ---------------------------------------------------------------------------

const POINT_VERT = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
uniform float uScale;
varying vec3 vColor;
varying float vAlpha;
varying float vDist;
void main() {
  vColor = aColor;
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDist = -mv.z;
  gl_PointSize = clamp(aSize * uScale / max(0.6, vDist), 1.0, 64.0);
  gl_Position = projectionMatrix * mv;
}
`;

const POINT_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform float uBrightness;
varying vec3 vColor;
varying float vAlpha;
varying float vDist;
void main() {
  vec2 uv = gl_PointCoord;
  float a = texture2D(uMap, uv).a;
  if (a * vAlpha < 0.01) discard;
  float fade = 1.0 - smoothstep(42.0, 105.0, vDist);
  gl_FragColor = vec4(vColor * uBrightness, a * vAlpha * fade);
}
`;

function makePointMaterial(
  map: THREE.Texture | null,
  scale: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uScale: { value: scale },
      uBrightness: { value: 1.0 },
    },
    vertexShader: POINT_VERT,
    fragmentShader: POINT_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

interface PointCloud {
  points: THREE.Points;
  geo: THREE.BufferGeometry;
  pos: THREE.BufferAttribute;
  col: THREE.BufferAttribute;
  alpha: THREE.BufferAttribute;
  size: THREE.BufferAttribute;
  mat: THREE.ShaderMaterial;
}

function makePointCloud(count: number, map: THREE.Texture | null, scale: number): PointCloud {
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const col = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const alpha = new THREE.BufferAttribute(new Float32Array(count), 1);
  const size = new THREE.BufferAttribute(new Float32Array(count), 1);
  pos.setUsage(THREE.DynamicDrawUsage);
  col.setUsage(THREE.DynamicDrawUsage);
  alpha.setUsage(THREE.DynamicDrawUsage);
  size.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  geo.setAttribute('aColor', col);
  geo.setAttribute('aAlpha', alpha);
  geo.setAttribute('aSize', size);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const mat = makePointMaterial(map, scale);
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, geo, pos, col, alpha, size, mat };
}

// ---------------------------------------------------------------------------
// Ribbon mesh
// ---------------------------------------------------------------------------

const RIBBON_VERT = /* glsl */ `
uniform float uTotalS;
varying float vArc;
varying float vDist;
varying vec2 vUvR;
void main() {
  vUvR = uv;
  vArc = uv.x * uTotalS;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const RIBBON_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPlayerS;
uniform vec3 uColor;
uniform float uBoost;
uniform float uBrightness;
uniform sampler2D uNoise;
varying float vArc;
varying float vDist;
varying vec2 vUvR;
void main() {
  // Flowing bands along the tube.
  float flow = vUvR.x * 110.0 - uTime * 0.55;
  float stripes = texture2D(uNoise, vec2(flow, vUvR.y * 2.5)).r;
  float sparkle = texture2D(uNoise, vec2(vUvR.x * 310.0 - uTime * 1.6, vUvR.y * 9.0)).r;
  // Window: bright 8m ahead of the player, fading behind and far ahead.
  float behind = smoothstep(uPlayerS - 14.0, uPlayerS + 4.0, vArc);
  float ahead = 1.0 - smoothstep(uPlayerS + 34.0, uPlayerS + 92.0, vArc);
  float distFade = 1.0 - smoothstep(60.0, 135.0, vDist);
  float ring = 1.0 - smoothstep(0.18, 0.5, abs(vUvR.y - 0.5));
  float intensity = (0.4 + stripes * 0.75 + sparkle * 0.35) * behind * ahead * distFade * (0.5 + ring * 0.5);
  float alpha = intensity * uBoost;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(uColor * uBrightness, alpha * 0.58);
}
`;

// ---------------------------------------------------------------------------
// Pulse rings
// ---------------------------------------------------------------------------

const RING_VERT = /* glsl */ `
varying float vDist;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const RING_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uAge;   // 0..1 life of the ring
varying float vDist;
void main() {
  float fall = (1.0 - uAge);
  float a = fall * fall * 0.7;
  float fade = 1.0 - smoothstep(20.0, 90.0, vDist);
  gl_FragColor = vec4(uColor * (1.2 + uAge * 2.0), a * fade);
}
`;

interface PulseRing {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  active: boolean;
  x: number;
  y: number;
  z: number;
}

function makeRing(): PulseRing {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x9efbe6) },
      uAge: { value: 0 },
    },
    vertexShader: RING_VERT,
    fragmentShader: RING_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const geo = new THREE.TorusGeometry(1, 0.055, 6, 56);
  geo.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  return { mesh, mat, age: 0, active: false, x: 0, y: 0, z: 0 };
}

// ---------------------------------------------------------------------------
// Bursts
// ---------------------------------------------------------------------------

const BURST_POOL = 260;
const BURST_LIFE = 1.15;

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  r: number;
  g: number;
  b: number;
}

// ---------------------------------------------------------------------------
// Swimmers (motes orbiting the spine)
// ---------------------------------------------------------------------------

interface Swimmer {
  s: number;
  speed: number;
  lateralAmp: number;
  lateralPhase: number;
  lateralFreq: number;
  yOff: number;
  yPhase: number;
  size: number;
  alpha: number;
}

const SWIMMER_COUNT = 900;
const MOTE_COUNT = 170;

// ---------------------------------------------------------------------------
// System
// ---------------------------------------------------------------------------

function makeSoftDiscTexture(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSoulStreamSystem(): SoulStreamSystem {
  const group = new THREE.Group();
  group.name = 'soulstream';

  const sprite = makeSoftDiscTexture();

  // -- Ribbon ---------------------------------------------------------------
  const spineVecs = SPINE.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(spineVecs, false, 'catmullrom', 0.3);
  const tubeGeo = new THREE.TubeGeometry(curve, Math.min(400, spineVecs.length * 2), 0.5, 5, false);
  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPlayerS: { value: 0 },
      uColor: { value: new THREE.Color(STREAM_COLORS[0]) },
      uBoost: { value: 1 },
      uBrightness: { value: 2.0 },
      uTotalS: { value: TOTAL_S },
      uNoise: { value: null },
    },
    vertexShader: RIBBON_VERT,
    fragmentShader: RIBBON_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ribbon = new THREE.Mesh(tubeGeo, ribbonMat);
  ribbon.frustumCulled = false;
  group.add(ribbon);

  // Flow noise texture (shared, deterministic).
  const noiseTex = makeFlowNoiseTexture();
  ribbonMat.uniforms.uNoise.value = noiseTex;

  // -- Swimmers ---------------------------------------------------------------
  const swimmers = makePointCloud(SWIMMER_COUNT, sprite, 540);
  group.add(swimmers.points);
  const swimmerData: Swimmer[] = [];
  const rngS = makeRng(9117);
  const tmpVec = new THREE.Vector3();
  for (let i = 0; i < SWIMMER_COUNT; i++) {
    swimmerData.push({
      s: rngS() * TOTAL_S,
      speed: 3.4 + rngS() * 4.2,
      lateralAmp: 0.55 + rngS() * 1.15,
      lateralPhase: rngS() * Math.PI * 2,
      lateralFreq: 0.7 + rngS() * 1.3,
      yOff: (rngS() - 0.5) * 1.7,
      yPhase: rngS() * Math.PI * 2,
      size: 0.5 + rngS() * 1.5,
      alpha: 0.65 + rngS() * 0.35,
    });
  }

  // -- Ambience ----------------------------------------------------------------
  const motes = makePointCloud(MOTE_COUNT, sprite, 430);
  group.add(motes.points);
  const moteData: Array<{ x: number; y: number; z: number; vy: number; phase: number; size: number }> = [];
  const rngM = makeRng(9118);
  for (let i = 0; i < MOTE_COUNT; i++) {
    moteData.push({
      x: 0,
      y: -999,
      z: 0,
      vy: 0.15 + rngM() * 0.5,
      phase: rngM() * Math.PI * 2,
      size: 0.35 + rngM() * 0.9,
    });
  }
  let motesSeeded = false;

  // -- Bursts -------------------------------------------------------------------
  const bursts = makePointCloud(BURST_POOL, sprite, 540);
  group.add(bursts.points);
  const burstData: BurstParticle[] = [];
  const rngB = makeRng(9119);
  for (let i = 0; i < BURST_POOL; i++) {
    burstData.push({
      x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0,
      life: 0, maxLife: 1, size: 0,
      r: 1, g: 1, b: 1,
    });
    bursts.alpha.setX(i, 0);
  }
  let burstCursor = 0;
  const burstColor = new THREE.Color();

  // -- Pulse rings ---------------------------------------------------------------
  const rings: PulseRing[] = [makeRing(), makeRing(), makeRing()];
  for (const r of rings) group.add(r.mesh);
  let ringCursor = 0;

  // -- Scratch state ---------------------------------------------------------------
  const colorA = new THREE.Color();
  const colorB = new THREE.Color();
  const streamColor = new THREE.Color(STREAM_COLORS[0]);
  let boost = 1;
  let boostGlow = 1;
  let cachedPlayerS = 0;

  function realmColorAt(z: number, out: THREE.Color): THREE.Color {
    const blend = getRealmBlendAtZ(z);
    colorA.setHex(STREAM_COLORS[blend.a.index] ?? STREAM_COLORS[0]);
    colorB.setHex(STREAM_COLORS[blend.b.index] ?? STREAM_COLORS[4]);
    out.copy(colorA).lerp(colorB, blend.t);
    return out;
  }

  function spawnBurst(x: number, y: number, z: number, colorHex: number, count = 14): void {
    burstColor.setHex(colorHex);
    for (let n = 0; n < count; n++) {
      const p = burstData[burstCursor];
      burstCursor = (burstCursor + 1) % BURST_POOL;
      const a = rngB() * Math.PI * 2;
      const up = 1.2 + rngB() * 2.6;
      const out = 0.8 + rngB() * 2.4;
      p.x = x + (rngB() - 0.5) * 0.4;
      p.y = y + (rngB() - 0.5) * 0.4;
      p.z = z + (rngB() - 0.5) * 0.4;
      p.vx = Math.cos(a) * out;
      p.vy = up;
      p.vz = Math.sin(a) * out;
      p.maxLife = BURST_LIFE * (0.55 + rngB() * 0.6);
      p.life = p.maxLife;
      p.size = 0.7 + rngB() * 1.3;
      p.r = burstColor.r;
      p.g = burstColor.g;
      p.b = burstColor.b;
    }
  }

  function triggerPulseWave(x: number, y: number, z: number, colorHex: number): void {
    const ring = rings[ringCursor];
    ringCursor = (ringCursor + 1) % rings.length;
    ring.active = true;
    ring.age = 0;
    ring.x = x;
    ring.y = y + 0.25;
    ring.z = z;
    ring.mesh.visible = true;
    ring.mesh.position.set(x, ring.y, z);
    ring.mat.uniforms.uColor.value.setHex(colorHex);
    boost = 1.85;
    boostGlow = 1.5;
    spawnBurst(x, y + 0.6, z, colorHex, 20);
  }

  function update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    _pulseAge: number,
    brightnessScale: number
  ): void {
    boost = Math.max(1, boost - dt * 1.4);
    boostGlow = Math.max(1, boostGlow - dt * 0.9);

    // --- Realm color where the player stands --------------------------------
    realmColorAt(playerPos.z, streamColor);

    // --- Player projection onto the spine ------------------------------------
    cachedPlayerS = projectS(playerPos.x, playerPos.y, playerPos.z);

    // --- Ribbon ---------------------------------------------------------------
    ribbonMat.uniforms.uTime.value = elapsed;
    ribbonMat.uniforms.uPlayerS.value = cachedPlayerS;
    ribbonMat.uniforms.uColor.value.copy(streamColor);
    ribbonMat.uniforms.uBoost.value = 0.75 + boostGlow * 0.45;
    ribbonMat.uniforms.uBrightness.value = 1.7 * brightnessScale;

    // --- Swimmers ---------------------------------------------------------------
    const pos = swimmers.pos;
    const col = swimmers.col;
    const alp = swimmers.alpha;
    const siz = swimmers.size;
    const pColor = new THREE.Color();
    for (let i = 0; i < SWIMMER_COUNT; i++) {
      const sw = swimmerData[i];
      sw.s += sw.speed * dt;
      if (sw.s > TOTAL_S) sw.s -= TOTAL_S;
      // Keep the school centred around the player's window.
      let rel = sw.s - cachedPlayerS;
      if (rel > TOTAL_S / 2) rel -= TOTAL_S;
      if (rel < -TOTAL_S / 2) rel += TOTAL_S;
      if (rel < -14 || rel > 96) {
        // Recycle: respawn ahead of the player.
        sw.s = cachedPlayerS + 62 + rngS() * 34;
        if (sw.s > TOTAL_S) sw.s -= TOTAL_S;
      }
      spineAt(sw.s, tmpVec);
      const swirlX = Math.sin(sw.lateralPhase + elapsed * sw.lateralFreq) * sw.lateralAmp;
      const swirlZ = Math.cos(sw.lateralPhase * 0.8 + elapsed * sw.lateralFreq * 1.2) * sw.lateralAmp * 0.6;
      const bobY = Math.sin(sw.yPhase + elapsed * 0.9) * 0.35 + sw.yOff;
      pos.setXYZ(i, tmpVec.x + swirlX, tmpVec.y + bobY, tmpVec.z + swirlZ);
      // Fade at window edges.
      let a = sw.alpha;
      if (rel < -10) a *= Math.max(0, (rel + 10) / 6);
      else if (rel > 88) a *= Math.max(0, 1 - (rel - 88) / 10);
      const flicker = 0.75 + 0.25 * Math.sin(sw.yPhase * 3.0 + elapsed * 2.4);
      alp.setX(i, a * flicker * 0.9);
      realmColorAt(tmpVec.z, pColor);
      col.setXYZ(i, pColor.r, pColor.g, pColor.b);
      siz.setX(i, sw.size);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    alp.needsUpdate = true;
    siz.needsUpdate = true;
    swimmers.mat.uniforms.uBrightness.value = 2.1 * brightnessScale * boostGlow;

    // --- Ambience ----------------------------------------------------------------
    const mPos = motes.pos;
    const mCol = motes.col;
    const mAlp = motes.alpha;
    const mSiz = motes.size;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const m = moteData[i];
      if (!motesSeeded) {
        m.x = playerPos.x + (rngM() - 0.5) * 46;
        m.z = playerPos.z + (rngM() - 0.5) * 46;
        m.y = groundHeightAt(m.x, m.z) + 1 + rngM() * 7;
      }
      m.y += m.vy * dt;
      m.x += Math.sin(m.phase + elapsed * 0.4) * 0.5 * dt;
      const dx = m.x - playerPos.x;
      const dz = m.z - playerPos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > 26 * 26 || m.y > 30) {
        m.x = playerPos.x + (rngM() - 0.5) * 46;
        m.z = playerPos.z + (rngM() - 0.5) * 46;
        m.y = groundHeightAt(m.x, m.z) + 0.8 + rngM() * 6;
      }
      mPos.setXYZ(i, m.x, m.y, m.z);
      const twinkle = 0.5 + 0.5 * Math.sin(m.phase * 2.0 + elapsed * 1.7);
      mAlp.setX(i, 0.16 + twinkle * 0.22);
      mCol.setXYZ(i, streamColor.r, streamColor.g, streamColor.b);
      mSiz.setX(i, m.size);
    }
    motesSeeded = true;
    mPos.needsUpdate = true;
    mCol.needsUpdate = true;
    mAlp.needsUpdate = true;
    mSiz.needsUpdate = true;
    motes.mat.uniforms.uBrightness.value = 1.7 * brightnessScale;

    // --- Bursts --------------------------------------------------------------------
    const bPos = bursts.pos;
    const bCol = bursts.col;
    const bAlp = bursts.alpha;
    const bSiz = bursts.size;
    let anyAlive = false;
    for (let i = 0; i < BURST_POOL; i++) {
      const p = burstData[i];
      if (p.life <= 0) {
        if (bAlp.getX(i) !== 0) {
          bAlp.setX(i, 0);
        }
        continue;
      }
      anyAlive = true;
      p.life -= dt;
      p.vx *= 0.965;
      p.vz *= 0.965;
      p.vy = p.vy * 0.97 + 0.55 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = Math.max(0, p.life / p.maxLife);
      bPos.setXYZ(i, p.x, p.y, p.z);
      bAlp.setX(i, t * t * 1.4);
      bCol.setXYZ(i, p.r, p.g, p.b);
      bSiz.setX(i, p.size * (0.5 + t * 0.8));
    }
    if (anyAlive) {
      bPos.needsUpdate = true;
      bCol.needsUpdate = true;
      bAlp.needsUpdate = true;
      bSiz.needsUpdate = true;
    }
    bursts.mat.uniforms.uBrightness.value = 2.9 * brightnessScale;

    // --- Pulse rings --------------------------------------------------------------
    for (const ring of rings) {
      if (!ring.active) continue;
      ring.age += dt / 0.95;
      if (ring.age >= 1) {
        ring.active = false;
        ring.mesh.visible = false;
        continue;
      }
      const radius = 1.5 + ring.age * 16;
      ring.mesh.scale.set(radius, radius, radius);
      ring.mesh.position.set(ring.x, ring.y + ring.age * 1.8, ring.z);
      ring.mat.uniforms.uAge.value = ring.age;
    }
  }

  function dispose(): void {
    tubeGeo.dispose();
    ribbonMat.dispose();
    noiseTex.dispose();
    sprite.dispose();
    for (const cloud of [swimmers, motes, bursts]) {
      cloud.geo.dispose();
      cloud.mat.dispose();
      cloud.points.clear();
    }
    for (const ring of rings) {
      ring.mesh.geometry.dispose();
      ring.mat.dispose();
    }
    group.clear();
  }

  return { group, spawnBurst, triggerPulseWave, update, dispose };
}

function makeFlowNoiseTexture(): THREE.Texture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const img = ctx.createImageData(size, size);
  const rng = makeRng(4242);
  // Tileable-ish value noise built from a low-res grid + smooth interpolation.
  const grid = 32;
  const vals: number[] = [];
  for (let i = 0; i < grid * grid; i++) vals.push(rng());
  const val = (gx: number, gy: number): number => {
    const x = ((gx % grid) + grid) % grid;
    const y = ((gy % grid) + grid) % grid;
    return vals[y * grid + x];
  };
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * grid;
      const fy = (y / size) * grid;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const tx = smooth(fx - x0);
      const ty = smooth(fy - y0);
      const v =
        val(x0, y0) * (1 - tx) * (1 - ty) +
        val(x0 + 1, y0) * tx * (1 - ty) +
        val(x0, y0 + 1) * (1 - tx) * ty +
        val(x0 + 1, y0 + 1) * tx * ty;
      const b = Math.round(v * 255);
      const idx = (y * size + x) * 4;
      img.data[idx] = b;
      img.data[idx + 1] = b;
      img.data[idx + 2] = b;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}
