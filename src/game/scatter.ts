import * as THREE from 'three';
import { groundHeightAt, pathCenterXAtZ, REALMS } from './worldData';
import { fbm2, makeRng, mergeColored, noise2, prepareGeom } from './geoutils';

/**
 * Instanced biome flora + scatter: grass, trees, bamboo, dead wood,
 * void crystals, lotus, battlefield weapons. GPU wind sway, one
 * InstancedMesh per (type, realm) for minimal draw calls.
 */

export interface ScatterRig {
  /** Per-realm container groups for distance culling. */
  groups: THREE.Group[];
  update(elapsed: number): void;
}

const windUniforms = {
  uTime: { value: 0 },
  uWindStrength: { value: 1 },
};

function makeFoliageMaterial(roughness = 0.9): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    metalness: 0.0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindStrength;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          float windPhase = instOrigin.x * 0.31 + instOrigin.z * 0.47;
          float swayFactor = smoothstep(0.2, 2.4, position.y);
          float swayA = sin(uTime * 1.35 + windPhase) * 0.6 + sin(uTime * 2.6 + windPhase * 1.7) * 0.4;
          float swayB = cos(uTime * 1.05 + windPhase * 0.6) * 0.6 + sin(uTime * 3.1 + windPhase) * 0.4;
          transformed.x += swayA * uWindStrength * swayFactor * 0.085;
          transformed.z += swayB * uWindStrength * swayFactor * 0.06;
        #endif`
      );
  };
  return mat;
}

// ---------------------------------------------------------------------------
// Geometry factories
// ---------------------------------------------------------------------------

function makeGrassTuft(seed: number, palette: [string, string]): THREE.BufferGeometry {
  const rng = makeRng(seed);
  const blades = 5;
  const positions: number[] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  const cBase = new THREE.Color(palette[0]);
  const cTip = new THREE.Color(palette[1]);
  const tmp = new THREE.Color();
  for (let b = 0; b < blades; b++) {
    const a = rng() * Math.PI * 2;
    const h = 0.45 + rng() * 0.5;
    const w = 0.05 + rng() * 0.035;
    const lean = (rng() - 0.5) * 0.35;
    const dirX = Math.cos(a);
    const dirZ = Math.sin(a);
    // One blade = one triangle
    positions.push(
      -dirZ * w, 0, dirX * w,
      dirZ * w, 0, -dirX * w,
      dirX * lean * h + dirX * 0.05, h, dirZ * lean * h + dirZ * 0.05
    );
    tmp.copy(cBase).lerp(cTip, h / 0.95);
    for (let v = 0; v < 3; v++) {
      colors.push(tmp.r, tmp.g, tmp.b);
      normals.push(dirX, 0.4, dirZ);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

function makeTree(seed: number, kind: 'plum' | 'pine' | 'peach' | 'dead'): THREE.BufferGeometry {
  const rng = makeRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const trunkH = 2.6 + rng() * 1.6;
  const trunk = new THREE.CylinderGeometry(0.14, 0.24, trunkH, 6);
  parts.push(prepareGeom(trunk, mat4c(0, trunkH / 2, 0, (rng() - 0.5) * 0.12), kind === 'dead' ? '#4a4038' : '#5c4433'));

  if (kind === 'dead') {
    for (let i = 0; i < 4; i++) {
      const a = rng() * Math.PI * 2;
      const bl = 1.2 + rng() * 1.1;
      const branch = new THREE.CylinderGeometry(0.03, 0.08, bl, 5);
      const m = new THREE.Matrix4();
      m.compose(
        new THREE.Vector3(Math.cos(a) * 0.3, trunkH * (0.55 + rng() * 0.4), Math.sin(a) * 0.3),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0.7 + (rng() - 0.5) * 0.4, 'YXZ')),
        new THREE.Vector3(1, 1, 1)
      );
      parts.push(prepareGeom(branch, m, '#443a34'));
    }
  } else {
    const canopyColor =
      kind === 'plum' ? '#5e6b3f' : kind === 'pine' ? '#2f5d46' : '#e7a5c0';
    const blobCount = kind === 'pine' ? 0 : 3;
    for (let i = 0; i < blobCount; i++) {
      const r = 0.9 + rng() * 0.8;
      const blob = new THREE.IcosahedronGeometry(r, 1);
      const m = new THREE.Matrix4();
      m.compose(
        new THREE.Vector3((rng() - 0.5) * 1.6, trunkH + 0.4 + rng() * 1.2, (rng() - 0.5) * 1.6),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rng(), rng(), rng())),
        new THREE.Vector3(1, 0.75 + rng() * 0.3, 1)
      );
      parts.push(prepareGeom(blob, m, canopyColor, 0.12));
    }
    if (kind === 'pine') {
      for (let i = 0; i < 2; i++) {
        const r = 1.5 - i * 0.45;
        const cone = new THREE.ConeGeometry(r, 2.2 - i * 0.5, 7);
        parts.push(prepareGeom(cone, mat4c(0, trunkH + 0.3 + i * 1.05, 0, 0), '#2f5d46', 0.1));
      }
    }
  }
  return mergeColored(parts) ?? new THREE.BufferGeometry();
}

