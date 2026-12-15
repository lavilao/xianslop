import * as THREE from 'three';
import { OrganicMeshBuilder, applyRimLitOrganicShader } from './organicGeo';
import {
  fenghuangGrove,
  fenghuangStateAt,
  getSkyHabitat,
  longBodyPoint,
  longRouteLength,
  longSightingAt,
  skyHabitatInView,
  type FenghuangHabitat,
  type FenghuangState,
  type LongHabitat,
  type Vec3Like,
} from './skyLifeData';

/**
 * Living sky wildlife: the Yunhe Long and the Wutong Fenghuang.
 *
 * Both creatures are built from shared organic geometry and animated from the
 * deterministic trajectories in skyLifeData.ts. They are autonomous: their
 * position, behaviour phase and visibility come from elapsed time and habitat
 * only, never from the player. Animation is skipped for habitats far from the
 * viewer.
 */

export interface SkyLifeRig {
  group: THREE.Group;
  update: (elapsed: number, brightnessScale: number, viewerZ: number) => void;
  dispose: () => void;
}

const _p: Vec3Like = { x: 0, y: 0, z: 0 };
const _a: Vec3Like = { x: 0, y: 0, z: 0 };
const _b: Vec3Like = { x: 0, y: 0, z: 0 };
const _headPos = new THREE.Vector3();
const _target = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _color = new THREE.Color();

// ---------------------------------------------------------------------------
// Long — celestial dragon of the spirit current
// ---------------------------------------------------------------------------

