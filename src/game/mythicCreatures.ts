import * as THREE from 'three';
import {
  baihuAnchorPosition,
  evaluateDragonLifecycle,
  evaluateFenghuangLifecycle,
  evaluateQilinReaction,
  qilinAnchorPosition,
  resolveDetailTier,
} from './mythicEcology';
import { OrganicMeshBuilder, applyRimLitOrganicShader } from './organicGeo';
import { groundHeightAt, pathCenterXAtZ } from './worldData';

export interface MythicSkySystem {
  group: THREE.Group;
  update: (
    elapsed: number,
    brightnessScale: number,
    pulseWaveTimer?: number,
    playerX?: number,
    playerZ?: number,
    playerDashing?: boolean
  ) => void;
  dispose: () => void;
}

interface DragonActor {
  curve: THREE.CatmullRomCurve3;
  speed: number;
  phase: number;
  scale: number;
  ringSpacing: number;
  swayAmp: number;
  swayFreq: number;
  anchorX: number;
  anchorZ: number;
  bodyGeo: THREE.BufferGeometry;
  ringCenters: THREE.Vector3[];
  ringTangents: THREE.Vector3[];
  headObj: THREE.Object3D;
  foreLimbGroup: THREE.Group;
  hindLimbGroup: THREE.Group;
  tailFinMesh: THREE.Mesh;
  pearlGroup: THREE.Group;
  accumProgress: number;
}

interface FenghuangPairActor {
  fengRoot: THREE.Group;
  fengWingL: THREE.Group;
  fengWingR: THREE.Group;
  fengPlumes: THREE.Mesh[];
  huangRoot: THREE.Group;
  huangWingL: THREE.Group;
  huangWingR: THREE.Group;
  huangPlumes: THREE.Mesh[];
  curve: THREE.CatmullRomCurve3;
  speed: number;
  phase: number;
  anchorX: number;
  anchorZ: number;
  accumProgress: number;
}

interface QilinActor {
  root: THREE.Group;
  headGroup: THREE.Group;
  bodyGroup: THREE.Group;
  legs: THREE.Group[];
  lotusRings: THREE.Mesh[];
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  homeX: number;
  homeY: number;
  homeZ: number;
  phase: number;
}

interface JinliActor {
  root: THREE.Group;
  bodyMesh: THREE.Mesh;
  rippleRing: THREE.Mesh;
  rippleMat: THREE.MeshBasicMaterial;
  cx: number;
  cy: number;
  cz: number;
  phase: number;
  arcSpan: number;
  arcHeight: number;
}

const DRAGON_RINGS = 42;
const DRAGON_RADIAL = 16;
const FEATHER_MOTES = 72;

