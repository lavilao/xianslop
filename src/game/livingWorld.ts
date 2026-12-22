import * as THREE from 'three';
import {
  buildArticulatedNpc,
  createNpcSharedGeos,
  type ArticulatedNpcRig,
  type NpcRole,
} from './npcBuilder';
import {
  OrganicMeshBuilder,
  applyRimLitOrganicShader,
  applyStratifiedRockShader,
  createFlowingRiverMaterial,
} from './organicGeo';
import { groundHeightAt, pathCenterXAtZ } from './worldData';

export interface LivingWorldRig {
  group: THREE.Group;
  update: (
    elapsed: number,
    brightnessScale: number,
    playerX?: number,
    playerZ?: number,
    pulseWaveTimer?: number
  ) => void;
  dispose: () => void;
}

interface WalkerEntry {
  rig: ArticulatedNpcRig;
  originX: number;
  originZ: number;
  axisX: number;
  axisZ: number;
  range: number;
  speed: number;
  phase: number;
}

interface DuelEntry {
  fighterA: THREE.Group;
  fighterB: THREE.Group;
  bolt: THREE.Mesh;
  centerX: number;
  centerY: number;
  centerZ: number;
  radius: number;
  speed: number;
  phase: number;
  colorA: number;
  colorB: number;
}

interface FloatingTitanEntry {
  mesh: THREE.Group;
  baseY: number;
  baseRotX: number;
  baseRotY: number;
  baseRotZ: number;
  bobAmp: number;
  speed: number;
  phase: number;
}

interface FlockMember {
  cx: number;
  cy: number;
  cz: number;
  rx: number;
  rz: number;
  ampY: number;
  speed: number;
  phase: number;
  scale: number;
}

