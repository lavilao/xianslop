import * as THREE from 'three';
import { OrganicMeshBuilder, applyRimLitOrganicShader } from './organicGeo';
import { groundHeightAt, pathCenterXAtZ } from './worldData';

export interface MythicSkySystem {
  group: THREE.Group;
  update: (elapsed: number, brightnessScale: number) => void;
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
  bodyGeo: THREE.BufferGeometry;
  ringCenters: THREE.Vector3[];
  ringTangents: THREE.Vector3[];
  headObj: THREE.Object3D;
  foreLimbGroup: THREE.Group;
  hindLimbGroup: THREE.Group;
  tailFinMesh: THREE.Mesh;
}

interface FenghuangActor {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  tailPlumes: THREE.Mesh[];
  curve: THREE.CatmullRomCurve3;
  speed: number;
  phase: number;
}

interface FenghuangActor {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  tailPlumes: THREE.Mesh[];
  curve: THREE.CatmullRomCurve3;
  speed: number;
  phase: number;
}

const DRAGON_RINGS = 34;
const DRAGON_RADIAL = 12;
const FEATHER_MOTES = 64;

export function createMythicSkyAndEvents(): MythicSkySystem {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // Shared calibrated materials
  const azureDragonMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.08,
    envMapIntensity: 0.28,
  });
  applyRimLitOrganicShader(azureDragonMat, 0x7ef9e0, 0.48);

  const goldDragonMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.54,
    metalness: 0.36,
    envMapIntensity: 0.38,
  });
  applyRimLitOrganicShader(goldDragonMat, 0xffe49c, 0.44);

  const fenghuangMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.12,
    envMapIntensity: 0.3,
  });
  applyRimLitOrganicShader(fenghuangMat, 0xffb36b, 0.45);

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
    eyeGlowMat,
    tribulationCloudMat,
    tribulationVortexMat,
    lightningMat,
    breakthroughFlashMat
  );

  // =========================================================================
  // 1. CONTINUOUS SERPENTINE CHINESE CELESTIAL DRAGONS (LONG) — ZERO GAPS
  // =========================================================================
  function buildDragonHeadGeometry(primaryHex: number, maneHex: number, hornHex: number): THREE.BufferGeometry {
    const b = new OrganicMeshBuilder();
    // Noble elongated cranium, brow ridge, and sculpted dragon snout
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
    // Swept stag-like dragon antlers
    for (const sx of [-1, 1]) {
      b.addTube(
        [
          new THREE.Vector3(sx * 0.42, 0.56, -0.15),
          new THREE.Vector3(sx * 1.12, 1.48, -1.25),
          new THREE.Vector3(sx * 1.55, 2.28, -2.45),
        ],
        (t) => 0.17 * (1 - t * 0.74),
        (_t, _a, out) => out.setHex(hornHex),
        6
      );
      b.addTube(
        [
          new THREE.Vector3(sx * 0.92, 1.25, -0.9),
          new THREE.Vector3(sx * 1.42, 1.92, -0.68),
        ],
        (t) => 0.11 * (1 - t * 0.68),
        (_t, _a, out) => out.setHex(hornHex),
        5
      );
      // Long flowing silk-like dragon whiskers
      b.addTube(
        [
          new THREE.Vector3(sx * 0.38, 0.02, 1.95),
          new THREE.Vector3(sx * 1.45, -0.2, 1.5),
          new THREE.Vector3(sx * 2.45, -0.65, 0.25),
        ],
        (t) => 0.075 * (1 - t * 0.78),
        (_t, _a, out) => out.setHex(hornHex),
        5
      );
    }
    // Flowing neck mane crest blending seamlessly into ring 0
    b.addCurvedRibOrBlade(
      [
        new THREE.Vector3(0, 0.68, 0.15),
        new THREE.Vector3(0, 1.12, -0.75),
        new THREE.Vector3(0, 0.88, -1.75),
      ],
      (t) => 0.38 * (1 - t * 0.35),
      () => 0.12,
      new THREE.Vector3(1, 0, 0),
      (t, out) => out.setHex(maneHex).lerp(new THREE.Color(hornHex), t * 0.5)
    );
    return b.build();
  }

  function buildDragonLimbPairGeo(primaryHex: number, clawHex: number): THREE.BufferGeometry {
    const b = new OrganicMeshBuilder();
    for (const sx of [-1, 1]) {
      b.addTube(
        [
          new THREE.Vector3(sx * 0.35, -0.15, 0.15),
          new THREE.Vector3(sx * 1.15, -0.78, -0.22),
          new THREE.Vector3(sx * 1.48, -1.25, 0.32),
        ],
        (t) => 0.24 * (1 - t * 0.58),
        (t, _a, out) => out.setHex(primaryHex).lerp(new THREE.Color(clawHex), t * 0.72),
        6
      );
      // Three curved talons per claw
      for (const tz of [-0.14, 0.0, 0.14]) {
        b.addTube(
          [
            new THREE.Vector3(sx * 1.48, -1.25, 0.32 + tz),
            new THREE.Vector3(sx * 1.68, -1.42, 0.62 + tz * 1.4),
          ],
          (t) => 0.07 * (1 - t * 0.75),
          (_t, _a, out) => out.setHex(clawHex),
          4
        );
      }
    }
    return b.build();
  }

  function buildDragonTailFinGeo(primaryHex: number, finHex: number): THREE.BufferGeometry {
    const b = new OrganicMeshBuilder();
    b.addCurvedRibOrBlade(
      [new THREE.Vector3(0, 0, 0.2), new THREE.Vector3(0, 0.2, -1.5), new THREE.Vector3(0, 0.45, -3.2)],
      (t) => 0.95 * Math.sin(t * Math.PI * 0.88 + 0.12),
      () => 0.07,
      new THREE.Vector3(0, 1, 0),
      (t, out) => out.setHex(primaryHex).lerp(new THREE.Color(finHex), t)
    );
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
        const sinA = Math.sin(ang);
        // Smooth scaled shading: dorsal crest gold/jade, flanks primary, underside pale belly
        if (sinA > 0.86) {
          cTmp.copy(cCrest);
        } else if (sinA < -0.3) {
          cTmp.copy(cBelly).lerp(cPrimary, t * 0.25);
        } else {
          const scaleShimmer = 0.92 + 0.08 * Math.sin(r * 2.2 + s * 1.4);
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
        indices.push(a, b, d, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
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
    isGold: boolean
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
    group.add(bodyMesh);
    disposables.push(bodyGeo);

    const headObj = new THREE.Group();
    headObj.add(new THREE.Mesh(hGeo, mat));
    for (const sx of [-0.42, 0.42]) {
      const eye = new THREE.Mesh(eyeSphereGeo, eyeGlowMat);
      eye.position.set(sx, 0.24, 1.08);
      headObj.add(eye);
    }
    headObj.scale.setScalar(scale * 1.15);
    group.add(headObj);

    const foreLimbGroup = new THREE.Group();
    foreLimbGroup.add(new THREE.Mesh(lGeo, mat));
    foreLimbGroup.scale.setScalar(scale * 0.95);
    group.add(foreLimbGroup);

    const hindLimbGroup = new THREE.Group();
    hindLimbGroup.add(new THREE.Mesh(lGeo, mat));
    hindLimbGroup.scale.setScalar(scale * 0.8);
    group.add(hindLimbGroup);

    const tailFinMesh = new THREE.Mesh(tGeo, mat);
    tailFinMesh.scale.setScalar(scale * 0.92);
    group.add(tailFinMesh);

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
      ringSpacing: 0.0068 * (scale / 1.55),
      swayAmp: 1.65 * scale,
      swayFreq: 3.0,
      bodyGeo,
      ringCenters,
      ringTangents,
      headObj,
      foreLimbGroup,
      hindLimbGroup,
      tailFinMesh,
    });
  }

  // 1A. Azure Cloud-Sea Dragon (Qinglong) gliding across Spiritual Mountain waterfalls & passes
  const spirMidY = groundHeightAt(pathCenterXAtZ(160), 160);
  spawnCelestialDragon(
    [
      new THREE.Vector3(pathCenterXAtZ(225) - 24, groundHeightAt(0, 225) + 18, 225),
      new THREE.Vector3(pathCenterXAtZ(170) + 22, spirMidY + 24, 170),
      new THREE.Vector3(pathCenterXAtZ(110) + 26, groundHeightAt(0, 110) + 20, 110),
      new THREE.Vector3(pathCenterXAtZ(56) - 18, groundHeightAt(0, 56) + 25, 56),
      new THREE.Vector3(pathCenterXAtZ(115) - 32, spirMidY + 19, 115),
      new THREE.Vector3(pathCenterXAtZ(185) - 26, groundHeightAt(0, 185) + 17, 185),
    ],
    1.65,
    0.025,
    0.1,
    false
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
    1.75,
    0.024,
    0.45,
    true
  );

  // =========================================================================
  // 2. AUSPICIOUS FENGHUANG PAIR (凤凰) + LUMINOUS FEATHER TRAIL
  // =========================================================================
  const fenghuangBodyB = new OrganicMeshBuilder();
  fenghuangBodyB.addTube(
    [
      new THREE.Vector3(0, -0.1, -0.9),
      new THREE.Vector3(0, 0.05, 0.0),
      new THREE.Vector3(0, 0.38, 0.85),
      new THREE.Vector3(0, 0.72, 1.45),
      new THREE.Vector3(0, 0.68, 1.95),
    ],
    (t) => (t < 0.55 ? 0.36 * Math.sin(t * Math.PI + 0.25) : 0.16 * (1 - (t - 0.55) * 0.9)),
    (t, _a, out) => out.setHex(0xc93b32).lerp(new THREE.Color(0xffe082), t),
    8
  );
  // Three-plume Fenghuang crown crest
  for (const cx of [-0.08, 0, 0.08]) {
    fenghuangBodyB.addTube(
      [new THREE.Vector3(cx, 0.78, 1.42), new THREE.Vector3(cx * 2.2, 1.25, 0.95)],
      (t) => 0.06 * (1 - t * 0.7),
      (t, _a, out) => out.setHex(0xffd266).lerp(new THREE.Color(0x7ef9e0), t),
      5
    );
  }
  const fenghuangBodyGeo = fenghuangBodyB.build();

  function buildFenghuangWingGeo(side: number): THREE.BufferGeometry {
    const wb = new OrganicMeshBuilder();
    for (let f = 0; f < 3; f++) {
      const zOff = -f * 0.28;
      const span = 2.65 - f * 0.45;
      wb.addCurvedRibOrBlade(
        [
          new THREE.Vector3(side * 0.2, 0.1, 0.35 + zOff),
          new THREE.Vector3(side * (span * 0.55), 0.35, 0.15 + zOff),
          new THREE.Vector3(side * span, 0.12, -0.45 + zOff),
        ],
        (t) => 0.38 * (1 - t * 0.52),
        () => 0.04,
        new THREE.Vector3(0, 1, 0),
        (t, out) => out.setHex(0xd9483b).lerp(new THREE.Color(0xffe38f), t)
      );
    }
    return wb.build();
  }
  const wingLGeo = buildFenghuangWingGeo(-1);
  const wingRGeo = buildFenghuangWingGeo(1);

  const plumeB = new OrganicMeshBuilder();
  plumeB.addCurvedRibOrBlade(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.18, -1.6),
      new THREE.Vector3(0, -0.1, -3.4),
      new THREE.Vector3(0, 0.14, -4.8),
    ],
    (t) => 0.18 * (0.4 + Math.sin(t * Math.PI) * 0.8),
    () => 0.03,
    new THREE.Vector3(0, 1, 0),
    (t, out) => out.setHex(0xf2a74b).lerp(new THREE.Color(0x69f7d6), t)
  );
  const plumeGeo = plumeB.build();
  disposables.push(fenghuangBodyGeo, wingLGeo, wingRGeo, plumeGeo);

  const fenghuangs: FenghuangActor[] = [];

  function spawnFenghuang(wayPts: THREE.Vector3[], scale: number, speed: number, phase: number) {
    const root = new THREE.Group();
    root.scale.setScalar(scale);
    root.add(new THREE.Mesh(fenghuangBodyGeo, fenghuangMat));

    const leftWing = new THREE.Group();
    leftWing.add(new THREE.Mesh(wingLGeo, fenghuangMat));
    root.add(leftWing);

    const rightWing = new THREE.Group();
    rightWing.add(new THREE.Mesh(wingRGeo, fenghuangMat));
    root.add(rightWing);

    const tailPlumes: THREE.Mesh[] = [];
    for (let p = -2; p <= 2; p++) {
      const plume = new THREE.Mesh(plumeGeo, fenghuangMat);
      plume.position.set(p * 0.12, -0.05, -0.8);
      plume.rotation.y = p * 0.11;
      root.add(plume);
      tailPlumes.push(plume);
    }

    group.add(root);
    fenghuangs.push({
      root,
      leftWing,
      rightWing,
      tailPlumes,
      curve: new THREE.CatmullRomCurve3(wayPts, true, 'catmullrom', 0.5),
      speed,
      phase,
    });
  }

  // Pair 1 soaring over Mortal-Spiritual sunrise boundary & Jade Sect peaks
  const borderY = groundHeightAt(pathCenterXAtZ(280), 280);
  spawnFenghuang(
    [
      new THREE.Vector3(pathCenterXAtZ(330) - 24, borderY + 24, 330),
      new THREE.Vector3(pathCenterXAtZ(265) + 22, borderY + 30, 265),
      new THREE.Vector3(pathCenterXAtZ(195) - 18, borderY + 34, 195),
      new THREE.Vector3(pathCenterXAtZ(255) - 32, borderY + 27, 255),
    ],
    1.8,
    0.036,
    0.0
  );
  // Pair 2 soaring above Yaochi Jade Pools & Divine Court
  const yaochiY = groundHeightAt(pathCenterXAtZ(-702), -702);
  spawnFenghuang(
    [
      new THREE.Vector3(pathCenterXAtZ(-660) + 26, yaochiY + 22, -660),
      new THREE.Vector3(pathCenterXAtZ(-730) - 24, yaochiY + 26, -730),
      new THREE.Vector3(pathCenterXAtZ(-780) + 20, yaochiY + 28, -780),
      new THREE.Vector3(pathCenterXAtZ(-695) + 32, yaochiY + 21, -695),
    ],
    1.65,
    0.04,
    0.5
  );

  // Subtle falling feather-spark motes behind the Fenghuang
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
  // 3. DISTANT AUTONOMOUS HEAVENLY TRIBULATION EVENT (TIANJIE)
  // =========================================================================
  const tribX = pathCenterXAtZ(110) - 44;
  const tribZ = 110;
  const tribGroundY = groundHeightAt(tribX, tribZ);
  const tribGroup = new THREE.Group();
  tribGroup.position.set(tribX, tribGroundY, tribZ);

  // Tribulation peak stone altar
  const altarGeo = new THREE.CylinderGeometry(2.8, 4.2, 5.0, 10);
  const altarMesh = new THREE.Mesh(altarGeo, azureDragonMat);
  altarMesh.position.y = 1.5;
  tribGroup.add(altarMesh);

  // Gathering storm vortex rings overhead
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

  // Jagged lightning pillar descending onto the remote meditation peak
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

  function update(elapsed: number, brightnessScale: number) {
    // 1. Update Continuous Undulating Celestial Dragons (zero gaps, zero GC)
    const stride = DRAGON_RADIAL + 1;
    for (let d = 0; d < dragons.length; d++) {
      const dr = dragons[d];
      const headProg = (elapsed * dr.speed + dr.phase) % 1;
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
        const latWave = Math.sin(wavePhase) * dr.swayAmp * ampWeight;
        const vertWave = Math.cos(wavePhase * 0.7) * dr.swayAmp * 0.34 * ampWeight;

        dr.ringCenters[i].copy(_pt).addScaledVector(_side, latWave);
        dr.ringCenters[i].y += vertWave;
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
        const taper = t < 0.12 ? 0.88 + t * 1.1 : Math.max(0.08, 1.0 - Math.pow((t - 0.12) / 0.88, 1.25) * 0.9);
        const baseR = dr.scale * 0.76 * taper;
        const c = dr.ringCenters[i];

        for (let s = 0; s <= DRAGON_RADIAL; s++) {
          const ang = (s / DRAGON_RADIAL) * Math.PI * 2;
          const sinA = Math.sin(ang);
          const cosA = Math.cos(ang);
          // Subtle dorsal ridge spikes alternating along spine
          const dorsalPeak = sinA > 0.86 ? (1.35 + 0.25 * Math.sin(i * 1.8)) : 1.0;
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
      dr.bodyGeo.computeVertexNormals();

      // Anchor sculpted head, forelimbs, hindlimbs, and tail fin onto exact spine rings
      dr.headObj.position.copy(dr.ringCenters[0]);
      _look.copy(dr.ringCenters[0]).add(dr.ringTangents[0]);
      dr.headObj.lookAt(_look);

      dr.foreLimbGroup.position.copy(dr.ringCenters[8]);
      _look.copy(dr.ringCenters[8]).add(dr.ringTangents[8]);
      dr.foreLimbGroup.lookAt(_look);

      dr.hindLimbGroup.position.copy(dr.ringCenters[20]);
      _look.copy(dr.ringCenters[20]).add(dr.ringTangents[20]);
      dr.hindLimbGroup.lookAt(_look);

      dr.tailFinMesh.position.copy(dr.ringCenters[DRAGON_RINGS - 2]);
      _look.copy(dr.ringCenters[DRAGON_RINGS - 2]).add(dr.ringTangents[DRAGON_RINGS - 2]);
      dr.tailFinMesh.lookAt(_look);
    }

    // 2. Update Auspicious Fenghuang Pair
    for (let f = 0; f < fenghuangs.length; f++) {
      const fh = fenghuangs[f];
      const t = (elapsed * fh.speed + fh.phase) % 1;
      const ahead = (t + 0.01) % 1;
      fh.curve.getPointAt(t, _pt);
      fh.curve.getPointAt(ahead, _look);
      fh.root.position.copy(_pt);
      fh.root.lookAt(_look);

      const flap = Math.sin(elapsed * 4.5 + fh.phase * 6.0) * 0.52;
      fh.leftWing.rotation.z = flap;
      fh.rightWing.rotation.z = -flap;
      for (let p = 0; p < fh.tailPlumes.length; p++) {
        fh.tailPlumes[p].rotation.x = Math.sin(elapsed * 3.8 - p * 0.4 + fh.phase) * 0.14;
      }

      if (elapsed - lastFeatherSpawn > 0.28 && f === 0) {
        featherPos[featherCursor * 3] = _pt.x + (Math.random() - 0.5) * 0.8;
        featherPos[featherCursor * 3 + 1] = _pt.y;
        featherPos[featherCursor * 3 + 2] = _pt.z + (Math.random() - 0.5) * 0.8;
        featherCursor = (featherCursor + 1) % FEATHER_MOTES;
        featherGeo.attributes.position.needsUpdate = true;
        lastFeatherSpawn = elapsed;
      }
    }

    // Drift feather motes gently downward
    let featherDirty = false;
    for (let i = 0; i < FEATHER_MOTES; i++) {
      if (featherPos[i * 3 + 1] > -500) {
        featherPos[i * 3 + 1] -= 0.012;
        featherDirty = true;
      }
    }
    if (featherDirty) featherGeo.attributes.position.needsUpdate = true;

    // 3. Autonomous Heavenly Tribulation Event Lifecycle (14s cycle: gather -> strike -> breakthrough -> calm)
    const cycle = elapsed % 14.0;
    stormCloudRing.rotation.y = elapsed * 0.4;
    stormVortex.rotation.z = -elapsed * 1.1;

    if (cycle < 7.0) {
      // Gathering clouds
      const build = Math.sin((cycle / 7.0) * Math.PI * 0.5);
      tribulationCloudMat.opacity = 0.25 + build * 0.48;
      tribulationVortexMat.opacity = (0.18 + build * 0.45) * brightnessScale;
      lightningMat.opacity = 0;
      breakthroughFlashMat.opacity = 0;
    } else if (cycle < 9.2) {
      // Tribulation Lightning Strike burst (two crackling strokes)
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
      // Golden Ascension Breakthrough Radiance after surviving tribulation
      const fade = 1 - (cycle - 9.2) / 2.2;
      tribulationCloudMat.opacity = 0.4 * fade;
      tribulationVortexMat.opacity = 0.3 * fade * brightnessScale;
      lightningMat.opacity = 0;
      breakthroughFlashMat.opacity = Math.sin(fade * Math.PI) * 0.58 * brightnessScale;
      flashSphere.scale.setScalar(1.2 + (1 - fade) * 2.2);
    } else {
      // Quiet clearing interval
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