export function createMythicSkyAndEvents(scaleBump?: THREE.Texture): MythicSkySystem {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // Shared calibrated materials
  const azureDragonMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.14,
    envMapIntensity: 0.34,
    bumpMap: scaleBump ?? null,
    bumpScale: scaleBump ? 0.14 : 0,
  });
  applyRimLitOrganicShader(azureDragonMat, 0x7ef9e0, 0.52);

  const goldDragonMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.44,
    metalness: 0.42,
    envMapIntensity: 0.46,
    bumpMap: scaleBump ?? null,
    bumpScale: scaleBump ? 0.14 : 0,
  });
  applyRimLitOrganicShader(goldDragonMat, 0xffe49c, 0.48);

  const fenghuangMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.58,
    metalness: 0.18,
    envMapIntensity: 0.34,
  });
  applyRimLitOrganicShader(fenghuangMat, 0xffb36b, 0.48);

  const huangMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.2,
    envMapIntensity: 0.34,
  });
  applyRimLitOrganicShader(huangMat, 0x7ef9e0, 0.5);

  const qilinMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.6,
    metalness: 0.22,
    envMapIntensity: 0.38,
    transparent: true,
    opacity: 1.0,
    bumpMap: scaleBump ?? null,
    bumpScale: scaleBump ? 0.1 : 0,
  });
  applyRimLitOrganicShader(qilinMat, 0x9efbe6, 0.46);

  const jinliMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.32,
    envMapIntensity: 0.42,
    bumpMap: scaleBump ?? null,
    bumpScale: scaleBump ? 0.08 : 0,
  });
  applyRimLitOrganicShader(jinliMat, 0xffcf70, 0.5);

  const xuanwuMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.08,
    envMapIntensity: 0.22,
    bumpMap: scaleBump ?? null,
    bumpScale: scaleBump ? 0.16 : 0,
  });
  applyRimLitOrganicShader(xuanwuMat, 0x3eb59e, 0.28);

  const kunMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.54,
    metalness: 0.24,
    envMapIntensity: 0.36,
    transparent: true,
    opacity: 0.88,
  });
  applyRimLitOrganicShader(kunMat, 0x70e4ff, 0.62);

  const eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe89e });
  const tribulationCloudMat = new THREE.MeshBasicMaterial({
    color: 0x1d1b36,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const tribulationVortexMat = new THREE.MeshBasicMaterial({
    color: 0x9b82ff,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const lightningMat = new THREE.MeshBasicMaterial({
    color: 0xd8d0ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const breakthroughFlashMat = new THREE.MeshBasicMaterial({
    color: 0xffe596,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  disposables.push(
    azureDragonMat,
    goldDragonMat,
    fenghuangMat,
    huangMat,
    qilinMat,
    jinliMat,
    xuanwuMat,
    kunMat,
    eyeGlowMat,
    tribulationCloudMat,
    tribulationVortexMat,
    lightningMat,
    breakthroughFlashMat
  );

  // =========================================================================
  // 1. CONTINUOUS SERPENTINE CHINESE CELESTIAL DRAGONS (LONG) — LIFECYCLE + LOD
  // =========================================================================
  function buildDragonHeadGeometry(primaryHex: number, maneHex: number, hornHex: number): THREE.BufferGeometry {
    const b = new OrganicMeshBuilder();
    b.addTube(
      [
        new THREE.Vector3(0, 0, -0.7),
        new THREE.Vector3(0, 0.16, 0.2),
        new THREE.Vector3(0, 0.08, 1.25),
        new THREE.Vector3(0, -0.02, 2.25),
      ],
      (t, ang) => {
        const base = 0.88 * (1 - t * 0.44);
        const brow = t > 0.2 && t < 0.65 && Math.sin(ang) > 0.4 ? 1.18 : 1.0;
        return base * brow;
      },
      (t, ang, out) => {
        const belly = Math.sin(ang) < -0.3;
        out.setHex(belly ? maneHex : primaryHex).lerp(new THREE.Color(maneHex), t * 0.28);
      },
      12
    );
    for (const sx of [-1, 1]) {
      // Swept primary stag antler + two forked tines
      b.addTube(
        [
          new THREE.Vector3(sx * 0.42, 0.56, -0.15),
          new THREE.Vector3(sx * 1.15, 1.54, -1.25),
          new THREE.Vector3(sx * 1.68, 2.52, -2.65),
        ],
        (t) => 0.18 * (1 - t * 0.72),
        (_t, _a, out) => out.setHex(hornHex),
        7
      );
      b.addTube(
        [
          new THREE.Vector3(sx * 0.92, 1.25, -0.9),
          new THREE.Vector3(sx * 1.48, 2.04, -0.64),
        ],
        (t) => 0.11 * (1 - t * 0.68),
        (_t, _a, out) => out.setHex(hornHex),
        5
      );
      b.addTube(
        [
          new THREE.Vector3(sx * 1.32, 1.88, -1.78),
          new THREE.Vector3(sx * 2.05, 2.48, -1.62),
        ],
        (t) => 0.095 * (1 - t * 0.72),
        (_t, _a, out) => out.setHex(hornHex),
        5
      );
      // Long flowing S-curved whiskers/barbels
      b.addTube(
        [
          new THREE.Vector3(sx * 0.38, 0.02, 2.0),
          new THREE.Vector3(sx * 1.45, -0.22, 1.58),
          new THREE.Vector3(sx * 2.25, -0.58, 0.45),
          new THREE.Vector3(sx * 2.95, -0.82, -0.85),
        ],
        (t) => 0.08 * (1 - t * 0.78),
        (_t, _a, out) => out.setHex(hornHex),
        5
      );
      // Flame cheek mane tufts flanking the skull
      b.addCurvedRibOrBlade(
        [
          new THREE.Vector3(sx * 0.64, 0.12, 0.35),
          new THREE.Vector3(sx * 1.35, 0.25, -0.75),
          new THREE.Vector3(sx * 1.78, 0.08, -1.95),
        ],
        (t) => 0.32 * (1 - t * 0.48),
        () => 0.07,
        new THREE.Vector3(0, 1, 0),
        (t, out) => out.setHex(maneHex).lerp(new THREE.Color(hornHex), t * 0.65)
      );
      // Heavy brow ridge over glowing eyes
      b.addCurvedRibOrBlade(
        [
          new THREE.Vector3(sx * 0.22, 0.42, 1.32),
          new THREE.Vector3(sx * 0.56, 0.48, 0.92),
          new THREE.Vector3(sx * 0.78, 0.34, 0.32),
        ],
        (t) => 0.14 * (1 - t * 0.35),
        () => 0.06,
        new THREE.Vector3(0, 1, 0),
        (t, out) => out.setHex(primaryHex).lerp(new THREE.Color(maneHex), t * 0.8)
      );
    }
    // Lower jaw & beard tuft
    b.addTube(
      [
        new THREE.Vector3(0, -0.28, -0.25),
        new THREE.Vector3(0, -0.34, 0.75),
        new THREE.Vector3(0, -0.26, 1.88),
      ],
      (t) => 0.48 * (1 - t * 0.52),
      (_t, _a, out) => out.setHex(maneHex),
      8
    );
    b.addCurvedRibOrBlade(
      [
        new THREE.Vector3(0, -0.46, 0.85),
        new THREE.Vector3(0, -0.95, 0.12),
        new THREE.Vector3(0, -1.18, -0.92),
      ],
      (t) => 0.32 * (1 - t * 0.42),
      () => 0.07,
      new THREE.Vector3(1, 0, 0),
      (t, out) => out.setHex(maneHex).lerp(new THREE.Color(hornHex), t * 0.5)
    );
    // Triple serrated crown flame crest
    b.addCurvedRibOrBlade(
      [
        new THREE.Vector3(0, 0.68, 0.2),
        new THREE.Vector3(0, 1.28, -0.78),
        new THREE.Vector3(0, 1.02, -2.05),
      ],
      (t) => 0.46 * (1 - t * 0.32),
      () => 0.1,
      new THREE.Vector3(1, 0, 0),
      (t, out) => out.setHex(maneHex).lerp(new THREE.Color(hornHex), t * 0.55)
    );
    return b.build();
  }

  function buildDragonLimbPairGeo(primaryHex: number, clawHex: number): THREE.BufferGeometry {
    const b = new OrganicMeshBuilder();
    for (const sx of [-1, 1]) {
      b.addTube(
        [
          new THREE.Vector3(sx * 0.35, -0.15, 0.15),
          new THREE.Vector3(sx * 1.18, -0.76, -0.22),
          new THREE.Vector3(sx * 1.52, -1.28, 0.34),
        ],
        (t) => 0.26 * (1 - t * 0.55),
        (t, _a, out) => out.setHex(primaryHex).lerp(new THREE.Color(clawHex), t * 0.68),
        7
      );
      // Elbow flame-wisp plume
      b.addCurvedRibOrBlade(
        [
          new THREE.Vector3(sx * 1.15, -0.74, -0.24),
          new THREE.Vector3(sx * 1.58, -0.68, -0.95),
          new THREE.Vector3(sx * 1.72, -0.52, -1.45),
        ],
        (t) => 0.16 * (1 - t * 0.5),
        () => 0.04,
        new THREE.Vector3(0, 1, 0),
        (t, out) => out.setHex(primaryHex).lerp(new THREE.Color(clawHex), t * 0.85)
      );
      // Five imperial golden claws
      for (const tz of [-0.22, -0.11, 0.0, 0.11, 0.22]) {
        b.addTube(
          [
            new THREE.Vector3(sx * 1.52, -1.28, 0.34 + tz),
            new THREE.Vector3(sx * 1.78, -1.52, 0.68 + tz * 1.55),
          ],
          (t) => 0.068 * (1 - t * 0.78),
          (_t, _a, out) => out.setHex(clawHex),
          4
        );
      }
    }
    return b.build();
  }

  function buildDragonTailFinGeo(primaryHex: number, finHex: number): THREE.BufferGeometry {
    const b = new OrganicMeshBuilder();
    for (const s of [-0.25, 0, 0.25]) {
      b.addCurvedRibOrBlade(
        [
          new THREE.Vector3(0, 0, 0.2),
          new THREE.Vector3(s * 1.4, 0.22, -1.65),
          new THREE.Vector3(s * 2.6, 0.52, -3.55),
        ],
        (t) => (s === 0 ? 1.12 : 0.62) * Math.sin(t * Math.PI * 0.86 + 0.14),
        () => 0.065,
        new THREE.Vector3(0, 1, 0),
        (t, out) => out.setHex(primaryHex).lerp(new THREE.Color(finHex), t)
      );
    }
    return b.build();
  }

  function createContinuousDragonBodyGeo(
    primaryHex: number,
    bellyHex: number,
    crestHex: number
  ): THREE.BufferGeometry {
    const stride = DRAGON_RADIAL + 1;
    const vertCount = DRAGON_RINGS * stride;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const colors = new Float32Array(vertCount * 3);
    const indices: number[] = [];

    const cPrimary = new THREE.Color(primaryHex);
    const cBelly = new THREE.Color(bellyHex);
    const cCrest = new THREE.Color(crestHex);
    const cTmp = new THREE.Color();

    for (let r = 0; r < DRAGON_RINGS; r++) {
      const t = r / (DRAGON_RINGS - 1);
      for (let s = 0; s <= DRAGON_RADIAL; s++) {
        const ang = (s / DRAGON_RADIAL) * Math.PI * 2;
        const idx = (r * stride + s) * 3;
        const uvIdx = (r * stride + s) * 2;
        uvs[uvIdx] = (s / DRAGON_RADIAL) * 2.0;
        uvs[uvIdx + 1] = t * 14.0;
        const sinA = Math.sin(ang);
        if (sinA > 0.86) {
          cTmp.copy(cCrest);
        } else if (sinA < -0.3) {
          cTmp.copy(cBelly).lerp(cPrimary, t * 0.2);
        } else {
          const scaleShimmer = 0.9 + 0.1 * Math.sin(r * 2.4 + s * 1.5);
          cTmp.copy(cPrimary).multiplyScalar(scaleShimmer);
        }
        colors[idx] = cTmp.r;
        colors[idx + 1] = cTmp.g;
        colors[idx + 2] = cTmp.b;
      }
    }

    for (let r = 0; r < DRAGON_RINGS - 1; r++) {
      for (let s = 0; s < DRAGON_RADIAL; s++) {
        const a = r * stride + s;
        const b = (r + 1) * stride + s;
        const c = (r + 1) * stride + (s + 1);
        const d = r * stride + (s + 1);
        indices.push(a, d, b, d, c, b);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

  const azureHeadGeo = buildDragonHeadGeometry(0x1f6e78, 0x7ef9e0, 0xffe296);
  const azureLimbGeo = buildDragonLimbPairGeo(0x1e6b75, 0xffe296);
  const azureTailFinGeo = buildDragonTailFinGeo(0x1f6e78, 0x9efbe6);

  const goldHeadGeo = buildDragonHeadGeometry(0xc98a2c, 0xffe89e, 0xfff5d4);
  const goldLimbGeo = buildDragonLimbPairGeo(0xc98a2c, 0xfff0b8);
  const goldTailFinGeo = buildDragonTailFinGeo(0xc98a2c, 0xffe89e);

  const eyeSphereGeo = new THREE.SphereGeometry(0.16, 8, 8);
  disposables.push(
    azureHeadGeo,
    azureLimbGeo,
    azureTailFinGeo,
    goldHeadGeo,
    goldLimbGeo,
    goldTailFinGeo,
    eyeSphereGeo
  );

  const dragons: DragonActor[] = [];

  function spawnCelestialDragon(
    wayPts: THREE.Vector3[],
    scale: number,
    speed: number,
    phase: number,
    isGold: boolean,
    anchorX: number,
    anchorZ: number
  ) {
    const curve = new THREE.CatmullRomCurve3(wayPts, true, 'catmullrom', 0.5);
    const mat = isGold ? goldDragonMat : azureDragonMat;
    const hGeo = isGold ? goldHeadGeo : azureHeadGeo;
    const lGeo = isGold ? goldLimbGeo : azureLimbGeo;
    const tGeo = isGold ? goldTailFinGeo : azureTailFinGeo;

    const bodyGeo = createContinuousDragonBodyGeo(
      isGold ? 0xc98a2c : 0x1e6b75,
      isGold ? 0xffe8a6 : 0x8beed8,
      isGold ? 0xfff3c4 : 0x6ff5d6
    );
    const bodyMesh = new THREE.Mesh(bodyGeo, mat);
    bodyMesh.frustumCulled = false;
    bodyMesh.userData.noCollide = true;
    group.add(bodyMesh);
    disposables.push(bodyGeo);

    const headObj = new THREE.Group();
    headObj.userData.noCollide = true;
    headObj.add(new THREE.Mesh(hGeo, mat));
    for (const sx of [-0.42, 0.42]) {
      const eye = new THREE.Mesh(eyeSphereGeo, eyeGlowMat);
      eye.position.set(sx, 0.24, 1.08);
      headObj.add(eye);
    }
    headObj.scale.setScalar(scale * 1.15);
    group.add(headObj);

    const foreLimbGroup = new THREE.Group();
    foreLimbGroup.userData.noCollide = true;
    foreLimbGroup.add(new THREE.Mesh(lGeo, mat));
    foreLimbGroup.scale.setScalar(scale * 0.95);
    group.add(foreLimbGroup);

    const hindLimbGroup = new THREE.Group();
    hindLimbGroup.userData.noCollide = true;
    hindLimbGroup.add(new THREE.Mesh(lGeo, mat));
    hindLimbGroup.scale.setScalar(scale * 0.8);
    group.add(hindLimbGroup);

    const tailFinMesh = new THREE.Mesh(tGeo, mat);
    tailFinMesh.scale.setScalar(scale * 0.96);
    tailFinMesh.userData.noCollide = true;
    group.add(tailFinMesh);

    // Orbiting luminous Dragon Pearl (龙珠) drifting ahead of the snout
    const pearlGroup = new THREE.Group();
    pearlGroup.userData.noCollide = true;
    const pearlCoreMat = new THREE.MeshBasicMaterial({
      color: isGold ? 0xfff5c2 : 0xa8ffea,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pearlGeo = new THREE.SphereGeometry(0.46 * scale, 12, 10);
    const pearlHaloGeo = new THREE.TorusGeometry(0.76 * scale, 0.06 * scale, 6, 20);
    const pearlHaloMat = new THREE.MeshBasicMaterial({
      color: isGold ? 0xffd26b : 0x62f7d4,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    pearlGroup.add(new THREE.Mesh(pearlGeo, pearlCoreMat));
    pearlGroup.add(new THREE.Mesh(pearlHaloGeo, pearlHaloMat));
    group.add(pearlGroup);
    disposables.push(pearlCoreMat, pearlGeo, pearlHaloGeo, pearlHaloMat);

    const ringCenters: THREE.Vector3[] = [];
    const ringTangents: THREE.Vector3[] = [];
    for (let i = 0; i < DRAGON_RINGS; i++) {
      ringCenters.push(new THREE.Vector3());
      ringTangents.push(new THREE.Vector3(0, 0, 1));
    }

    dragons.push({
      curve,
      speed,
      phase,
      scale,
      ringSpacing: 0.0038 * (scale / 1.55),
      swayAmp: 1.25 * scale,
      swayFreq: 2.6,
      anchorX,
      anchorZ,
      bodyGeo,
      ringCenters,
      ringTangents,
      headObj,
      foreLimbGroup,
      hindLimbGroup,
      tailFinMesh,
      pearlGroup,
      accumProgress: phase,
    });
  }

  // 1A. Azure Cloud-Sea Dragon (Qinglong) sweeping in a wide smooth 8-point loop across Spiritual Mountain
  const spirMidY = groundHeightAt(pathCenterXAtZ(160), 160);
  spawnCelestialDragon(
    [
      new THREE.Vector3(pathCenterXAtZ(245) - 18, groundHeightAt(0, 245) + 19, 245),
      new THREE.Vector3(pathCenterXAtZ(210) + 34, spirMidY + 23, 210),
      new THREE.Vector3(pathCenterXAtZ(150) + 46, spirMidY + 26, 150),
      new THREE.Vector3(pathCenterXAtZ(85) + 32, groundHeightAt(0, 85) + 23, 85),
      new THREE.Vector3(pathCenterXAtZ(45) - 12, groundHeightAt(0, 45) + 25, 45),
      new THREE.Vector3(pathCenterXAtZ(95) - 42, groundHeightAt(0, 95) + 21, 95),
      new THREE.Vector3(pathCenterXAtZ(160) - 46, spirMidY + 19, 160),
      new THREE.Vector3(pathCenterXAtZ(215) - 34, groundHeightAt(0, 215) + 18, 215),
    ],
    1.68,
    0.02,
    0.1,
    false,
    pathCenterXAtZ(150),
    150
  );

  // 1B. Imperial Golden Celestial Dragon coiling above Divine Court & Lingxiao Jade Palace
  const divApexY = groundHeightAt(0, -820);
  spawnCelestialDragon(
    [
      new THREE.Vector3(-28, divApexY + 20, -760),
      new THREE.Vector3(32, divApexY + 26, -792),
      new THREE.Vector3(26, divApexY + 29, -854),
      new THREE.Vector3(-30, divApexY + 24, -848),
      new THREE.Vector3(-36, divApexY + 18, -802),
    ],
    1.78,
    0.023,
    0.45,
    true,
    0,
    -815
  );

  // 1C. Origin Golden Sovereign Dragon circling high above the Grand Dao Origin Sanctum (Z = -1890)
  const originApexY = groundHeightAt(0, -1890);
  spawnCelestialDragon(
    [
      new THREE.Vector3(-42, originApexY + 26, -1815),
      new THREE.Vector3(44, originApexY + 34, -1855),
      new THREE.Vector3(38, originApexY + 38, -1935),
      new THREE.Vector3(-40, originApexY + 30, -1928),
      new THREE.Vector3(-48, originApexY + 22, -1868),
    ],
    2.05,
    0.021,
    0.72,
    true,
    0,
    -1885
  );

  // =========================================================================
  // 2. PAIRED AUSPICIOUS FENGHUANG (凤 & 凰) + LUMINOUS FEATHER TRAIL
  // =========================================================================
  function buildBirdBodyGeo(primaryHex: number, crestHex: number): THREE.BufferGeometry {
    const b = new OrganicMeshBuilder();
    b.addTube(
      [
        new THREE.Vector3(0, -0.1, -0.9),
        new THREE.Vector3(0, 0.05, 0.0),
        new THREE.Vector3(0, 0.38, 0.85),
        new THREE.Vector3(0, 0.72, 1.45),
        new THREE.Vector3(0, 0.68, 1.95),
      ],
      (t) => (t < 0.55 ? 0.36 * Math.sin(t * Math.PI + 0.25) : 0.16 * (1 - (t - 0.55) * 0.9)),
      (t, _a, out) => out.setHex(primaryHex).lerp(new THREE.Color(crestHex), t),
      8
    );
    for (const cx of [-0.08, 0, 0.08]) {
      b.addTube(
        [new THREE.Vector3(cx, 0.78, 1.42), new THREE.Vector3(cx * 2.2, 1.28, 0.92)],
        (t) => 0.06 * (1 - t * 0.7),
        (t, _a, out) => out.setHex(crestHex).lerp(new THREE.Color(0x7ef9e0), t),
        5
      );
    }
    return b.build();
  }

  function buildFenghuangWingGeo(side: number, baseHex: number, tipHex: number): THREE.BufferGeometry {
    const wb = new OrganicMeshBuilder();
    // 5 scalloped layered primary/secondary feather blades per wing
    for (let f = 0; f < 5; f++) {
      const zOff = -f * 0.22;
      const span = 2.95 - f * 0.36;
      const lift = f < 2 ? 0.42 : 0.24;
      wb.addCurvedRibOrBlade(
        [
          new THREE.Vector3(side * 0.18, 0.1, 0.42 + zOff),
          new THREE.Vector3(side * (span * 0.52), lift, 0.22 + zOff),
          new THREE.Vector3(side * span, 0.08 - f * 0.04, -0.52 + zOff * 1.15),
        ],
        (t) => 0.34 * (1 - t * 0.46),
        () => 0.036,
        new THREE.Vector3(0, 1, 0),
        (t, out) => out.setHex(baseHex).lerp(new THREE.Color(tipHex), t)
      );
    }
    return wb.build();
  }

  function buildPlumeGeo(baseHex: number, tipHex: number): THREE.BufferGeometry {
    const plumeB = new OrganicMeshBuilder();
    plumeB.addCurvedRibOrBlade(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0.2, -1.7),
        new THREE.Vector3(0, -0.14, -3.5),
        new THREE.Vector3(0, 0.18, -5.2),
      ],
      (t) => 0.18 * (0.38 + Math.sin(t * Math.PI) * 0.86),
      () => 0.028,
      new THREE.Vector3(0, 1, 0),
      (t, out) => out.setHex(baseHex).lerp(new THREE.Color(tipHex), t)
    );
    // Ocellated phoenix eye-disc tip
    plumeB.addSculptedBoulder(new THREE.Vector3(0, 0.2, -5.25), 0.24, 0.06, 0.32, 0.04, tipHex, 0xfff5c0, 1, 3.1);
    return plumeB.build();
  }

  const fengBodyGeo = buildBirdBodyGeo(0xc93b32, 0xffe082);
  const fengWingLGeo = buildFenghuangWingGeo(-1, 0xd9483b, 0xffe38f);
  const fengWingRGeo = buildFenghuangWingGeo(1, 0xd9483b, 0xffe38f);
  const fengPlumeGeo = buildPlumeGeo(0xf2a74b, 0x7ef9e0);

  const huangBodyGeo = buildBirdBodyGeo(0xd98a2b, 0x9efbe6);
  const huangWingLGeo = buildFenghuangWingGeo(-1, 0xf2b857, 0x7ef9e0);
  const huangWingRGeo = buildFenghuangWingGeo(1, 0xf2b857, 0x7ef9e0);
  const huangPlumeGeo = buildPlumeGeo(0xffe082, 0x69f7d6);

  disposables.push(
    fengBodyGeo,
    fengWingLGeo,
    fengWingRGeo,
    fengPlumeGeo,
    huangBodyGeo,
    huangWingLGeo,
    huangWingRGeo,
    huangPlumeGeo
  );

  const fenghuangPairs: FenghuangPairActor[] = [];

  function spawnFenghuangPair(
    wayPts: THREE.Vector3[],
    scale: number,
    speed: number,
    phase: number,
    anchorX: number,
    anchorZ: number
  ) {
    const buildSingle = (
      bGeo: THREE.BufferGeometry,
      wL: THREE.BufferGeometry,
      wR: THREE.BufferGeometry,
      pGeo: THREE.BufferGeometry,
      mat: THREE.Material,
      s: number
    ) => {
      const root = new THREE.Group();
      root.userData.noCollide = true;
      root.scale.setScalar(s);
      root.add(new THREE.Mesh(bGeo, mat));
      const leftWing = new THREE.Group();
      leftWing.add(new THREE.Mesh(wL, mat));
      root.add(leftWing);
      const rightWing = new THREE.Group();
      rightWing.add(new THREE.Mesh(wR, mat));
      root.add(rightWing);
      const plumes: THREE.Mesh[] = [];
      for (let p = -2; p <= 2; p++) {
        const plume = new THREE.Mesh(pGeo, mat);
        plume.position.set(p * 0.12, -0.05, -0.8);
        plume.rotation.y = p * 0.11;
        root.add(plume);
        plumes.push(plume);
      }
      group.add(root);
      return { root, leftWing, rightWing, plumes };
    };

    const feng = buildSingle(fengBodyGeo, fengWingLGeo, fengWingRGeo, fengPlumeGeo, fenghuangMat, scale);
    const huang = buildSingle(
      huangBodyGeo,
      huangWingLGeo,
      huangWingRGeo,
      huangPlumeGeo,
      huangMat,
      scale * 0.9
    );

    fenghuangPairs.push({
      fengRoot: feng.root,
      fengWingL: feng.leftWing,
      fengWingR: feng.rightWing,
      fengPlumes: feng.plumes,
      huangRoot: huang.root,
      huangWingL: huang.leftWing,
      huangWingR: huang.rightWing,
      huangPlumes: huang.plumes,
      curve: new THREE.CatmullRomCurve3(wayPts, true, 'catmullrom', 0.5),
      speed,
      phase,
      anchorX,
      anchorZ,
      accumProgress: phase,
    });
  }

  // Pair 1 soaring over Mortal-Spiritual sunrise boundary & Jade Sect pines
  const borderY = groundHeightAt(pathCenterXAtZ(265), 265);
  spawnFenghuangPair(
    [
      new THREE.Vector3(pathCenterXAtZ(330) - 24, borderY + 22, 330),
      new THREE.Vector3(pathCenterXAtZ(265) + 20, borderY + 28, 265),
      new THREE.Vector3(pathCenterXAtZ(195) - 16, borderY + 32, 195),
      new THREE.Vector3(pathCenterXAtZ(255) - 30, borderY + 25, 255),
    ],
    1.75,
    0.036,
    0.0,
    pathCenterXAtZ(265),
    265
  );

  // Pair 2 soaring above Yaochi Jade Pools & Divine Court
  const yaochiY = groundHeightAt(pathCenterXAtZ(-702), -702);
  spawnFenghuangPair(
    [
      new THREE.Vector3(pathCenterXAtZ(-660) + 26, yaochiY + 22, -660),
      new THREE.Vector3(pathCenterXAtZ(-730) - 24, yaochiY + 26, -730),
      new THREE.Vector3(pathCenterXAtZ(-780) + 20, yaochiY + 28, -780),
      new THREE.Vector3(pathCenterXAtZ(-695) + 32, yaochiY + 21, -695),
    ],
    1.6,
    0.04,
    0.45,
    pathCenterXAtZ(-710),
    -710
  );

  // Subtle falling feather-spark motes behind Fenghuang
  const featherGeo = new THREE.BufferGeometry();
  const featherPos = new Float32Array(FEATHER_MOTES * 3);
  for (let i = 0; i < FEATHER_MOTES; i++) featherPos[i * 3 + 1] = -9999;
  featherGeo.setAttribute('position', new THREE.BufferAttribute(featherPos, 3));
  const featherMat = new THREE.PointsMaterial({
    color: 0xffd782,
    size: 0.45,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const featherPoints = new THREE.Points(featherGeo, featherMat);
  featherPoints.frustumCulled = false;
  group.add(featherPoints);
  disposables.push(featherGeo, featherMat);
  let featherCursor = 0;
  let lastFeatherSpawn = 0;

  // =========================================================================
  // 3. ELUSIVE JADE QILIN (麒麟) — COMPOSITE ANATOMY + CALM/PULSE REACTION
  // =========================================================================
  const qilinBodyBuilder = new OrganicMeshBuilder();
  // Slender deer-like torso with slight dorsal dragon-scale crest
  qilinBodyBuilder.addTube(
    [
      new THREE.Vector3(0, 1.05, -0.92),
      new THREE.Vector3(0, 1.14, -0.25),
      new THREE.Vector3(0, 1.12, 0.42),
      new THREE.Vector3(0, 1.24, 0.92),
    ],
    (t, ang) => {
      const base = t < 0.7 ? 0.38 + Math.sin(t * Math.PI) * 0.08 : 0.34;
      const dorsal = Math.sin(ang) > 0.85 ? 1.18 : 1.0;
      return base * dorsal;
    },
    (t, ang, out) => {
      const belly = Math.sin(ang) < -0.35;
      if (Math.sin(ang) > 0.84) {
        out.setHex(0xffdf8a);
      } else if (belly) {
        out.setHex(0x9efbe6);
      } else {
        out.setHex(0x2d8a78).lerp(new THREE.Color(0x5ec9b1), t * 0.45);
      }
    },
    10
  );
  // Flowing cloud-mane wisps sweeping off shoulders
  for (const sx of [-1, 1]) {
    qilinBodyBuilder.addCurvedRibOrBlade(
      [
        new THREE.Vector3(sx * 0.24, 1.38, 0.72),
        new THREE.Vector3(sx * 0.44, 1.48, 0.22),
        new THREE.Vector3(sx * 0.36, 1.28, -0.35),
      ],
      (t) => 0.16 * (1 - t * 0.4),
      () => 0.04,
      new THREE.Vector3(0, 1, 0),
      (t, out) => out.setHex(0x7ef9e0).lerp(new THREE.Color(0xffe69c), t)
    );
  }
  // Curved ox-tail with flame-wisp tuft
  qilinBodyBuilder.addTube(
    [
      new THREE.Vector3(0, 1.12, -0.94),
      new THREE.Vector3(0, 1.34, -1.36),
      new THREE.Vector3(0, 1.66, -1.56),
    ],
    (t) => (t > 0.65 ? 0.14 : 0.065),
    (t, _a, out) => out.setHex(0x2a7d6d).lerp(new THREE.Color(0xffe08a), t),
    6
  );
  const qilinBodyGeo = qilinBodyBuilder.build();

  const qilinHeadBuilder = new OrganicMeshBuilder();
  // Graceful arched neck -> dragon-cervid head -> single swept jade-amber horn
  qilinHeadBuilder.addTube(
    [
      new THREE.Vector3(0, -0.15, -0.15),
      new THREE.Vector3(0, 0.28, 0.08),
      new THREE.Vector3(0, 0.56, 0.26),
      new THREE.Vector3(0, 0.52, 0.72),
    ],
    (t) => (t < 0.55 ? 0.22 * (1 - t * 0.22) : 0.18 * (1 - (t - 0.55) * 0.9)),
    (t, _a, out) => out.setHex(0x308f7c).lerp(new THREE.Color(0x9efbe6), t * 0.45),
    8
  );
  // Central backward-curved Qilin horn
  qilinHeadBuilder.addTube(
    [
      new THREE.Vector3(0, 0.68, 0.24),
      new THREE.Vector3(0, 1.08, 0.04),
      new THREE.Vector3(0, 1.38, -0.22),
    ],
    (t) => 0.075 * (1 - t * 0.76),
    (t, _a, out) => out.setHex(0xe8b84e).lerp(new THREE.Color(0xfff0b8), t),
    6
  );
  // Twin delicate antlers/ears
  for (const sx of [-1, 1]) {
    qilinHeadBuilder.addTube(
      [new THREE.Vector3(sx * 0.14, 0.62, 0.15), new THREE.Vector3(sx * 0.34, 0.86, -0.05)],
      (t) => 0.045 * (1 - t * 0.65),
      (_t, _a, out) => out.setHex(0xffe08a),
      5
    );
  }
  const qilinHeadGeo = qilinHeadBuilder.build();

  const qilinLegBuilder = new OrganicMeshBuilder();
  qilinLegBuilder.addTube(
    [
      new THREE.Vector3(0, 0.0, 0),
      new THREE.Vector3(0, -0.48, 0.04),
      new THREE.Vector3(0, -0.96, 0),
    ],
    (t) => 0.095 * (1 - t * 0.38),
    (t, _a, out) => out.setHex(0x287868).lerp(new THREE.Color(0xffe08a), t > 0.75 ? 0.9 : 0.15),
    7
  );
  const qilinLegGeo = qilinLegBuilder.build();
  const qilinLotusGeo = new THREE.RingGeometry(0.14, 0.32, 16);
  qilinLotusGeo.rotateX(-Math.PI / 2);
  const qilinAuraGeo = new THREE.RingGeometry(1.4, 2.35, 28);
  qilinAuraGeo.rotateX(-Math.PI / 2);

  disposables.push(qilinBodyGeo, qilinHeadGeo, qilinLegGeo, qilinLotusGeo, qilinAuraGeo);

  const qilins: QilinActor[] = [];

  function spawnQilin(site: 'hermitage' | 'sanctuary', phase: number) {
    const anchor = qilinAnchorPosition(site);
    const root = new THREE.Group();
    root.userData.noCollide = true;
    root.position.set(anchor.x, anchor.y, anchor.z);

    const bodyGroup = new THREE.Group();
    bodyGroup.add(new THREE.Mesh(qilinBodyGeo, qilinMat));
    root.add(bodyGroup);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.32, 0.88);
    headGroup.add(new THREE.Mesh(qilinHeadGeo, qilinMat));
    for (const sx of [-0.11, 0.11]) {
      const eye = new THREE.Mesh(eyeSphereGeo, eyeGlowMat);
      eye.scale.setScalar(0.32);
      eye.position.set(sx, 0.56, 0.44);
      headGroup.add(eye);
    }
    bodyGroup.add(headGroup);

    const legCoords = [
      { x: -0.22, y: 0.98, z: 0.65 },
      { x: 0.22, y: 0.98, z: 0.65 },
      { x: -0.22, y: 0.98, z: -0.68 },
      { x: 0.22, y: 0.98, z: -0.68 },
    ];
    const legs: THREE.Group[] = [];
    const lotusRings: THREE.Mesh[] = [];
    const lotusMat = new THREE.MeshBasicMaterial({
      color: 0x9efbe6,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(lotusMat);

    for (const lc of legCoords) {
      const leg = new THREE.Group();
      leg.position.set(lc.x, lc.y, lc.z);
      leg.add(new THREE.Mesh(qilinLegGeo, qilinMat));
      bodyGroup.add(leg);
      legs.push(leg);

      const lotus = new THREE.Mesh(qilinLotusGeo, lotusMat);
      lotus.position.set(lc.x, 0.06, lc.z);
      root.add(lotus);
      lotusRings.push(lotus);
    }

    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xffe49e,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const auraRing = new THREE.Mesh(qilinAuraGeo, auraMat);
    auraRing.position.y = 0.08;
    root.add(auraRing);
    disposables.push(auraMat);

    group.add(root);
    qilins.push({
      root,
      headGroup,
      bodyGroup,
      legs,
      lotusRings,
      auraRing,
      auraMat,
      homeX: anchor.x,
      homeY: anchor.y,
      homeZ: anchor.z,
      phase,
    });
  }

  spawnQilin('hermitage', 0.0);
  spawnQilin('sanctuary', 1.9);

  // =========================================================================
  // 3B. LIVING BAIHU (白虎 — WHITE TIGER OF THE WEST, z = -84, x = cx - 24)
  // =========================================================================
  const baihuMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.08,
    envMapIntensity: 0.28,
    transparent: true,
    opacity: 1.0,
  });
  applyRimLitOrganicShader(baihuMat, 0xdcf4ff, 0.38);
  disposables.push(baihuMat);

  const baihuBodyBuilder = new OrganicMeshBuilder();
  baihuBodyBuilder.addTube(
    [
      new THREE.Vector3(0, 1.12, -1.25),
      new THREE.Vector3(0, 1.18, -0.35),
      new THREE.Vector3(0, 1.16, 0.45),
      new THREE.Vector3(0, 1.24, 1.25),
    ],
    (t) => 0.48 + Math.sin(t * Math.PI) * 0.14,
    (t, ang, out) => {
      const stripe = Math.sin(t * 24.0 + ang * 0.4) > 0.55;
      out.setHex(stripe ? 0x2a3140 : 0xeef5fc);
    },
    10
  );
  // Flowing guardian tail
  baihuBodyBuilder.addTube(
    [
      new THREE.Vector3(0, 1.15, -1.28),
      new THREE.Vector3(0, 0.96, -2.1),
      new THREE.Vector3(0, 1.48, -2.55),
    ],
    (t) => 0.11 * (1 - t * 0.45),
    (t, _a, out) => out.setHex(Math.sin(t * 18) > 0.35 ? 0x2a3140 : 0xeef5fc),
    6
  );
  const baihuBodyGeo = baihuBodyBuilder.build();

  const baihuHeadBuilder = new OrganicMeshBuilder();
  baihuHeadBuilder.addSculptedBoulder(new THREE.Vector3(0, 0.2, 0.45), 0.52, 0.44, 0.62, 0.14, 0xd2dce8, 0xf7fbff, 2, 11.4);
  for (const sx of [-1, 1]) {
    baihuHeadBuilder.addSculptedBoulder(new THREE.Vector3(sx * 0.34, 0.6, 0.25), 0.15, 0.16, 0.1, 0.08, 0x2d3442, 0xeef5fc, 1, 2.2);
    // Flared white-silver jaw ruff blades
    baihuHeadBuilder.addCurvedRibOrBlade(
      [
        new THREE.Vector3(sx * 0.42, 0.12, 0.36),
        new THREE.Vector3(sx * 0.72, 0.05, 0.08),
        new THREE.Vector3(sx * 0.64, -0.06, -0.26),
      ],
      (t) => 0.18 * (1 - t * 0.4),
      () => 0.06,
      new THREE.Vector3(0, 1, 0),
      (t, out) => out.setHex(0xeef5fc).lerp(new THREE.Color(0x8aa2bf), t * 0.45)
    );
  }
  const baihuHeadGeo = baihuHeadBuilder.build();
  const baihuLegGeo = new THREE.CylinderGeometry(0.16, 0.11, 1.12, 8);
  baihuLegGeo.translate(0, -0.56, 0);
  disposables.push(baihuBodyGeo, baihuHeadGeo, baihuLegGeo);

  const baihuAnchor = baihuAnchorPosition();
  const baihuRoot = new THREE.Group();
  baihuRoot.userData.noCollide = true;
  baihuRoot.position.set(baihuAnchor.x, baihuAnchor.y, baihuAnchor.z);
  baihuRoot.add(new THREE.Mesh(baihuBodyGeo, baihuMat));
  const baihuHeadGroup = new THREE.Group();
  baihuHeadGroup.position.set(0, 1.32, 1.15);
  baihuHeadGroup.add(new THREE.Mesh(baihuHeadGeo, baihuMat));
  for (const sx of [-0.18, 0.18]) {
    const eye = new THREE.Mesh(eyeSphereGeo, eyeGlowMat);
    eye.scale.setScalar(0.45);
    eye.position.set(sx, 0.28, 0.92);
    baihuHeadGroup.add(eye);
  }
  baihuRoot.add(baihuHeadGroup);
  const baihuLegs: THREE.Mesh[] = [];
  for (const lc of [
    { x: -0.32, y: 1.05, z: 0.85 },
    { x: 0.32, y: 1.05, z: 0.85 },
    { x: -0.32, y: 1.05, z: -0.88 },
    { x: 0.32, y: 1.05, z: -0.88 },
  ]) {
    const leg = new THREE.Mesh(baihuLegGeo, baihuMat);
    leg.position.set(lc.x, lc.y, lc.z);
    baihuRoot.add(leg);
    baihuLegs.push(leg);
  }
  const baihuAuraMat = new THREE.MeshBasicMaterial({
    color: 0xd0f0ff,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const baihuAuraRing = new THREE.Mesh(qilinAuraGeo, baihuAuraMat);
  baihuAuraRing.scale.setScalar(1.35);
  baihuAuraRing.position.y = 0.08;
  baihuRoot.add(baihuAuraRing);
  group.add(baihuRoot);
  disposables.push(baihuAuraMat);

  // =========================================================================
  // 3C. DISTANT MIGRATING CRANE V-FORMATION ACROSS VALLEY SKIES
  // =========================================================================
  const migrantMat = new THREE.MeshBasicMaterial({ color: 0xf4efe3 });
  const migrantWingGeo = new THREE.BoxGeometry(1.75, 0.06, 0.42);
  disposables.push(migrantMat, migrantWingGeo);
  const migrantGroup = new THREE.Group();
  migrantGroup.userData.noCollide = true;
  const migrantBirds: Array<{ g: THREE.Group; lW: THREE.Mesh; rW: THREE.Mesh; phase: number }> = [];
  for (let b = 0; b < 7; b++) {
    const row = Math.ceil(b / 2);
    const side = b === 0 ? 0 : b % 2 === 0 ? -1 : 1;
    const bg = new THREE.Group();
    bg.position.set(side * row * 2.8, Math.abs(row) * 0.45, -row * 2.4);
    const lW = new THREE.Mesh(migrantWingGeo, migrantMat);
    lW.position.x = -0.82;
    const rW = new THREE.Mesh(migrantWingGeo, migrantMat);
    rW.position.x = 0.82;
    bg.add(lW, rW);
    migrantGroup.add(bg);
    migrantBirds.push({ g: bg, lW, rW, phase: b * 0.55 });
  }
  group.add(migrantGroup);

  // =========================================================================
  // 4. LEAPING SPIRIT CARP (JINLI / 锦鲤) AT MORTAL RIVERBEND (z = 468)
  // =========================================================================
  const carpBuilder = new OrganicMeshBuilder();
  carpBuilder.addTube(
    [
      new THREE.Vector3(0, -0.04, -0.68),
      new THREE.Vector3(0, 0.05, -0.15),
      new THREE.Vector3(0, 0.06, 0.35),
      new THREE.Vector3(0, 0.0, 0.72),
    ],
    (t) => Math.sin(t * Math.PI * 0.88 + 0.14) * 0.24,
    (t, ang, out) => {
      const dorsal = Math.sin(ang) > 0.3;
      out
        .setHex(dorsal ? 0xd9482b : 0xffe8b0)
        .lerp(new THREE.Color(0xffcf5c), t * 0.55);
    },
    8
  );
  // Forked fan tail, arched silk dorsal fin, pectoral veil fins & carp barbels
  carpBuilder.addCurvedRibOrBlade(
    [new THREE.Vector3(0, 0.0, -0.62), new THREE.Vector3(0, 0.16, -1.08), new THREE.Vector3(0, 0.36, -1.48)],
    (t) => 0.32 * (0.35 + t * 0.8),
    () => 0.022,
    new THREE.Vector3(0, 1, 0),
    (t, out) => out.setHex(0xffb84d).lerp(new THREE.Color(0xfff0c2), t)
  );
  carpBuilder.addCurvedRibOrBlade(
    [new THREE.Vector3(0, 0.18, 0.25), new THREE.Vector3(0, 0.38, -0.22), new THREE.Vector3(0, 0.28, -0.58)],
    (t) => 0.2 * (1 - t * 0.4),
    () => 0.018,
    new THREE.Vector3(1, 0, 0),
    (_t, out) => out.setHex(0xffd26b)
  );
  for (const sx of [-1, 1]) {
    carpBuilder.addCurvedRibOrBlade(
      [
        new THREE.Vector3(sx * 0.18, -0.06, 0.24),
        new THREE.Vector3(sx * 0.46, -0.14, 0.02),
        new THREE.Vector3(sx * 0.62, -0.16, -0.32),
      ],
      (t) => 0.16 * (1 - t * 0.35),
      () => 0.015,
      new THREE.Vector3(0, 1, 0),
      (t, out) => out.setHex(0xffd675).lerp(new THREE.Color(0xfff5d4), t)
    );
    carpBuilder.addTube(
      [new THREE.Vector3(sx * 0.08, -0.02, 0.68), new THREE.Vector3(sx * 0.28, -0.12, 0.56)],
      (t) => 0.024 * (1 - t * 0.65),
      (_t, _a, out) => out.setHex(0xffe08a),
      4
    );
  }
  const carpGeo = carpBuilder.build();
  const carpRippleGeo = new THREE.RingGeometry(0.35, 0.85, 20);
  carpRippleGeo.rotateX(-Math.PI / 2);
  disposables.push(carpGeo, carpRippleGeo);

  const jinlis: JinliActor[] = [];
  const riverZ = 478;
  const riverCx = pathCenterXAtZ(riverZ) + 22.5;
  const riverY = groundHeightAt(riverCx, riverZ) + 0.05;

  for (let c = 0; c < 3; c++) {
    const root = new THREE.Group();
    root.userData.noCollide = true;
    const bodyMesh = new THREE.Mesh(carpGeo, jinliMat);
    bodyMesh.scale.setScalar(1.15 + c * 0.18);
    root.add(bodyMesh);

    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0xc2fcf0,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rippleRing = new THREE.Mesh(carpRippleGeo, rippleMat);
    rippleRing.userData.noCollide = true;
    rippleRing.position.set(riverCx + (c - 1) * 2.4, riverY + 0.1, riverZ - 2.2 + c * 2.4);
    group.add(rippleRing);
    group.add(root);
    disposables.push(rippleMat);

    jinlis.push({
      root,
      bodyMesh,
      rippleRing,
      rippleMat,
      cx: riverCx + (c - 1) * 2.4,
      cy: riverY,
      cz: riverZ - 2.2 + c * 2.4,
      phase: c * 0.34,
      arcSpan: 3.6 + c * 0.6,
      arcHeight: 3.1 + c * 0.45,
    });
  }

  // =========================================================================
  // 5. ANCIENT XUANWU (玄武 — WORLD TORTOISE + SERPENT) IN EASTERN YELLOW SPRINGS (z = -152)
  // =========================================================================
  const xuanZ = -152;
  const xuanX = pathCenterXAtZ(-140) + 23.0;
  const xuanBaseY = groundHeightAt(pathCenterXAtZ(-140), -140) - 7.8;

  const xuanwuGroup = new THREE.Group();
  xuanwuGroup.userData.noCollide = true;
  xuanwuGroup.position.set(xuanX, xuanBaseY, xuanZ);

  const xuanBuilder = new OrganicMeshBuilder();
  // Domed ancient basalt-jade tortoise carapace with raised hexagonal keel scutes
  xuanBuilder.addSculptedBoulder(
    new THREE.Vector3(0, 0.8, 0),
    6.4,
    3.6,
    7.8,
    0.16,
    0x112426,
    0x2f5e56,
    2,
    170.2,
    true
  );
  for (let sr = -1; sr <= 1; sr++) {
    for (let sc = -1; sc <= 1; sc++) {
      const sx = sc * 2.55;
      const sz = sr * 2.85;
      const domeY = 3.55 - (Math.abs(sc) * 0.55 + Math.abs(sr) * 0.45);
      xuanBuilder.addSculptedBoulder(
        new THREE.Vector3(sx, domeY, sz),
        1.45,
        0.52,
        1.6,
        0.08,
        0x173432,
        0x52a691,
        1,
        24 + sr * 7 + sc * 3,
        true
      );
    }
  }
  // Horned tortoise head emerging south-west toward the Naihe overlook
  xuanBuilder.addTube(
    [
      new THREE.Vector3(0, 0.8, 5.4),
      new THREE.Vector3(0, 2.4, 8.6),
      new THREE.Vector3(0, 3.0, 10.9),
    ],
    (t) => 1.32 * (1 - t * 0.34),
    (t, _a, out) => out.setHex(0x183434).lerp(new THREE.Color(0x4cb59f), t * 0.4),
    8
  );
  // Entwined jade Abyssal Serpent coiling gracefully over the carapace & raising its head
  xuanBuilder.addTube(
    [
      new THREE.Vector3(-3.8, 1.4, 2.2),
      new THREE.Vector3(-3.0, 4.4, -1.2),
      new THREE.Vector3(1.2, 5.4, -3.4),
      new THREE.Vector3(4.0, 4.0, 0.4),
      new THREE.Vector3(2.2, 5.8, 4.2),
      new THREE.Vector3(0.4, 6.9, 6.8),
      new THREE.Vector3(0.2, 6.7, 8.4),
    ],
    (t) => (t > 0.85 ? 0.92 * (1 - (t - 0.85) * 3.5) : 0.88 * (1 - t * 0.25)),
    (t, _a, out) => out.setHex(0x284f4c).lerp(new THREE.Color(0x74e3cb), t * 0.68),
    9
  );
  const xuanwuGeo = xuanBuilder.build();
  const xuanwuMesh = new THREE.Mesh(xuanwuGeo, xuanwuMat);
  xuanwuGroup.add(xuanwuMesh);
  for (const sx of [-0.62, 0.62]) {
    const eye = new THREE.Mesh(eyeSphereGeo, eyeGlowMat);
    eye.scale.setScalar(1.3);
    eye.position.set(sx, 3.25, 10.1);
    xuanwuGroup.add(eye);
  }
  for (const sx of [-0.36, 0.36]) {
    const sEye = new THREE.Mesh(eyeSphereGeo, eyeGlowMat);
    sEye.scale.setScalar(0.9);
    sEye.position.set(0.25 + sx, 6.85, 7.6);
    xuanwuGroup.add(sEye);
  }
  group.add(xuanwuGroup);
  disposables.push(xuanwuGeo);

  // =========================================================================
  // 6. ASTRAL VOID KUN (星渊玄鲲) IN SHATTERED IMMORTAL COSMOS (z = -410)
  // =========================================================================
  const kunBuilder = new OrganicMeshBuilder();
  kunBuilder.addTube(
    [
      new THREE.Vector3(0, 0, -14),
      new THREE.Vector3(0, 0.8, -6),
      new THREE.Vector3(0, 1.4, 2),
      new THREE.Vector3(0, 0.9, 9),
      new THREE.Vector3(0, 0.1, 14.5),
    ],
    (t, ang) => {
      const profile = Math.sin(t * Math.PI * 0.92 + 0.08) * 3.8;
      const flat = Math.abs(Math.cos(ang)) * 0.15 + 0.85;
      return profile * flat;
    },
    (t, ang, out) => {
      const belly = Math.sin(ang) < -0.25;
      const starRib = Math.abs(Math.sin(t * 22.0)) > 0.94 && Math.sin(ang) > 0.05;
      if (starRib) {
        out.setHex(0xd6f9ff);
      } else {
        out
          .setHex(belly ? 0x62d9f7 : 0x16244f)
          .lerp(new THREE.Color(0x9be6ff), t * 0.38);
      }
    },
    14
  );
  // Sweeping celestial wing-pectorals + wide whale-fluke tail
  for (const sx of [-1, 1]) {
    kunBuilder.addCurvedRibOrBlade(
      [
        new THREE.Vector3(sx * 2.4, 0.3, 4.2),
        new THREE.Vector3(sx * 9.5, 1.4, 0.2),
        new THREE.Vector3(sx * 16.5, 0.2, -5.8),
      ],
      (t) => 2.4 * (1 - t * 0.6),
      () => 0.22,
      new THREE.Vector3(0, 1, 0),
      (t, out) => out.setHex(0x28568f).lerp(new THREE.Color(0x88f5ff), t)
    );
    kunBuilder.addCurvedRibOrBlade(
      [
        new THREE.Vector3(sx * 0.5, 0.0, -13.2),
        new THREE.Vector3(sx * 4.8, 0.2, -16.8),
      ],
      (t) => 1.6 * (1 - t * 0.45),
      () => 0.14,
      new THREE.Vector3(0, 1, 0),
      (t, out) => out.setHex(0x32649e).lerp(new THREE.Color(0xa6f7ff), t)
    );
  }
  const kunGeo = kunBuilder.build();
  const kunRoot = new THREE.Group();
  kunRoot.userData.noCollide = true;
  kunRoot.add(new THREE.Mesh(kunGeo, kunMat));
  group.add(kunRoot);
  disposables.push(kunGeo);

  const immVoidBaseY = groundHeightAt(pathCenterXAtZ(-410), -410);
  const kunCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-42, immVoidBaseY + 20, -352),
      new THREE.Vector3(14, immVoidBaseY + 26, -372),
      new THREE.Vector3(62, immVoidBaseY + 22, -416),
      new THREE.Vector3(24, immVoidBaseY + 25, -480),
      new THREE.Vector3(-50, immVoidBaseY + 19, -445),
    ],
    true,
    'catmullrom',
    0.5
  );

  // =========================================================================
  // 7. FOUR SYMBOLS CELESTIAL CONSTELLATIONS IN THE UPPER STAR VAULT
  // =========================================================================
  const constellationGroup = new THREE.Group();
  const constellationLineMat = new THREE.LineBasicMaterial({
    color: 0xffe49e,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const constellationStarMat = new THREE.PointsMaterial({
    color: 0xfff1c2,
    size: 1.6,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(constellationLineMat, constellationStarMat);

  // Place 4 cardinal Four-Symbol constellations across the upper celestial dome (xuan -> divine vista)
  const symbolConfigs: Array<{ pts: [number, number, number][] }> = [
    // East: Qinglong Dragon Seven Mansions
    {
      pts: [
        [185, 195, -260],
        [192, 205, -295],
        [186, 218, -335],
        [176, 224, -372],
        [188, 232, -410],
        [196, 240, -440],
      ],
    },
    // West: Baihu White Tiger Crest
    {
      pts: [
        [-195, 205, -310],
        [-178, 214, -335],
        [-188, 224, -365],
        [-168, 216, -390],
        [-185, 202, -415],
      ],
    },
    // North: Xuanwu Tortoise & Serpent Hex
    {
      pts: [
        [-32, 235, -960],
        [0, 248, -985],
        [32, 235, -960],
        [18, 220, -935],
        [-18, 220, -935],
        [-32, 235, -960],
      ],
    },
    // South-High Zenith: Zhuque Vermilion Wings
    {
      pts: [
        [-45, 225, -490],
        [-18, 236, -515],
        [0, 245, -530],
        [18, 236, -515],
        [45, 225, -490],
      ],
    },
  ];

  const allStarVerts: number[] = [];
  for (const cfg of symbolConfigs) {
    const lineVerts: number[] = [];
    for (let i = 0; i < cfg.pts.length; i++) {
      const [px, py, pz] = cfg.pts[i];
      allStarVerts.push(px, py, pz);
      if (i > 0) {
        const prev = cfg.pts[i - 1];
        lineVerts.push(prev[0], prev[1], prev[2], px, py, pz);
      }
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
    constellationGroup.add(new THREE.LineSegments(lineGeo, constellationLineMat));
    disposables.push(lineGeo);
  }
  const starPtsGeo = new THREE.BufferGeometry();
  starPtsGeo.setAttribute('position', new THREE.Float32BufferAttribute(allStarVerts, 3));
  constellationGroup.add(new THREE.Points(starPtsGeo, constellationStarMat));
  disposables.push(starPtsGeo);
  group.add(constellationGroup);

  // =========================================================================
  // 8. DISTANT AUTONOMOUS HEAVENLY TRIBULATION EVENT (TIANJIE)
  // =========================================================================
  const tribX = pathCenterXAtZ(110) - 44;
  const tribZ = 110;
  const tribGroundY = groundHeightAt(tribX, tribZ);
  const tribGroup = new THREE.Group();
  tribGroup.position.set(tribX, tribGroundY, tribZ);

  const altarGeo = new THREE.CylinderGeometry(2.8, 4.2, 5.0, 10);
  const altarMesh = new THREE.Mesh(altarGeo, azureDragonMat);
  altarMesh.position.y = 1.5;
  tribGroup.add(altarMesh);

  const cloudRingGeo = new THREE.RingGeometry(4.5, 13.5, 24);
  cloudRingGeo.rotateX(-Math.PI / 2);
  const stormCloudRing = new THREE.Mesh(cloudRingGeo, tribulationCloudMat);
  stormCloudRing.position.y = 32;
  tribGroup.add(stormCloudRing);

  const vortexRingGeo = new THREE.TorusGeometry(6.8, 0.42, 8, 28);
  vortexRingGeo.rotateX(Math.PI / 2);
  const stormVortex = new THREE.Mesh(vortexRingGeo, tribulationVortexMat);
  stormVortex.position.y = 31.4;
  tribGroup.add(stormVortex);

  const boltBuilder = new OrganicMeshBuilder();
  boltBuilder.addTube(
    [
      new THREE.Vector3(0, 31.5, 0),
      new THREE.Vector3(1.4, 24, 0.8),
      new THREE.Vector3(-1.2, 16, -0.6),
      new THREE.Vector3(0.9, 9, 0.5),
      new THREE.Vector3(0, 3.8, 0),
    ],
    (t) => 0.38 * (1 - t * 0.45),
    (_t, _a, out) => out.setHex(0xffffff),
    6
  );
  const boltGeo = boltBuilder.build();
  const boltMesh = new THREE.Mesh(boltGeo, lightningMat);
  tribGroup.add(boltMesh);

  const flashSphereGeo = new THREE.SphereGeometry(4.2, 12, 10);
  const flashSphere = new THREE.Mesh(flashSphereGeo, breakthroughFlashMat);
  flashSphere.position.y = 5.0;
  tribGroup.add(flashSphere);

  group.add(tribGroup);
  disposables.push(altarGeo, cloudRingGeo, vortexRingGeo, boltGeo, flashSphereGeo);

  // Pre-allocated scratch math (zero GC)
  const _pt = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const _tan = new THREE.Vector3();
  const _side = new THREE.Vector3();
  const _norm = new THREE.Vector3();
  const _binorm = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  let lastElapsed = 0;

  function update(
    elapsed: number,
    brightnessScale: number,
    pulseWaveTimer = 0,
    playerX = 0,
    playerZ = 545,
    playerDashing = false
  ) {
    const dt = Math.min(Math.max(elapsed - lastElapsed, 0.001), 0.1);
    lastElapsed = elapsed;
    const pulseActive = pulseWaveTimer > 0.25;

    // 1. Update Celestial Dragons (lifecycle phases + distance LOD)
    const stride = DRAGON_RADIAL + 1;
    for (let d = 0; d < dragons.length; d++) {
      const dr = dragons[d];
      const dist = Math.hypot(playerX - dr.anchorX, playerZ - dr.anchorZ);
      const life = evaluateDragonLifecycle(elapsed, dr.phase, dist);
      dr.accumProgress = (dr.accumProgress + dt * dr.speed * life.speedMultiplier) % 1;

      if (life.detailTier === 'dormant') {
        dr.headObj.visible = false;
        dr.foreLimbGroup.visible = false;
        dr.hindLimbGroup.visible = false;
        dr.tailFinMesh.visible = false;
        dr.pearlGroup.visible = false;
        continue;
      }
      dr.headObj.visible = true;
      dr.pearlGroup.visible = true;
      const fullDetail = life.detailTier === 'full';
      dr.foreLimbGroup.visible = fullDetail;
      dr.hindLimbGroup.visible = fullDetail;
      dr.tailFinMesh.visible = fullDetail;

      const headProg = dr.accumProgress;
      const posAttr = dr.bodyGeo.attributes.position as THREE.BufferAttribute;

      for (let i = 0; i < DRAGON_RINGS; i++) {
        const segProg = (headProg - i * dr.ringSpacing + 1.0) % 1;
        dr.curve.getPointAt(segProg, _pt);
        dr.curve.getTangentAt(segProg, _tan).normalize();
        _side.crossVectors(_tan, _up);
        if (_side.lengthSq() < 0.001) _side.set(1, 0, 0);
        _side.normalize();

        const wavePhase = elapsed * dr.swayFreq - i * 0.34 + dr.phase * 6.0;
        const ampWeight = 0.22 + (i / DRAGON_RINGS) * 0.78;
        const latWave = Math.sin(wavePhase) * dr.swayAmp * life.swayScale * ampWeight;
        const vertWave = Math.cos(wavePhase * 0.7) * dr.swayAmp * 0.34 * ampWeight;

        dr.ringCenters[i].copy(_pt).addScaledVector(_side, latWave);
        dr.ringCenters[i].y += vertWave + life.altitudeOffset;
      }

      for (let i = 0; i < DRAGON_RINGS; i++) {
        if (i === 0) {
          dr.ringTangents[i].subVectors(dr.ringCenters[0], dr.ringCenters[1]);
        } else if (i === DRAGON_RINGS - 1) {
          dr.ringTangents[i].subVectors(dr.ringCenters[i - 1], dr.ringCenters[i]);
        } else {
          dr.ringTangents[i].subVectors(dr.ringCenters[i - 1], dr.ringCenters[i + 1]);
        }
        if (dr.ringTangents[i].lengthSq() < 1e-6) dr.ringTangents[i].set(0, 0, 1);
        dr.ringTangents[i].normalize();

        _side.crossVectors(dr.ringTangents[i], _up);
        if (_side.lengthSq() < 1e-4) _side.set(1, 0, 0);
        _side.normalize();
        _norm.crossVectors(_side, dr.ringTangents[i]).normalize();
        _binorm.copy(_side);

        const t = i / (DRAGON_RINGS - 1);
        const taper =
          t < 0.12
            ? 0.88 + t * 1.1
            : Math.max(0.08, 1.0 - Math.pow((t - 0.12) / 0.88, 1.25) * 0.9);
        const baseR = dr.scale * 0.76 * taper;
        const c = dr.ringCenters[i];

        for (let s = 0; s <= DRAGON_RADIAL; s++) {
          const ang = (s / DRAGON_RADIAL) * Math.PI * 2;
          const sinA = Math.sin(ang);
          const cosA = Math.cos(ang);
          const dorsalPeak = sinA > 0.86 ? 1.35 + 0.25 * Math.sin(i * 1.8) : 1.0;
          const rX = baseR * 0.94;
          const rY = baseR * dorsalPeak;

          posAttr.setXYZ(
            i * stride + s,
            c.x + _binorm.x * (cosA * rX) + _norm.x * (sinA * rY),
            c.y + _binorm.y * (cosA * rX) + _norm.y * (sinA * rY),
            c.z + _binorm.z * (cosA * rX) + _norm.z * (sinA * rY)
          );
        }
      }

      posAttr.needsUpdate = true;
      if (fullDetail) dr.bodyGeo.computeVertexNormals();

      dr.headObj.position.copy(dr.ringCenters[0]);
      _look.copy(dr.ringCenters[0]).add(dr.ringTangents[0]);
      dr.headObj.lookAt(_look);

      // Orbit the glowing Dragon Pearl gracefully ahead of the dragon snout
      dr.pearlGroup.position
        .copy(dr.ringCenters[0])
        .addScaledVector(dr.ringTangents[0], 5.6 * dr.scale);
      dr.pearlGroup.position.y += Math.sin(elapsed * 2.1 + dr.phase * 5) * 0.9;
      dr.pearlGroup.rotation.y = elapsed * 1.4;
      dr.pearlGroup.rotation.x = elapsed * 0.8;

      if (fullDetail) {
        dr.foreLimbGroup.position.copy(dr.ringCenters[10]);
        _look.copy(dr.ringCenters[10]).add(dr.ringTangents[10]);
        dr.foreLimbGroup.lookAt(_look);

        dr.hindLimbGroup.position.copy(dr.ringCenters[24]);
        _look.copy(dr.ringCenters[24]).add(dr.ringTangents[24]);
        dr.hindLimbGroup.lookAt(_look);

        dr.tailFinMesh.position.copy(dr.ringCenters[DRAGON_RINGS - 2]);
        _look.copy(dr.ringCenters[DRAGON_RINGS - 2]).add(dr.ringTangents[DRAGON_RINGS - 2]);
        dr.tailFinMesh.lookAt(_look);
      }
    }

    // 2. Update Paired Auspicious Fenghuang (Feng & Huang tandem soaring & bough hover)
    for (let f = 0; f < fenghuangPairs.length; f++) {
      const pair = fenghuangPairs[f];
      const dist = Math.hypot(playerX - pair.anchorX, playerZ - pair.anchorZ);
      const life = evaluateFenghuangLifecycle(elapsed, pair.phase, dist);
      pair.accumProgress = (pair.accumProgress + dt * pair.speed * life.speedMultiplier) % 1;

      if (life.detailTier === 'dormant') {
        pair.fengRoot.visible = false;
        pair.huangRoot.visible = false;
        continue;
      }
      pair.fengRoot.visible = true;
      pair.huangRoot.visible = true;

      const t = pair.accumProgress;
      const ahead = (t + 0.012) % 1;
      pair.curve.getPointAt(t, _pt);
      pair.curve.getPointAt(ahead, _look);
      _tan.subVectors(_look, _pt).normalize();
      _side.crossVectors(_tan, _up).normalize();

      // Feng lead flight
      pair.fengRoot.position.copy(_pt);
      pair.fengRoot.position.y += life.hoverHeightOffset;
      _look.y += life.hoverHeightOffset;
      pair.fengRoot.lookAt(_look);

      // Huang harmonic tandem offset (slightly behind & lateral, rising softly)
      pair.huangRoot.position
        .copy(_pt)
        .addScaledVector(_side, pair.phase * 0 + Math.sin(elapsed * 0.8 + f) * life.pairSeparation)
        .addScaledVector(_tan, -2.8);
      pair.huangRoot.position.y += life.hoverHeightOffset + 1.15 + Math.cos(elapsed * 1.1) * 0.65;
      pair.huangRoot.lookAt(_look);

      const flapRate = life.phaseName === 'bough_hover' ? 6.2 : 4.4;
      const flap = Math.sin(elapsed * flapRate + pair.phase * 6.0) * 0.52;
      pair.fengWingL.rotation.z = flap;
      pair.fengWingR.rotation.z = -flap;
      const flap2 = Math.sin(elapsed * flapRate + pair.phase * 6.0 + 0.8) * 0.5;
      pair.huangWingL.rotation.z = flap2;
      pair.huangWingR.rotation.z = -flap2;

      if (life.detailTier === 'full') {
        for (let p = 0; p < pair.fengPlumes.length; p++) {
          pair.fengPlumes[p].rotation.x = Math.sin(elapsed * 3.8 - p * 0.4 + pair.phase) * 0.14;
          pair.huangPlumes[p].rotation.x = Math.sin(elapsed * 3.6 - p * 0.4 + 0.7) * 0.16;
        }
      }

      if (elapsed - lastFeatherSpawn > life.featherDropInterval && f === 0) {
        featherPos[featherCursor * 3] = pair.fengRoot.position.x + (Math.random() - 0.5) * 1.1;
        featherPos[featherCursor * 3 + 1] = pair.fengRoot.position.y;
        featherPos[featherCursor * 3 + 2] = pair.fengRoot.position.z + (Math.random() - 0.5) * 1.1;
        featherCursor = (featherCursor + 1) % FEATHER_MOTES;
        featherGeo.attributes.position.needsUpdate = true;
        lastFeatherSpawn = elapsed;
      }
    }

    let featherDirty = false;
    for (let i = 0; i < FEATHER_MOTES; i++) {
      if (featherPos[i * 3 + 1] > -500) {
        featherPos[i * 3 + 1] -= 0.012;
        featherDirty = true;
      }
    }
    if (featherDirty) featherGeo.attributes.position.needsUpdate = true;

    // 3. Update Elusive Jade Qilin (Calm Grazing, Regard, Pulse Blessing, Graceful Startled Mist)
    for (let q = 0; q < qilins.length; q++) {
      const qi = qilins[q];
      const dist = Math.hypot(playerX - qi.homeX, playerZ - qi.homeZ);
      const tier = resolveDetailTier(dist);
      if (tier === 'dormant') {
        qi.root.visible = false;
        continue;
      }
      qi.root.visible = true;

      const react = evaluateQilinReaction(dist, playerDashing, pulseActive);
      const targetOp = react.mistOpacity;
      qilinMat.opacity += (targetOp - qilinMat.opacity) * 0.08;
      qilinMat.transparent = qilinMat.opacity < 0.98;

      // Gentle circular meadow walk around anchor (paused when regarding or blessing)
      const walkBlend = react.mode === 'grazing' ? 1.0 : react.mode === 'startled_fade' ? 1.6 : 0.12;
      const walkAngle = elapsed * 0.35 * walkBlend + qi.phase;
      const orbitR = react.mode === 'startled_fade' ? 5.2 : 2.6;
      const qx = qi.homeX + Math.cos(walkAngle) * orbitR;
      const qz = qi.homeZ + Math.sin(walkAngle) * orbitR;
      const qy = groundHeightAt(qx, qz);
      qi.root.position.set(qx, qy, qz);

      if (react.mode === 'regard' || react.mode === 'blessing') {
        const faceYaw = Math.atan2(playerX - qx, playerZ - qz);
        qi.root.rotation.y += (faceYaw - qi.root.rotation.y) * 0.08;
        qi.headGroup.rotation.x = react.mode === 'blessing' ? 0.32 : Math.sin(elapsed * 1.4) * 0.08;
      } else {
        const tangentYaw = Math.atan2(-Math.sin(walkAngle), Math.cos(walkAngle));
        qi.root.rotation.y = tangentYaw;
        qi.headGroup.rotation.x = Math.sin(elapsed * 1.8 + qi.phase) * 0.14;
      }

      const stridePhase = elapsed * 3.8 * react.stepBobScale;
      for (let l = 0; l < qi.legs.length; l++) {
        const sign = l === 0 || l === 3 ? 1 : -1;
        qi.legs[l].rotation.x =
          react.mode === 'regard' || react.mode === 'blessing'
            ? 0
            : Math.sin(stridePhase) * 0.24 * sign;
        qi.lotusRings[l].scale.setScalar(0.85 + Math.sin(elapsed * 3.0 + l) * 0.2);
      }

      qi.auraMat.opacity = react.auraIntensity * 0.52 * brightnessScale;
      qi.auraRing.rotation.y = elapsed * 0.65;
      qi.auraRing.scale.setScalar(react.mode === 'blessing' ? 1.45 + Math.sin(elapsed * 5) * 0.15 : 1.0);
    }

    // 3B. Update Living Baihu (White Tiger of the West) pacing along western Xuan rim
    const baihuDist = Math.hypot(playerX - baihuAnchor.x, playerZ - baihuAnchor.z);
    if (resolveDetailTier(baihuDist) !== 'dormant') {
      baihuRoot.visible = true;
      const bReact = evaluateQilinReaction(baihuDist, playerDashing, pulseActive);
      baihuMat.opacity += (bReact.mistOpacity - baihuMat.opacity) * 0.08;
      baihuMat.transparent = baihuMat.opacity < 0.98;
      const pace = bReact.mode === 'grazing' ? Math.sin(elapsed * 0.25) * 4.2 : 0;
      const bx = baihuAnchor.x;
      const bz = baihuAnchor.z + pace;
      baihuRoot.position.set(bx, groundHeightAt(bx, bz), bz);
      if (bReact.mode === 'regard' || bReact.mode === 'blessing') {
        baihuRoot.rotation.y = Math.atan2(playerX - bx, playerZ - bz);
        baihuHeadGroup.rotation.x = bReact.mode === 'blessing' ? 0.28 : 0.0;
      } else {
        baihuRoot.rotation.y = Math.cos(elapsed * 0.25) >= 0 ? 0 : Math.PI;
        baihuHeadGroup.rotation.x = Math.sin(elapsed * 1.1) * 0.06;
      }
      const stride = elapsed * 3.2 * (bReact.mode === 'grazing' ? 1 : 0.15);
      for (let l = 0; l < baihuLegs.length; l++) {
        baihuLegs[l].rotation.x = Math.sin(stride) * 0.2 * (l === 0 || l === 3 ? 1 : -1);
      }
      baihuAuraMat.opacity = bReact.auraIntensity * 0.44 * brightnessScale;
    } else {
      baihuRoot.visible = false;
    }

    // 3C. Update Distant Migrating Crane V-Flock crossing north-south above valleys
    const migProgress = (elapsed * 0.015) % 1;
    const mz = 490 - migProgress * 560;
    const mx = pathCenterXAtZ(mz) + Math.sin(migProgress * Math.PI * 2) * 32;
    migrantGroup.position.set(mx, groundHeightAt(mx, mz) + 34, mz);
    migrantGroup.rotation.y = Math.PI + Math.cos(migProgress * Math.PI * 2) * 0.18;
    for (let b = 0; b < migrantBirds.length; b++) {
      const mb = migrantBirds[b];
      const flap = Math.sin(elapsed * 5.2 + mb.phase) * 0.42;
      mb.lW.rotation.z = flap;
      mb.rW.rotation.z = -flap;
    }

    // 4. Update Leaping Spirit Carp (Jinli) in Mortal Riverbend
    const carpDist = Math.hypot(playerX - riverCx, playerZ - riverZ);
    const carpVisible = resolveDetailTier(carpDist) !== 'dormant';
    for (let c = 0; c < jinlis.length; c++) {
      const jc = jinlis[c];
      jc.root.visible = carpVisible;
      jc.rippleRing.visible = carpVisible;
      if (!carpVisible) continue;

      const cycle = (elapsed * 0.38 + jc.phase) % 1;
      if (cycle < 0.62) {
        const u = cycle / 0.62;
        const arcX = jc.cx + (u - 0.5) * jc.arcSpan;
        const arcY = jc.cy - 0.45 + Math.sin(u * Math.PI) * jc.arcHeight;
        jc.root.position.set(arcX, arcY, jc.cz);
        const pitch = Math.cos(u * Math.PI) * 0.85;
        jc.root.rotation.set(-pitch, Math.PI * 0.5, Math.sin(elapsed * 12 + c) * 0.12);
        jc.root.visible = arcY > jc.cy - 0.35;
        jc.rippleRing.scale.setScalar(0.55 + u * 1.4);
        jc.rippleMat.opacity = (1 - u) * 0.45 * brightnessScale;
      } else {
        jc.root.visible = false;
        const sub = (cycle - 0.62) / 0.38;
        jc.rippleRing.scale.setScalar(0.6 + sub * 1.1);
        jc.rippleMat.opacity = (1 - sub) * 0.22 * brightnessScale;
      }
    }

    // 5. Update Abyssal Xuanwu World-Tortoise slow breathing & mist surface
    const xuanDist = Math.hypot(playerX - xuanX, playerZ - xuanZ);
    xuanwuGroup.visible = resolveDetailTier(xuanDist) !== 'dormant';
    if (xuanwuGroup.visible) {
      xuanwuGroup.position.y = xuanBaseY + Math.sin(elapsed * 0.26) * 1.5;
      xuanwuGroup.rotation.y = -1.15 + Math.sin(elapsed * 0.12) * 0.08;
    }

    // 6. Update Astral Void Kun gliding across the Shattered Immortal Archipelago void
    const kunDist = Math.hypot(playerX - 0, playerZ - -410);
    kunRoot.visible = resolveDetailTier(kunDist) !== 'dormant';
    if (kunRoot.visible) {
      const kt = (0.36 + elapsed * 0.016) % 1;
      const kahead = (kt + 0.01) % 1;
      kunCurve.getPointAt(kt, _pt);
      kunCurve.getPointAt(kahead, _look);
      kunRoot.position.copy(_pt);
      kunRoot.position.y += Math.sin(elapsed * 0.7) * 1.6;
      kunRoot.lookAt(_look);
      kunRoot.rotation.z += Math.sin(elapsed * 0.45) * 0.08;
    }

    // 7. Four Symbols Celestial Constellations subtle visibility modulation
    constellationLineMat.opacity = (0.18 + 0.14 * Math.sin(elapsed * 0.6)) * brightnessScale;
    constellationStarMat.opacity = 0.58 * brightnessScale;

    // 8. Autonomous Heavenly Tribulation Event Lifecycle (14s cycle)
    const cycle = elapsed % 14.0;
    stormCloudRing.rotation.y = elapsed * 0.4;
    stormVortex.rotation.z = -elapsed * 1.1;

    if (cycle < 7.0) {
      const build = Math.sin((cycle / 7.0) * Math.PI * 0.5);
      tribulationCloudMat.opacity = 0.25 + build * 0.48;
      tribulationVortexMat.opacity = (0.18 + build * 0.45) * brightnessScale;
      lightningMat.opacity = 0;
      breakthroughFlashMat.opacity = 0;
    } else if (cycle < 9.2) {
      const localT = cycle - 7.0;
      const pulse = Math.max(
        Math.exp(-Math.pow((localT - 0.35) * 9, 2)),
        Math.exp(-Math.pow((localT - 1.45) * 8, 2))
      );
      tribulationCloudMat.opacity = 0.72;
      tribulationVortexMat.opacity = (0.65 + pulse * 0.35) * brightnessScale;
      lightningMat.opacity = pulse * 0.95 * brightnessScale;
      boltMesh.rotation.y = Math.floor(elapsed * 12) * 1.3;
      breakthroughFlashMat.opacity = pulse * 0.45 * brightnessScale;
      flashSphere.scale.setScalar(0.8 + pulse * 0.9);
    } else if (cycle < 11.4) {
      const fade = 1 - (cycle - 9.2) / 2.2;
      tribulationCloudMat.opacity = 0.4 * fade;
      tribulationVortexMat.opacity = 0.3 * fade * brightnessScale;
      lightningMat.opacity = 0;
      breakthroughFlashMat.opacity = Math.sin(fade * Math.PI) * 0.58 * brightnessScale;
      flashSphere.scale.setScalar(1.2 + (1 - fade) * 2.2);
    } else {
      tribulationCloudMat.opacity = 0.12;
      tribulationVortexMat.opacity = 0.1 * brightnessScale;
      lightningMat.opacity = 0;
      breakthroughFlashMat.opacity = 0;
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
