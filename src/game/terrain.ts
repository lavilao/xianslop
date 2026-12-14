import * as THREE from 'three';
import { groundHeightAt, pathCenterXAtZ, REALMS } from './worldData';
import { fbm2, makeRng, noise2 } from './geoutils';
import type { TextureBundle } from './textures';

/**
 * Sculpted heightfield terrain with baked vertex coloring:
 * realm palettes with dithered transitions, slope-driven rock, worn path,
 * moisture patches. One draw call for the entire pilgrimage corridor.
 */

interface RealmGroundPalette {
  base: string;
  patch: string;
  patchAlt: string;
  rock: string;
  path: string;
}

const GROUND_PALETTES: RealmGroundPalette[] = [
  {
    // Mortal valley - warm dusk farmland
    base: '#7d8f52',
    patch: '#a3955e',
    patchAlt: '#8fa050',
    rock: '#6f6555',
    path: '#a08a66',
  },
  {
    // Spiritual mountain - lush jade mist
    base: '#557f57',
    patch: '#3f6b4d',
    patchAlt: '#6fa87f',
    rock: '#75858e',
    path: '#7d897c',
  },
  {
    // Xuan abyss - dead ash and bone
    base: '#454056',
    patch: '#322d44',
    patchAlt: '#5c5570',
    rock: '#282438',
    path: '#544a68',
  },
  {
    // Immortal void - cold jade slate
    base: '#333a50',
    patch: '#283046',
    patchAlt: '#46607a',
    rock: '#1e2436',
    path: '#3d5a6c',
  },
  {
    // Divine apex - pale cloud marble
    base: '#a8a7c2',
    patch: '#8f92b2',
    patchAlt: '#c3c0d8',
    rock: '#7d7e9c',
    path: '#c6bfd2',
  },
];

const TERRAIN_HALF_WIDTH = 104;
const TERRAIN_Z_MAX = 198;
const TERRAIN_Z_MIN = -268;

function paletteForZ(z: number, out: RealmGroundPalette & { r: THREE.Color; p: THREE.Color; pa: THREE.Color; rk: THREE.Color; pt: THREE.Color }): void {
  // Realm index + dithered blend band across boundaries
  let idx = 0;
  for (let i = 0; i < REALMS.length; i++) {
    if (z >= REALMS[i].zEnd) {
      idx = i;
      break;
    }
    idx = REALMS.length - 1;
  }
  const pal = GROUND_PALETTES[idx];
  out.base = pal.base;
  out.patch = pal.patch;
  out.patchAlt = pal.patchAlt;
  out.rock = pal.rock;
  out.path = pal.path;
  out.r.set(pal.base);
  out.p.set(pal.patch);
  out.pa.set(pal.patchAlt);
  out.rk.set(pal.rock);
  out.pt.set(pal.path);
}

export interface TerrainRig {
  mesh: THREE.Mesh;
  /** Dark plane hiding the void below chasms. */
  skirt: THREE.Mesh;
  /** Per-realm distant silhouette groups (mountains/shards). */
  distant: THREE.Group[];
}

