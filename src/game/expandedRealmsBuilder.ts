import * as THREE from 'three';
import {
  SPATIAL_FOLD_RINGS,
  THERMAL_PLUMES,
  TRIBULATION_SPIRES,
  evaluateThermalPlumeIntensity,
  evaluateTribulationSpirePhase,
} from './realmMechanics';
import type { ProceduralTextureSet } from './textures';
import {
  APEX_ALTAR_X,
  APEX_ALTAR_Z,
  groundHeightAt,
  pathCenterXAtZ,
} from './worldData';
import { buildChineseRoofGeo, buildPalaceLanternGroup } from './xianxiaModels';

export interface ExpandedRealmsSystem {
  group: THREE.Group;
  update: (elapsed: number, brightnessScale: number) => void;
  dispose: () => void;
}

/**
 * Builds a gracefully cupped, curving lotus petal geometry (no spiky pyramids)
 * with base at y = 0 and tapering tip arching outward toward +Z / +Y.
 */
function buildSculptedLotusPetalGeo(length = 6.2, maxWidth = 2.65, curl = 1.35): THREE.BufferGeometry {
  const segU = 6;
  const segV = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = base, 1 = pointed tip
    // Teardrop silhouette peaking around 55% up the petal
    const halfW = maxWidth * 0.5 * Math.sin(Math.pow(v, 0.72) * Math.PI);
    const y = Math.pow(v, 0.92) * length;
    const archZ = Math.pow(v, 1.85) * curl - Math.sin(v * Math.PI) * 0.55;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0..1 across width
      const s = (u - 0.5) * 2; // -1..1
      const x = s * halfW;
      // Cupped concave cross-section (edges curl slightly inward toward center axis)
      const cupZ = (s * s) * (0.45 * Math.sin(v * Math.PI));
      positions.push(x, y, archZ + cupZ);
      uvs.push(u, v);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = (iv + 1) * stride + iu;
      const c = (iv + 1) * stride + (iu + 1);
      const d = iv * stride + (iu + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a jagged multi-segment lightning bolt ribbon centered at (0, 0, 0) spanning y = 0..height.
 */
function buildJaggedBoltGeo(height: number, seed: number): THREE.BufferGeometry {
  const segs = 10;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const edgeFade = Math.sin(t * Math.PI);
    const jx = Math.sin(i * 4.7 + seed * 3.1) * 1.45 * edgeFade;
    const jz = Math.cos(i * 6.3 + seed * 1.9) * 1.15 * edgeFade;
    pts.push(new THREE.Vector3(jx, t * height, jz));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 18, 0.24, 5, false);
}

/**
 * Builds a true Yin-Yang Taiji texture (soft S-curve halves with opposing seed eyes).
 */
function createTaijiTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.48;

  ctx.clearRect(0, 0, size, size);

  // Subtle glowing outer ring halo
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 248, 224, 0.88)';
  ctx.fill();

  // Dark half (right semicircle + top bulge - bottom cutout)
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false);
  ctx.arc(cx, cy + r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true);
  ctx.arc(cx, cy - r / 2, r / 2, Math.PI / 2, -Math.PI / 2, false);
  ctx.closePath();
  ctx.fillStyle = 'rgba(24, 30, 62, 0.90)';
  ctx.fill();

  // Seed eyes
  ctx.beginPath();
  ctx.arc(cx, cy - r / 2, r * 0.14, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 248, 224, 0.96)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy + r / 2, r * 0.14, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(24, 30, 62, 0.96)';
  ctx.fill();

  // Delicate golden border ring
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(240, 194, 89, 0.92)';
  ctx.lineWidth = 6;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the 4 monumental upper realms north of Divine Apex (Z = -860 → -1980):
 *  - Realm 5: Void-Refining Star Sea (Spatial Fold Torus Portals & Flanking Star-Mirror Sea)
 *  - Realm 6: Body-Integration Ember Wastes (Thermal Ash Plumes & Grounded Obsidian Phoenix Pagodas)
 *  - Realm 7: Nine-Calamity Tribulation Peaks (Bronze-Capped Lightning-Rod Spires, Crags & Jagged Bolts)
 *  - Realm 8: Grand Dao Origin Sanctum (Yin-Yang Taiji Disc, Sculpted Jade Lotuses & Origin Lotus Altar)
 */