function buildLongHead(headMat: THREE.Material, glowMat: THREE.Material, disposables: { dispose: () => void }[]) {
  const hb = new OrganicMeshBuilder();

  // Cranium — broad jade skull with a raised brow.
  hb.addSculptedBoulder(new THREE.Vector3(0, 0.2, 0.1), 1.5, 1.25, 2.1, 0.14, 0x1d5a52, 0x3ea690, 2, 7.3);
  // Long snout, tapering to a pale golden muzzle.
  hb.addTube(
    [
      new THREE.Vector3(0, 0.12, 1.0),
      new THREE.Vector3(0, 0.02, 2.2),
      new THREE.Vector3(0, -0.22, 3.3),
      new THREE.Vector3(0, -0.34, 4.15),
    ],
    (t) => 1.08 * (1 - t * 0.54),
    (t, _a, out) => out.setHex(0x2c8574).lerp(new THREE.Color(0xe6cd8a), t),
    10
  );
  // Lower jaw and chin beard.
  hb.addSculptedBoulder(new THREE.Vector3(0, -0.92, 2.35), 0.82, 0.3, 1.55, 0.1, 0xb58a4e, 0xf0d99a, 1, 12.4);
  hb.addTube(
    [new THREE.Vector3(0, -1.0, 3.5), new THREE.Vector3(0, -1.9, 3.3), new THREE.Vector3(0, -2.7, 2.7)],
    (t) => 0.3 * (1 - t * 0.85),
    (t, _a, out) => out.setHex(0xf0d99a).lerp(new THREE.Color(0x4fb89c), t),
    6
  );
  // Brow ridges and nostrils.
  for (const sx of [-1, 1]) {
    hb.addSculptedBoulder(new THREE.Vector3(sx * 0.68, 0.86, 2.15), 0.42, 0.26, 0.7, 0.12, 0xd9b46a, 0xffe6a8, 1, 3.2 + sx);
  }
  // Sweeping antlers with two tines each.
  for (const sx of [-1, 1]) {
    hb.addTube(
      [
        new THREE.Vector3(sx * 0.72, 1.12, 0.35),
        new THREE.Vector3(sx * 1.65, 2.5, -0.35),
        new THREE.Vector3(sx * 2.5, 3.9, -1.55),
        new THREE.Vector3(sx * 2.75, 5.4, -3.15),
      ],
      (t) => 0.36 * (1 - t * 0.82),
      (t, _a, out) => out.setHex(0x6b5a34).lerp(new THREE.Color(0xffe29a), t),
      7
    );
    hb.addTube(
      [new THREE.Vector3(sx * 1.65, 2.5, -0.35), new THREE.Vector3(sx * 2.65, 2.8, 0.2), new THREE.Vector3(sx * 3.45, 3.7, 0.65)],
      (t) => 0.2 * (1 - t * 0.8),
      (t, _a, out) => out.setHex(0x8a7444).lerp(new THREE.Color(0xffeab4), t),
      6
    );
    hb.addTube(
      [new THREE.Vector3(sx * 2.4, 3.7, -1.4), new THREE.Vector3(sx * 3.5, 4.1, -1.3), new THREE.Vector3(sx * 4.1, 5.0, -2.0)],
      (t) => 0.17 * (1 - t * 0.8),
      (t, _a, out) => out.setHex(0x8a7444).lerp(new THREE.Color(0xffeab4), t),
      6
    );
  }
  // Long trailing whiskers (龙须) sweeping past the cheeks.
  for (const sx of [-1, 1]) {
    hb.addTube(
      [
        new THREE.Vector3(sx * 0.85, -0.18, 3.45),
        new THREE.Vector3(sx * 2.4, -0.95, 2.5),
        new THREE.Vector3(sx * 4.1, -0.45, 0.55),
        new THREE.Vector3(sx * 5.0, 0.55, -1.9),
        new THREE.Vector3(sx * 4.6, 1.1, -4.0),
      ],
      (t) => 0.16 * (1 - t * 0.78),
      (t, _a, out) => out.setHex(0xfbe3a6).lerp(new THREE.Color(0x69d6bb), t),
      6
    );
  }
  // Flowing mane strands streaming behind the skull.
  for (let m = 0; m < 7; m++) {
    const a = (m / 6 - 0.5) * 2.2;
    const sx = Math.sin(a);
    const sy = Math.cos(a);
    const reach = 4.2 + (m % 3) * 0.7;
    hb.addTube(
      [
        new THREE.Vector3(sx * 1.0, 0.6 + sy * 0.9, -0.4),
        new THREE.Vector3(sx * 1.9, 0.9 + sy * 1.9, -1.8),
        new THREE.Vector3(sx * 2.3, 1.0 + sy * 2.4, -reach * 0.65),
        new THREE.Vector3(sx * 2.0, 0.2 + sy * 2.0, -reach),
      ],
      (t) => 0.34 * (1 - t * 0.8),
      (t, _a, out) => out.setHex(0xffd98a).lerp(new THREE.Color(0x4fc4a6), t),
      6
    );
  }

  const headGeo = hb.build();
  disposables.push(headGeo);
  const headGroup = new THREE.Group();
  headGroup.add(new THREE.Mesh(headGeo, headMat));

  // Luminous golden eyes.
  const eyeGeo = new THREE.SphereGeometry(0.26, 10, 8);
  disposables.push(eyeGeo);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, glowMat);
    eye.position.set(sx * 1.08, 0.5, 2.1);
    headGroup.add(eye);
  }
  return headGroup;
}

function buildLongLimbGeometry(): THREE.BufferGeometry {
  const lb = new OrganicMeshBuilder();
  for (const sx of [-1, 1]) {
    lb.addTube(
      [
        new THREE.Vector3(sx * 0.2, 0, 0),
        new THREE.Vector3(sx * 1.15, -0.65, 0.25),
        new THREE.Vector3(sx * 1.7, -1.65, 0.55),
      ],
      (t) => 0.42 * (1 - t * 0.36),
      (t, _a, out) => out.setHex(0x2f8a78).lerp(new THREE.Color(0xd9bf7a), t),
      7
    );
    lb.addSculptedBoulder(
      new THREE.Vector3(sx * 1.8, -1.95, 0.65),
      0.42,
      0.3,
      0.55,
      0.12,
      0xbfa060,
      0xffe7a8,
      1,
      5.1 + sx
    );
    for (let c = -1; c <= 1; c++) {
      lb.addTube(
        [
          new THREE.Vector3(sx * 1.95, -2.0, 0.8 + c * 0.25),
          new THREE.Vector3(sx * 2.35, -2.35, 1.25 + c * 0.4),
          new THREE.Vector3(sx * 2.55, -2.75, 1.55 + c * 0.45),
        ],
        (t) => 0.13 * (1 - t * 0.8),
        (_t, _a, out) => out.setHex(0xffe2a0),
        6
      );
    }
  }
  return lb.build();
}