export function createTerrain(textures: TextureBundle): TerrainRig {
  // ---- Heightfield --------------------------------------------------------
  const width = TERRAIN_HALF_WIDTH * 2;
  const depth = TERRAIN_Z_MAX - TERRAIN_Z_MIN;
  const segX = 150;
  const segZ = 330;
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, (TERRAIN_Z_MAX + TERRAIN_Z_MIN) / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, groundHeightAt(x, z));
  }
  geo.computeVertexNormals();

  // ---- Vertex colors ------------------------------------------------------
  const normals = geo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();
  const scratch: RealmGroundPalette & Record<string, THREE.Color | string> = {
    base: '', patch: '', patchAlt: '', rock: '', path: '',
    r: new THREE.Color(), p: new THREE.Color(), pa: new THREE.Color(), rk: new THREE.Color(), pt: new THREE.Color(),
  } as never;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);

    paletteForZ(z, scratch as never);
    const r = scratch.r as THREE.Color;
    const p = scratch.p as THREE.Color;
    const pa = scratch.pa as THREE.Color;
    const rk = scratch.rk as THREE.Color;
    const pt = scratch.pt as THREE.Color;

    // Large organic patches (moisture / light)
    const patchN = fbm2(x * 0.035, z * 0.028, 4);
    const patchAltN = fbm2(x * 0.012 + 40, z * 0.016 - 30, 3);
    col.copy(r);
    if (patchN > 0.52) col.lerp(p, Math.min(1, (patchN - 0.52) * 3.4));
    if (patchAltN > 0.62) col.lerp(pa, Math.min(1, (patchAltN - 0.62) * 3.2));

    // Slope-driven rock on steep faces
    const slope = 1 - (normals.getY(i) as number);
    if (slope > 0.22) col.lerp(rk, Math.min(1, (slope - 0.22) * 2.6));

    // Worn pilgrimage path with noisy edges
    const cx = pathCenterXAtZ(z);
    const dx = Math.abs(x - cx);
    const edgeNoise = (noise2(x * 0.4, z * 0.4) - 0.5) * 2.4;
    const pathDist = dx + edgeNoise;
    if (pathDist < 4.6) {
      const worn = 1 - Math.min(1, pathDist / 4.6);
      col.lerp(pt, worn * 0.78);
    }

    // Micro variation to kill banding
    const micro = 0.94 + noise2(x * 0.9, z * 0.9) * 0.12;
    colors[i * 3] = col.r * micro;
    colors[i * 3 + 1] = col.g * micro;
    colors[i * 3 + 2] = col.b * micro;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const detail = textures.noiseDetail;
  detail.repeat.set(96, 210);
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.02,
    map: detail,
    roughnessMap: detail,
  });
  material.color.setRGB(1.02, 1.02, 1.02);

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'terrain';

  // ---- Under-world skirt (hides the void beneath chasms) ------------------
  const skirt = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 3, depth * 3),
    new THREE.MeshBasicMaterial({ color: '#151024', fog: true })
  );
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.set(0, -46, 0);
  skirt.name = 'world-skirt';

  // ---- Distant silhouettes per realm --------------------------------------
  const distant: THREE.Group[] = [];
  for (let realmIdx = 0; realmIdx < REALMS.length; realmIdx++) {
    const g = new THREE.Group();
    g.name = `distant-${REALMS[realmIdx].id}`;
    const cfg = REALMS[realmIdx];
    const rng = makeRng(9100 + realmIdx * 37);
    const zMid = (cfg.zStart + cfg.zEnd) / 2;
    const zSpan = Math.max(120, cfg.zStart - cfg.zEnd);
    const fogC = new THREE.Color(cfg.fogColor);

    if (realmIdx <= 2) {
      // Layered mountain silhouettes that dissolve into the horizon fog
      const ridgeGeoms: THREE.BufferGeometry[] = [];
      const ridgeCol = new THREE.Color();
      for (let side = -1; side <= 1; side += 2) {
        for (let layer = 0; layer < 3; layer++) {
          const dist = 150 + layer * 85 + rng() * 40;
          const count = 7 - layer;
          for (let m = 0; m < count; m++) {
            const h = (38 + rng() * 60 + layer * 26) * (realmIdx === 1 ? 1.5 : 1);
            const w = h * (0.75 + rng() * 0.7);
            const z = zMid + (rng() - 0.5) * zSpan * 2.1;
            const x = side * (dist + rng() * 55);
            const cone = new THREE.ConeGeometry(w, h, 6, 1);
            cone.translate(x, h * 0.5 - 12 - layer * 6, z);
            ridgeCol.copy(fogC).multiplyScalar(0.82 - layer * 0.13);
            const cArr = new Float32Array(cone.attributes.position.count * 3);
            for (let vi = 0; vi < cone.attributes.position.count; vi++) {
              cArr[vi * 3] = ridgeCol.r;
              cArr[vi * 3 + 1] = ridgeCol.g;
              cArr[vi * 3 + 2] = ridgeCol.b;
            }
            cone.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
            ridgeGeoms.push(cone);
          }
        }
      }
      const ridgeMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
      const ridgeMesh = new THREE.Mesh(mergeGeoms(ridgeGeoms), ridgeMat);
      g.add(ridgeMesh);
    } else if (realmIdx === 3) {
      // Void realm: floating shard silhouettes + ringed dead planet
      const shardGeoms: THREE.BufferGeometry[] = [];
      const shardCol = new THREE.Color(cfg.fogColor).multiplyScalar(0.7);
      for (let i = 0; i < 26; i++) {
        const s = 6 + rng() * 26;
        const shard = new THREE.OctahedronGeometry(s, 0);
        const x = (rng() - 0.5) * 640;
        const y = 10 + rng() * 150;
        const z = zMid + (rng() - 0.5) * zSpan * 2.4;
        shard.translate(x, y, z);
        shard.rotateZ(rng() * 1.2);
        const cArr = new Float32Array(shard.attributes.position.count * 3);
        for (let vi = 0; vi < shard.attributes.position.count; vi++) {
          cArr[vi * 3] = shardCol.r;
          cArr[vi * 3 + 1] = shardCol.g;
          cArr[vi * 3 + 2] = shardCol.b;
        }
        shard.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
        shardGeoms.push(shard);
      }
      g.add(new THREE.Mesh(mergeGeoms(shardGeoms), new THREE.MeshBasicMaterial({ vertexColors: true, fog: true })));

      // A colossal ringed planet on the horizon - anchor of the void scale
      const planet = new THREE.Group();
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(120, 32, 24),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(cfg.fogColor).multiplyScalar(0.55), fog: true })
      );
      planet.add(sphere);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(150, 205, 64),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(cfg.accentHex).multiplyScalar(0.5),
          transparent: true,
          opacity: 0.4,
          side: THREE.DoubleSide,
          fog: true,
        })
      );
      ring.rotation.x = Math.PI / 2.4;
      planet.add(ring);
      planet.position.set(300, 120, zMid - 40);
      g.add(planet);
    } else {
      // Divine realm: cloud mounds and a distant heavenly gate silhouette
      const moundGeoms: THREE.BufferGeometry[] = [];
      const mCol = new THREE.Color(cfg.fogColor).multiplyScalar(0.9);
      for (let i = 0; i < 22; i++) {
        const w = 40 + rng() * 80;
        const mound = new THREE.SphereGeometry(w, 10, 7);
        mound.scale(1, 0.32, 1);
        const x = (rng() - 0.5) * 700;
        const z = zMid + (rng() - 0.5) * zSpan * 2.4;
        const y = -30 + rng() * 40;
        mound.translate(x, y, z);
        const cArr = new Float32Array(mound.attributes.position.count * 3);
        for (let vi = 0; vi < mound.attributes.position.count; vi++) {
          cArr[vi * 3] = mCol.r;
          cArr[vi * 3 + 1] = mCol.g;
          cArr[vi * 3 + 2] = mCol.b;
        }
        mound.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
        moundGeoms.push(mound);
      }
      g.add(new THREE.Mesh(mergeGeoms(moundGeoms), new THREE.MeshBasicMaterial({ vertexColors: true, fog: true })));
    }
    distant.push(g);
  }

  return { mesh, skirt, distant };
}

function mergeGeoms(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // Local import-free merge (three utils) with attribute normalization.
  // Keep signatures compatible: all inputs carry position+color (+normal sometimes).
  const merged = new THREE.BufferGeometry();
  let vertCount = 0;
  const normalized: THREE.BufferGeometry[] = list.map((g0) => {
    const g = g0.index ? g0.toNonIndexed() : g0;
    const keep = ['position', 'color'];
    for (const key of Object.keys(g.attributes)) {
      if (!keep.includes(key)) g.deleteAttribute(key);
    }
    vertCount += g.attributes.position.count;
    return g;
  });
  const positions = new Float32Array(vertCount * 3);
  const colorsArr = new Float32Array(vertCount * 3);
  let off = 0;
  for (const g of normalized) {
    const p = g.attributes.position as THREE.BufferAttribute;
    const c = g.attributes.color as THREE.BufferAttribute;
    positions.set(p.array as Float32Array, off * 3);
    colorsArr.set(c.array as Float32Array, off * 3);
    off += p.count;
  }
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colorsArr, 3));
  merged.computeVertexNormals();
  return merged;
}