function makeBambooCulm(seed: number): THREE.BufferGeometry {
  const rng = makeRng(seed);
  const h = 3.2 + rng() * 1.8;
  const culm = new THREE.CylinderGeometry(0.045, 0.06, h, 5);
  return prepareGeom(culm, mat4c(0, h / 2, 0, (rng() - 0.5) * 0.16), '#9aa84f', 0.15);
}

function makeVoidCrystal(seed: number): THREE.BufferGeometry {
  const rng = makeRng(seed);
  const h = 1.4 + rng() * 2.6;
  const crystal = new THREE.OctahedronGeometry(0.5, 0);
  crystal.scale(0.55, h * 0.6, 0.55);
  return prepareGeom(crystal, mat4c(0, h * 0.28, 0, rng() * 3), '#7fd4ff');
}

function makeLotus(seed: number): { pad: THREE.BufferGeometry; bloom: THREE.BufferGeometry } {
  const rng = makeRng(seed);
  const padR = 0.5 + rng() * 0.5;
  const pad = new THREE.CylinderGeometry(padR, padR * 0.9, 0.05, 9);
  const bloomH = 0.5 + rng() * 0.35;
  const bloom = new THREE.ConeGeometry(0.3, bloomH, 7);
  bloom.translate(0, 0.55, 0);
  return {
    pad: prepareGeom(pad, mat4c(0, 0, 0, 0), '#4f7d52'),
    bloom: prepareGeom(bloom, mat4c(0, 0, 0, 0), '#ffb7d5'),
  };
}

function makeSwordGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(prepareGeom(new THREE.BoxGeometry(0.07, 1.35, 0.16), mat4c(0, 0.9, 0, 0), '#5e6673'));
  parts.push(prepareGeom(new THREE.BoxGeometry(0.34, 0.07, 0.2), mat4c(0, 0.22, 0, 0), '#3d434e'));
  parts.push(prepareGeom(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), mat4c(0, 0, 0, 0), '#2e2a26'));
  parts.push(prepareGeom(new THREE.SphereGeometry(0.06, 6, 5), mat4c(0, -0.22, 0, 0), '#2e2a26'));
  return mergeColored(parts) ?? new THREE.BufferGeometry();
}

function makeSpearGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(prepareGeom(new THREE.CylinderGeometry(0.04, 0.05, 2.6, 5), mat4c(0, 1.3, 0, 0), '#6b5236'));
  parts.push(prepareGeom(new THREE.ConeGeometry(0.1, 0.5, 6), mat4c(0, 2.75, 0, 0), '#8a929e'));
  parts.push(prepareGeom(new THREE.BoxGeometry(0.05, 0.3, 0.22), mat4c(0, 2.4, 0, 0), '#8a2f24'));
  return mergeColored(parts) ?? new THREE.BufferGeometry();
}

function makeRock(seed: number): THREE.BufferGeometry {
  const rng = makeRng(seed);
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const d = 1 + (noise2(x * 2.3 + seed, z * 2.7 - seed) - 0.5) * 0.5;
    pos.setXYZ(i, x * d, y * d * 0.7, z * d);
  }
  geo.computeVertexNormals();
  return geo;
}