function buildLongRig(disposables: { dispose: () => void }[]) {
  const def = getSkyHabitat('yunhe-long') as LongHabitat;
  const group = new THREE.Group();
  group.visible = false;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.5,
    metalness: 0.22,
    emissive: new THREE.Color(0x0f4a3e),
    emissiveIntensity: 0.42,
    envMapIntensity: 0.6,
    transparent: true,
  });
  applyRimLitOrganicShader(bodyMat, 0x9efbe6, 0.55);

  const accentMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.52,
    metalness: 0.26,
    emissive: new THREE.Color(0x1a463a),
    emissiveIntensity: 0.34,
    envMapIntensity: 0.55,
    transparent: true,
  });
  applyRimLitOrganicShader(accentMat, 0xffe8a8, 0.42);

  const finMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.5,
    metalness: 0.28,
    emissive: new THREE.Color(0x5a3f10),
    emissiveIntensity: 0.34,
    envMapIntensity: 0.4,
    transparent: true,
  });
  applyRimLitOrganicShader(finMat, 0xffe8a8, 0.4);

  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.95 });
  disposables.push(bodyMat, accentMat, finMat, glowMat);

  // Head
  const headGroup = buildLongHead(accentMat, glowMat, disposables);
  headGroup.scale.setScalar(1.3);
  group.add(headGroup);

  // Body — tapered ellipsoids that overlap into one continuous serpent.
  const bodyGeo = new THREE.SphereGeometry(0.5, 14, 10);
  disposables.push(bodyGeo);
  const bodyInst = new THREE.InstancedMesh(bodyGeo, bodyMat, def.segments);
  bodyInst.frustumCulled = false;
  group.add(bodyInst);

  // Dorsal ridge fins.
  const finGeo = new THREE.ConeGeometry(0.55, 1.7, 4);
  finGeo.translate(0, 0.85, 0);
  disposables.push(finGeo);
  const finStep = 2;
  const finCount = Math.floor((def.segments - 2) / finStep);
  const finInst = new THREE.InstancedMesh(finGeo, finMat, finCount);
  finInst.frustumCulled = false;
  for (let f = 0; f < finCount; f++) {
    const t = (2 + f * finStep) / (def.segments - 1);
    _color.setHex(0xffd98a).lerp(new THREE.Color(0x6ad2b6), Math.min(1, t * 1.2));
    finInst.setColorAt(f, _color);
  }
  if (finInst.instanceColor) finInst.instanceColor.needsUpdate = true;
  group.add(finInst);

  // Four limbs: one mirrored geometry shared by a front and a rear pair.
  const limbGeo = buildLongLimbGeometry();
  disposables.push(limbGeo);
  const frontLimbs = new THREE.Mesh(limbGeo, accentMat);
  const rearLimbs = new THREE.Mesh(limbGeo, accentMat);
  group.add(frontLimbs, rearLimbs);

  // Luminous pearl (龙珠) drifting ahead of the dragon.
  const pearlGeo = new THREE.IcosahedronGeometry(0.8, 1);
  disposables.push(pearlGeo);
  const pearl = new THREE.Mesh(pearlGeo, glowMat);
  group.add(pearl);

  // Per-instance body colour ramp, written once.
  const cHead = new THREE.Color(0x2b7f70);
  const cMid = new THREE.Color(0x49b89c);
  const cTail = new THREE.Color(0xe0c27a);
  const segCol = new THREE.Color();
  for (let i = 0; i < def.segments; i++) {
    const t = i / (def.segments - 1);
    if (t < 0.5) segCol.copy(cHead).lerp(cMid, t * 2);
    else segCol.copy(cMid).lerp(cTail, (t - 0.5) * 2);
    bodyInst.setColorAt(i, segCol);
  }
  if (bodyInst.instanceColor) bodyInst.instanceColor.needsUpdate = true;

  const routeLength = longRouteLength(def);
  const du = def.segmentSpacing / routeLength;
  const tmpDummy = new THREE.Object3D();
  let lastVisible = false;

  function radiusAt(t: number): number {
    if (t < 0.2) {
      const k = t / 0.2;
      return def.bodyRadius * (0.82 + 0.18 * k * k * (3 - 2 * k));
    }
    const k = (t - 0.2) / 0.8;
    return Math.max(0.07, def.bodyRadius * Math.pow(1 - k, 1.35));
  }

  function sampleBody(u: number, elapsed: number): Vec3Like {
    return longBodyPoint(def, Math.max(0, Math.min(1, u)), elapsed, _p);
  }

  function update(elapsed: number, brightnessScale: number, viewerZ: number) {
    if (!skyHabitatInView(def, viewerZ)) {
      if (lastVisible) {
        group.visible = false;
        lastVisible = false;
      }
      return;
    }
    const sighting = longSightingAt(def, elapsed);
    if (!sighting.visible) {
      if (lastVisible) {
        group.visible = false;
        lastVisible = false;
      }
      return;
    }
    group.visible = true;
    lastVisible = true;

    const fade = sighting.fade;
    bodyMat.opacity = fade;
    accentMat.opacity = fade;
    finMat.opacity = fade;
    glowMat.opacity = 0.95 * fade;

    // Body segments: each trails the head along the same route.
    for (let i = 0; i < def.segments; i++) {
      const t = i / (def.segments - 1);
      const u = sighting.u - i * du;
      sampleBody(u, elapsed);
      const px = _p.x;
      const py = _p.y;
      const pz = _p.z;
      sampleBody(u - 0.008, elapsed);
      _tan.set(px - _p.x, py - _p.y, pz - _p.z);
      if (_tan.lengthSq() < 1e-8) _tan.set(0, 0, -1);
      _tan.normalize();

      const r = radiusAt(t);
      tmpDummy.position.set(px, py, pz);
      _target.set(px + _tan.x, py + _tan.y, pz + _tan.z);
      tmpDummy.lookAt(_target);
      tmpDummy.scale.set(r * 2, r * 1.85, def.segmentSpacing * 2.3);
      tmpDummy.updateMatrix();
      bodyInst.setMatrixAt(i, tmpDummy.matrix);

      if (i >= 2 && (i - 2) % finStep === 0) {
        const f = (i - 2) / finStep;
        if (f < finCount) {
          tmpDummy.position.set(px, py + r * 0.78, pz);
          _target.set(px + _tan.x, py + _tan.y + r * 0.78, pz + _tan.z);
          tmpDummy.lookAt(_target);
          const finScale = 0.55 + r * 0.5;
          tmpDummy.scale.set(finScale, finScale * 1.15, finScale);
          tmpDummy.updateMatrix();
          finInst.setMatrixAt(f, tmpDummy.matrix);
        }
      }
    }
    bodyInst.instanceMatrix.needsUpdate = true;
    finInst.instanceMatrix.needsUpdate = true;

    // Head sits at the route head, facing along the tangent.
    sampleBody(sighting.u, elapsed);
    _headPos.set(_p.x, _p.y, _p.z);
    sampleBody(sighting.u - 0.012, elapsed);
    _tan.set(_p.x - _headPos.x, _p.y - _headPos.y, _p.z - _headPos.z);
    if (_tan.lengthSq() < 1e-8) _tan.set(0, 0, -1);
    _tan.normalize();
    headGroup.position.copy(_headPos);
    _target.copy(_headPos).add(_tan);
    headGroup.lookAt(_target);
    headGroup.rotateZ(Math.sin(elapsed * 0.8) * 0.14);

    // Limbs ride the neck and mid-body and paddle gently.
    const limbR = def.bodyRadius;
    const placeLimb = (mesh: THREE.Mesh, u: number, phase: number) => {
      sampleBody(u, elapsed);
      const px = _p.x;
      const py = _p.y;
      const pz = _p.z;
      sampleBody(u - 0.008, elapsed);
      const tx = px - _p.x;
      const tz = pz - _p.z;
      mesh.position.set(px, py - limbR * 0.55, pz);
      mesh.rotation.set(Math.sin(elapsed * 2.2 + phase) * 0.22, Math.atan2(tx, tz), Math.sin(elapsed * 2.4 + phase) * 0.2);
      mesh.scale.setScalar(1.15);
    };
    placeLimb(frontLimbs, sighting.u - 5 * du, 0.2);
    placeLimb(rearLimbs, sighting.u - 23 * du, 1.9);

    // Pearl bobbing just ahead of the muzzle.
    const pearlU = Math.min(1, sighting.u + (7.5 / routeLength));
    sampleBody(pearlU, elapsed);
    pearl.position.set(_p.x, _p.y + 2.6 + Math.sin(elapsed * 2.4) * 0.5, _p.z);
    pearl.rotation.y = elapsed * 1.6;
    const pulse = 1.15 + 0.14 * Math.sin(elapsed * 3.3) + brightnessScale * 0.02;
    pearl.scale.setScalar(pulse);
  }

  return { def, group, update };
}