export function createExpandedRealms(textures: ProceduralTextureSet): ExpandedRealmsSystem {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const registerGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const registerMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const registerTex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  // =========================================================================
  // 1. CONTINUOUS SCULPTED UPPER-REALM TERRAIN (Z = -860 → -1980, W = 280m)
  // =========================================================================
  const widthX = 280;
  const lenZ = 1120; // -860 to -1980
  const segX = 80;
  const segZ = 148;
  const terrainGeo = registerGeo(new THREE.PlaneGeometry(widthX, lenZ, segX, segZ));
  terrainGeo.rotateX(-Math.PI / 2);
  terrainGeo.translate(0, 0, -860 - lenZ / 2);

  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cTmp = new THREE.Color();
  const cRoadVoid = new THREE.Color('#8ec8df');
  const cRoadVoidTrim = new THREE.Color('#4f7e9c');
  const cVoidSea = new THREE.Color('#0f2d4f');
  const cRoadEmber = new THREE.Color('#4d352d');
  const cEmberBasalt = new THREE.Color('#1f1315');
  const cEmberMagma = new THREE.Color('#e0602c');
  const cRoadTrib = new THREE.Color('#534973');
  const cTribSlate = new THREE.Color('#211938');
  const cRoadOrigin = new THREE.Color('#efe4cb');
  const cRoadOriginVein = new THREE.Color('#b6ded3');
  const cOriginPearl = new THREE.Color('#cdc5db');

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const cx = pathCenterXAtZ(z);
    const dx = Math.abs(x - cx);
    let y = groundHeightAt(x, z);

    // Flatten Realm 5 outer wings into a glassy star-mirror sea slightly below the jade causeway
    if (z < -860 && z >= -1140 && dx > 14.5) {
      const seaLevel = groundHeightAt(cx, z) - 3.2;
      const blend = Math.min(1, (dx - 14.5) / 14);
      y = y * (1 - blend) + seaLevel * blend;
      const atoll1 = Math.hypot(x - -36, z - -955);
      const atoll2 = Math.hypot(x - 36, z - -1028);
      const atoll3 = Math.hypot(x - -30, z - -1095);
      if (atoll1 < 19 || atoll2 < 19 || atoll3 < 18) {
        y = groundHeightAt(x, z);
      }
    }

    pos.setY(i, y);

    const onRoad = dx < 7.5;
    if (z >= -1140) {
      if (onRoad) {
        const edgeMix = Math.max(0, (dx - 4.8) / 2.7);
        cTmp.copy(cRoadVoid).lerp(cRoadVoidTrim, edgeMix);
        // Subtle stone joint variation so the causeway has tactile rhythm
        cTmp.multiplyScalar(0.92 + 0.08 * Math.sin(z * 0.42 + x * 0.1));
      } else {
        cTmp.copy(cVoidSea);
        if (Math.sin(x * 0.25 + z * 0.14) > 0.78) {
          cTmp.lerp(new THREE.Color('#2c6b8c'), 0.45);
        }
      }
    } else if (z >= -1420) {
      cTmp.copy(onRoad ? cRoadEmber : cEmberBasalt);
      if (!onRoad && Math.sin(x * 0.18 + z * 0.11) * Math.cos(x * 0.09 - z * 0.16) > 0.56) {
        cTmp.lerp(cEmberMagma, 0.76);
      }
    } else if (z >= -1700) {
      cTmp.copy(onRoad ? cRoadTrib : cTribSlate);
      if (!onRoad && dx > 16 && Math.sin(x * 0.21 - z * 0.14) > 0.62) {
        cTmp.lerp(new THREE.Color('#5a468c'), 0.55);
      }
    } else {
      if (onRoad) {
        const vein = Math.max(0, Math.sin(z * 0.35) * Math.cos(x * 0.5));
        cTmp.copy(cRoadOrigin).lerp(cRoadOriginVein, vein * 0.35);
      } else {
        cTmp.copy(cOriginPearl);
        const ripple = 0.5 + 0.5 * Math.sin(x * 0.09 + z * 0.07);
        cTmp.lerp(new THREE.Color('#9ecfc2'), ripple * 0.28);
      }
    }
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  // Matte stone calibration to eliminate harsh foreground specular glare streaks
  const terrainMat = registerMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      map: textures.stoneMap,
      bumpMap: textures.stoneBump,
      bumpScale: 0.24,
      envMapIntensity: 0.12,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  // Terrain height is solved analytically by groundHeightAt(); never voxelize this 280x1120m shell.
  terrainMesh.userData.noCollide = true;
  group.add(terrainMesh);

  // Shared PBR architectural materials
  const roofMat = registerMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: textures.roofTileMap,
      bumpMap: textures.roofTileBump,
      bumpScale: 0.14,
      roughness: 0.44,
      metalness: 0.22,
      envMapIntensity: 0.38,
    })
  );
  const jadeMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xdff6ef,
      roughness: 0.36,
      metalness: 0.14,
      envMapIntensity: 0.4,
    })
  );
  const goldMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0c259,
      roughness: 0.3,
      metalness: 0.72,
      envMapIntensity: 0.58,
    })
  );
  const bronzeMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b6e3c,
      roughness: 0.42,
      metalness: 0.62,
      envMapIntensity: 0.44,
    })
  );
  const obsidianMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1521,
      roughness: 0.64,
      metalness: 0.22,
      envMapIntensity: 0.28,
    })
  );
  const amethystMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b3b7d,
      roughness: 0.52,
      metalness: 0.38,
      envMapIntensity: 0.38,
    })
  );
  const lanGlowWarmMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xffc062 }));
  const lanGlowCyanMat = registerMat(new THREE.MeshBasicMaterial({ color: 0x8ef9ff }));
  const lanCrimsonMat = registerMat(
    new THREE.MeshStandardMaterial({ color: 0xb82e24, roughness: 0.48, metalness: 0.08 })
  );
  const windowGlowMat = registerMat(
    new THREE.MeshBasicMaterial({ color: 0xffa84d, transparent: true, opacity: 0.85 })
  );

  // =========================================================================
  // 2. REALM 5: VOID-REFINING STAR SEA — STAR-GATE & SPATIAL FOLD PORTALS
  // =========================================================================
  // Mirror-sea glassy reflective wings positioned cleanly outside the causeway (dx >= 15)
  const mirrorWingGeo = registerGeo(new THREE.PlaneGeometry(118, 280));
  mirrorWingGeo.rotateX(-Math.PI / 2);
  const mirrorMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x124269,
      roughness: 0.26,
      metalness: 0.58,
      transparent: true,
      opacity: 0.64,
      envMapIntensity: 0.48,
    })
  );
  const mirrorSeaY = groundHeightAt(0, -1000) - 2.9;
  for (const sx of [-74, 74]) {
    const wing = new THREE.Mesh(mirrorWingGeo, mirrorMat);
    wing.position.set(sx, mirrorSeaY, -1000);
    group.add(wing);
  }

  // Northern Star-Gate Arch at Z = -864 (fixed buildChineseRoofGeo argument order!)
  const gateY = groundHeightAt(0, -864);
  const starGate = new THREE.Group();
  starGate.position.set(0, gateY, -864);
  const sgPillarGeo = registerGeo(new THREE.CylinderGeometry(0.85, 1.12, 16, 12));
  const sgPlinthGeo = registerGeo(new THREE.BoxGeometry(3.2, 4.0, 3.2));
  for (const sx of [-9.5, 9.5]) {
    const plinth = new THREE.Mesh(sgPlinthGeo, jadeMat);
    plinth.position.set(sx, -0.6, 0);
    starGate.add(plinth);
    const p = new THREE.Mesh(sgPillarGeo, jadeMat);
    p.position.set(sx, 8.2, 0);
    starGate.add(p);
    const cap = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(1.18, 0.2, 8, 16)), goldMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(sx, 15.8, 0);
    starGate.add(cap);
    const lan = buildPalaceLanternGroup(lanGlowCyanMat, goldMat, jadeMat, 1.35);
    lan.position.set(sx * 0.72, 13.0, 1.4);
    starGate.add(lan);
  }
  // Crossbeam tie between pillars
  const sgBeam = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(20.6, 1.2, 1.8)), bronzeMat);
  sgBeam.position.set(0, 14.8, 0);
  starGate.add(sgBeam);
  const sgRoofGeo = registerGeo(buildChineseRoofGeo(13.4, 4.4, 4.4, 0.36, 0x204e68, 0x56d8ed, 0xf2c96b));
  const sgRoof = new THREE.Mesh(sgRoofGeo, roofMat);
  sgRoof.position.set(0, 15.6, 0);
  starGate.add(sgRoof);
  const sgSeal = new THREE.Mesh(
    registerGeo(new THREE.TorusGeometry(3.1, 0.24, 10, 32)),
    registerMat(new THREE.MeshBasicMaterial({ color: 0x7ef9ff, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false }))
  );
  sgSeal.position.set(0, 11.0, 0);
  starGate.add(sgSeal);
  group.add(starGate);

  // Spinning Spatial Fold Torus Portals (cleanly elevated above the road!)
  const foldRings: Array<{ outer: THREE.Mesh; inner: THREE.Mesh; membraneMat: THREE.MeshBasicMaterial; phase: number }> = [];
  const foldOuterGeo = registerGeo(new THREE.TorusGeometry(5.6, 0.34, 10, 36));
  const foldInnerGeo = registerGeo(new THREE.TorusGeometry(4.35, 0.14, 8, 28));
  const foldDiscGeo = registerGeo(new THREE.CircleGeometry(4.2, 28));
  const markerGeo = registerGeo(new THREE.CylinderGeometry(0.42, 0.58, 3.6, 8));

  for (let i = 0; i < SPATIAL_FOLD_RINGS.length; i++) {
    const r = SPATIAL_FOLD_RINGS[i];
    const groundY = groundHeightAt(r.x, r.z);
    const ry = groundY + r.yOffset;
    const rg = new THREE.Group();
    rg.position.set(r.x, ry, r.z);

    const outer = new THREE.Mesh(foldOuterGeo, goldMat);
    const inner = new THREE.Mesh(
      foldInnerGeo,
      registerMat(new THREE.MeshBasicMaterial({ color: 0x7ef9ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }))
    );
    const membraneMat = registerMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const membrane = new THREE.Mesh(foldDiscGeo, membraneMat);
    rg.add(outer, inner, membrane);

    // Grounded jade plinth markers flanking the ring (sunk into slope so zero floating)
    for (const sx of [-6.0, 6.0]) {
      const m = new THREE.Mesh(markerGeo, jadeMat);
      m.position.set(sx, -r.yOffset + 0.6, 0);
      rg.add(m);
      const capRing = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(0.46, 0.08, 6, 12)), goldMat);
      capRing.rotation.x = Math.PI / 2;
      capRing.position.set(sx, -r.yOffset + 2.38, 0);
      rg.add(capRing);
    }

    group.add(rg);
    // Spinning fold portals & their ground markers are non-solid special traversal objects.
    outer.userData.noCollide = true;
    inner.userData.noCollide = true;
    foldRings.push({ outer, inner, membraneMat, phase: i * 1.1 });
  }

  // Side Moon-Pavilion at (-30, -1095) (fixed buildChineseRoofGeo argument order!)
  {
    const mpY = groundHeightAt(-30, -1095);
    const pav = new THREE.Group();
    pav.position.set(-30, mpY, -1095);
    const base = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(6.8, 7.8, 4.4, 8)), jadeMat);
    base.position.y = -0.8;
    pav.add(base);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const col = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.3, 0.36, 6.2, 8)), jadeMat);
      col.position.set(Math.cos(a) * 5.2, 4.4, Math.sin(a) * 5.2);
      pav.add(col);
    }
    const pRoof = new THREE.Mesh(
      registerGeo(buildChineseRoofGeo(7.6, 7.6, 4.1, 0.38, 0x1b4f6b, 0x7ef9ff, 0xf2c96b)),
      roofMat
    );
    pRoof.position.y = 7.4;
    pav.add(pRoof);
    group.add(pav);
  }

  // =========================================================================
  // 3. REALM 6: BODY-INTEGRATION EMBER WASTES — PLUMES & PHOENIX PAGODAS
  // =========================================================================
  const plumeActors: Array<{
    column: THREE.Mesh;
    columnMat: THREE.ShaderMaterial;
    coreRingMat: THREE.MeshBasicMaterial;
    plume: (typeof THERMAL_PLUMES)[number];
  }> = [];

  // Deeply seated obsidian caldera collars so vents never float on slopes
  const ventGeo = registerGeo(new THREE.CylinderGeometry(3.2, 5.4, 4.4, 12));
  const coreRingGeo = registerGeo(new THREE.TorusGeometry(2.75, 0.36, 8, 24));
  coreRingGeo.rotateX(Math.PI / 2);
  const colGeo = registerGeo(new THREE.CylinderGeometry(3.8, 2.3, 1.0, 16, 1, true));
  colGeo.translate(0, 0.5, 0);

  const createPlumeShaderMat = () =>
    registerMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uOpacity: { value: 0.38 },
          uTime: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormalView = normalize(normalMatrix * normal);
            vViewDir = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            // Soft bottom & feathered top fade (eliminates crisp truncated cylinder edges!)
            float botFade = smoothstep(0.0, 0.16, vUv.y);
            float topFade = smoothstep(1.0, 0.22, vUv.y);
            float streak = 0.72 + 0.28 * sin(vUv.x * 24.0 + vUv.y * 8.0 - uTime * 3.8);
            float rim = pow(1.0 - abs(dot(vNormalView, vViewDir)), 0.75);
            vec3 baseCol = mix(vec3(1.0, 0.85, 0.45), vec3(1.0, 0.38, 0.12), vUv.y);
            float alpha = botFade * topFade * streak * (0.42 + 0.58 * (1.0 - rim)) * uOpacity;
            gl_FragColor = vec4(baseCol, alpha);
          }
        `,
      })
    );

  for (let i = 0; i < THERMAL_PLUMES.length; i++) {
    const pl = THERMAL_PLUMES[i];
    const py = groundHeightAt(pl.x, pl.z);
    const pg = new THREE.Group();
    pg.position.set(pl.x, py, pl.z);

    const vent = new THREE.Mesh(ventGeo, obsidianMat);
    vent.position.y = -1.1; // Top rim at +1.1m, base buried -3.3m into slope
    pg.add(vent);

    const coreRingMat = registerMat(
      new THREE.MeshBasicMaterial({
        color: 0xff8c2b,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const coreRing = new THREE.Mesh(coreRingGeo, coreRingMat);
    coreRing.position.y = 1.08;
    pg.add(coreRing);

    const magmaDisc = new THREE.Mesh(
      registerGeo(new THREE.CircleGeometry(2.7, 16)),
      registerMat(new THREE.MeshBasicMaterial({ color: 0xffaa44 }))
    );
    magmaDisc.rotation.x = -Math.PI / 2;
    magmaDisc.position.y = 1.02;
    pg.add(magmaDisc);

    const columnMat = createPlumeShaderMat();
    const column = new THREE.Mesh(colGeo, columnMat);
    column.position.y = 0.9;
    // Thermal vents are traversal launchers; the pilgrim must stand in the plume center.
    pg.userData.noCollide = true;
    pg.add(column);

    group.add(pg);
    plumeActors.push({ column, columnMat, coreRingMat, plume: pl });
  }

  // Grounded Obsidian 3-Tier Phoenix Pagodas flanking Ember Wastes (fixed roof arguments!)
  const buildPhoenixPagoda = (px: number, pz: number, scale = 1.0) => {
    const py = groundHeightAt(px, pz);
    const pag = new THREE.Group();
    pag.position.set(px, py, pz);
    pag.scale.setScalar(scale);

    // Deep foundation plinth sunk 4.2m into volcanic slope so zero floating ever occurs
    const plinth = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(10.8, 6.0, 10.8)), obsidianMat);
    plinth.position.y = -1.2;
    pag.add(plinth);
    const trimBand = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(11.1, 0.42, 11.1)), bronzeMat);
    trimBand.position.y = 1.65;
    pag.add(trimBand);

    const tiers = [
      { w: 7.4, h: 4.4, rw: 6.2, y: 1.8 },
      { w: 5.6, h: 3.8, rw: 5.0, y: 6.2 },
      { w: 4.0, h: 3.2, rw: 3.9, y: 10.0 },
    ];
    for (const t of tiers) {
      const body = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(t.w, t.h, t.w)), obsidianMat);
      body.position.y = t.y + t.h / 2;
      pag.add(body);

      // Glowing amber lattice windows on all four faces
      const winGeo = registerGeo(new THREE.PlaneGeometry(t.w * 0.42, t.h * 0.48));
      for (let side = 0; side < 4; side++) {
        const win = new THREE.Mesh(winGeo, windowGlowMat);
        const a = (side * Math.PI) / 2;
        win.position.set(
          Math.sin(a) * (t.w * 0.5 + 0.04),
          t.y + t.h * 0.52,
          Math.cos(a) * (t.w * 0.5 + 0.04)
        );
        win.rotation.y = a;
        pag.add(win);
      }

      // Proper Chinese pagoda flying-eave roof (halfW, halfD, height, eaveFlare, darkHex, lightHex, goldHex)
      const rGeo = registerGeo(
        buildChineseRoofGeo(t.rw, t.rw, 2.55, 0.36, 0x4d1814, 0xb83c24, 0xf2c259)
      );
      const rf = new THREE.Mesh(rGeo, roofMat);
      rf.position.y = t.y + t.h;
      pag.add(rf);
    }

    // Golden phoenix finial spire crowning the pagoda
    const spire = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(0.12, 0.42, 4.4, 8)), goldMat);
    spire.position.y = 16.4;
    pag.add(spire);
    const pearl = new THREE.Mesh(registerGeo(new THREE.OctahedronGeometry(0.58, 0)), lanGlowWarmMat);
    pearl.position.y = 18.8;
    pag.add(pearl);

    for (const sx of [-3.4, 3.4]) {
      const lan = buildPalaceLanternGroup(lanGlowWarmMat, goldMat, lanCrimsonMat, 1.3);
      lan.position.set(sx, 5.2, 4.8);
      pag.add(lan);
    }
    group.add(pag);
  };
  buildPhoenixPagoda(30, -1235, 1.05);
  buildPhoenixPagoda(-30, -1298, 0.96);
  buildPhoenixPagoda(34, -1365, 1.15);

  // Basalt Caldera Monolith Spires lining the horizon (buried bases!)
  const spireRockGeo = registerGeo(new THREE.ConeGeometry(8.5, 42, 7));
  const spireRockInst = new THREE.InstancedMesh(spireRockGeo, obsidianMat, 18);
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  for (let i = 0; i < 18; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = -1158 - (i / 17) * 245;
    const x = side * (46 + ((i * 19) % 44));
    const y = groundHeightAt(x, z) + 8;
    _p.set(x, y, z);
    _e.set(Math.sin(i * 1.7) * 0.14, i * 0.85, side * 0.12);
    _q.setFromEuler(_e);
    const sc = 0.85 + ((i * 13) % 9) * 0.12;
    _s.set(sc, 0.8 + (i % 4) * 0.25, sc);
    _m.compose(_p, _q, _s);
    spireRockInst.setMatrixAt(i, _m);
  }
  spireRockInst.instanceMatrix.needsUpdate = true;
  group.add(spireRockInst);

  // =========================================================================
  // 4. REALM 7: NINE-CALAMITY TRIBULATION PEAKS — LIGHTNING-ROD SPIRES & CRAGS
  // =========================================================================
  const spireActors: Array<{
    readyRing: THREE.Mesh;
    readyMat: THREE.MeshBasicMaterial;
    bolt: THREE.Mesh;
    boltMat: THREE.MeshBasicMaterial;
    vortex: THREE.Mesh;
    crown: THREE.Mesh;
    spire: (typeof TRIBULATION_SPIRES)[number];
  }> = [];

  const rodGeo = registerGeo(new THREE.CylinderGeometry(0.45, 1.15, 18, 8));
  const rodBaseGeo = registerGeo(new THREE.CylinderGeometry(2.5, 3.8, 5.2, 8));
  const collarGeo = registerGeo(new THREE.TorusGeometry(1.15, 0.16, 6, 12));
  collarGeo.rotateX(Math.PI / 2);
  const prongGeo = registerGeo(new THREE.CylinderGeometry(0.06, 0.18, 4.2, 6));
  const readyRingGeo = registerGeo(new THREE.TorusGeometry(3.7, 0.22, 8, 28));
  readyRingGeo.rotateX(Math.PI / 2);
  const vortexGeo = registerGeo(new THREE.TorusGeometry(7.6, 0.42, 8, 32));
  vortexGeo.rotateX(Math.PI / 2);

  for (let i = 0; i < TRIBULATION_SPIRES.length; i++) {
    const sp = TRIBULATION_SPIRES[i];
    const sy = groundHeightAt(sp.x, sp.z);
    const sg = new THREE.Group();
    sg.position.set(sp.x, sy, sp.z);

    // Deeply anchored stone base so zero floating on sloped ridges
    const base = new THREE.Mesh(rodBaseGeo, amethystMat);
    base.position.y = -1.0;
    const baseTrim = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(2.58, 0.18, 6, 8)), bronzeMat);
    baseTrim.rotation.x = Math.PI / 2;
    baseTrim.position.y = 1.55;
    const rod = new THREE.Mesh(rodGeo, amethystMat);
    rod.position.y = 10.2;
    sg.add(base, baseTrim, rod);

    // Three stepped bronze collar bands along the pillar shaft
    for (let c = 0; c < 3; c++) {
      const collar = new THREE.Mesh(collarGeo, bronzeMat);
      collar.position.y = 4.6 + c * 4.8;
      collar.scale.setScalar(1.0 - c * 0.2);
      sg.add(collar);
    }

    // Four angled lightning arrestor prongs surrounding the crown crystal
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const prong = new THREE.Mesh(prongGeo, bronzeMat);
      prong.position.set(Math.cos(a) * 1.15, 19.6, Math.sin(a) * 1.15);
      prong.rotation.order = 'YXZ';
      prong.rotation.y = -a + Math.PI / 2;
      prong.rotation.x = -0.34;
      sg.add(prong);
    }

    const crown = new THREE.Mesh(
      registerGeo(new THREE.OctahedronGeometry(1.18, 0)),
      registerMat(new THREE.MeshBasicMaterial({ color: 0xa5f3fc }))
    );
    crown.position.y = 19.9;
    sg.add(crown);

    const readyMat = registerMat(
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const readyRing = new THREE.Mesh(readyRingGeo, readyMat);
    readyRing.position.y = 2.8;
    sg.add(readyRing);

    const vortex = new THREE.Mesh(
      vortexGeo,
      registerMat(new THREE.MeshBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false }))
    );
    vortex.position.y = 32;
    sg.add(vortex);

    const boltMat = registerMat(
      new THREE.MeshBasicMaterial({
        color: 0xede9fe,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const bolt = new THREE.Mesh(registerGeo(buildJaggedBoltGeo(24, i + 1)), boltMat);
    bolt.position.y = 19.5;
    bolt.userData.noCollide = true;
    sg.add(bolt);

    group.add(sg);
    spireActors.push({ readyRing, readyMat, bolt, boltMat, vortex, crown, spire: sp });
  }

  // Dramatic craggy amethyst basalt boulders flanking the Tribulation road
  const cragGeo = registerGeo(new THREE.DodecahedronGeometry(3.2, 1));
  const cragPos = cragGeo.attributes.position as THREE.BufferAttribute;
  for (let vi = 0; vi < cragPos.count; vi++) {
    const vx = cragPos.getX(vi);
    const vy = cragPos.getY(vi);
    const vz = cragPos.getZ(vi);
    const jitter = 0.84 + 0.24 * Math.sin(vx * 1.9 + vy * 1.3 + vz * 2.1);
    cragPos.setXYZ(vi, vx * jitter, vy * (vy > 0 ? jitter * 1.15 : 0.72), vz * jitter);
  }
  cragGeo.computeVertexNormals();
  const cragMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x352957,
      roughness: 0.9,
      metalness: 0.08,
      envMapIntensity: 0.16,
    })
  );
  const cragInst = new THREE.InstancedMesh(cragGeo, cragMat, 28);
  for (let i = 0; i < 28; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = -1435 - (i / 27) * 245;
    const x = pathCenterXAtZ(z) + side * (22 + ((i * 19) % 34));
    const y = groundHeightAt(x, z) - 0.8;
    _p.set(x, y, z);
    _e.set(i * 0.4, i * 1.1, side * 0.25);
    _q.setFromEuler(_e);
    const sc = 0.72 + ((i * 11) % 9) * 0.13;
    _s.set(sc * 1.15, sc * (1.05 + (i % 3) * 0.35), sc);
    _m.compose(_p, _q, _s);
    cragInst.setMatrixAt(i, _m);
  }
  cragInst.instanceMatrix.needsUpdate = true;
  group.add(cragInst);

  // =========================================================================
  // 5. REALM 8: GRAND DAO ORIGIN SANCTUM — TAIJI, SCULPTED LOTUSES & ALTAR
  // =========================================================================
  const lotusInnerMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xaefce8,
      emissive: 0x266b60,
      emissiveIntensity: 0.34,
      roughness: 0.32,
      metalness: 0.12,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    })
  );
  const lotusOuterMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x62b8aa,
      emissive: 0x16423d,
      emissiveIntensity: 0.22,
      roughness: 0.42,
      metalness: 0.1,
      side: THREE.DoubleSide,
    })
  );
  const lotusGoldMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: 0x5c4314,
      emissiveIntensity: 0.28,
      roughness: 0.32,
      metalness: 0.5,
    })
  );

  // Sculpted concave cupped lotus petals (graceful silhouette, zero pyramid spikes!)
  const innerPetalGeo = registerGeo(buildSculptedLotusPetalGeo(5.8, 2.5, 1.8));
  const outerPetalGeo = registerGeo(buildSculptedLotusPetalGeo(6.8, 3.0, 2.9));

  const buildGiantLotus = (lx: number, ly: number, lz: number, scale: number) => {
    const lg = new THREE.Group();
    lg.position.set(lx, ly, lz);
    lg.scale.setScalar(scale);

    const pad = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(3.6, 2.4, 0.75, 16)), jadeMat);
    lg.add(pad);

    for (let ring = 0; ring < 2; ring++) {
      const count = ring === 0 ? 8 : 10;
      const tilt = ring === 0 ? 0.55 : 0.98;
      const rad = ring === 0 ? 2.1 : 3.2;
      const pGeo = ring === 0 ? innerPetalGeo : outerPetalGeo;
      const pMat = ring === 0 ? lotusInnerMat : lotusOuterMat;
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2 + ring * 0.32;
        const p = new THREE.Mesh(pGeo, pMat);
        p.position.set(Math.cos(ang) * rad, 0.18, Math.sin(ang) * rad);
        p.rotation.order = 'YXZ';
        p.rotation.y = -ang + Math.PI / 2;
        p.rotation.x = tilt;
        lg.add(p);
      }
    }
    const stamen = new THREE.Mesh(registerGeo(new THREE.SphereGeometry(1.55, 16, 12)), lotusGoldMat);
    stamen.position.y = 0.85;
    stamen.scale.y = 0.52;
    lg.add(stamen);
    group.add(lg);
    return lg;
  };

  // Giant blooming Jade Lotuses lining the Origin Sanctum approach
  const originLotuses: THREE.Group[] = [];
  const lotusSpots: Array<[number, number, number]> = [
    [-22, -1745, 1.35],
    [22, -1775, 1.45],
    [-28, -1820, 1.7],
    [28, -1850, 1.6],
    [-34, -1905, 1.85],
    [34, -1905, 1.85],
  ];
  for (const [lx, lz, sc] of lotusSpots) {
    originLotuses.push(buildGiantLotus(lx, groundHeightAt(lx, lz) + 0.5, lz, sc));
  }

  // Ceremonial gilded jade bollards flanking the Origin causeway for tactile scale & depth
  const bollardGeo = registerGeo(new THREE.CylinderGeometry(0.28, 0.38, 2.8, 8));
  const orbGeo = registerGeo(new THREE.SphereGeometry(0.28, 10, 8));
  for (let bz = -1725; bz >= -1930; bz -= 18) {
    const cx = pathCenterXAtZ(bz);
    for (const side of [-8.2, 8.2]) {
      const bx = cx + side;
      const by = groundHeightAt(bx, bz);
      const post = new THREE.Mesh(bollardGeo, jadeMat);
      post.position.set(bx, by + 0.8, bz);
      const orb = new THREE.Mesh(orbGeo, lanGlowWarmMat);
      orb.position.set(bx, by + 2.4, bz);
      group.add(post, orb);
    }
  }

  // Colossal rotating Yin-Yang Taiji disc framing the Origin Altar sky
  const taijiY = groundHeightAt(APEX_ALTAR_X, APEX_ALTAR_Z);
  const taijiTex = registerTex(createTaijiTexture());
  const taijiGroup = new THREE.Group();
  taijiGroup.position.set(APEX_ALTAR_X, taijiY + 34, APEX_ALTAR_Z - 26);
  taijiGroup.userData.noCollide = true;
  const taijiOuter = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(24, 0.72, 12, 48)), goldMat);
  const taijiInner = new THREE.Mesh(
    registerGeo(new THREE.TorusGeometry(16, 0.45, 10, 40)),
    registerMat(new THREE.MeshBasicMaterial({ color: 0x7ef9e0, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }))
  );
  const taijiDisc = new THREE.Mesh(
    registerGeo(new THREE.CircleGeometry(11.6, 48)),
    registerMat(
      new THREE.MeshBasicMaterial({
        map: taijiTex,
        transparent: true,
        side: THREE.DoubleSide,
      })
    )
  );
  taijiGroup.add(taijiOuter, taijiInner, taijiDisc);
  group.add(taijiGroup);

  // Grand Origin Lotus Altar at (APEX_ALTAR_X, APEX_ALTAR_Z) = (0, -1950)
  const altarGroup = new THREE.Group();
  altarGroup.position.set(APEX_ALTAR_X, taijiY, APEX_ALTAR_Z);
  for (let tier = 0; tier < 3; tier++) {
    const r = 13.8 - tier * 2.8;
    const step = new THREE.Mesh(registerGeo(new THREE.CylinderGeometry(r, r + 0.85, 1.0, 12)), jadeMat);
    step.position.y = tier * 1.0 + 0.5;
    altarGroup.add(step);
    const trim = new THREE.Mesh(registerGeo(new THREE.TorusGeometry(r + 0.15, 0.14, 6, 24)), goldMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = tier * 1.0 + 1.0;
    altarGroup.add(trim);
  }
  // Towering Lotus Throne crown at altar center
  buildGiantLotus(APEX_ALTAR_X, taijiY + 3.2, APEX_ALTAR_Z, 1.65);

  const originBeaconMat = registerMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff5c0,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const originBeacon = new THREE.Mesh(
    registerGeo(new THREE.CylinderGeometry(3.2, 6.2, 72, 16, 1, true)),
    originBeaconMat
  );
  originBeacon.position.y = 39;
  altarGroup.add(originBeacon);
  group.add(altarGroup);

  // =========================================================================
  // UPDATE LOOP (lightweight, zero allocations)
  // =========================================================================
  function update(elapsed: number, brightnessScale: number) {
    // 1. Spatial Fold Portals (Realm 5)
    for (let i = 0; i < foldRings.length; i++) {
      const f = foldRings[i];
      f.outer.rotation.z = elapsed * 0.45 + f.phase;
      f.inner.rotation.z = -elapsed * 1.15 - f.phase;
      f.membraneMat.opacity = (0.16 + 0.08 * Math.sin(elapsed * 2.2 + f.phase)) * brightnessScale;
    }

    // 2. Thermal Ash Plumes (Realm 6)
    for (let i = 0; i < plumeActors.length; i++) {
      const pa = plumeActors[i];
      const inten = evaluateThermalPlumeIntensity(elapsed, pa.plume);
      const h = 5.0 + inten * (pa.plume.maxHeight - 5.0);
      pa.column.scale.set(0.85 + inten * 0.35, h, 0.85 + inten * 0.35);
      pa.columnMat.uniforms.uOpacity.value = (0.22 + inten * 0.46) * brightnessScale;
      pa.columnMat.uniforms.uTime.value = elapsed + i * 0.7;
      pa.coreRingMat.opacity = (0.45 + inten * 0.5) * brightnessScale;
    }

    // 3. Lightning-Rod Resonance Spires (Realm 7)
    for (let i = 0; i < spireActors.length; i++) {
      const sa = spireActors[i];
      const st = evaluateTribulationSpirePhase(elapsed, sa.spire);
      sa.vortex.rotation.z = elapsed * 1.2 + i;
      sa.readyRing.rotation.z = -elapsed * 1.4;
      sa.crown.rotation.y = elapsed * 1.8 + i;
      const readyScale = st.phase === 'ready' ? 1.15 + Math.sin(elapsed * 8) * 0.14 : 0.72 + st.charge * 0.3;
      sa.readyRing.scale.setScalar(readyScale);
      sa.readyMat.opacity = (st.phase === 'ready' ? 0.84 : 0.24 + st.charge * 0.28) * brightnessScale;
      sa.boltMat.opacity = st.strikeFlash * 0.96 * brightnessScale;
      if (st.strikeFlash > 0.05) {
        sa.bolt.rotation.y = Math.floor(elapsed * 18) * 1.35;
      }
    }

    // 4. Grand Dao Origin Sanctum (Realm 8)
    taijiGroup.rotation.z = elapsed * 0.14;
    taijiInner.rotation.z = -elapsed * 0.42;
    originBeaconMat.opacity = (0.16 + 0.07 * Math.sin(elapsed * 1.5)) * brightnessScale;
    for (let i = 0; i < originLotuses.length; i++) {
      originLotuses[i].rotation.y = elapsed * 0.08 * (i % 2 === 0 ? 1 : -1);
    }
  }

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
