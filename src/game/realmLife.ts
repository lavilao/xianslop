import * as THREE from 'three';
import { VIGNETTE_SPOTS, groundHeightAt, pathCenterXAtZ, vignetteAnchorX } from './worldData';

/**
 * Realm life — staged vignettes of the people who live in each realm, plus one
 * story ruin per realm. Every vignette sits in a clearing beside the main road
 * (see VIGNETTE_SPOTS, which also clears bamboo, grass, boulders and spires)
 * so it is readable from the path without a detour.
 *
 * Budget rules:
 *  - every figure is ONE merged vertex-coloured geometry, drawn as a single
 *    InstancedMesh per crowd (1 draw call per crowd);
 *  - static props of a vignette are merged into one mesh as well;
 *  - motion is whole-figure transforms, so no skeletal cost.
 */

export interface RealmLifeRig {
  group: THREE.Group;
  update: (elapsed: number, brightness: number) => void;
  dispose: () => void;
}

interface Part {
  geo: THREE.BufferGeometry;
  color: number;
  x?: number;
  y?: number;
  z?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  ry?: number;
  rx?: number;
  rz?: number;
}

function mergeColored(parts: Part[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const col = new THREE.Color();

  for (const part of parts) {
    const geo = part.geo.clone();
    e.set(part.rx ?? 0, part.ry ?? 0, part.rz ?? 0);
    q.setFromEuler(e);
    m.compose(
      v.set(part.x ?? 0, part.y ?? 0, part.z ?? 0),
      q,
      new THREE.Vector3(part.sx ?? 1, part.sy ?? 1, part.sz ?? 1)
    );
    geo.applyMatrix4(m);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const nrm = geo.attributes.normal as THREE.BufferAttribute;
    const offset = positions.length / 3;
    col.setHex(part.color);
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
      colors.push(col.r, col.g, col.b);
    }
    const idx = geo.index;
    if (idx) {
      for (let i = 0; i < idx.count; i++) indices.push(idx.getX(i) + offset);
    } else {
      for (let i = 0; i < pos.count; i++) indices.push(i + offset);
    }
    geo.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  out.setIndex(indices);
  out.computeBoundingSphere();
  return out;
}

interface CrowdSpec {
  base: { x: number; y: number; z: number; ry: number }[];
  kind: 'bow' | 'lunge' | 'chop' | 'sway' | 'point' | 'kneel' | 'walk';
  speed: number;
  amp: number;
  phaseOffset: number;
}

export function buildRealmLife(): RealmLifeRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.16,
  });
  disposables.push(bodyMat);

  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,240,210,0.5)');
    g.addColorStop(1, 'rgba(255,240,210,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  disposables.push({ dispose: () => glowTex.dispose() });

  // --- shared geometry parts ------------------------------------------------
  const robeGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.52, 0.06),
      new THREE.Vector2(0.4, 0.7),
      new THREE.Vector2(0.26, 1.28),
      new THREE.Vector2(0.3, 1.44),
      new THREE.Vector2(0.14, 1.55),
      new THREE.Vector2(0, 1.58),
    ],
    12
  );
  const sleeveGeo = new THREE.ConeGeometry(0.17, 0.6, 6);
  const headGeo = new THREE.SphereGeometry(0.19, 10, 8);
  const hatGeo = new THREE.ConeGeometry(0.36, 0.26, 10);
  const sashGeo = new THREE.TorusGeometry(0.3, 0.09, 6, 12);
  const trimGeo = new THREE.BoxGeometry(0.42, 0.3, 0.06);
  const swordGeo = new THREE.BoxGeometry(0.05, 1.5, 0.05);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
  const torusGeo = new THREE.TorusGeometry(0.5, 0.06, 6, 16);
  const octGeo = new THREE.OctahedronGeometry(0.4, 0);
  disposables.push({ dispose: () => {
    robeGeo.dispose(); sleeveGeo.dispose(); headGeo.dispose(); hatGeo.dispose();
    sashGeo.dispose(); trimGeo.dispose();
    swordGeo.dispose(); boxGeo.dispose(); cylGeo.dispose(); torusGeo.dispose(); octGeo.dispose();
  } });

  function figure(robe: number, trim: number, opts: { hat?: boolean; sword?: boolean; basket?: boolean; kneel?: boolean } = {}): THREE.BufferGeometry {
    const parts: Part[] = [
      { geo: robeGeo, color: robe },
      { geo: sashGeo, color: trim, y: 1.0, rx: Math.PI / 2, sx: 1.02, sy: 1.02, sz: 1.4 },
      { geo: trimGeo, color: trim, y: 1.22, z: -0.14 },
      { geo: sleeveGeo, color: trim, x: -0.34, y: 1.18, rz: 0.62 },
      { geo: sleeveGeo, color: trim, x: 0.34, y: 1.18, rz: -0.62 },
      { geo: headGeo, color: 0xe0bd9f, y: 1.68 },
      { geo: headGeo, color: 0x1c1a22, y: 1.76, sx: 1.02, sy: 0.55, sz: 1.02 },
    ];
    if (opts.hat !== false) parts.push({ geo: hatGeo, color: 0xc7a878, y: 1.88 });
    if (opts.sword) parts.push({ geo: swordGeo, color: 0xc3ccd6, x: 0.42, y: 1.5, rz: 0.35 });
    if (opts.basket) parts.push({ geo: cylGeo, color: 0xb79a63, x: 0.5, y: 0.9, sx: 0.42, sy: 0.32, sz: 0.42 });
    if (opts.kneel) {
      parts[0] = { geo: robeGeo, color: robe, sy: 0.66, sx: 1.12, sz: 1.1 };
      parts[1] = { geo: sashGeo, color: trim, y: 0.68, rx: Math.PI / 2, sx: 1.1, sy: 1.1, sz: 1.4 };
      parts.splice(5, 1, { geo: headGeo, color: 0xe0bd9f, y: 1.14 });
      parts.splice(6, 1, { geo: headGeo, color: 0x1c1a22, y: 1.2, sx: 1.02, sy: 0.55, sz: 1.02 });
      if (opts.hat !== false) parts.push({ geo: hatGeo, color: 0xc7a878, y: 1.3 });
    }
    return mergeColored(parts);
  }

  const crowds: { inst: THREE.InstancedMesh; spec: CrowdSpec; geo: THREE.BufferGeometry }[] = [];
  const dummy = new THREE.Object3D();

  function addCrowd(geometry: THREE.BufferGeometry, spec: CrowdSpec): void {
    const inst = new THREE.InstancedMesh(geometry, bodyMat, spec.base.length);
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < spec.base.length; i++) {
      const b = spec.base[i];
      b.y = groundHeightAt(b.x, b.z) + 0.06;
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.ry, 0);
      dummy.scale.setScalar(1.3);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
    crowds.push({ inst, spec, geo: geometry });
  }

  function spot(id: string) {
    const s = VIGNETTE_SPOTS.find((v) => v.id === id)!;
    const cx = vignetteAnchorX(s.id, s.z) + s.side * s.offset;
    const y = groundHeightAt(cx, s.z);
    return { x: cx, y, z: s.z, side: s.side };
  }

  // Flapping banner cloth: one small mesh per stage, cheap and full of life.
  const banners: { mesh: THREE.Mesh; base: number; speed: number; phase: number }[] = [];
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0,
    side: THREE.DoubleSide,
    envMapIntensity: 0.14,
  });
  disposables.push(bannerMat);
  const bannerGeo = new THREE.PlaneGeometry(1.5, 2.4, 6, 4);
  disposables.push(bannerGeo);
  function addBanner(x: number, y: number, z: number, color: number, ry = 0): void {
    const mesh = new THREE.Mesh(bannerGeo, bannerMat.clone());
    (mesh.material as THREE.MeshStandardMaterial).color.setHex(color);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    mesh.position.x += Math.cos(ry) * 0.8;
    mesh.position.z -= Math.sin(ry) * 0.8;
    group.add(mesh);
    banners.push({ mesh, base: ry, speed: 2.1, phase: Math.random() * 6.28 });
  }

  // Self-lit accents (rims, runes, gold trim) so night realms read as geometry
  // and not as black masses.
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  disposables.push(glowMat);
  function addGlow(parts: Part[], x: number, y: number, z: number, ry = 0, scale = 1): void {
    const geo = mergeColored(parts);
    const mesh = new THREE.Mesh(geo, glowMat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    mesh.scale.setScalar(scale);
    group.add(mesh);
  }

  function addProp(parts: Part[], x: number, y: number, z: number, ry = 0, scale = 1): void {
    const geo = mergeColored(parts);
    const mesh = new THREE.Mesh(geo, bodyMat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    mesh.scale.setScalar(scale);
    group.add(mesh);
    disposables.push({ dispose: () => geo.dispose() });
  }

  /**
   * Smoke and soul motes for every vignette share ONE Points object, so the
   * whole realm costs a single additive draw call instead of ~80 sprites.
   */
  const MOTE_MAX = 120;
  const motePos = new Float32Array(MOTE_MAX * 3);
  const moteCol = new Float32Array(MOTE_MAX * 3);
  const moteBase = new Float32Array(MOTE_MAX * 3);
  const moteTint = new Float32Array(MOTE_MAX * 3);
  const motePhase = new Float32Array(MOTE_MAX);
  const moteSpeed = new Float32Array(MOTE_MAX);
  const moteRise = new Float32Array(MOTE_MAX);
  let moteCount = 0;
  const moteGeoP = new THREE.BufferGeometry();
  moteGeoP.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeoP.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));
  const moteMatP = new THREE.PointsMaterial({
    map: glowTex,
    size: 1.15,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    fog: false,
  });
  const motePoints = new THREE.Points(moteGeoP, moteMatP);
  motePoints.frustumCulled = false;
  group.add(motePoints);
  disposables.push({ dispose: () => { moteGeoP.dispose(); moteMatP.dispose(); } });

  function addMotes(x: number, y: number, z: number, count: number, color: number, _opacity = 0.7, _size = 0.9, rise = 2.4): void {
    const c = new THREE.Color(color);
    for (let i = 0; i < count && moteCount < MOTE_MAX; i++) {
      const k = moteCount++;
      moteBase[k * 3] = x + Math.sin(i * 2.4) * 0.45;
      moteBase[k * 3 + 1] = y;
      moteBase[k * 3 + 2] = z + Math.cos(i * 1.7) * 0.45;
      moteTint[k * 3] = c.r;
      moteTint[k * 3 + 1] = c.g;
      moteTint[k * 3 + 2] = c.b;
      motePhase[k] = (i * 1.3) % 1;
      moteSpeed[k] = 0.12 + (i % 5) * 0.03;
      moteRise[k] = rise;
    }
  }

  // =========================================================================
  // MORTAL: field labour + a destroyed shrine bell
  // =========================================================================
  {
    const s = spot('mortal-fields');
    const dir = s.side;
    // Terraced rice beds
    const beds: Part[] = [];
    for (let i = 0; i < 4; i++) {
      beds.push({
        geo: boxGeo,
        color: i % 2 === 0 ? 0x486b34 : 0x3b5c2d,
        x: -dir * i * 3.4,
        y: 0.12 + i * 0.05,
        z: (i % 2 ? 1.4 : -1.2),
        sx: 3.2,
        sy: 0.18,
        sz: 2.2,
      });
    }
    beds.push({ geo: boxGeo, color: 0x6b5b42, x: 0, y: 0.06, z: -3.4, sx: 12, sy: 0.12, sz: 1.4 });
    addProp(beds, s.x, s.y, s.z);

    const base: CrowdSpec['base'] = [];
    for (let i = 0; i < 4; i++) {
      base.push({ x: s.x + (i % 2 ? 1.1 : -0.7), y: s.y + 0.2, z: s.z - 2.0 + i * 1.4, ry: dir > 0 ? -1.6 : 1.6 });
    }
    addCrowd(figure(0x4a3626, 0xd6c5a2, { basket: true }), { base, kind: 'chop', speed: 1.5, amp: 0.22, phaseOffset: 0 });
    addMotes(s.x, s.y + 0.6, s.z + 2.0, 4, 0xffd9a0, 0.28, 1.2, 1.8);
  }
  {
    // Story ruin: the war bell of the village, cracked and half buried
    const s = spot('mortal-bell-ruin');
    // A standing bell-frame: 11 m of exposed timber and a cracked bronze bell,
    // readable as a war-bell from the road.
    const parts: Part[] = [
      { geo: boxGeo, color: 0x8c8778, y: 0.2, sx: 6.0, sy: 0.4, sz: 4.0 },
      { geo: boxGeo, color: 0x8c8778, y: 0.6, z: 2.2, sx: 3.0, sy: 1.2, sz: 1.2, rz: 0.16 },
      { geo: boxGeo, color: 0x6b6455, y: 0.4, z: -2.4, sx: 2.4, sy: 0.8, sz: 1.0, rz: -0.28 },
      // four posts and the head beam of the frame
      { geo: boxGeo, color: 0x9c2b28, y: 3.0, x: -3.4, z: -2.2, sx: 0.7, sy: 6.0, sz: 0.7 },
      { geo: boxGeo, color: 0x9c2b28, y: 3.0, x: 3.4, z: -2.2, sx: 0.7, sy: 6.0, sz: 0.7 },
      { geo: boxGeo, color: 0x9c2b28, y: 2.6, x: -3.4, z: 2.2, sx: 0.6, sy: 5.2, sz: 0.6 },
      { geo: boxGeo, color: 0xb8322a, y: 5.8, z: -2.2, sx: 8.2, sy: 0.9, sz: 0.9 },
      { geo: boxGeo, color: 0x2f3b3a, y: 6.5, z: -2.2, sx: 9.4, sy: 0.5, sz: 1.8 },
      // bronze bell, hung and tilted
      { geo: cylGeo, color: 0xc39a5e, y: 4.0, z: -2.2, sx: 3.0, sy: 3.4, sz: 3.0, rz: 0.12 },
      { geo: cylGeo, color: 0x9a7b4f, y: 2.6, z: -2.0, sx: 3.5, sy: 0.6, sz: 3.5, rz: 0.12 },
      { geo: boxGeo, color: 0x6b6455, y: 5.6, z: -2.2, sx: 0.3, sy: 1.4, sz: 0.3 },
      // cracked stone fragments and the fallen beam
      { geo: boxGeo, color: 0x8c8778, y: 1.2, x: 4.4, z: 1.0, sx: 2.4, sy: 2.4, sz: 2.0, rz: 0.5 },
      { geo: swordGeo, color: 0x6d655c, x: 2.4, y: 0.9, rz: 0.9 },
    ];
    addProp(parts, s.x, s.y, s.z, 0.4, 1.2);
    addGlow([
      { geo: torusGeo, color: 0xffb066, y: 3.4, z: -2.2, sx: 3.6, sy: 3.6, sz: 0.6, rx: Math.PI / 2 },
      { geo: boxGeo, color: 0xffc98a, y: 6.5, z: -2.2, sx: 9.4, sy: 0.12, sz: 1.86 },
    ], s.x, s.y, s.z, 0.4, 1.2);
  }

  // =========================================================================
  // MORTAL: Shendaoist sermon to a kneeling crowd
  // =========================================================================
  {
    const s = spot('mortal-sermon');
    const parts: Part[] = [
      { geo: boxGeo, color: 0x6e6455, y: 0.25, sx: 4.4, sy: 0.5, sz: 4.4 },
      { geo: cylGeo, color: 0xb99a56, y: 0.8, sx: 0.5, sy: 1.2, sz: 0.5 },
      { geo: boxGeo, color: 0x7c2b28, y: 2.2, x: 1.6, sx: 1.1, sy: 2.6, sz: 0.1 },
      { geo: torusGeo, color: 0xe8c473, y: 2.0, sx: 1.4, sy: 1.4, sz: 1.4 },
    ];
    addProp(parts, s.x, s.y, s.z);

    const preacherBase = [{ x: s.x, y: s.y + 0.5, z: s.z, ry: 0 }];
    addCrowd(figure(0xd8b268, 0x8a2a28, { hat: false }), { base: preacherBase, kind: 'point', speed: 1.1, amp: 0.18, phaseOffset: 0 });

    const listeners: CrowdSpec['base'] = [];
    for (let i = 0; i < 7; i++) {
      const a = -1.05 + i * 0.35;
      listeners.push({
        x: s.x + Math.sin(a) * 3.6,
        y: s.y + 0.05,
        z: s.z + Math.cos(a) * 3.6,
        ry: a + Math.PI,
      });
    }
    addCrowd(figure(0x7a6a52, 0xc9b999, { kneel: true }), { base: listeners, kind: 'kneel', speed: 0.8, amp: 0.1, phaseOffset: 0.4 });
    addMotes(s.x + 0.4, s.y + 2.4, s.z, 6, 0xffd48a, 0.4, 0.8, 2.6);
  }

  // =========================================================================
  // SPIRITUAL: disciples drilling in formation
  // =========================================================================
  {
    const s = spot('spirit-drill');
    const parts: Part[] = [
      { geo: boxGeo, color: 0x6e7f72, y: 0.1, sx: 12, sy: 0.2, sz: 9 },
      { geo: cylGeo, color: 0x8a2222, y: 1.6, x: -5, sx: 0.16, sy: 3.2, sz: 0.16 },
      { geo: boxGeo, color: 0x2c7a63, y: 2.4, x: -5, sx: 2.6, sy: 1.4, sz: 0.08 },
      { geo: cylGeo, color: 0x8a2222, y: 1.6, x: 5, sx: 0.16, sy: 3.2, sz: 0.16 },
      { geo: boxGeo, color: 0x2c7a63, y: 2.4, x: 5, sx: 2.6, sy: 1.4, sz: 0.08 },
    ];
    addProp(parts, s.x, s.y, s.z);

    const base: CrowdSpec['base'] = [];
    for (let i = 0; i < 9; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      base.push({ x: s.x + (col - 1) * 2.6, y: s.y + 0.2, z: s.z - 2.4 + row * 2.6, ry: 0 });
    }
    addCrowd(figure(0xdce9e2, 0x2f9c80, { hat: false, sword: true }), { base, kind: 'lunge', speed: 1.6, amp: 0.3, phaseOffset: 0 });
    addMotes(s.x, s.y + 1.0, s.z + 1, 5, 0x8cf7e4, 0.3, 0.9, 2.2);
  }

  // =========================================================================
  // SPIRITUAL: yao beast charging the cultivators
  // =========================================================================
  {
    const s = spot('spirit-yao');
    const parts: Part[] = [
      { geo: boxGeo, color: 0x4d5a4f, y: 0.1, sx: 14, sy: 0.2, sz: 8 },
    ];
    addProp(parts, s.x, s.y, s.z);

    // Yao: horned, hunched quadruped silhouettes
    const yaoParts: Part[] = [
      { geo: boxGeo, color: 0x3c2f34, y: 1.1, sx: 2.4, sy: 1.3, sz: 1.0 },
      { geo: headGeo, color: 0x4a3840, y: 1.8, z: -1.3, sx: 1.6, sy: 1.3, sz: 1.9 },
      { geo: hatGeo, color: 0x2a2026, y: 2.35, z: -1.5, sx: 0.5, sy: 1.6, sz: 0.5, rz: 0.3 },
      { geo: hatGeo, color: 0x2a2026, y: 2.35, z: -1.5, x: 0.5, sx: 0.5, sy: 1.6, sz: 0.5, rz: -0.3 },
      { geo: boxGeo, color: 0x33272c, y: 0.5, x: -0.8, z: -0.6, sx: 0.32, sy: 1.0, sz: 0.32 },
      { geo: boxGeo, color: 0x33272c, y: 0.5, x: 0.8, z: -0.6, sx: 0.32, sy: 1.0, sz: 0.32 },
      { geo: boxGeo, color: 0x33272c, y: 0.5, x: -0.8, z: 0.7, sx: 0.32, sy: 1.0, sz: 0.32 },
      { geo: boxGeo, color: 0x33272c, y: 0.5, x: 0.8, z: 0.7, sx: 0.32, sy: 1.0, sz: 0.32 },
      { geo: octGeo, color: 0xff4b4b, y: 1.95, z: -2.0, sx: 0.4, sy: 0.4, sz: 0.4 },
    ];
    const yaoGeo = mergeColored(yaoParts);
    disposables.push({ dispose: () => yaoGeo.dispose() });
    addCrowd(yaoGeo, {
      base: [
        { x: s.x - 2.4, y: s.y + 0.2, z: s.z + 1.2, ry: 0.4 },
        { x: s.x + 2.4, y: s.y + 0.2, z: s.z - 1.0, ry: -0.6 },
      ],
      kind: 'lunge',
      speed: 1.2,
      amp: 0.5,
      phaseOffset: 1.1,
    });

    addCrowd(figure(0x9fd7c8, 0x2f9c80, { hat: false, sword: true }), {
      base: [
        { x: s.x - 0.4, y: s.y + 0.2, z: s.z - 3.6, ry: 0.2 },
        { x: s.x + 1.4, y: s.y + 0.2, z: s.z - 4.2, ry: -0.4 },
      ],
      kind: 'lunge',
      speed: 1.7,
      amp: 0.26,
      phaseOffset: 0,
    });
    addMotes(s.x, s.y + 1.4, s.z, 6, 0xff7a66, 0.34, 1.0, 2.0);
  }

  // =========================================================================
  // SPIRITUAL: shattered Jade Sect gate
  // =========================================================================
  {
    const s = spot('spirit-gate-ruin');
    // A broken paifang: red lacquer pillars, jade-green tiled eaves and a
    // gilded plaque, so it reads as a sect gate against the bamboo.
    const parts: Part[] = [
      { geo: boxGeo, color: 0x8e8a7a, y: 0.25, sx: 12, sy: 0.5, sz: 9 },
      { geo: cylGeo, color: 0x9c2b28, y: 5.0, x: -4.0, sx: 1.5, sy: 10.0, sz: 1.5 },
      { geo: cylGeo, color: 0x9c2b28, y: 2.6, x: 4.0, sx: 1.5, sy: 5.2, sz: 1.5 },
      { geo: boxGeo, color: 0x2c7a63, y: 0.9, x: 2.6, z: 5.4, sx: 1.9, sy: 1.4, sz: 9.4, rz: -0.16 },
      { geo: boxGeo, color: 0x2c7a63, y: 0.8, z: -1.2, sx: 12.4, sy: 1.1, sz: 2.2, rz: 0.1 },
      { geo: boxGeo, color: 0x1e3a33, y: 9.0, z: -1.0, sx: 8.0, sy: 1.6, sz: 1.2 },
      { geo: boxGeo, color: 0x2c7a63, y: 10.2, z: -1.0, sx: 9.6, sy: 0.7, sz: 2.4 },
      { geo: boxGeo, color: 0x2c7a63, y: 8.4, x: 0.4, z: -1.0, sx: 5.2, sy: 0.4, sz: 2.6, rz: 0.06 },
      { geo: torusGeo, color: 0x54a88c, y: 1.2, z: -2.6, sx: 2.6, sy: 2.6, sz: 2.6, rx: 1.3 },
      { geo: swordGeo, color: 0x7d8a8a, x: -1.6, y: 1.1, rz: 1.2 },
    ];
    addProp(parts, s.x, s.y, s.z, 0.2, 1.25);
    addGlow([
      { geo: boxGeo, color: 0xffe9a8, y: 9.0, z: -0.35, sx: 7.4, sy: 0.9, sz: 0.12 },
      { geo: boxGeo, color: 0x8cffd8, y: 10.2, z: -1.0, sx: 9.6, sy: 0.12, sz: 2.44 },
      { geo: boxGeo, color: 0x8cffd8, y: 0.8, z: -1.2, sx: 12.4, sy: 0.12, sz: 2.26 },
    ], s.x, s.y, s.z, 0.2, 1.25);
  }

  // =========================================================================
  // XUAN: xiandao and modao standoff
  // =========================================================================
  {
    const s = spot('xuan-standoff');
    const parts: Part[] = [
      { geo: boxGeo, color: 0x2a2738, y: 0.1, sx: 16, sy: 0.2, sz: 12 },
      { geo: cylGeo, color: 0x8a2222, y: 2.2, x: -6.4, sx: 0.14, sy: 4.4, sz: 0.14 },
      { geo: boxGeo, color: 0x7a1f22, y: 3.4, x: -5.3, sx: 2.2, sy: 2.0, sz: 0.08 },
      { geo: cylGeo, color: 0x2b6a8a, y: 2.2, x: 6.4, sx: 0.14, sy: 4.4, sz: 0.14 },
      { geo: boxGeo, color: 0x2f5f86, y: 3.4, x: 5.3, sx: 2.2, sy: 2.0, sz: 0.08 },
      { geo: torusGeo, color: 0x8f2a44, y: 0.9, z: 3.4, sx: 2.2, sy: 2.2, sz: 2.2, rx: Math.PI / 2 },
    ];
    addProp(parts, s.x, s.y, s.z);

    addCrowd(figure(0x2f6f96, 0xd8e6f2, { hat: false, sword: true }), {
      base: [
        { x: s.x - 3.4, y: s.y + 0.2, z: s.z + 0.6, ry: 0.35 },
        { x: s.x - 4.6, y: s.y + 0.2, z: s.z - 1.0, ry: 0.5 },
        { x: s.x - 5.2, y: s.y + 0.2, z: s.z + 1.8, ry: 0.2 },
        { x: s.x - 2.6, y: s.y + 0.2, z: s.z - 2.2, ry: 0.6 },
      ],
      kind: 'point',
      speed: 1.0,
      amp: 0.14,
      phaseOffset: 0,
    });
    addCrowd(figure(0x3a1f28, 0x9a2222, { hat: true, sword: true }), {
      base: [
        { x: s.x + 3.4, y: s.y + 0.2, z: s.z + 0.6, ry: -0.35 },
        { x: s.x + 4.6, y: s.y + 0.2, z: s.z - 1.0, ry: -0.5 },
        { x: s.x + 5.2, y: s.y + 0.2, z: s.z + 1.8, ry: -0.2 },
        { x: s.x + 2.6, y: s.y + 0.2, z: s.z - 2.2, ry: -0.6 },
      ],
      kind: 'point',
      speed: 1.25,
      amp: 0.16,
      phaseOffset: 0.7,
    });
    addMotes(s.x, s.y + 1.2, s.z, 8, 0x9d8cff, 0.4, 0.9, 2.0);
  }

  // Soul-flame beacons mark every story ruin: a tall soft column of light that
  // reads from the road even when the broken stonework itself is low.
  const beaconGeo = new THREE.CylinderGeometry(0.18, 0.55, 24, 8, 1, true);
  disposables.push(beaconGeo);
  const beaconCoreGeo = new THREE.CylinderGeometry(0.08, 0.16, 20, 6, 1, true);
  disposables.push(beaconCoreGeo);
  const ruinTint: Record<string, number> = {
    mortal: 0xffb066,
    spirit: 0x9dffd0,
    xuan: 0xc0a0ff,
    immortal: 0xa8c8ff,
    divine: 0xffd98a,
  };
  for (const vs of VIGNETTE_SPOTS) {
    if (!vs.id.includes('ruin')) continue;
    const tint = ruinTint[vs.id.split('-')[0]] ?? 0xffe0b0;
    const mat = new THREE.MeshBasicMaterial({
      color: tint,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(mat);
    const coreMat = new THREE.MeshBasicMaterial({
      color: tint,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(coreMat);
    const bx = vignetteAnchorX(vs.id, vs.z) + vs.side * vs.offset;
    const by = groundHeightAt(bx, vs.z);
    // Thin light shaft set behind the ruin so it marks the place without
    // covering the broken stonework itself.
    const beacon = new THREE.Mesh(beaconGeo, mat);
    beacon.position.set(bx + 2.0, by + 12, vs.z - 2.4);
    group.add(beacon);
    const core = new THREE.Mesh(beaconCoreGeo, coreMat);
    core.position.set(bx + 2.0, by + 10, vs.z - 2.4);
    group.add(core);
  }

  // =========================================================================
  // XUAN: lantern bearers walking the road of the dead
  // =========================================================================
  {
    const s = spot('xuan-ferry');
    const parts: Part[] = [
      { geo: boxGeo, color: 0x24203a, y: 0.1, sx: 12, sy: 0.2, sz: 9 },
      { geo: cylGeo, color: 0x3a3352, y: 1.9, x: -4.6, sx: 0.18, sy: 3.8, sz: 0.18 },
      { geo: octGeo, color: 0xff6a78, y: 4.1, x: -4.6, sx: 0.5, sy: 0.7, sz: 0.5 },
      { geo: cylGeo, color: 0x3a3352, y: 1.9, x: 4.6, sx: 0.18, sy: 3.8, sz: 0.18 },
      { geo: octGeo, color: 0xff6a78, y: 4.1, x: 4.6, sx: 0.5, sy: 0.7, sz: 0.5 },
      { geo: boxGeo, color: 0x2f2a45, y: 0.35, z: 2.6, sx: 3.4, sy: 0.7, sz: 1.6 },
    ];
    addProp(parts, s.x, s.y, s.z);
    addBanner(s.x - 4.6, s.y + 2.6, s.z + 0.8, 0x8f2a44);

    const base: CrowdSpec['base'] = [];
    for (let i = 0; i < 4; i++) {
      base.push({ x: s.x - 2.4 + i * 1.7, y: s.y + 0.15, z: s.z - 1.4 + (i % 2) * 1.1, ry: 0.2 });
    }
    addCrowd(figure(0x2e2a44, 0xff8a7a, { hat: true }), { base, kind: 'walk', speed: 0.45, amp: 0.5, phaseOffset: 0 });
    addMotes(s.x, s.y + 1.6, s.z, 8, 0xff7a88, 0.4, 0.9, 2.6);
  }

  // =========================================================================
  // XUAN: half-sunk gate of a dead sect
  // =========================================================================
  {
    const s = spot('xuan-gate-ruin');
    const parts: Part[] = [
      { geo: cylGeo, color: 0x6a6280, y: 3.2, x: -4.2, sx: 1.6, sy: 6.4, sz: 1.6 },
      { geo: cylGeo, color: 0x6a6280, y: 2.2, x: 4.2, sx: 1.6, sy: 4.4, sz: 1.6 },
      { geo: boxGeo, color: 0x504a66, y: 1.1, x: 1.2, z: 5.2, sx: 1.8, sy: 2.2, sz: 11, rz: 0.3 },
      { geo: boxGeo, color: 0x746c8c, y: 0.9, z: -1.0, sx: 9.6, sy: 0.6, sz: 1.4, rz: 0.12 },
      { geo: torusGeo, color: 0x6f46c8, y: 3.0, x: -4.2, sx: 1.9, sy: 1.9, sz: 1.9, rx: Math.PI / 2 },
      { geo: swordGeo, color: 0x6a6572, x: 2.0, y: 1.4, rz: 1.35 },
    ];
    addProp(parts, s.x, s.y, s.z, -0.3, 1.35);
    addGlow([
      { geo: boxGeo, color: 0xf2e6ff, y: 6.5, x: -4.2, sx: 0.95, sy: 12.8, sz: 0.95 },
      { geo: boxGeo, color: 0xd6bcff, y: 4.5, x: 4.2, sx: 0.95, sy: 8.8, sz: 0.95 },
      { geo: boxGeo, color: 0xc0a0ff, y: 1.5, z: -1.0, sx: 9.7, sy: 0.16, sz: 1.5, rz: 0.12 },
      { geo: torusGeo, color: 0xd8c4ff, y: 3.0, x: -4.2, sx: 2.0, sy: 2.0, sz: 2.0, rx: Math.PI / 2 },
    ], s.x, s.y, s.z, -0.3, 1.35);
    addMotes(s.x, s.y + 1.4, s.z, 5, 0x8f6bff, 0.3, 1.0, 2.2);
  }

  // =========================================================================
  // IMMORTAL: kneeling survivors before a broken god-statue
  // =========================================================================
  {
    const s = spot('immortal-kneel');
    const parts: Part[] = [
      { geo: boxGeo, color: 0x2a2f48, y: 0.14, sx: 12, sy: 0.24, sz: 10 },
      { geo: cylGeo, color: 0xb9b3a4, y: 2.4, z: -4.0, sx: 1.5, sy: 4.8, sz: 1.5 },
      { geo: boxGeo, color: 0xd6d0c2, y: 5.2, z: -3.9, sx: 1.8, sy: 0.9, sz: 1.6, rz: 0.18 },
      { geo: headGeo, color: 0xcfc8ba, y: 3.8, x: 4.2, z: 1.4, sx: 2.2, sy: 2.2, sz: 2.2 },
      { geo: torusGeo, color: 0xd8b268, y: 4.6, z: -2.0, sx: 2.4, sy: 2.4, sz: 2.4, rx: 1.2 },
      { geo: boxGeo, color: 0x8a8f9f, y: 1.0, x: -3.6, z: 2.2, sx: 1.4, sy: 1.6, sz: 1.4, rz: 0.4 },
    ];
    addProp(parts, s.x, s.y, s.z);

    const base: CrowdSpec['base'] = [];
    for (let i = 0; i < 5; i++) {
      const a = -0.8 + i * 0.4;
      base.push({ x: s.x + Math.sin(a) * 3.2, y: s.y + 0.2, z: s.z + Math.cos(a) * 3.4, ry: a + Math.PI });
    }
    addCrowd(figure(0xb9c7e8, 0xe8ecf5, { hat: false, kneel: true }), { base, kind: 'kneel', speed: 0.6, amp: 0.08, phaseOffset: 0.2 });
    addMotes(s.x, s.y + 1.2, s.z, 8, 0xa8c8ff, 0.42, 0.9, 3.0);
  }

  // =========================================================================
  // IMMORTAL: scholar with a lantern adrift
  // =========================================================================
  {
    const s = spot('immortal-scholar');
    const parts: Part[] = [
      { geo: boxGeo, color: 0x232a42, y: 0.12, sx: 8, sy: 0.24, sz: 8 },
      { geo: swordGeo, color: 0x8e93a8, x: 2.2, y: 0.9, rz: 1.3 },
      { geo: boxGeo, color: 0x2f3550, y: 0.5, x: -2.4, sx: 1.2, sy: 0.5, sz: 0.8 },
    ];
    addProp(parts, s.x, s.y, s.z);
    addCrowd(figure(0xd8dcea, 0x9fb6e8, { hat: false }), {
      base: [{ x: s.x, y: s.y + 0.2, z: s.z, ry: 0.8 }],
      kind: 'sway',
      speed: 0.5,
      amp: 0.05,
      phaseOffset: 0,
    });
    addMotes(s.x, s.y + 1.8, s.z + 0.6, 4, 0xffd98a, 0.5, 0.7, 1.6);
  }

  // =========================================================================
  // IMMORTAL: shattered gate of the astral palace
  // =========================================================================
  {
    const s = spot('immortal-gate-ruin');
    const parts: Part[] = [
      { geo: cylGeo, color: 0xd8d2c4, y: 4.0, x: -4.2, sx: 1.7, sy: 8.0, sz: 1.7 },
      { geo: cylGeo, color: 0xd8d2c4, y: 2.0, x: 4.2, sx: 1.7, sy: 4.0, sz: 1.7 },
      { geo: boxGeo, color: 0xe4ded0, y: 0.8, x: 2.4, z: 5.0, sx: 1.6, sy: 1.6, sz: 9.0, rz: 0.26 },
      { geo: boxGeo, color: 0xcfc8ba, y: 0.9, z: -1.2, sx: 10.4, sy: 0.7, sz: 1.5, rz: -0.12 },
      { geo: boxGeo, color: 0xd8b268, y: 5.4, x: -4.2, sx: 1.9, sy: 0.4, sz: 1.9 },
      { geo: torusGeo, color: 0xffe9a8, y: 3.2, x: 4.2, sx: 2.0, sy: 2.0, sz: 2.0, rx: 1.1 },
      { geo: boxGeo, color: 0xb9b3a4, y: 1.2, x: 3.0, z: 2.6, sx: 1.2, sy: 1.2, sz: 1.2, rz: 0.5 },
    ];
    addProp(parts, s.x, s.y, s.z, 0.15, 1.35);
    addGlow([
      { geo: boxGeo, color: 0xdcecff, y: 8.0, x: -4.2, sx: 0.5, sy: 16.0, sz: 0.5 },
      { geo: boxGeo, color: 0xbcd4ff, y: 4.0, x: 4.2, sx: 0.5, sy: 8.0, sz: 0.5 },
      { geo: boxGeo, color: 0xffe6a8, y: 5.4, x: -4.2, sx: 2.0, sy: 0.2, sz: 2.0 },
      { geo: torusGeo, color: 0xffe9a8, y: 3.2, x: 4.2, sx: 2.1, sy: 2.1, sz: 2.1, rx: 1.1 },
    ], s.x, s.y, s.z, 0.15, 1.35);
    addBanner(s.x - 4.2, s.y + 5.6, s.z, 0xffe08a);
    addMotes(s.x, s.y + 1.2, s.z, 6, 0xa8c8ff, 0.4, 1.0, 3.2);
  }

  // =========================================================================
  // DIVINE: sermon to a celestial crowd
  // =========================================================================
  {
    const s = spot('divine-sermon');
    const parts: Part[] = [
      { geo: cylGeo, color: 0xece6d8, y: 0.4, sx: 7, sy: 0.8, sz: 7 },
      { geo: cylGeo, color: 0xd8b268, y: 1.0, sx: 4.6, sy: 0.5, sz: 4.6 },
      { geo: boxGeo, color: 0xf2c14e, y: 2.2, x: 2.6, sx: 0.9, sy: 2.8, sz: 0.1 },
      { geo: torusGeo, color: 0xffe9a8, y: 2.4, sx: 1.6, sy: 1.6, sz: 1.6 },
      { geo: cylGeo, color: 0xe8e2d4, y: 5.0, x: -4.4, sx: 1.1, sy: 10, sz: 1.1 },
      { geo: cylGeo, color: 0xe8e2d4, y: 5.0, x: 4.4, sx: 1.1, sy: 10, sz: 1.1 },
      { geo: boxGeo, color: 0xd8b268, y: 10.2, sx: 10, sy: 0.6, sz: 1.4 },
    ];
    addProp(parts, s.x, s.y, s.z);

    addCrowd(figure(0xe8c473, 0x8a2a28, { hat: false }), {
      base: [{ x: s.x, y: s.y + 0.9, z: s.z + 0.4, ry: 0 }],
      kind: 'point',
      speed: 0.9,
      amp: 0.2,
      phaseOffset: 0,
    });
    const base: CrowdSpec['base'] = [];
    for (let i = 0; i < 9; i++) {
      const a = -1.1 + i * 0.27;
      base.push({ x: s.x + Math.sin(a) * 4.4, y: s.y + 0.1, z: s.z + Math.cos(a) * 4.4, ry: a + Math.PI });
    }
    addCrowd(figure(0xf0e9da, 0xd8b268, { hat: false, kneel: true }), { base, kind: 'kneel', speed: 0.7, amp: 0.09, phaseOffset: 0.5 });
    addMotes(s.x, s.y + 2.4, s.z, 8, 0xffe08a, 0.4, 0.9, 3.2);
  }

  // =========================================================================
  // DIVINE: fan procession
  // =========================================================================
  {
    const s = spot('divine-procession');
    const parts: Part[] = [
      { geo: boxGeo, color: 0xe6dfd0, y: 0.12, sx: 16, sy: 0.24, sz: 6 },
      { geo: cylGeo, color: 0xd8b268, y: 1.8, x: -7, sx: 0.16, sy: 3.6, sz: 0.16 },
      { geo: boxGeo, color: 0x8a2a28, y: 2.6, x: -5.9, sx: 2.2, sy: 1.8, sz: 0.08 },
      { geo: cylGeo, color: 0xd8b268, y: 1.8, x: 7, sx: 0.16, sy: 3.6, sz: 0.16 },
      { geo: boxGeo, color: 0x8a2a28, y: 2.6, x: 5.9, sx: 2.2, sy: 1.8, sz: 0.08 },
    ];
    addProp(parts, s.x, s.y, s.z);

    const base: CrowdSpec['base'] = [];
    for (let i = 0; i < 5; i++) {
      base.push({ x: s.x - 4.4 + i * 2.2, y: s.y + 0.2, z: s.z + (i % 2 ? 0.4 : -0.4), ry: i % 2 ? 0.2 : -0.2 });
    }
    addCrowd(figure(0xf4efe4, 0xd8b268, { hat: false }), { base, kind: 'sway', speed: 0.8, amp: 0.07, phaseOffset: 0.3 });
    addMotes(s.x, s.y + 1.4, s.z + 1.2, 6, 0xffe0b0, 0.3, 0.8, 2.4);
  }

  // =========================================================================
  // DIVINE: the cracked throne of the fallen sovereign
  // =========================================================================
  {
    const s = spot('divine-throne-ruin');
    // Three stepped terraces, tall wing backrest, crest and armrests: a
    // sovereign's throne that cannot be mistaken for rubble.
    const parts: Part[] = [
      { geo: boxGeo, color: 0xd9d2c4, y: 0.3, sx: 13, sy: 0.6, sz: 11 },
      { geo: boxGeo, color: 0xe8e0d2, y: 0.95, z: 0.6, sx: 10.5, sy: 0.7, sz: 8.6 },
      { geo: boxGeo, color: 0xf1ebdd, y: 1.6, z: 0.9, sx: 8.2, sy: 0.7, sz: 6.6 },
      { geo: boxGeo, color: 0xf1ebdd, y: 3.4, z: -3.0, sx: 6.2, sy: 5.4, sz: 1.5, rz: 0.06 },
      { geo: boxGeo, color: 0xe8e0d2, y: 4.6, x: -3.6, z: -2.6, sx: 1.6, sy: 7.0, sz: 1.4, rz: 0.12 },
      { geo: boxGeo, color: 0xe8e0d2, y: 4.2, x: 3.6, z: -2.6, sx: 1.6, sy: 6.0, sz: 1.4, rz: -0.1 },
      { geo: hatGeo, color: 0xd8b268, y: 8.4, z: -2.6, sx: 1.8, sy: 3.2, sz: 1.8 },
      { geo: boxGeo, color: 0xe8e0d2, y: 2.4, z: 1.3, sx: 3.0, sy: 1.0, sz: 4.0 },
      { geo: boxGeo, color: 0xcfc6b6, y: 2.2, x: -1.9, z: 1.3, sx: 0.6, sy: 1.2, sz: 3.6 },
      { geo: boxGeo, color: 0xcfc6b6, y: 2.2, x: 1.9, z: 1.3, sx: 0.6, sy: 1.2, sz: 3.6 },
      { geo: boxGeo, color: 0xcfc6b6, y: 5.2, x: 3.0, z: -2.2, sx: 2.6, sy: 2.0, sz: 1.2, rz: -0.5 },
      { geo: torusGeo, color: 0xd8b268, y: 3.4, x: -4.4, z: 2.2, sx: 2.4, sy: 2.4, sz: 2.4, rx: 1.0, rz: 0.3 },
      { geo: boxGeo, color: 0xe2dbcc, y: 1.0, x: 4.6, z: 3.2, sx: 2.2, sy: 1.8, sz: 1.6, rz: 0.5 },
    ];
    addProp(parts, s.x, s.y, s.z, 0.35, 1.05);
    addGlow([
      { geo: boxGeo, color: 0xffe8b0, y: 7.0, z: -2.62, sx: 6.0, sy: 0.18, sz: 1.5 },
      { geo: boxGeo, color: 0xffe8b0, y: 1.65, z: 4.2, sx: 8.2, sy: 0.14, sz: 0.5 },
      { geo: hatGeo, color: 0xffe8b0, y: 8.5, z: -2.6, sx: 2.1, sy: 3.4, sz: 2.1 },
    ], s.x, s.y, s.z, 0.35, 1.05);
    addMotes(s.x, s.y + 2.0, s.z, 6, 0xffd9a0, 0.28, 1.1, 3.0);
  }

  // --- animation ------------------------------------------------------------
  function update(elapsed: number, brightness: number): void {
    for (let c = 0; c < crowds.length; c++) {
      const { inst, spec } = crowds[c];
      for (let i = 0; i < spec.base.length; i++) {
        const b = spec.base[i];
        const t = elapsed * spec.speed + spec.phaseOffset + i * 0.42;
        const jitter = 0.94 + (((i * 37) % 11) / 100);
        const bodyScale = 1.45;
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set((((i * 17) % 5) - 2) * 0.02, b.ry, 0);
        dummy.scale.setScalar(bodyScale * jitter);
        if (spec.kind === 'bow' || spec.kind === 'kneel') {
          dummy.rotation.x = Math.sin(t) * spec.amp;
        } else if (spec.kind === 'chop') {
          dummy.rotation.x = Math.sin(t * 2.2) * spec.amp;
          dummy.position.y = b.y + Math.max(0, Math.sin(t * 2.2)) * 0.05;
        } else if (spec.kind === 'lunge') {
          dummy.position.z = b.z + Math.sin(t) * spec.amp;
          dummy.rotation.x = Math.max(0, Math.sin(t)) * spec.amp * 0.5;
        } else if (spec.kind === 'sway') {
          dummy.rotation.z = Math.sin(t) * spec.amp;
        } else if (spec.kind === 'point') {
          dummy.rotation.z = Math.sin(t) * spec.amp * 0.35;
          dummy.rotation.x = Math.max(0, Math.sin(t)) * spec.amp * 0.4;
          dummy.position.y = b.y + Math.abs(Math.sin(t * 1.4)) * 0.04;
        } else {
          dummy.position.x = b.x + Math.sin(t) * spec.amp;
        }
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < banners.length; i++) {
      const b = banners[i];
      b.mesh.rotation.z = Math.sin(elapsed * b.speed + b.phase) * 0.16;
      b.mesh.rotation.y = b.base + Math.sin(elapsed * b.speed * 0.7 + b.phase) * 0.12;
      b.mesh.position.y += 0;
    }

    for (let i = 0; i < moteCount; i++) {
      const phase = (elapsed * moteSpeed[i] + motePhase[i]) % 1;
      motePos[i * 3] = moteBase[i * 3] + Math.sin(elapsed * 0.7 + motePhase[i] * 6.28) * 0.35;
      motePos[i * 3 + 1] = moteBase[i * 3 + 1] + phase * moteRise[i];
      motePos[i * 3 + 2] = moteBase[i * 3 + 2] + Math.cos(elapsed * 0.6 + motePhase[i] * 6.28) * 0.35;
      const fade = Math.sin(phase * Math.PI) * 0.9 * brightness;
      moteCol[i * 3] = moteTint[i * 3] * fade;
      moteCol[i * 3 + 1] = moteTint[i * 3 + 1] * fade;
      moteCol[i * 3 + 2] = moteTint[i * 3 + 2] * fade;
    }
    (moteGeoP.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (moteGeoP.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  return {
    group,
    update,
    dispose: () => {
      crowds.forEach((c) => c.inst.dispose());
      disposables.forEach((d) => d.dispose());
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
    },
  };
}