// ---------------------------------------------------------------------------
// Fenghuang — celestial bird of the wutong grove
// ---------------------------------------------------------------------------

function buildWutongTreeGeometry(): THREE.BufferGeometry {
  const tb = new OrganicMeshBuilder();
  // Pale wutong trunk with green-grey bark.
  tb.addTube(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.35, 4.5, 0.15),
      new THREE.Vector3(-0.25, 9.0, -0.1),
      new THREE.Vector3(0.1, 12.2, 0.05),
    ],
    (t) => 0.9 * (1 - t * 0.55),
    (t, _a, out) => out.setHex(0x5f6652).lerp(new THREE.Color(0xa7ad98), t),
    9
  );
  // Four spreading boughs.
  const boughs: [number, number, number][] = [
    [0, 9.4, 0.1],
    [2.2, 8.6, -1.6],
    [5.0, 9.2, 1.8],
    [0.9, 8.2, 3.4],
  ];
  for (let b = 0; b < boughs.length; b++) {
    const a = boughs[b][0];
    const y = boughs[b][1];
    const dx = Math.cos(a) * 3.6;
    const dz = Math.sin(a) * 3.6;
    tb.addTube(
      [
        new THREE.Vector3(0.1, y, 0),
        new THREE.Vector3(dx * 0.55, y + 1.1, dz * 0.55),
        new THREE.Vector3(dx, y + 2.0, dz),
      ],
      (t) => 0.42 * (1 - t * 0.6),
      (_t, _a, out) => out.setHex(0x6b715c),
      7
    );
  }
  // Broad layered canopy of bronze-green wutong foliage.
  const canopy: [number, number, number, number, number][] = [
    [0, 13.2, 0, 3.1, 0.85],
    [2.7, 12.4, 1.4, 2.5, 0.75],
    [-2.5, 12.2, -1.7, 2.6, 0.8],
    [1.1, 12.0, -2.8, 2.2, 0.7],
    [-1.6, 12.6, 2.5, 2.3, 0.72],
    [0.1, 14.35, 0.1, 2.5, 0.52],
  ];
  for (let c = 0; c < canopy.length; c++) {
    const [cx, cy, cz, cr, ch] = canopy[c];
    tb.addSculptedBoulder(
      new THREE.Vector3(cx, cy, cz),
      cr,
      ch,
      cr,
      0.22,
      0x35583f,
      0x8aa66c,
      1,
      3.1 + c * 1.7
    );
  }
  // Scattered warm red-gold leaves catching the dusk light.
  for (let l = 0; l < 7; l++) {
    const a = l * 2.39;
    const r = 1.2 + (l % 3) * 0.9;
    tb.addSculptedBoulder(
      new THREE.Vector3(Math.cos(a) * r, 12.2 + (l % 4) * 0.55, Math.sin(a) * r),
      0.55,
      0.26,
      0.55,
      0.2,
      0xc7853a,
      0xf6c56a,
      1,
      9.2 + l
    );
  }
  return tb.build();
}