function mat4c(x: number, y: number, z: number, ry = 0): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  m.compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
    new THREE.Vector3(1, 1, 1)
  );
  return m;
}

// ---------------------------------------------------------------------------
// Scatter placement
// ---------------------------------------------------------------------------

interface Placement {
  x: number;
  z: number;
  y: number;
  ry: number;
  scale: number;
  tint: number;
}

function placeInstances(
  realmIdx: number,
  count: number,
  seed: number,
  opts: {
    minDX: number;
    maxDX: number;
    zPad?: number;
    slopeTolerance?: number;
    scaleRange: [number, number];
    cluster?: number;
  }
): Placement[] {
  const cfg = REALMS[realmIdx];
  const zPad = opts.zPad ?? 14;
  const rng = makeRng(seed);
  const out: Placement[] = [];
  const zTop = cfg.zStart - zPad;
  const zBottom = cfg.zEnd + zPad;
  const zSpan = Math.max(10, zTop - zBottom);
  let guard = 0;
  while (out.length < count && guard < count * 14) {
    guard++;
    const z = zBottom + rng() * zSpan;
    const cx = pathCenterXAtZ(z);
    let dx = opts.minDX + rng() * (opts.maxDX - opts.minDX);
    if (rng() > 0.5) dx = -dx;
    const x = cx + dx;
    // Cluster gate: flora grows in noise-driven thickets
    if (opts.cluster !== undefined) {
      if (fbm2(x * 0.05, z * 0.05, 3) < opts.cluster) continue;
    }
    const y = groundHeightAt(x, z);
    if (y < -20) continue; // skip deep chasms
    // Slope check via finite difference
    const slopeTol = opts.slopeTolerance ?? 0.9;
    const h1 = groundHeightAt(x + 1.2, z);
    const h2 = groundHeightAt(x - 1.2, z);
    const h3 = groundHeightAt(x, z + 1.2);
    if (Math.abs(h1 - y) > slopeTol || Math.abs(h2 - y) > slopeTol || Math.abs(h3 - y) > slopeTol) continue;
    out.push({
      x,
      z,
      y,
      ry: rng() * Math.PI * 2,
      scale: opts.scaleRange[0] + rng() * (opts.scaleRange[1] - opts.scaleRange[0]),
      tint: rng(),
    });
  }
  return out;
}

function buildInstanced(
  geo: THREE.BufferGeometry,
  placements: Placement[],
  material: THREE.Material,
  tints: [string, string],
  castShadow: boolean
): THREE.InstancedMesh | null {
  if (placements.length === 0) return null;
  const mesh = new THREE.InstancedMesh(geo, material, placements.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const cA = new THREE.Color(tints[0]);
  const cB = new THREE.Color(tints[1]);
  const tmp = new THREE.Color();
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    e.set(0, p.ry, 0);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(p.x, p.y - 0.05, p.z), q, new THREE.Vector3(p.scale, p.scale, p.scale));
    mesh.setMatrixAt(i, m);
    tmp.copy(cA).lerp(cB, p.tint);
    mesh.setColorAt(i, tmp);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  return mesh;
}

function addToGroup(g: THREE.Group, mesh: THREE.InstancedMesh | null): void {
  if (mesh) g.add(mesh);
}