export function buildLivingWorld(): LivingWorldRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const walkers: WalkerEntry[] = [];
  const duels: DuelEntry[] = [];
  const preachers: {
    wheel: THREE.Group;
    scrolls: THREE.Mesh[];
    preacherRig: ArticulatedNpcRig;
    baseY: number;
    worldX: number;
    worldZ: number;
  }[] = [];
  const sectDisciples: { rig: ArticulatedNpcRig; sword: THREE.Group; baseY: number; phase: number; worldX: number; worldZ: number }[] = [];
  const reactiveNpcs: { rig: ArticulatedNpcRig; baseYaw: number; worldX: number; worldZ: number }[] = [];
  const spaceTitans: FloatingTitanEntry[] = [];
  const ferryBoats: { group: THREE.Group; zStart: number; zEnd: number; speed: number; phase: number }[] = [];
  const baguaArrays: { outer: THREE.Group; inner: THREE.Group; speed: number }[] = [];
  const npcGeos = createNpcSharedGeos();
  disposables.push(npcGeos);

  // Shared organic humanoid geometries (Lathe robes + wide sleeves + straw hat)
  const robeLathePts = [
    new THREE.Vector2(0.0, 0.02),
    new THREE.Vector2(0.44, 0.04),
    new THREE.Vector2(0.36, 0.52),
    new THREE.Vector2(0.24, 1.02),
    new THREE.Vector2(0.29, 1.32),
    new THREE.Vector2(0.16, 1.48),
    new THREE.Vector2(0.0, 1.5),
  ];
  const robeLatheGeo = new THREE.LatheGeometry(robeLathePts, 16);

  const sleeveBuilder = new OrganicMeshBuilder();
  for (const sx of [-1, 1]) {
    sleeveBuilder.addTube(
      [
        new THREE.Vector3(sx * 0.22, 1.32, 0),
        new THREE.Vector3(sx * 0.38, 1.08, 0.08),
        new THREE.Vector3(sx * 0.44, 0.85, 0.14),
      ],
      (t) => 0.1 + t * 0.08,
      (_t, _a, out) => out.setHex(0xffffff),
      7
    );
  }
  const sleevesGeo = sleeveBuilder.build();

  const hatPts = [
    new THREE.Vector2(0.0, 0.24),
    new THREE.Vector2(0.16, 0.18),
    new THREE.Vector2(0.42, 0.06),
    new THREE.Vector2(0.56, 0.0),
    new THREE.Vector2(0.0, 0.14),
  ];
  const hatLatheGeo = new THREE.LatheGeometry(hatPts, 16);

  const sphereGeo = new THREE.SphereGeometry(0.5, 12, 10);
  const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const torusGeo = new THREE.TorusGeometry(0.85, 0.08, 6, 24);
  const brokenHaloGeo = new THREE.TorusGeometry(0.95, 0.08, 6, 24, Math.PI * 1.15);
  const octGeo = new THREE.OctahedronGeometry(0.45, 1);

  disposables.push(robeLatheGeo, sleevesGeo, hatLatheGeo, sphereGeo, cylGeo, torusGeo, brokenHaloGeo, octGeo);

  // Calibrated matte & rim-lit organic materials (zero plastic shine)
  const mortalTunicMat = new THREE.MeshStandardMaterial({ color: 0x6f5b46, roughness: 0.92, metalness: 0, envMapIntensity: 0.14 });
  const mortalApronMat = new THREE.MeshStandardMaterial({ color: 0xc9b999, roughness: 0.9, metalness: 0, envMapIntensity: 0.14 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9b391, roughness: 0.85, metalness: 0, envMapIntensity: 0.14 });
  const strawMat = new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 0.94, metalness: 0, envMapIntensity: 0.12, side: THREE.DoubleSide });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c28, roughness: 0.92, metalness: 0, envMapIntensity: 0.14 });
  const bootDarkMat = new THREE.MeshStandardMaterial({ color: 0x241d21, roughness: 0.84, metalness: 0.04, envMapIntensity: 0.14 });
  const underClothMat = new THREE.MeshStandardMaterial({ color: 0xebe0cb, roughness: 0.9, metalness: 0, envMapIntensity: 0.14 });
  disposables.push(bootDarkMat, underClothMat);

  const sectRobeMat = new THREE.MeshStandardMaterial({ color: 0xd9efe8, roughness: 0.86, metalness: 0, envMapIntensity: 0.18 });
  applyRimLitOrganicShader(sectRobeMat, 0x7ef9e0, 0.32);

  const sectTrimMat = new THREE.MeshStandardMaterial({ color: 0x389c87, roughness: 0.78, metalness: 0.04, envMapIntensity: 0.2 });
  const xianRobeMat = new THREE.MeshStandardMaterial({ color: 0x8cc2ff, roughness: 0.82, metalness: 0.04, envMapIntensity: 0.2 });
  applyRimLitOrganicShader(xianRobeMat, 0x9ef6ff, 0.4);

  const modaoRobeMat = new THREE.MeshStandardMaterial({ color: 0x381322, roughness: 0.84, metalness: 0.06, envMapIntensity: 0.18 });
  applyRimLitOrganicShader(modaoRobeMat, 0xff4568, 0.42);

  const modaoCrimsonMat = new THREE.MeshStandardMaterial({
    color: 0xb82138,
    emissive: new THREE.Color(0x6e0d1e),
    emissiveIntensity: 0.48,
    roughness: 0.68,
    envMapIntensity: 0.22,
  });

  const yaoMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.05,
    envMapIntensity: 0.18,
  });
  applyRimLitOrganicShader(yaoMat, 0xff6e4a, 0.36);

  const hornMat = new THREE.MeshStandardMaterial({ color: 0x1c171c, roughness: 0.72, metalness: 0.08, envMapIntensity: 0.2 });

  const shendaoGoldMat = new THREE.MeshStandardMaterial({
    color: 0xe6bf65,
    roughness: 0.56,
    metalness: 0.42,
    emissive: new THREE.Color(0x704d10),
    emissiveIntensity: 0.26,
    envMapIntensity: 0.36,
  });
  applyRimLitOrganicShader(shendaoGoldMat, 0xffe8a6, 0.38);

  const shendaoHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffe494,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });

  // Giant Demon God & Outer Space organic vertex-colored materials
  const demonOrganicMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.06,
    envMapIntensity: 0.2,
  });
  applyStratifiedRockShader(demonOrganicMat, 0.55, 0x29132b, 0.18);
  applyRimLitOrganicShader(demonOrganicMat, 0x7e8cff, 0.44);

  // Ancient God bronze-granite titan flesh & star-mark materials
  const ancientGodMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.14,
    envMapIntensity: 0.22,
  });
  applyStratifiedRockShader(ancientGodMat, 0.45, 0x3b2616, 0.15);
  applyRimLitOrganicShader(ancientGodMat, 0xffb366, 0.36);

  const ancientStarMarkMat = new THREE.MeshBasicMaterial({ color: 0xffcf6b });

  // Fallen True Immortal petrified jade/silk robes & shattered halos
  const fallenImmortalRobeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.06,
    envMapIntensity: 0.22,
  });
  applyRimLitOrganicShader(fallenImmortalRobeMat, 0xa8fff0, 0.42);

  const brokenBladeJadeMat = new THREE.MeshBasicMaterial({ color: 0x7ef9e0 });

  // Heavenly Court Armor & Rotating Bagua Array materials
  const heavenlyArmorMat = new THREE.MeshStandardMaterial({
    color: 0xece7d8,
    roughness: 0.5,
    metalness: 0.38,
    envMapIntensity: 0.36,
  });
  applyRimLitOrganicShader(heavenlyArmorMat, 0xffe8a6, 0.32);

  const baguaArrayMat = new THREE.MeshBasicMaterial({
    color: 0xffd978,
    transparent: true,
    opacity: 0.54,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const demonCoreMat = new THREE.MeshBasicMaterial({ color: 0xff4560 });
  const divineSpearMat = new THREE.MeshStandardMaterial({
    color: 0xffe08a,
    emissive: new THREE.Color(0xffb84d),
    emissiveIntensity: 0.62,
    roughness: 0.45,
    metalness: 0.62,
    envMapIntensity: 0.45,
  });

  // Animated GLSL Yellow Springs River & Abyssal Rift shaders
  const yellowSpringsMat = createFlowingRiverMaterial(0x0c3638, 0x2bb8a8, 0x8efce4, 0.48);
  const abyssLavaMat = createFlowingRiverMaterial(0x1f0a1c, 0x8f1a3d, 0xff4f70, 0.38);

  const naiheStoneMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.14,
  });
  applyStratifiedRockShader(naiheStoneMat, 1.4, 0x182e38, 0.1);

  const spiderLilyMat = new THREE.MeshBasicMaterial({ color: 0xf2385a });

  disposables.push(
    mortalTunicMat,
    mortalApronMat,
    skinMat,
    strawMat,
    woodMat,
    sectRobeMat,
    sectTrimMat,
    xianRobeMat,
    modaoRobeMat,
    modaoCrimsonMat,
    yaoMat,
    hornMat,
    shendaoGoldMat,
    shendaoHaloMat,
    demonOrganicMat,
    ancientGodMat,
    ancientStarMarkMat,
    fallenImmortalRobeMat,
    brokenBladeJadeMat,
    heavenlyArmorMat,
    baguaArrayMat,
    demonCoreMat,
    divineSpearMat,
    yellowSpringsMat,
    abyssLavaMat,
    naiheStoneMat,
    spiderLilyMat
  );

  // Helper: Articulated Draped Xianxia NPC Rig
  function createRig(
    role: NpcRole,
    robeMat: THREE.Material,
    trimMat: THREE.Material,
    hatMat: THREE.Material | undefined,
    scale = 1,
    propType?: 'baskets' | 'broom' | 'scroll' | 'none'
  ): ArticulatedNpcRig {
    return buildArticulatedNpc(
      role,
      npcGeos,
      {
        robeMat,
        trimMat,
        underMat: underClothMat,
        skinMat,
        hairMat: hornMat,
        hatMat,
        goldMat: shendaoGoldMat,
        bootMat: bootDarkMat,
        woodMat,
        accentMat: modaoCrimsonMat,
      },
      scale,
      propType
    );
  }

  // Helper: Organic Sculpted Horned Yao Spirit-Beast Warrior (arched spine, twin antlers, sinuous tail, halberd)
  const yaoBuilder = new OrganicMeshBuilder();
  // Hunched beast spine & muscular torso
  yaoBuilder.addTube(
    [
      new THREE.Vector3(0, 0.35, -0.15),
      new THREE.Vector3(0, 1.0, 0.0),
      new THREE.Vector3(0, 1.55, 0.18),
      new THREE.Vector3(0, 1.98, 0.3),
    ],
    (t) => 0.32 + Math.sin(t * Math.PI) * 0.22,
    (t, _a, out) => out.setHex(0x6e2426).lerp(new THREE.Color(0x3a5448), t),
    9
  );
  // Beast head snout
  yaoBuilder.addSculptedBoulder(new THREE.Vector3(0, 2.04, 0.38), 0.28, 0.26, 0.34, 0.18, 0x2c3f36, 0x527362, 1, 5.1);
  // Sweeping twin curved antlers/horns
  for (const sx of [-1, 1]) {
    yaoBuilder.addTube(
      [
        new THREE.Vector3(sx * 0.16, 2.2, 0.32),
        new THREE.Vector3(sx * 0.42, 2.55, 0.18),
        new THREE.Vector3(sx * 0.56, 2.85, 0.35),
      ],
      (t) => 0.1 * (1 - t * 0.8),
      (_t, _a, out) => out.setHex(0x1e1820),
      6
    );
  }
  // Sinuous beast tail
  yaoBuilder.addTube(
    [
      new THREE.Vector3(0, 0.55, -0.2),
      new THREE.Vector3(0.22, 0.42, -0.65),
      new THREE.Vector3(-0.18, 0.65, -1.05),
    ],
    (t) => 0.12 * (1 - t * 0.72),
    (t, _a, out) => out.setHex(0x34473e).lerp(new THREE.Color(0x8c2e34), t),
    6
  );
  const yaoBeastGeo = yaoBuilder.build();
  disposables.push(yaoBeastGeo);

  function createYaoWarrior(scale = 1.35): THREE.Group {
    const g = new THREE.Group();
    g.userData.noCollide = true;
    g.scale.setScalar(scale);
    const body = new THREE.Mesh(yaoBeastGeo, yaoMat);
    body.castShadow = true;
    g.add(body);

    const halberd = new THREE.Mesh(cylGeo, hornMat);
    halberd.scale.set(0.11, 2.1, 0.11);
    halberd.position.set(0.55, 1.45, 0.42);
    halberd.rotation.x = 0.45;
    g.add(halberd);

    const blade = new THREE.Mesh(octGeo, modaoCrimsonMat);
    blade.scale.set(0.32, 0.75, 0.14);
    blade.position.set(0.55, 2.28, 0.82);
    blade.rotation.x = 0.45;
    g.add(blade);
    return g;
  }

  // Helper: Curved Glowing Spirit Sword
  const spiritSwordBuilder = new OrganicMeshBuilder();
  spiritSwordBuilder.addCurvedRibOrBlade(
    [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.72, 0), new THREE.Vector3(0, 1.45, 0)],
    (t) => 0.08 * (1 - t * 0.65),
    () => 0.025,
    new THREE.Vector3(0, 0, 1),
    (_t, out) => out.setHex(0xffffff)
  );
  const spiritSwordGeo = spiritSwordBuilder.build();
  disposables.push(spiritSwordGeo);

  function createSpiritSword(colorHex: number): THREE.Group {
    const g = new THREE.Group();
    const bladeMat = new THREE.MeshBasicMaterial({ color: colorHex });
    disposables.push(bladeMat);
    const blade = new THREE.Mesh(spiritSwordGeo, bladeMat);
    g.add(blade);
    const guard = new THREE.Mesh(torusGeo, shendaoGoldMat);
    guard.scale.set(0.22, 0.08, 0.14);
    g.add(guard);
    return g;
  }

  // =========================================================================
  // 1. REALM 0: MORTALS ON THEIR CHORES & SHENDAOIST PREACHERS (z = 560..280)
  // =========================================================================
  const villagerChoreSpots = [
    { x: -6.8, z: 538, ax: 0, az: 1, range: 6.5, speed: 1.5, hasPole: true },
    { x: 7.4, z: 522, ax: 0.2, az: 1, range: 7.0, speed: 1.3, hasPole: true },
    { x: -7.8, z: 498, ax: 1, az: 0.2, range: 3.4, speed: 1.1, hasPole: false },
    { x: 8.4, z: 472, ax: 0, az: 1, range: 6.0, speed: 1.55, hasPole: true },
    { x: -8.2, z: 446, ax: 0.4, az: 0.9, range: 5.0, speed: 1.25, hasPole: false },
    { x: 7.6, z: 422, ax: 0, az: 1, range: 6.2, speed: 1.4, hasPole: true },
    { x: -7.4, z: 396, ax: 0.3, az: 0.9, range: 4.5, speed: 1.3, hasPole: false },
    { x: 8.2, z: 372, ax: 0, az: 1, range: 5.5, speed: 1.5, hasPole: true },
  ];
  villagerChoreSpots.forEach((v, idx) => {
    const cx = pathCenterXAtZ(v.z) + v.x;
    const rig = createRig(
      'villager',
      mortalTunicMat,
      mortalApronMat,
      strawMat,
      1.02,
      v.hasPole ? 'baskets' : 'broom'
    );
    rig.group.position.set(cx, groundHeightAt(cx, v.z), v.z);
    group.add(rig.group);
    walkers.push({
      rig,
      originX: cx,
      originZ: v.z,
      axisX: v.ax,
      axisZ: v.az,
      range: v.range,
      speed: v.speed,
      phase: idx * 1.4,
    });
  });

  // Sculpted Rice & Tea Terraces with Farmers
  const terraceBuilder = new OrganicMeshBuilder();
  for (let t = 0; t < 3; t++) {
    terraceBuilder.addSculptedBoulder(
      new THREE.Vector3(t * 1.4, t * 0.65, 0),
      3.9 - t * 0.5,
      0.34,
      4.9,
      0.08,
      0x39572d,
      0x5e8747,
      2,
      t + 1.5,
      true
    );
  }
  const terraceGeo = terraceBuilder.build();
  disposables.push(terraceGeo);
  for (const tz of [488, 374]) {
    const tx = pathCenterXAtZ(tz) + (tz === 488 ? 16 : 21);
    const ty = groundHeightAt(tx, tz);
    const terraceMesh = new THREE.Mesh(terraceGeo, yaoMat);
    terraceMesh.position.set(tx, ty, tz);
    group.add(terraceMesh);

    const farmerRig = createRig('farmer', mortalTunicMat, mortalApronMat, strawMat, 1.0, 'none');
    farmerRig.group.position.set(tx + 0.5, ty + 0.9, tz + 1.5);
    group.add(farmerRig.group);
    walkers.push({
      rig: farmerRig,
      originX: tx + 0.5,
      originZ: tz + 1.5,
      axisX: 0,
      axisZ: 1,
      range: 3.0,
      speed: 0.9,
      phase: tz * 0.1,
    });
  }

  // Mortal observers living beside ancient ruins they no longer comprehend
  {
    const spurX = pathCenterXAtZ(436) - 18.5;
    const spurY = groundHeightAt(spurX, 436);
    const wayfarer = createRig('villager', mortalTunicMat, sectTrimMat, strawMat, 1.02, 'scroll');
    wayfarer.group.position.set(spurX, spurY, 436);
    wayfarer.group.rotation.y = Math.PI * 0.52;
    group.add(wayfarer.group);
    reactiveNpcs.push({ rig: wayfarer, baseYaw: Math.PI * 0.52, worldX: spurX, worldZ: 436 });

    const canalWatcherX = pathCenterXAtZ(455) + 27.5;
    const canalWatcherY = groundHeightAt(canalWatcherX, 455);
    const elder = createRig('merchant', mortalTunicMat, mortalApronMat, strawMat, 0.98, 'none');
    elder.group.position.set(canalWatcherX, canalWatcherY, 455);
    elder.group.rotation.y = -Math.PI * 0.38;
    group.add(elder.group);
    reactiveNpcs.push({ rig: elder, baseYaw: -Math.PI * 0.38, worldX: canalWatcherX, worldZ: 455 });
  }

  // Shendaoist Preacher Shrines + Kneeling Devotees (stepped octagonal stone lotus dais, zero house clipping!)
  function createShendaoPreacherShrine(x: number, z: number) {
    const y = groundHeightAt(x, z);
    const altar = new THREE.Group();
    altar.position.set(x, y - 0.06, z);

    const stepLow = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.1, 0.36, 8), naiheStoneMat);
    stepLow.position.y = 0.18;
    const stepTop = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.2, 0.44, 8), naiheStoneMat);
    stepTop.position.y = 0.54;
    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.06, 6, 16), shendaoGoldMat);
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.72;
    disposables.push(stepLow.geometry, stepTop.geometry, trimRing.geometry);
    altar.add(stepLow, stepTop, trimRing);

    const preacherRig = createRig('preacher', shendaoGoldMat, modaoCrimsonMat, undefined, 1.2, 'scroll');
    preacherRig.group.position.y = 0.74;
    altar.add(preacherRig.group);

    const wheel = new THREE.Group();
    wheel.position.set(0, 2.38, -0.28);
    wheel.userData.noCollide = true;
    const ring = new THREE.Mesh(torusGeo, shendaoHaloMat);
    ring.scale.setScalar(1.05);
    wheel.add(ring);
    const innerRing = new THREE.Mesh(torusGeo, shendaoHaloMat);
    innerRing.scale.setScalar(0.62);
    wheel.add(innerRing);
    altar.add(wheel);

    const scrolls: THREE.Mesh[] = [];
    for (let s = 0; s < 4; s++) {
      const sc = new THREE.Mesh(octGeo, shendaoHaloMat);
      sc.scale.set(0.2, 0.46, 0.06);
      const a = (s / 4) * Math.PI * 2;
      sc.position.set(Math.cos(a) * 1.7, 1.95, Math.sin(a) * 1.7);
      altar.add(sc);
      scrolls.push(sc);
    }

    for (let l = 0; l < 4; l++) {
      const la = -Math.PI * 0.42 + l * 0.3;
      const listenerRig = createRig('listener', mortalTunicMat, mortalApronMat, strawMat, 0.96, 'none');
      listenerRig.group.position.set(Math.sin(la) * 3.45, 0.04, Math.cos(la) * 3.45);
      listenerRig.group.lookAt(0, 0.9, 0);
      altar.add(listenerRig.group);
    }

    group.add(altar);
    preachers.push({ wheel, scrolls, preacherRig, baseY: 0.74, worldX: x, worldZ: z });
  }
  // Open plaza spots cleanly cleared from village houses
  createShendaoPreacherShrine(pathCenterXAtZ(527) - 6.6, 527);
  createShendaoPreacherShrine(pathCenterXAtZ(412) + 8.6, 412);
  createShendaoPreacherShrine(pathCenterXAtZ(254) + 8.6, 254);

  // =========================================================================
  // 2. REALM 1: SECT DISCIPLES DRILLING & YAO VS CULTIVATORS SKIRMISHES (z = 280..0)
  // =========================================================================
  for (const formation of [
    { z: 158, ox: -5.2 },
    { z: 82, ox: 6.4 },
  ]) {
    const sectCx = pathCenterXAtZ(formation.z) + formation.ox;
    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const dx = sectCx + (col - 1) * 2.25;
      const dz = formation.z + row * 2.55;
      const dy = groundHeightAt(dx, dz);
      const discipleRig = createRig('disciple', sectRobeMat, sectTrimMat, undefined, 1.0, 'none');
      discipleRig.group.position.set(dx, dy, dz);
      const sword = createSpiritSword(0x5cffc8);
      sword.position.set(0.12, -0.35, 0.14);
      sword.rotation.x = 0.65;
      discipleRig.rightArm.add(sword);
      group.add(discipleRig.group);
      sectDisciples.push({ rig: discipleRig, sword, baseY: dy, phase: i * 0.45 + formation.z * 0.05, worldX: dx, worldZ: dz });
    }
  }

  function addDuel(
    fighterA: THREE.Group,
    fighterB: THREE.Group,
    z: number,
    offsetX: number,
    hoverY: number,
    radius: number,
    speed: number,
    colorA: number,
    colorB: number,
    phase: number
  ) {
    const cx = pathCenterXAtZ(z) + offsetX;
    const cy = groundHeightAt(cx, z) + hoverY;
    fighterA.position.set(cx - radius, cy, z);
    fighterB.position.set(cx + radius, cy, z);
    group.add(fighterA, fighterB);

    const boltMat = new THREE.MeshBasicMaterial({ color: colorA });
    disposables.push(boltMat);
    const bolt = new THREE.Mesh(octGeo, boltMat);
    bolt.scale.setScalar(0.75);
    bolt.position.set(cx, cy + 1.3, z);
    bolt.userData.noCollide = true;
    group.add(bolt);

    duels.push({
      fighterA,
      fighterB,
      bolt,
      centerX: cx,
      centerY: cy,
      centerZ: z,
      radius,
      speed,
      phase,
      colorA,
      colorB,
    });
  }

  for (const sk of [
    { z: 228, ox: -6.8, cA: 0x5cffc8, cB: 0xff5a36, ph: 0.2 },
    { z: 186, ox: 7.4, cA: 0x74d7ff, cB: 0xff4060, ph: 1.4 },
    { z: 108, ox: -7.6, cA: 0x5cffc8, cB: 0xff5a36, ph: 2.3 },
    { z: 36, ox: 7.6, cA: 0x74d7ff, cB: 0xff4060, ph: 1.9 },
  ]) {
    const cultRig = createRig('disciple', sectRobeMat, sectTrimMat, undefined, 1.1, 'none');
    cultRig.rightArm.add(createSpiritSword(sk.cA));
    const yao = createYaoWarrior(1.46);
    addDuel(cultRig.group, yao, sk.z, sk.ox, 0.0, 2.7, 2.3, sk.cA, sk.cB, sk.ph);
  }

  // =========================================================================
  // 3. REALM 2: XIANDAOISTS VS MODAOISTS + 240M UNDERWORLD & ABYSS VISTAS (z = 0..-280)
  // =========================================================================
  const xianMoSpots = [
    { z: -28, ox: 6.4, hy: 1.8, ph: 0.4 },
    { z: -76, ox: -7.0, hy: 2.6, ph: 1.7 },
    { z: -124, ox: 6.8, hy: 2.2, ph: 2.5 },
    { z: -172, ox: -6.8, hy: 2.8, ph: 0.9 },
    { z: -222, ox: 7.2, hy: 2.4, ph: 2.9 },
    { z: -258, ox: -6.4, hy: 2.6, ph: 1.3 },
  ];
  for (const d of xianMoSpots) {
    const xianRig = createRig('xian', xianRobeMat, sectRobeMat, shendaoGoldMat, 1.16, 'none');
    const xianSword = createSpiritSword(0x7ef9ff);
    xianSword.position.set(0.12, -0.32, 0.25);
    xianRig.rightArm.add(xianSword);

    const modaoRig = createRig('modao', modaoRobeMat, modaoCrimsonMat, hornMat, 1.18, 'none');
    const moOrb = new THREE.Mesh(octGeo, modaoCrimsonMat);
    moOrb.position.set(-0.15, -0.32, 0.35);
    modaoRig.leftArm.add(moOrb);

    addDuel(xianRig.group, modaoRig.group, d.z, d.ox, d.hy, 3.2, 2.8, 0x7ef9ff, 0xe82e6b, d.ph);
  }

  // UNDERWORLD VISTA (East Chasm): 240m Animated Yellow Springs River + Swept Stone Naihe Arch Bridges + Ferries
  const underworldBaseY = groundHeightAt(pathCenterXAtZ(-140), -140) - 7.5;
  const riverPlane = new THREE.Mesh(new THREE.PlaneGeometry(22, 244, 1, 1), yellowSpringsMat);
  riverPlane.rotation.x = -Math.PI / 2;
  riverPlane.position.set(pathCenterXAtZ(-140) + 19.5, underworldBaseY, -140);
  group.add(riverPlane);
  disposables.push(riverPlane.geometry);

  // Sculpted Curved Stone Naihe Arch Bridge
  const bridgeBuilder = new OrganicMeshBuilder();
  const bridgeSpanPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12 - 0.5;
    bridgeSpanPts.push(new THREE.Vector3(u * 16.0, Math.cos(u * Math.PI) * 3.0, 0));
  }
  bridgeBuilder.addCurvedRibOrBlade(
    bridgeSpanPts,
    () => 1.75,
    () => 0.44,
    new THREE.Vector3(0, 1, 0),
    (t, out) => out.setHex(0x3a4054).lerp(new THREE.Color(0x6e788f), 1 - Math.abs(t - 0.5) * 1.4)
  );
  for (const rz of [-1.5, 1.5]) {
    const railPts = bridgeSpanPts.map((p) => new THREE.Vector3(p.x, p.y + 0.85, rz));
    bridgeBuilder.addTube(railPts, () => 0.14, (_t, _a, out) => out.setHex(0x80303a), 6);
  }
  const bridgeGeo = bridgeBuilder.build();
  disposables.push(bridgeGeo);
  for (const bz of [-88, -196]) {
    const bridgeGroup = new THREE.Group();
    const bridgeX = pathCenterXAtZ(bz) + 19.5;
    bridgeGroup.position.set(bridgeX, underworldBaseY + 1.2, bz);
    bridgeGroup.add(new THREE.Mesh(bridgeGeo, naiheStoneMat));
    group.add(bridgeGroup);
  }

  // Sculpted Ghostly Soul Ferry Boats cruising the 240m Yellow Springs
  const boatBuilder = new OrganicMeshBuilder();
  boatBuilder.addTube(
    [
      new THREE.Vector3(0, 0.35, -2.4),
      new THREE.Vector3(0, 0.0, -1.0),
      new THREE.Vector3(0, 0.0, 1.0),
      new THREE.Vector3(0, 0.45, 2.5),
    ],
    (t) => 0.9 * Math.sin(t * Math.PI * 0.85 + 0.15),
    (_t, _a, out) => out.setHex(0x3d281f),
    8
  );
  const boatGeo = boatBuilder.build();
  disposables.push(boatGeo);

  for (let f = 0; f < 4; f++) {
    const fg = new THREE.Group();
    fg.userData.noCollide = true;
    const hull = new THREE.Mesh(boatGeo, woodMat);
    fg.add(hull);
    const lantern = new THREE.Mesh(octGeo, shendaoHaloMat);
    lantern.scale.setScalar(0.65);
    lantern.position.set(0, 1.25, 1.75);
    fg.add(lantern);
    const boatmanRig = createRig('boatman', modaoRobeMat, naiheStoneMat, strawMat, 0.94, 'none');
    boatmanRig.group.position.set(0, 0.24, -0.9);
    fg.add(boatmanRig.group);
    const startZ = -32 - f * 52;
    fg.position.set(pathCenterXAtZ(startZ) + 17.5 + (f % 2) * 3.8, underworldBaseY + 0.25, startZ);
    group.add(fg);
    ferryBoats.push({ group: fg, zStart: -24, zEnd: -252, speed: 2.6 + (f % 2) * 0.7, phase: f * 38 });
  }

  // Organic Spider-Lily Clusters dotting the Yellow Springs banks
  const lilyBuilder = new OrganicMeshBuilder();
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    lilyBuilder.addTube(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a) * 0.45, 0.55, Math.sin(a) * 0.45)],
      (t) => 0.08 * (1 - t * 0.5),
      (_t, _a, out) => out.setHex(0xff3b5f),
      5
    );
  }
  const lilyGeo = lilyBuilder.build();
  disposables.push(lilyGeo);
  for (let l = 0; l < 36; l++) {
    const lz = -24 - l * 6.4;
    const lx = pathCenterXAtZ(lz) + 17.5 + (l % 2) * 15;
    const ly = underworldBaseY + 0.5;
    const lily = new THREE.Mesh(lilyGeo, spiderLilyMat);
    lily.position.set(lx, ly, lz);
    lily.rotation.y = l * 0.8;
    group.add(lily);
  }

  // ABYSSAL RIFT VISTA (West Chasm beyond the Xuan Soul-Lantern Pier): 240m Animated Demon Rift
  const abyssBaseY = underworldBaseY - 1.4;
  const abyssRift = new THREE.Mesh(new THREE.PlaneGeometry(24, 240, 1, 1), abyssLavaMat);
  abyssRift.rotation.x = -Math.PI / 2;
  abyssRift.position.set(pathCenterXAtZ(-140) - 46.0, abyssBaseY, -140);
  group.add(abyssRift);
  disposables.push(abyssRift.geometry);

  const abyssSpireBuilder = new OrganicMeshBuilder();
  abyssSpireBuilder.addTube(
    [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.6, 5, 0.3), new THREE.Vector3(-0.4, 11, -0.2), new THREE.Vector3(0.2, 16, 0)],
    (t) => 2.5 * (1 - t * 0.85),
    (t, _a, out) => out.setHex(0x211428).lerp(new THREE.Color(0x522645), t),
    8
  );
  const abyssSpireGeo = abyssSpireBuilder.build();
  disposables.push(abyssSpireGeo);

  for (let p = 0; p < 10; p++) {
    const pz = -28 - p * 23;
    const px = pathCenterXAtZ(pz) - 44.0 - (p % 2) * 4.5;
    const spire = new THREE.Mesh(abyssSpireGeo, demonOrganicMat);
    spire.position.set(px, abyssBaseY - 0.5, pz);
    spire.rotation.z = (p % 2 === 0 ? 1 : -1) * 0.2;
    group.add(spire);
    const runeBand = new THREE.Mesh(torusGeo, modaoCrimsonMat);
    runeBand.rotation.x = Math.PI / 2;
    runeBand.scale.setScalar(2.1);
    runeBand.position.set(px, abyssBaseY + 7.5, pz);
    group.add(runeBand);
  }

  // =========================================================================
  // 4. REALM 3: OUTER SPACE IMMORTAL REALM — DEMON GODS, ANCIENT GODS & FALLEN IMMORTALS
  // =========================================================================
  type SpaceTitanVariant =
    | 'skull_ribs'
    | 'severed_claw'
    | 'impaled_sovereign'
    | 'void_wyrm'
    | 'ancient_god_colossus'
    | 'ancient_god_head_arm'
    | 'fallen_immortal_sovereign'
    | 'fallen_immortal_maiden';

  function createDeadDemonGodTitan(
    x: number,
    y: number,
    z: number,
    scale: number,
    rotX: number,
    rotY: number,
    rotZ: number,
    variant: SpaceTitanVariant
  ) {
    const g = new THREE.Group();
    g.userData.noCollide = true;
    g.position.set(x, y, z);
    g.rotation.set(rotX, rotY, rotZ);
    g.scale.setScalar(scale);

    const tb = new OrganicMeshBuilder();

    if (variant === 'skull_ribs') {
      // Sculpted Jagged Horned Demon Cranium & Jaw
      tb.addSculptedBoulder(new THREE.Vector3(0, 0.3, 0), 2.8, 2.9, 3.3, 0.22, 0x7b7178, 0xd4cbc2, 2, 11.2);
      tb.addSculptedBoulder(new THREE.Vector3(0, -1.6, 1.3), 1.8, 0.9, 2.1, 0.2, 0x5c5258, 0xb5aaa2, 2, 14.5);

      // Huge Swept Curving Twin Demon Horns (Slopwater organic curves!)
      for (const sx of [-1, 1]) {
        tb.addTube(
          [
            new THREE.Vector3(sx * 1.4, 1.8, -0.2),
            new THREE.Vector3(sx * 3.1, 3.2, -1.4),
            new THREE.Vector3(sx * 3.8, 4.9, -0.6),
            new THREE.Vector3(sx * 2.9, 6.2, 1.1),
          ],
          (t) => 0.72 * Math.pow(1 - t * 0.88, 0.8),
          (t, _a, out) => out.setHex(0x1f1924).lerp(new THREE.Color(0x52354a), t),
          9
        );
      }

      // Sinuous Curved Spine + 7 Organic Rib Arches drifting into cosmos
      const spinePts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        spinePts.push(new THREE.Vector3(Math.sin(u * 2.4) * 1.3, -0.9 - u * 1.4, -2.0 - u * 9.5));
      }
      tb.addTube(
        spinePts,
        (t) => 0.72 * (1 - t * 0.45),
        (t, _a, out) => out.setHex(0x2f2538).lerp(new THREE.Color(0x6e5f6b), 1 - t),
        9
      );
      for (let r = 0; r < 6; r++) {
        const rz = -3.0 - r * 1.45;
        const rxSpan = 3.2 - r * 0.3;
        const rySpan = 2.6 - r * 0.22;
        for (const sx of [-1, 1]) {
          tb.addTube(
            [
              new THREE.Vector3(0, -1.1 - r * 0.16, rz),
              new THREE.Vector3(sx * rxSpan * 0.85, -0.6 - r * 0.14, rz - 0.3),
              new THREE.Vector3(sx * rxSpan, -1.9 - r * 0.12, rz - 0.5),
              new THREE.Vector3(sx * rxSpan * 0.45, -1.1 - rySpan, rz - 0.3),
            ],
            (t) => 0.32 * (1 - t * 0.65),
            (_t, _a, out) => out.setHex(0xc7bdb4),
            7
          );
        }
      }

      const geo = tb.build();
      disposables.push(geo);
      g.add(new THREE.Mesh(geo, demonOrganicMat));

      // Glowing cracked Third Demon Eye
      const eye = new THREE.Mesh(octGeo, demonCoreMat);
      eye.scale.set(0.95, 1.3, 0.7);
      eye.position.set(0, 1.0, 2.75);
      g.add(eye);

      // Colossal Golden Immortal Spear impaling the Demon Skull!
      const spear = new THREE.Mesh(cylGeo, divineSpearMat);
      spear.scale.set(0.32, 16.0, 0.32);
      spear.rotation.set(0.45, 0.1, -0.55);
      spear.position.set(1.2, 2.1, 0.4);
      g.add(spear);
    } else if (variant === 'severed_claw') {
      // Sculpted Muscled Forearm & Five Articulated Curved Demon Talons
      tb.addTube(
        [new THREE.Vector3(0, -3.8, 0), new THREE.Vector3(0.3, -0.5, 0.2), new THREE.Vector3(0, 2.8, 0)],
        (t) => 1.35 + Math.sin(t * Math.PI) * 0.45,
        (t, _a, out) => out.setHex(0x2a1f36).lerp(new THREE.Color(0x4f3a59), t),
        10
      );
      tb.addSculptedBoulder(new THREE.Vector3(0, 3.6, 0.1), 1.9, 1.4, 1.2, 0.18, 0x322540, 0x5d446b, 2, 23.1);
      for (let f = -2; f <= 2; f++) {
        tb.addTube(
          [
            new THREE.Vector3(f * 0.65, 4.3, 0.2),
            new THREE.Vector3(f * 0.85, 5.8, 0.75),
            new THREE.Vector3(f * 0.72, 6.9, 1.45),
          ],
          (t) => 0.36 * (1 - t * 0.85),
          (t, _a, out) => out.setHex(0x292030).lerp(new THREE.Color(0xbdb1a6), t),
          7
        );
      }
      const geo = tb.build();
      disposables.push(geo);
      g.add(new THREE.Mesh(geo, demonOrganicMat));

      const wound = new THREE.Mesh(octGeo, demonCoreMat);
      wound.scale.set(1.5, 1.9, 1.5);
      wound.position.set(0, -3.8, 0);
      g.add(wound);

      const chain = new THREE.Mesh(torusGeo, divineSpearMat);
      chain.scale.set(2.4, 2.4, 1.5);
      chain.rotation.x = Math.PI / 2;
      chain.position.y = 1.2;
      g.add(chain);
    } else if (variant === 'impaled_sovereign') {
      // Sculpted Fallen Demon Sovereign + 4 Swept Curved Bone/Feather Wings
      tb.addSculptedBoulder(new THREE.Vector3(0, 0.2, 0), 2.6, 3.4, 1.9, 0.22, 0x261c33, 0x523b5e, 2, 33.4);
      tb.addSculptedBoulder(new THREE.Vector3(0, 4.2, 0.3), 1.35, 1.6, 1.35, 0.2, 0x1c1524, 0x42304d, 2, 39.2);
      for (const sx of [-1, 1]) {
        tb.addTube(
          [new THREE.Vector3(sx * 0.8, 5.0, 0.2), new THREE.Vector3(sx * 2.1, 6.6, -0.4), new THREE.Vector3(sx * 1.9, 7.9, 0.6)],
          (t) => 0.42 * (1 - t * 0.82),
          (_t, _a, out) => out.setHex(0x1f1726),
          7
        );
        for (let w = 0; w < 2; w++) {
          const wy = 2.0 - w * 2.1;
          tb.addCurvedRibOrBlade(
            [
              new THREE.Vector3(sx * 1.8, wy, -0.8),
              new THREE.Vector3(sx * 5.2, wy + 1.4, -1.6),
              new THREE.Vector3(sx * 8.6, wy + 0.6, -2.5),
            ],
            (t) => 1.15 * Math.sin(t * Math.PI * 0.85 + 0.15),
            () => 0.26,
            new THREE.Vector3(0, 0, 1),
            (t, out) => out.setHex(0x7d7078).lerp(new THREE.Color(0xc9beb6), t)
          );
        }
      }
      const geo = tb.build();
      disposables.push(geo);
      g.add(new THREE.Mesh(geo, demonOrganicMat));

      const core = new THREE.Mesh(octGeo, demonCoreMat);
      core.scale.set(1.5, 2.0, 1.2);
      core.position.set(0, 1.2, 1.85);
      g.add(core);

      const impaleSword = new THREE.Mesh(cylGeo, divineSpearMat);
      impaleSword.scale.set(0.36, 16.5, 0.36);
      impaleSword.position.set(0, 1.5, 0.6);
      impaleSword.rotation.z = 0.28;
      g.add(impaleSword);
    } else if (variant === 'ancient_god_colossus') {
      // ANCIENT GOD (古神) — Renegade Immortal physical-cultivation titan with brow star-marks & flowing stone hair
      tb.addSculptedBoulder(new THREE.Vector3(0, -2.2, 0), 2.1, 2.4, 1.6, 0.16, 0x4d382a, 0x85644e, 2, 61.2);
      tb.addSculptedBoulder(new THREE.Vector3(0, 1.2, 0.1), 3.1, 2.7, 2.0, 0.18, 0x5c4333, 0xa37c60, 2, 63.4);
      // Titan shoulders & outstretched muscular arms
      for (const sx of [-1, 1]) {
        tb.addSculptedBoulder(new THREE.Vector3(sx * 3.1, 2.1, 0), 1.45, 1.35, 1.45, 0.18, 0x594132, 0x9c765a, 2, 65 + sx);
        tb.addTube(
          [
            new THREE.Vector3(sx * 3.4, 1.8, 0.1),
            new THREE.Vector3(sx * 4.5, -0.4, 0.8),
            new THREE.Vector3(sx * 4.1, -2.6, 1.9),
          ],
          (t) => 1.05 - t * 0.28,
          (t, _a, out) => out.setHex(0x5c4333).lerp(new THREE.Color(0x9a755c), t),
          8
        );
      }
      // Colossal stern cranium + brow ridge
      tb.addSculptedBoulder(new THREE.Vector3(0, 4.7, 0.45), 1.65, 2.0, 1.8, 0.14, 0x6b4e3c, 0xb58d6f, 2, 68.1);
      // Long sweeping petrified stone hair trailing into space
      for (let h = -2; h <= 2; h++) {
        tb.addTube(
          [
            new THREE.Vector3(h * 0.55, 5.7, -0.5),
            new THREE.Vector3(h * 0.95, 4.1, -2.8),
            new THREE.Vector3(h * 1.2, 2.2, -5.6),
          ],
          (t) => 0.42 * (1 - t * 0.72),
          (t, _a, out) => out.setHex(0x2a2220).lerp(new THREE.Color(0x524542), t),
          6
        );
      }
      const geo = tb.build();
      disposables.push(geo);
      g.add(new THREE.Mesh(geo, ancientGodMat));

      // Five glowing Royal Ancient God Star-Marks across the brow + sternum core star
      for (let s = -2; s <= 2; s++) {
        const star = new THREE.Mesh(octGeo, ancientStarMarkMat);
        star.scale.set(0.32, 0.42, 0.22);
        star.position.set(s * 0.46, 5.25 - Math.abs(s) * 0.1, 2.22);
        g.add(star);
      }
      const chestStar = new THREE.Mesh(octGeo, ancientStarMarkMat);
      chestStar.scale.set(0.85, 1.15, 0.45);
      chestStar.position.set(0, 1.6, 2.1);
      g.add(chestStar);

      // Broken void chains bound around the titanic torso
      const chainRing = new THREE.Mesh(torusGeo, divineSpearMat);
      chainRing.scale.set(3.4, 3.4, 1.5);
      chainRing.rotation.set(1.2, 0.2, 0.35);
      chainRing.position.set(0, 0.4, 0.2);
      g.add(chainRing);
    } else if (variant === 'ancient_god_head_arm') {
      // Severed Ancient God Cranium + Separate Titan Forearm adrift in space
      tb.addSculptedBoulder(new THREE.Vector3(0, 0.8, 0), 2.5, 2.9, 2.6, 0.16, 0x5c4233, 0xa88266, 2, 71.9);
      tb.addSculptedBoulder(new THREE.Vector3(0, -1.4, 0.7), 1.7, 1.1, 1.9, 0.14, 0x4a3529, 0x8f6b53, 2, 73.1);
      for (let h = -2; h <= 2; h++) {
        tb.addTube(
          [
            new THREE.Vector3(h * 0.85, 2.3, -1.1),
            new THREE.Vector3(h * 1.4, 0.4, -3.9),
            new THREE.Vector3(h * 1.8, -1.8, -6.8),
          ],
          (t) => 0.55 * (1 - t * 0.7),
          (_t, _a, out) => out.setHex(0x2f2523),
          6
        );
      }
      // Detached colossal arm floating right beside the head
      tb.addTube(
        [new THREE.Vector3(4.5, -2.5, 1.2), new THREE.Vector3(4.8, 0.5, 1.8), new THREE.Vector3(4.3, 3.2, 2.2)],
        (t) => 1.25 - Math.abs(t - 0.5) * 0.45,
        (t, _a, out) => out.setHex(0x523b2e).lerp(new THREE.Color(0x997358), t),
        8
      );
      const geo = tb.build();
      disposables.push(geo);
      g.add(new THREE.Mesh(geo, ancientGodMat));

      // Six Glowing Ancient God Star-Marks across the brow
      for (let s = 0; s < 6; s++) {
        const angle = ((s - 2.5) / 5) * 1.1;
        const star = new THREE.Mesh(octGeo, ancientStarMarkMat);
        star.scale.set(0.38, 0.5, 0.24);
        star.position.set(Math.sin(angle) * 2.15, 1.75, Math.cos(angle) * 2.45 + 0.25);
        g.add(star);
      }
      const severCore = new THREE.Mesh(octGeo, demonCoreMat);
      severCore.scale.set(1.2, 1.2, 1.2);
      severCore.position.set(4.5, -2.5, 1.2);
      g.add(severCore);
    } else if (variant === 'fallen_immortal_sovereign') {
      // FALLEN TRUE IMMORTAL (陨落真仙) — Petrified jade-gold imperial robes, cracked Dao crown & shattered halo
      // Organic trailing immortal cloak & giant sleeves with vertex colors
      tb.addTube(
        [new THREE.Vector3(0, -2.8, 0), new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0, 2.8, 0)],
        (t) => 1.75 * (1 - t * 0.48),
        (t, _a, out) => out.setHex(0x9fb8b6).lerp(new THREE.Color(0xeef5f0), t),
        12
      );
      for (const sx of [-1, 1]) {
        tb.addCurvedRibOrBlade(
          [
            new THREE.Vector3(sx * 1.1, 2.2, 0.1),
            new THREE.Vector3(sx * 3.1, 0.8, 0.4),
            new THREE.Vector3(sx * 4.4, -1.6, 0.8),
          ],
          (t) => 1.15 * (0.4 + Math.sin(t * Math.PI * 0.85) * 0.7),
          () => 0.22,
          new THREE.Vector3(0, 0, 1),
          (t, out) => out.setHex(0xd4e8e4).lerp(new THREE.Color(0xc9a959), t * 0.6)
        );
      }
      tb.addSculptedBoulder(new THREE.Vector3(0, 3.65, 0.15), 0.78, 0.92, 0.82, 0.08, 0xc8c4bc, 0xeae5dc, 2, 81.5);
      const geo = tb.build();
      disposables.push(geo);
      g.add(new THREE.Mesh(geo, fallenImmortalRobeMat));

      // Cracked Golden Dao Crown
      const crown = new THREE.Mesh(cylGeo, shendaoGoldMat);
      crown.scale.set(0.85, 0.7, 0.85);
      crown.position.set(0, 4.65, 0.15);
      crown.rotation.z = 0.22;
      g.add(crown);

      // Shattered Two-Arc Immortal Halo behind the sovereign's head
      const haloA = new THREE.Mesh(brokenHaloGeo, shendaoHaloMat);
      haloA.scale.setScalar(2.6);
      haloA.position.set(-0.35, 3.95, -0.75);
      haloA.rotation.z = 0.45;
      g.add(haloA);

      const haloB = new THREE.Mesh(brokenHaloGeo, shendaoHaloMat);
      haloB.scale.setScalar(2.2);
      haloB.position.set(0.45, 3.55, -0.85);
      haloB.rotation.z = 3.35;
      g.add(haloB);

      // Broken Luminous Jade Dao Sword diagonally across chest
      const chestSword = new THREE.Mesh(cylGeo, brokenBladeJadeMat);
      chestSword.scale.set(0.24, 9.8, 0.12);
      chestSword.position.set(0.2, 1.0, 1.35);
      chestSword.rotation.set(0.18, 0.1, -0.68);
      g.add(chestSword);
    } else if (variant === 'fallen_immortal_maiden') {
      // FALLEN IMMORTAL EMPRESS / SWORD-MAIDEN — Flowing celestial silk ribbons & fractured crescent halo
      tb.addTube(
        [new THREE.Vector3(0, -3.2, -0.4), new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0, 2.7, 0.1)],
        (t) => 1.55 * (1 - t * 0.55),
        (t, _a, out) => out.setHex(0xb3d4cf).lerp(new THREE.Color(0xf2efe6), t),
        12
      );
      for (const sx of [-1, 1]) {
        tb.addCurvedRibOrBlade(
          [
            new THREE.Vector3(sx * 0.8, 2.4, -0.2),
            new THREE.Vector3(sx * 3.6, 3.4, -1.6),
            new THREE.Vector3(sx * 5.8, 1.2, -3.2),
            new THREE.Vector3(sx * 4.9, -2.4, -4.4),
          ],
          (t) => 0.72 * Math.sin(t * Math.PI * 0.88 + 0.12),
          () => 0.12,
          new THREE.Vector3(0, 0, 1),
          (t, out) => out.setHex(0x88e6d4).lerp(new THREE.Color(0xffe49c), t)
        );
      }
      tb.addSculptedBoulder(new THREE.Vector3(0, 3.55, 0.15), 0.72, 0.85, 0.75, 0.06, 0xd4cfc7, 0xf0ece4, 2, 87.2);
      const geo = tb.build();
      disposables.push(geo);
      g.add(new THREE.Mesh(geo, fallenImmortalRobeMat));

      const halo = new THREE.Mesh(brokenHaloGeo, shendaoHaloMat);
      halo.scale.setScalar(2.4);
      halo.position.set(0, 3.7, -0.7);
      halo.rotation.z = -0.35;
      g.add(halo);

      const spear = new THREE.Mesh(cylGeo, divineSpearMat);
      spear.scale.set(0.22, 11.2, 0.22);
      spear.position.set(1.6, 1.1, 0.9);
      spear.rotation.set(0.25, 0, 0.36);
      g.add(spear);
    } else {
      // Coiled Void Wyrm Skeleton (Slopwater leviathan silhouette!)
      const wyrmPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 18; i++) {
        const u = i / 18;
        const angle = u * Math.PI * 2.2;
        wyrmPts.push(new THREE.Vector3(Math.cos(angle) * (4.2 - u * 1.4), (u - 0.5) * 6.5, Math.sin(angle) * (4.2 - u * 1.4)));
      }
      tb.addTube(
        wyrmPts,
        (t) => 0.95 * (1 - t * 0.72) * (0.85 + 0.15 * Math.sin(t * 24)),
        (t, _a, out) => out.setHex(0xb8afa8).lerp(new THREE.Color(0x4a3b59), t),
        9
      );
      tb.addSculptedBoulder(wyrmPts[0], 1.7, 1.35, 2.1, 0.24, 0x6b5f66, 0xd6cdc4, 2, 51.3);
      const geo = tb.build();
      disposables.push(geo);
      g.add(new THREE.Mesh(geo, demonOrganicMat));

      const wyrmEye = new THREE.Mesh(octGeo, demonCoreMat);
      wyrmEye.scale.set(0.65, 0.65, 0.65);
      wyrmEye.position.copy(wyrmPts[0]).add(new THREE.Vector3(0, 0.5, 1.6));
      g.add(wyrmEye);
    }

    group.add(g);
    spaceTitans.push({
      mesh: g,
      baseY: y,
      baseRotX: rotX,
      baseRotY: rotY,
      baseRotZ: rotZ,
      bobAmp: 0.75,
      speed: 0.32 + spaceTitans.length * 0.08,
      phase: spaceTitans.length * 1.7,
    });
  }

  // Mix of Ancient Gods, Demon Gods & Fallen True Immortals drifting in Outer Space
  createDeadDemonGodTitan(pathCenterXAtZ(-332) - 32, groundHeightAt(pathCenterXAtZ(-332), -332) + 1.5, -332, 1.85, 0.24, 0.72, -0.1, 'ancient_god_colossus');
  createDeadDemonGodTitan(pathCenterXAtZ(-348) + 29, groundHeightAt(pathCenterXAtZ(-348), -348) + 8.0, -348, 2.2, 0.22, -0.72, 0.16, 'skull_ribs');
  createDeadDemonGodTitan(pathCenterXAtZ(-378) - 31, groundHeightAt(pathCenterXAtZ(-378), -378) + 9.0, -378, 2.2, 0.24, 0.58, -0.22, 'fallen_immortal_sovereign');
  createDeadDemonGodTitan(pathCenterXAtZ(-414) + 56, groundHeightAt(pathCenterXAtZ(-414), -414) + 11.5, -414, 2.2, -0.32, -0.65, 0.38, 'severed_claw');
  createDeadDemonGodTitan(pathCenterXAtZ(-444) - 33, groundHeightAt(pathCenterXAtZ(-444), -444) + 10.0, -444, 2.25, -0.16, 0.62, 0.18, 'ancient_god_head_arm');
  createDeadDemonGodTitan(pathCenterXAtZ(-476) + 31, groundHeightAt(pathCenterXAtZ(-476), -476) + 11.0, -476, 2.1, 0.35, -0.85, -0.28, 'void_wyrm');
  createDeadDemonGodTitan(pathCenterXAtZ(-506) - 30, groundHeightAt(pathCenterXAtZ(-506), -506) + 9.5, -506, 2.2, 0.18, 0.55, -0.26, 'fallen_immortal_maiden');
  createDeadDemonGodTitan(pathCenterXAtZ(-538) + 32, groundHeightAt(pathCenterXAtZ(-538), -538) + 11.5, -538, 2.25, 0.14, -0.58, -0.22, 'impaled_sovereign');

  // =========================================================================
  // 5. SLOPWATER-STYLE FLOCKING SPIRIT CRANES & ASTRAL MANTAS (InstancedMesh Boids)
  // =========================================================================
  const craneBuilder = new OrganicMeshBuilder();
  craneBuilder.addTube(
    [new THREE.Vector3(0, 0, -0.55), new THREE.Vector3(0, 0.06, 0.0), new THREE.Vector3(0, 0.14, 0.62)],
    (t) => 0.14 * Math.sin(t * Math.PI * 0.9 + 0.1),
    (_t, _a, out) => out.setHex(0xf2fffb),
    6
  );
  for (const sx of [-1, 1]) {
    craneBuilder.addCurvedRibOrBlade(
      [new THREE.Vector3(0, 0.05, 0.05), new THREE.Vector3(sx * 0.65, 0.22, -0.05), new THREE.Vector3(sx * 1.25, 0.08, -0.22)],
      (t) => 0.26 * (1 - t * 0.68),
      () => 0.03,
      new THREE.Vector3(0, 1, 0),
      (t, out) => out.setHex(0xe8fff8).lerp(new THREE.Color(0x7ef9e0), t)
    );
  }
  const craneGeo = craneBuilder.build();
  const craneMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  disposables.push(craneGeo, craneMat);

  const flockMembers: FlockMember[] = [
    // Mortal & Spiritual Spirit Cranes across z = 530..30
    ...Array.from({ length: 22 }, (_, i) => {
      const fz = 528 - i * 23;
      return {
        cx: pathCenterXAtZ(fz),
        cy: groundHeightAt(pathCenterXAtZ(fz), fz) + 14 + (i % 4) * 2.5,
        cz: fz,
        rx: 10 + (i % 3) * 4,
        rz: 14 + (i % 4) * 3,
        ampY: 1.8,
        speed: 0.42 + (i % 5) * 0.06,
        phase: i * 0.85,
        scale: 0.9 + (i % 3) * 0.2,
      };
    }),
    // Yellow Springs Soul-Wisps / Cranes along 240m Underworld river
    ...Array.from({ length: 14 }, (_, i) => {
      const fz = -40 - i * 15;
      return {
        cx: pathCenterXAtZ(fz) + 21,
        cy: underworldBaseY + 3.2 + (i % 3) * 1.4,
        cz: fz,
        rx: 6,
        rz: 26,
        ampY: 1.1,
        speed: 0.35 + (i % 4) * 0.08,
        phase: i * 1.1,
        scale: 0.78,
      };
    }),
    // Outer Space Astral Star-Mantas circling Dead Demon Gods across z = -305..-535
    ...Array.from({ length: 18 }, (_, i) => {
      const fz = -308 - i * 12.5;
      return {
        cx: pathCenterXAtZ(fz) + (i % 2 === 0 ? -14 : 14),
        cy: groundHeightAt(pathCenterXAtZ(fz), fz) + 8 + (i % 4) * 3.5,
        cz: fz,
        rx: 14 + (i % 3) * 4,
        rz: 12 + (i % 3) * 4,
        ampY: 2.4,
        speed: 0.36 + (i % 4) * 0.07,
        phase: i * 0.95,
        scale: 1.35 + (i % 3) * 0.3,
      };
    }),
  ];
  const flockInst = new THREE.InstancedMesh(craneGeo, craneMat, flockMembers.length);
  flockInst.userData.noCollide = true;
  const fDummy = new THREE.Object3D();
  const fCol = new THREE.Color();
  for (let i = 0; i < flockMembers.length; i++) {
    if (i < 22) fCol.setHex(0xc8fff0);
    else if (i < 36) fCol.setHex(0x69f7d6);
    else fCol.setHex(0xffe69c);
    flockInst.setColorAt(i, fCol);
  }
  if (flockInst.instanceColor) flockInst.instanceColor.needsUpdate = true;
  flockInst.computeBoundingSphere();
  group.add(flockInst);

  // =========================================================================
  // 6. REALM 4: DIVINE COURT GENERALS, JADE PALACE OFFICIALS & BAGUA ARRAYS (z = -560..-860)
  // =========================================================================
  function createHeavenlyGeneral(scale = 1.65): THREE.Group {
    const rig = createRig('general', heavenlyArmorMat, modaoCrimsonMat, shendaoGoldMat, scale, 'none');
    const plinth = new THREE.Mesh(cylGeo, heavenlyArmorMat);
    plinth.scale.set(1.25, 0.72, 1.25);
    plinth.position.y = -0.32;
    rig.group.add(plinth);

    const halo = new THREE.Mesh(torusGeo, shendaoHaloMat);
    halo.scale.setScalar(0.85);
    halo.position.set(0, 1.72, -0.25);
    rig.group.add(halo);

    const halberd = new THREE.Mesh(cylGeo, shendaoGoldMat);
    halberd.scale.set(0.08, 2.35, 0.08);
    halberd.position.set(0.12, 0.1, 0.15);
    rig.rightArm.add(halberd);
    const tip = new THREE.Mesh(octGeo, brokenBladeJadeMat);
    tip.scale.set(0.24, 0.62, 0.1);
    tip.position.set(0.12, 1.38, 0.15);
    rig.rightArm.add(tip);
    return rig.group;
  }

  // Four Heavenly Generals guarding Nantianmen (Southern Heavenly Gate at z = -612)
  for (const gz of [-605, -619]) {
    for (const side of [-7.3, 7.3]) {
      const gx = pathCenterXAtZ(gz) + side;
      const gy = groundHeightAt(gx, gz);
      const gen = createHeavenlyGeneral(1.65);
      gen.position.set(gx, gy, gz);
      gen.lookAt(pathCenterXAtZ(gz), gy + 1.8, gz + 4.5);
      group.add(gen);
    }
  }

  // Celestial Heralds & Jade Palace Officials lining the Heavenly Avenue & Jade Palace Approach
  for (let gIdx = 0; gIdx < 8; gIdx++) {
    const gz = -636 - gIdx * 28;
    const gx = pathCenterXAtZ(gz) + (gIdx % 2 === 0 ? -6.4 : 6.4);
    const gy = groundHeightAt(gx, gz);
    const heraldRig = createRig('herald', shendaoGoldMat, xianRobeMat, shendaoGoldMat, 1.42, 'none');
    const plinth = new THREE.Mesh(cylGeo, heavenlyArmorMat);
    plinth.scale.set(1.2, 0.72, 1.2);
    plinth.position.y = -0.32;
    heraldRig.group.add(plinth);
    heraldRig.group.position.set(gx, gy, gz);
    heraldRig.group.lookAt(pathCenterXAtZ(gz), gy + 1.4, gz);
    const spear = createSpiritSword(0xffe699);
    spear.scale.setScalar(1.2);
    spear.position.set(0.12, -0.3, 0.22);
    heraldRig.rightArm.add(spear);
    group.add(heraldRig.group);
  }

  // Rotating Bagua Dao Formation Arrays hovering above Nantianmen, Jade Pool Court & Jade Palace
  const baguaRingGeo = new THREE.RingGeometry(0.92, 1.0, 8);
  const baguaInnerGeo = new THREE.RingGeometry(0.58, 0.63, 24);
  const baguaCrossGeo = new THREE.PlaneGeometry(1.9, 0.05);
  disposables.push(baguaRingGeo, baguaInnerGeo, baguaCrossGeo);

  function addBaguaFormation(x: number, y: number, z: number, radius: number, speed: number) {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.rotation.x = -Math.PI / 2;
    root.scale.setScalar(radius);

    const outer = new THREE.Group();
    outer.add(new THREE.Mesh(baguaRingGeo, baguaArrayMat));
    for (let k = 0; k < 4; k++) {
      const bar = new THREE.Mesh(baguaCrossGeo, baguaArrayMat);
      bar.rotation.z = (k * Math.PI) / 4;
      outer.add(bar);
    }
    root.add(outer);

    const inner = new THREE.Group();
    inner.add(new THREE.Mesh(baguaInnerGeo, baguaArrayMat));
    root.add(inner);

    group.add(root);
    baguaArrays.push({ outer, inner, speed });
  }

  addBaguaFormation(pathCenterXAtZ(-612), groundHeightAt(pathCenterXAtZ(-612), -612) + 15.2, -612, 6.5, 0.35);
  addBaguaFormation(pathCenterXAtZ(-702), groundHeightAt(pathCenterXAtZ(-702), -702) + 18.0, -702, 6.8, -0.42);
  addBaguaFormation(0, groundHeightAt(0, -840) + 25.5, -840, 12.5, 0.28);

  function update(
    elapsed: number,
    brightnessScale: number,
    playerX = 0,
    playerZ = 9999,
    pulseWaveTimer = 0
  ) {
    shendaoHaloMat.opacity = 0.65 * brightnessScale;
    baguaArrayMat.opacity = 0.48 * brightnessScale;
    yellowSpringsMat.uniforms.uTime.value = elapsed;
    yellowSpringsMat.uniforms.uBrightnessScale.value = brightnessScale;
    abyssLavaMat.uniforms.uTime.value = elapsed;
    abyssLavaMat.uniforms.uBrightnessScale.value = brightnessScale;

    for (let i = 0; i < baguaArrays.length; i++) {
      const b = baguaArrays[i];
      b.outer.rotation.z = elapsed * b.speed;
      b.inner.rotation.z = -elapsed * b.speed * 1.45;
    }

    const pulseActive = pulseWaveTimer > 0.25;

    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      const wave = Math.sin(elapsed * w.speed + w.phase);
      const offset = wave * w.range;
      const wx = w.originX + w.axisX * offset;
      const wz = w.originZ + w.axisZ * offset;
      const wy = groundHeightAt(wx, wz);
      const distP = Math.hypot(playerX - wx, playerZ - wz);
      const greeting = distP < 7.5 || (pulseActive && distP < 18);

      const strideSin = Math.sin(elapsed * w.speed * 4.2 + w.phase);
      if (w.rig.leftLeg && w.rig.rightLeg) {
        w.rig.leftLeg.rotation.x = greeting ? 0 : strideSin * 0.45;
        w.rig.rightLeg.rotation.x = greeting ? 0 : -strideSin * 0.45;
      }

      if (greeting) {
        w.rig.group.position.set(wx, wy, wz);
        w.rig.group.rotation.y = Math.atan2(playerX - wx, playerZ - wz);
        w.rig.upperBody.rotation.x = 0.22 + Math.sin(elapsed * 4.0) * 0.04;
        w.rig.leftArm.rotation.x = -0.75;
        w.rig.rightArm.rotation.x = -0.75;
      } else {
        const bob = Math.abs(strideSin) * 0.06;
        w.rig.group.position.set(wx, wy + bob, wz);
        const dirSign = Math.cos(elapsed * w.speed + w.phase) >= 0 ? 1 : -1;
        w.rig.group.rotation.y = Math.atan2(w.axisX * dirSign, w.axisZ * dirSign);
        w.rig.upperBody.rotation.x = 0.04;
        w.rig.leftArm.rotation.x = -strideSin * 0.34;
        w.rig.rightArm.rotation.x = strideSin * 0.28;
      }
    }

    for (let i = 0; i < reactiveNpcs.length; i++) {
      const r = reactiveNpcs[i];
      const distP = Math.hypot(playerX - r.worldX, playerZ - r.worldZ);
      const greeting = distP < 8.5 || (pulseActive && distP < 20);
      if (greeting) {
        r.rig.group.rotation.y = Math.atan2(playerX - r.worldX, playerZ - r.worldZ);
        r.rig.upperBody.rotation.x = 0.2 + Math.sin(elapsed * 3.0) * 0.03;
      } else {
        r.rig.group.rotation.y = r.baseYaw;
        r.rig.upperBody.rotation.x = Math.sin(elapsed * 1.4 + i) * 0.02;
      }
    }

    for (let i = 0; i < preachers.length; i++) {
      const p = preachers[i];
      p.wheel.rotation.z = elapsed * 0.75;
      p.preacherRig.group.position.y = p.baseY + Math.sin(elapsed * 2.0 + i) * 0.04;
      const distP = Math.hypot(playerX - p.worldX, playerZ - p.worldZ);
      p.preacherRig.rightArm.rotation.x = -0.85 + Math.sin(elapsed * 1.8 + i) * 0.18;
      p.preacherRig.leftArm.rotation.x = distP < 12 || (pulseActive && distP < 24) ? -1.1 : -0.3 + Math.cos(elapsed * 1.6 + i) * 0.12;
      for (let s = 0; s < p.scrolls.length; s++) {
        const a = elapsed * 0.9 + (s / p.scrolls.length) * Math.PI * 2;
        p.scrolls[s].position.set(Math.cos(a) * 1.75, 1.95 + Math.sin(elapsed * 2.4 + s) * 0.16, Math.sin(a) * 1.75);
        p.scrolls[s].rotation.y = -a;
      }
    }

    for (let i = 0; i < sectDisciples.length; i++) {
      const d = sectDisciples[i];
      const form = Math.sin(elapsed * 2.1 + d.phase);
      const distP = Math.hypot(playerX - d.worldX, playerZ - d.worldZ);
      d.rig.group.position.y = d.baseY + Math.max(0, form) * 0.25;
      if (pulseActive && distP < 18) {
        // Coordinated sword salute bow when pilgrim chimes Spirit Pulse!
        d.rig.group.rotation.y = Math.atan2(playerX - d.worldX, playerZ - d.worldZ);
        d.rig.upperBody.rotation.x = 0.24;
        d.rig.rightArm.rotation.x = -1.2;
      } else {
        d.rig.group.rotation.y = Math.sin(elapsed * 1.1 + d.phase * 0.2) * 0.65;
        d.rig.upperBody.rotation.x = 0.04;
        d.rig.rightArm.rotation.x = -0.5 + form * 0.72;
        d.rig.leftArm.rotation.x = -0.25 - form * 0.48;
      }
      d.sword.rotation.z = Math.sin(elapsed * 3.4 + d.phase) * 0.45;
    }

    for (let i = 0; i < duels.length; i++) {
      const d = duels[i];
      const orbitA = elapsed * d.speed + d.phase;
      const ax = d.centerX + Math.cos(orbitA) * d.radius;
      const az = d.centerZ + Math.sin(orbitA) * d.radius;
      const bx = d.centerX - Math.cos(orbitA) * d.radius;
      const bz = d.centerZ - Math.sin(orbitA) * d.radius;

      const ay = (d.centerY > groundHeightAt(ax, az) + 1 ? d.centerY : groundHeightAt(ax, az)) + Math.abs(Math.sin(elapsed * 3.2 + d.phase)) * 0.5;
      const by = (d.centerY > groundHeightAt(bx, bz) + 1 ? d.centerY : groundHeightAt(bx, bz)) + Math.abs(Math.cos(elapsed * 3.0 + d.phase)) * 0.5;

      d.fighterA.position.set(ax, ay, az);
      d.fighterB.position.set(bx, by, bz);
      d.fighterA.lookAt(bx, ay + 1.0, bz);
      d.fighterB.lookAt(ax, by + 1.0, az);

      const ping = 0.5 + 0.5 * Math.sin(elapsed * 4.5 + d.phase);
      d.bolt.position.set(
        ax + (bx - ax) * ping,
        ay + 1.2 + (by - ay) * ping + Math.sin(ping * Math.PI) * 0.7,
        az + (bz - az) * ping
      );
      d.bolt.rotation.y = elapsed * 6.0;
      const boltMat = d.bolt.material as THREE.MeshBasicMaterial;
      boltMat.color.setHex(Math.cos(elapsed * 4.5 + d.phase) >= 0 ? d.colorA : d.colorB);
    }

    for (let i = 0; i < ferryBoats.length; i++) {
      const fb = ferryBoats[i];
      const span = fb.zStart - fb.zEnd;
      const t = ((elapsed * fb.speed + fb.phase) % span) / span;
      fb.group.position.z = fb.zStart - t * span;
      fb.group.position.y = underworldBaseY + 0.22 + Math.sin(elapsed * 2.0 + i) * 0.1;
    }

    for (let i = 0; i < spaceTitans.length; i++) {
      const st = spaceTitans[i];
      st.mesh.position.y = st.baseY + Math.sin(elapsed * st.speed + st.phase) * st.bobAmp;
      st.mesh.rotation.y = st.baseRotY + Math.sin(elapsed * st.speed * 0.4 + st.phase) * 0.08;
      st.mesh.rotation.z = st.baseRotZ + Math.cos(elapsed * st.speed * 0.3 + st.phase) * 0.04;
    }

    // Animate Slopwater-style flocking Spirit Cranes & Astral Mantas
    for (let i = 0; i < flockMembers.length; i++) {
      const fm = flockMembers[i];
      const a = elapsed * fm.speed + fm.phase;
      const px = fm.cx + Math.cos(a) * fm.rx;
      const pz = fm.cz + Math.sin(a) * fm.rz;
      const py = fm.cy + Math.sin(a * 2.0) * fm.ampY;
      const vx = -Math.sin(a) * fm.rx;
      const vz = Math.cos(a) * fm.rz;
      fDummy.position.set(px, py, pz);
      fDummy.rotation.set(Math.sin(elapsed * 3.5 + fm.phase) * 0.12, Math.atan2(vx, vz), Math.sin(a) * 0.24);
      fDummy.scale.setScalar(fm.scale);
      fDummy.updateMatrix();
      flockInst.setMatrixAt(i, fDummy.matrix);
    }
    flockInst.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