function buildFenghuangBodyGeometry(): THREE.BufferGeometry {
  const fb = new OrganicMeshBuilder();
  const vermilion = 0xc43a1e;
  const gold = 0xffb848;
  const jade = 0x3fd6b0;

  // Plump body, vermilion below and gold along the back.
  fb.addSculptedBoulder(new THREE.Vector3(0, 0, 0), 0.95, 0.9, 2.0, 0.1, vermilion, gold, 2, 4.4);
  // Breast highlight.
  fb.addSculptedBoulder(new THREE.Vector3(0, -0.15, 1.25), 0.7, 0.62, 0.9, 0.08, 0xe0a03c, 0xffe08a, 1, 6.6);
  // S-curved neck.
  fb.addTube(
    [
      new THREE.Vector3(0, 0.55, 1.5),
      new THREE.Vector3(0, 1.75, 2.45),
      new THREE.Vector3(0, 2.85, 2.8),
      new THREE.Vector3(0, 3.55, 3.35),
    ],
    (t) => 0.58 * (1 - t * 0.22),
    (t, _a, out) => out.setHex(vermilion).lerp(new THREE.Color(gold), t),
    9
  );
  // Head and sharply hooked beak.
  fb.addSculptedBoulder(new THREE.Vector3(0, 3.72, 3.75), 0.58, 0.55, 0.82, 0.08, 0xd9572a, 0xffd47a, 1, 8.8);
  fb.addTube(
    [new THREE.Vector3(0, 3.7, 4.35), new THREE.Vector3(0, 3.48, 5.05), new THREE.Vector3(0, 3.05, 5.32)],
    (t) => 0.3 * (1 - t * 0.86),
    (t, _a, out) => out.setHex(gold).lerp(new THREE.Color(0xfff0c0), t),
    7
  );
  // Three long crest plumes sweeping behind the head.
  for (let c = 0; c < 3; c++) {
    const sx = (c - 1) * 0.35;
    fb.addCurvedRibOrBlade(
      [
        new THREE.Vector3(sx * 0.6, 4.2, 3.85),
        new THREE.Vector3(sx * 1.2, 5.25, 3.15),
        new THREE.Vector3(sx * 1.6, 5.85, 1.45),
        new THREE.Vector3(sx * 1.8, 5.4, -0.65),
      ],
      (t) => 0.34 * (1 - t * 0.86),
      () => 0.06,
      new THREE.Vector3(0, 1, 0),
      (t, out) => out.setHex(vermilion).lerp(new THREE.Color(gold), Math.min(1, t * 1.6)).lerp(new THREE.Color(jade), Math.max(0, t - 0.75) * 4)
    );
  }
  // Five streaming tail plumes, each tipped with a luminous eye.
  for (let p = 0; p < 5; p++) {
    const spread = (p - 2) / 2;
    const tipX = spread * 2.6;
    const tipY = 0.9 + (1 - Math.abs(spread)) * 0.55;
    const tipZ = -11.6 + Math.abs(spread) * 1.4;
    fb.addCurvedRibOrBlade(
      [
        new THREE.Vector3(spread * 0.35, 0.12, -1.85),
        new THREE.Vector3(spread * 1.0, 0.75, -4.2),
        new THREE.Vector3(spread * 1.8, 1.35, -7.8),
        new THREE.Vector3(tipX, tipY, tipZ),
      ],
      (t) => 0.62 * (1 - t * 0.88),
      () => 0.07,
      new THREE.Vector3(0, 1, 0),
      (t, out) =>
        out
          .setHex(vermilion)
          .lerp(new THREE.Color(gold), Math.min(1, t * 1.5))
          .lerp(new THREE.Color(jade), Math.max(0, t - 0.68) * 3.1)
    );
    fb.addSculptedBoulder(new THREE.Vector3(tipX, tipY, tipZ), 0.48, 0.5, 0.62, 0.08, 0xffd47a, jade, 1, 13.7 + p);
  }
  // Folded legs and talons tucked beneath the body.
  for (const sx of [-1, 1]) {
    fb.addTube(
      [new THREE.Vector3(sx * 0.42, -0.7, 0.3), new THREE.Vector3(sx * 0.45, -1.35, 0.55), new THREE.Vector3(sx * 0.45, -1.55, 1.05)],
      (t) => 0.16 * (1 - t * 0.4),
      (_t, _a, out) => out.setHex(0xd9a04a),
      6
    );
  }
  return fb.build();
}