export function createScatter(): ScatterRig {
  const groups: THREE.Group[] = [];
  const foliageMat = makeFoliageMaterial();
  const rockMat = makeFoliageMaterial(0.95);
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
  glowMat.color.setRGB(2.1, 2.1, 2.1);
  const weaponMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.65 });

  for (let realmIdx = 0; realmIdx < REALMS.length; realmIdx++) {
    const g = new THREE.Group();
    g.name = `scatter-${REALMS[realmIdx].id}`;
    const rng = makeRng(3000 + realmIdx * 97);

    // --- Grass ---------------------------------------------------------
    const grassPalettes: [string, string] =
      realmIdx === 0 ? ['#6f8448', '#b5a45c'] :
      realmIdx === 1 ? ['#4f7d52', '#8fc794'] :
      realmIdx === 2 ? ['#5c5870', '#8a86a0'] :
      realmIdx === 3 ? ['#3a4258', '#5a6884'] :
      ['#8f8fae', '#c3c3d8'];
    const tuftA = makeGrassTuft(100 + realmIdx, grassPalettes);
    const tuftB = makeGrassTuft(200 + realmIdx, grassPalettes);
    const grassCount = [8600, 6400, 2400, 900, 1400][realmIdx];
    const grassPlacements: Placement[] = [];
    let guard = 0;
    while (grassPlacements.length < grassCount && guard < grassCount * 6) {
      guard++;
      const z = REALMS[realmIdx].zStart - rng() * (REALMS[realmIdx].zStart - REALMS[realmIdx].zEnd);
      const cx = pathCenterXAtZ(z);
      let dx = 2.2 + rng() * (realmIdx === 0 ? 58 : 46);
      if (rng() > 0.45) dx = -dx;
      const x = cx + dx;
      const y = groundHeightAt(x, z);
      if (y < -18) continue;
      grassPlacements.push({
        x, z, y, ry: rng() * Math.PI * 2,
        scale: 0.7 + rng() * 0.9,
        tint: rng(),
      });
    }
    addToGroup(g, buildInstanced(tuftA, grassPlacements.slice(0, Math.floor(grassPlacements.length * 0.6)), foliageMat, ['#ffffff', '#e8e0c8'], false));
    addToGroup(g, buildInstanced(tuftB, grassPlacements.slice(Math.floor(grassPlacements.length * 0.6)), foliageMat, ['#f0ead8', '#ffffff'], false));

    // --- Trees ----------------------------------------------------------
    if (realmIdx === 0) {
      const trees = placeInstances(0, 195, 771, { minDX: 6.5, maxDX: 52, cluster: 0.36, scaleRange: [0.7, 1.85] });
      // Three silhouette variants so the forest reads placed, not stamped.
      const a = trees.filter((_, i) => i % 3 === 0);
      const b = trees.filter((_, i) => i % 3 === 1);
      const c = trees.filter((_, i) => i % 3 === 2);
      addToGroup(g, buildInstanced(makeTree(11, 'plum'), a, foliageMat, ['#e8e2ce', '#ffffff'], true));
      addToGroup(g, buildInstanced(makeTree(12, 'plum'), b, foliageMat, ['#e0dcc6', '#f6f0dc'], true));
      addToGroup(g, buildInstanced(makeTree(13, 'pine'), c, foliageMat, ['#dcd8c2', '#eef0dc'], true));
    } else if (realmIdx === 1) {
      const pines = placeInstances(1, 185, 772, { minDX: 6.5, maxDX: 52, cluster: 0.3, scaleRange: [0.85, 1.9] });
      const pa = pines.filter((_, i) => i % 2 === 0);
      const pb = pines.filter((_, i) => i % 2 === 1);
      addToGroup(g, buildInstanced(makeTree(21, 'pine'), pa, foliageMat, ['#e8e2ce', '#ffffff'], true));
      addToGroup(g, buildInstanced(makeTree(25, 'pine'), pb, foliageMat, ['#e2e6d8', '#f2f6ea'], true));
      const peach = placeInstances(1, 95, 773, { minDX: 8, maxDX: 32, cluster: 0.42, scaleRange: [0.8, 1.4] });
      addToGroup(g, buildInstanced(makeTree(22, 'peach'), peach, foliageMat, ['#ffffff', '#e0d0f0'], true));
      const bambooPlacements: Placement[] = [];
      for (let clusterI = 0; clusterI < 46; clusterI++) {
        const bz = 20 + rng() * 65;
        const bcx = pathCenterXAtZ(bz);
        const bx = bcx + (rng() > 0.5 ? 1 : -1) * (6 + rng() * 16);
        const by = groundHeightAt(bx, bz);
        if (by < -10) continue;
        for (let cI = 0; cI < 5 + Math.floor(rng() * 4); cI++) {
          bambooPlacements.push({
            x: bx + (rng() - 0.5) * 2.2,
            z: bz + (rng() - 0.5) * 2.2,
            y: by,
            ry: rng() * Math.PI,
            scale: 0.8 + rng() * 0.6,
            tint: rng(),
          });
        }
      }
      addToGroup(g, buildInstanced(makeBambooCulm(31), bambooPlacements, foliageMat, ['#ffffff', '#f4e9c0'], false));
    } else if (realmIdx === 2) {
      const dead = placeInstances(2, 210, 774, { minDX: 6, maxDX: 44, cluster: 0.28, scaleRange: [0.75, 1.75] });
      const da = dead.filter((_, i) => i % 2 === 0);
      const db = dead.filter((_, i) => i % 2 === 1);
      addToGroup(g, buildInstanced(makeTree(23, 'dead'), da, foliageMat, ['#d8d0c0', '#ffffff'], true));
      addToGroup(g, buildInstanced(makeTree(26, 'dead'), db, foliageMat, ['#cfc8ba', '#f0ece2'], true));
    }

    // --- Rocks ------------------------------------------------------------
    const rockTints: [string, string] =
      realmIdx === 0 ? ['#6f6555', '#8a8070'] :
      realmIdx === 1 ? ['#75858e', '#93a2a8'] :
      realmIdx === 2 ? ['#282438', '#4a4460'] :
      realmIdx === 3 ? ['#1e2436', '#34405c'] :
      ['#7d7e9c', '#a3a4c0'];
    const rocks = placeInstances(realmIdx, [180, 200, 170, 110, 60][realmIdx], 775, {
      minDX: 5, maxDX: 50, scaleRange: [0.35, 1.6], slopeTolerance: 1.4,
    });
    const rockA = rocks.filter((_, i) => i % 3 === 0);
    const rockB = rocks.filter((_, i) => i % 3 === 1);
    const rockC = rocks.filter((_, i) => i % 3 === 2);
    addToGroup(g, buildInstanced(makeRock(41), rockA, rockMat, rockTints, true));
    addToGroup(g, buildInstanced(makeRock(42), rockB, rockMat, rockTints, true));
    addToGroup(g, buildInstanced(makeRock(44), rockC, rockMat, rockTints, true));

    // --- Realm signatures ---------------------------------------------------
    if (realmIdx === 2) {
      // Ancient battlefield: swords and spears stuck in the scarred ground
      const swords = placeInstances(2, 90, 776, { minDX: 5.5, maxDX: 22, scaleRange: [0.9, 1.3], slopeTolerance: 0.6 });
      const spears = placeInstances(2, 70, 777, { minDX: 5.5, maxDX: 26, scaleRange: [0.9, 1.2], slopeTolerance: 0.6 });
      // Keep them inside the battlefield band
      const band = swords.map((p) => ({ ...p, z: -78 + (p.tint + 0.15) * 20, y: groundHeightAt(p.x, -78 + (p.tint + 0.15) * 20) }));
      const band2 = spears.map((p) => ({ ...p, z: -78 + (p.tint + 0.1) * 22, y: groundHeightAt(p.x, -78 + (p.tint + 0.1) * 22) }));
      addToGroup(g, buildInstanced(makeSwordGeo(), band, weaponMat, ['#c8ccd4', '#ffffff'], true));
      addToGroup(g, buildInstanced(makeSpearGeo(), band2, weaponMat, ['#c0c4cc', '#e8e8f0'], true));
    }
    if (realmIdx === 3) {
      const crystals = placeInstances(3, 130, 778, { minDX: 3.5, maxDX: 26, scaleRange: [0.6, 1.6], slopeTolerance: 0.8 });
      addToGroup(g, buildInstanced(makeVoidCrystal(51), crystals, glowMat, ['#7fd4ff', '#b0e8ff'], false));
    }
    if (realmIdx === 4) {
      const lotusPad = makeLotus(61).pad;
      const lotusBloom = makeLotus(62).bloom;
      const lotusP = placeInstances(4, 90, 779, { minDX: 4, maxDX: 34, scaleRange: [0.7, 1.4] });
      // Lotus floats on the divine cloud surface
      const floated = lotusP.map((p) => ({ ...p, y: -22 + p.tint * 4 }));
      addToGroup(g, buildInstanced(lotusPad, floated, foliageMat, ['#d8e8d0', '#f0fff0'], false));
      addToGroup(g, buildInstanced(lotusBloom, floated, glowMat, ['#ffd7e8', '#fff0f6'], false));
    }

    groups.push(g);
  }

  return {
    groups,
    update(elapsed: number) {
      windUniforms.uTime.value = elapsed;
    },
  };
}