/** Wing geometry built for the right (+X) side; the left wing is mirrored. */
function buildFenghuangWingGeometry(): THREE.BufferGeometry {
  const wb = new OrganicMeshBuilder();
  const vermilion = 0xc43a1e;
  const gold = 0xffb848;
  const jade = 0x3fd6b0;
  // Leading arm bone.
  wb.addTube(
    [
      new THREE.Vector3(0, 0, 0.2),
      new THREE.Vector3(2.6, 0.45, 0.65),
      new THREE.Vector3(5.1, 0.35, 0.15),
      new THREE.Vector3(7.3, 0.1, -0.75),
    ],
    (t) => 0.38 * (1 - t * 0.72),
    (t, _a, out) => out.setHex(gold).lerp(new THREE.Color(jade), t * 0.8),
    7
  );
  // Primary flight feathers sweeping back from the arm.
  for (let i = 0; i < 7; i++) {
    const root = new THREE.Vector3(1.0 + i * 1.02, 0.28, 0.15 - i * 0.08);
    wb.addCurvedRibOrBlade(
      [
        root,
        new THREE.Vector3(root.x + 0.35, 0.08, -1.7 - i * 0.22),
        new THREE.Vector3(root.x + 0.55, -0.22, -3.55 - i * 0.42),
      ],
      (t) => 0.62 * (1 - t * 0.85),
      () => 0.06,
      new THREE.Vector3(0, 1, 0),
      (t, out) => out.setHex(vermilion).lerp(new THREE.Color(gold), Math.min(1, t * 1.7)).lerp(new THREE.Color(jade), Math.max(0, t - 0.7) * 2.6)
    );
  }
  // Shorter coverts layered on top.
  for (let i = 0; i < 5; i++) {
    const root = new THREE.Vector3(1.2 + i * 1.15, 0.36, 0.3);
    wb.addCurvedRibOrBlade(
      [root, new THREE.Vector3(root.x + 0.25, 0.22, -0.95), new THREE.Vector3(root.x + 0.4, 0.05, -2.05)],
      (t) => 0.5 * (1 - t * 0.82),
      () => 0.055,
      new THREE.Vector3(0, 1, 0),
      (t, out) => out.setHex(0xe2481f).lerp(new THREE.Color(0xffd47a), t)
    );
  }
  return wb.build();
}

function buildFenghuangRig(disposables: { dispose: () => void }[]) {
  const def = getSkyHabitat('wutong-fenghuang') as FenghuangHabitat;
  const group = new THREE.Group();
  const grove = fenghuangGrove(def);

  // --- Wutong grove habitat ---
  const treeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });
  applyRimLitOrganicShader(treeMat, 0xffd9a0, 0.22);
  const treeGeo = buildWutongTreeGeometry();
  disposables.push(treeMat, treeGeo);

  const treeLayout = [
    { x: 0, z: 0, s: 1.06, r: 0.2 },
    { x: 6.4, z: -3.2, s: 0.86, r: 1.3 },
    { x: -5.8, z: -4.6, s: 0.94, r: 2.5 },
    { x: 5.1, z: 5.4, s: 0.78, r: 3.7 },
    { x: -6.6, z: 4.1, s: 0.9, r: 4.9 },
    { x: 0.8, z: -8.2, s: 0.74, r: 0.9 },
  ];
  const treeInst = new THREE.InstancedMesh(treeGeo, treeMat, treeLayout.length);
  const treeDummy = new THREE.Object3D();
  for (let i = 0; i < treeLayout.length; i++) {
    const t = treeLayout[i];
    const tx = grove.x + t.x;
    const tz = grove.z + t.z;
    // Keep the tallest tree's top at the habitat's perch height.
    const scale = i === 0 ? (def.perchHeight - 0.4) / 14.87 : t.s;
    // Outer trees sit a little lower down the slope so their roots meet the hill.
    const baseY = i === 0 ? grove.y : grove.y - 2.2 + Math.min(2.6, Math.abs(t.x) * 0.12);
    treeDummy.position.set(tx, baseY, tz);
    treeDummy.rotation.set(0, t.r, 0);
    treeDummy.scale.setScalar(scale);
    treeDummy.updateMatrix();
    treeInst.setMatrixAt(i, treeDummy.matrix);
  }
  treeInst.instanceMatrix.needsUpdate = true;
  group.add(treeInst);

  // --- Fenghuang ---
  const birdMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.14,
    emissive: new THREE.Color(0x4a220e),
    emissiveIntensity: 0.46,
    envMapIntensity: 0.5,
    side: THREE.DoubleSide,
  });
  applyRimLitOrganicShader(birdMat, 0xffd27a, 0.6);
  disposables.push(birdMat);

  const bird = new THREE.Group();
  // Mythic scale: ~20 m wingspan reads as a celestial bird from across the valley.
  bird.scale.setScalar(1.35);
  const bodyGeo = buildFenghuangBodyGeometry();
  const wingGeo = buildFenghuangWingGeometry();
  disposables.push(bodyGeo, wingGeo);
  bird.add(new THREE.Mesh(bodyGeo, birdMat));

  const rightWing = new THREE.Group();
  rightWing.position.set(0.78, 0.35, 0.85);
  rightWing.add(new THREE.Mesh(wingGeo, birdMat));
  const leftWing = new THREE.Group();
  leftWing.position.set(-0.78, 0.35, 0.85);
  leftWing.scale.x = -1;
  leftWing.add(new THREE.Mesh(wingGeo, birdMat));
  bird.add(rightWing, leftWing);

  // Luminous eyes and a faint halo of auspicious light.
  const eyeGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  disposables.push(eyeGeo, eyeMat);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(sx * 0.42, 3.86, 4.18);
    bird.add(eye);
  }
  group.add(bird);

  // Soft golden glow behind the bird so the silhouette reads at distance.
  const glowGeo = new THREE.SphereGeometry(4.5, 16, 12);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffb45a,
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(glowGeo, glowMat);
  const glow = new THREE.Mesh(glowGeo, glowMat);
  glow.scale.set(1.6, 0.9, 1.9);
  bird.add(glow);

  const state: FenghuangState = {
    phase: 'perched',
    x: 0,
    y: 0,
    z: 0,
    headingX: 0,
    headingZ: 1,
    wingOpen: 0,
    flightProgress: 0,
    lift: 0,
  };
  let lastVisible = false;

  function update(elapsed: number, brightnessScale: number, viewerZ: number) {
    if (!skyHabitatInView(def, viewerZ)) {
      if (lastVisible) {
        group.visible = false;
        lastVisible = false;
      }
      return;
    }
    group.visible = true;
    lastVisible = true;

    fenghuangStateAt(def, elapsed, state);
    const open = state.wingOpen;
    const flying = state.phase === 'flying';

    // Group sits at the feet; the model's body centre is 1.5 m above (scaled).
    bird.position.set(state.x, state.y + 1.5 * 1.35, state.z);
    bird.rotation.set(0, Math.atan2(state.headingX, state.headingZ), 0);
    // Gentle pitch up on the climb, bank into the turn.
    const climb = flying ? Math.cos(state.flightProgress * Math.PI * 2) : 0;
    bird.rotateX(-0.14 * open - climb * 0.1 * open + (flying ? Math.sin(elapsed * 1.3) * 0.03 : 0));
    bird.rotateZ(flying ? Math.sin(state.flightProgress * Math.PI * 2) * 0.16 * open : 0);

    // Wing flap: strong strokes on launch, long glides while soaring.
    const glideCycle = 0.5 + 0.5 * Math.sin(elapsed * 0.33 + 1.0);
    const amp = 0.3 + 0.42 * glideCycle * glideCycle;
    const stroke = Math.sin(elapsed * 2.15) * amp;
    const zAngle = open * (0.16 + stroke) - (1 - open) * 0.78;
    const yAngle = open * 0.08 - (1 - open) * 1.18;
    rightWing.rotation.set(0, yAngle, zAngle);
    leftWing.rotation.set(0, -yAngle, -zAngle);

    // Perched birds preen: small head-bob and tail sway via body breathing.
    if (!flying) {
      bird.position.y += Math.sin(elapsed * 1.6) * 0.06;
      bird.rotateY(Math.sin(elapsed * 0.37) * 0.12);
    }

    glowMat.opacity = 0.1 * brightnessScale * (flying ? 1.2 : 0.8);
    glow.visible = brightnessScale > 0.2;
  }

  return { def, group, update };
}

export function buildSkyLife(): SkyLifeRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const long = buildLongRig(disposables);
  const fenghuang = buildFenghuangRig(disposables);
  group.add(long.group, fenghuang.group);

  function update(elapsed: number, brightnessScale: number, viewerZ: number) {
    long.update(elapsed, brightnessScale, viewerZ);
    fenghuang.update(elapsed, brightnessScale, viewerZ);
  }

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
