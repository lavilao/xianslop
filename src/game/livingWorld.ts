import * as THREE from 'three';
import {
  OrganicMeshBuilder,
  applyRimLitOrganicShader,
  applyStratifiedRockShader,
  createFlowingRiverMaterial,
} from './organicGeo';
import { groundHeightAt, pathCenterXAtZ } from './worldData';

export interface LivingWorldRig {
  group: THREE.Group;
  update: (elapsed: number, brightnessScale: number) => void;
  dispose: () => void;
}

interface WalkerEntry {
  mesh: THREE.Group;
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
  const preachers: { wheel: THREE.Group; scrolls: THREE.Mesh[]; preacher: THREE.Group; baseY: number }[] = [];
  const sectDisciples: { group: THREE.Group; sword: THREE.Group; baseY: number; phase: number }[] = [];
  const spaceTitans: FloatingTitanEntry[] = [];
  const ferryBoats: { group: THREE.Group; zStart: number; zEnd: number; speed: number; phase: number }[] = [];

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
  const octGeo = new THREE.OctahedronGeometry(0.45, 1);

  disposables.push(robeLatheGeo, sleevesGeo, hatLatheGeo, sphereGeo, cylGeo, torusGeo, octGeo);

  // Calibrated matte & rim-lit organic materials (zero plastic shine)
  const mortalTunicMat = new THREE.MeshStandardMaterial({ color: 0x6f5b46, roughness: 0.92, metalness: 0, envMapIntensity: 0.14 });
  const mortalApronMat = new THREE.MeshStandardMaterial({ color: 0xc9b999, roughness: 0.9, metalness: 0, envMapIntensity: 0.14 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9b391, roughness: 0.85, metalness: 0, envMapIntensity: 0.14 });
  const strawMat = new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 0.94, metalness: 0, envMapIntensity: 0.12, side: THREE.DoubleSide });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c28, roughness: 0.92, metalness: 0, envMapIntensity: 0.14 });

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
    roughness: 0.86,
    metalness: 0.06,
    envMapIntensity: 0.2,
    // Faint self-light so the colossal corpses stay readable against the void
    emissive: new THREE.Color(0x241634),
    emissiveIntensity: 0.55,
  });
  applyStratifiedRockShader(demonOrganicMat, 0.55, 0x29132b, 0.18);
  applyRimLitOrganicShader(demonOrganicMat, 0x9aa8ff, 0.62);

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
    demonCoreMat,
    divineSpearMat,
    yellowSpringsMat,
    abyssLavaMat,
    naiheStoneMat,
    spiderLilyMat
  );

  // Helper: Organic Draped Xianxia Figure (smooth Lathe robe + wide sleeves + sash + hat/crown)
  function createFigure(
    robeMat: THREE.Material,
    trimMat: THREE.Material,
    hasHat: boolean,
    hatMat: THREE.Material,
    scale = 1
  ): THREE.Group {
    const g = new THREE.Group();
    g.scale.setScalar(scale);

    const robe = new THREE.Mesh(robeLatheGeo, robeMat);
    robe.castShadow = true;
    g.add(robe);

    const sleeves = new THREE.Mesh(sleevesGeo, trimMat);
    sleeves.castShadow = true;
    g.add(sleeves);

    const sash = new THREE.Mesh(cylGeo, trimMat);
    sash.scale.set(0.52, 0.18, 0.52);
    sash.position.y = 1.02;
    g.add(sash);

    const head = new THREE.Mesh(sphereGeo, skinMat);
    head.scale.set(0.34, 0.36, 0.34);
    head.position.y = 1.62;
    g.add(head);

    if (hasHat) {
      const hat = new THREE.Mesh(hatLatheGeo, hatMat);
      hat.position.y = 1.72;
      g.add(hat);
    } else {
      const topknot = new THREE.Mesh(sphereGeo, hornMat);
      topknot.scale.set(0.18, 0.22, 0.18);
      topknot.position.y = 1.84;
      g.add(topknot);
    }

    return g;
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
    const fig = createFigure(mortalTunicMat, mortalApronMat, true, strawMat, 1.0);
    if (v.hasPole) {
      const pole = new THREE.Mesh(cylGeo, woodMat);
      pole.rotation.z = Math.PI / 2;
      pole.scale.set(0.05, 1.65, 0.05);
      pole.position.y = 1.42;
      fig.add(pole);
      for (const bx of [-0.75, 0.75]) {
        const basket = new THREE.Mesh(cylGeo, strawMat);
        basket.scale.set(0.32, 0.35, 0.32);
        basket.position.set(bx, 1.12, 0);
        fig.add(basket);
      }
    } else {
      const broom = new THREE.Mesh(cylGeo, woodMat);
      broom.scale.set(0.05, 1.35, 0.05);
      broom.position.set(0.35, 0.72, 0.28);
      broom.rotation.x = 0.35;
      fig.add(broom);
    }
    fig.position.set(cx, groundHeightAt(cx, v.z), v.z);
    group.add(fig);
    walkers.push({
      mesh: fig,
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
  for (const tz of [488, 384]) {
    const tx = pathCenterXAtZ(tz) + (tz === 488 ? 16 : -16);
    const ty = groundHeightAt(tx, tz);
    const terraceMesh = new THREE.Mesh(terraceGeo, yaoMat);
    terraceMesh.position.set(tx, ty, tz);
    group.add(terraceMesh);

    const farmer = createFigure(mortalTunicMat, mortalApronMat, true, strawMat, 1.0);
    farmer.position.set(tx + 0.5, ty + 0.9, tz + 1.5);
    group.add(farmer);
    walkers.push({
      mesh: farmer,
      originX: tx + 0.5,
      originZ: tz + 1.5,
      axisX: 0,
      axisZ: 1,
      range: 3.0,
      speed: 0.9,
      phase: tz * 0.1,
    });
  }

  // Shendaoist Preacher Shrines + Kneeling Listeners
  function createShendaoPreacherShrine(x: number, z: number) {
    const y = groundHeightAt(x, z);
    const altar = new THREE.Group();
    altar.position.set(x, y - 0.05, z);

    const daisBuilder = new OrganicMeshBuilder();
    daisBuilder.addSculptedBoulder(new THREE.Vector3(0, 0.35, 0), 2.5, 0.45, 2.5, 0.1, 0x3b4152, 0x6c7285, 2, x, true);
    const daisGeo = daisBuilder.build();
    disposables.push(daisGeo);
    altar.add(new THREE.Mesh(daisGeo, naiheStoneMat));

    const preacher = createFigure(shendaoGoldMat, modaoCrimsonMat, false, shendaoGoldMat, 1.25);
    preacher.position.y = 0.72;
    altar.add(preacher);

    const wheel = new THREE.Group();
    wheel.position.set(0, 2.3, -0.25);
    const ring = new THREE.Mesh(torusGeo, shendaoHaloMat);
    ring.scale.setScalar(1.1);
    wheel.add(ring);
    const innerRing = new THREE.Mesh(torusGeo, shendaoHaloMat);
    innerRing.scale.setScalar(0.65);
    wheel.add(innerRing);
    altar.add(wheel);

    const scrolls: THREE.Mesh[] = [];
    for (let s = 0; s < 4; s++) {
      const sc = new THREE.Mesh(octGeo, shendaoHaloMat);
      sc.scale.set(0.24, 0.55, 0.08);
      const a = (s / 4) * Math.PI * 2;
      sc.position.set(Math.cos(a) * 1.7, 1.9, Math.sin(a) * 1.7);
      altar.add(sc);
      scrolls.push(sc);
    }

    for (let l = 0; l < 4; l++) {
      const la = -Math.PI * 0.42 + l * 0.32;
      const listener = createFigure(mortalTunicMat, mortalApronMat, false, strawMat, 0.88);
      listener.position.set(Math.sin(la) * 3.1, 0.05, Math.cos(la) * 3.1);
      listener.lookAt(0, 0.9, 0);
      listener.scale.y = 0.72;
      altar.add(listener);
    }

    group.add(altar);
    preachers.push({ wheel, scrolls, preacher, baseY: 0.72 });
  }
  createShendaoPreacherShrine(pathCenterXAtZ(524) - 8.8, 524);
  createShendaoPreacherShrine(pathCenterXAtZ(410) + 9.2, 410);
  createShendaoPreacherShrine(pathCenterXAtZ(254) + 8.6, 254);

  // =========================================================================
  // 2. REALM 1: SECT DISCIPLES DRILLING & YAO VS CULTIVATORS SKIRMISHES (z = 280..0)
  // =========================================================================
  for (const formation of [
    { z: 162, ox: -7.2 },
    { z: 82, ox: 7.0 },
  ]) {
    const sectCx = pathCenterXAtZ(formation.z) + formation.ox;
    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const dx = sectCx + (col - 1) * 2.1;
      const dz = formation.z + row * 2.4;
      const dy = groundHeightAt(dx, dz);
      const disciple = createFigure(sectRobeMat, sectTrimMat, false, strawMat, 0.98);
      disciple.position.set(dx, dy, dz);
      const sword = createSpiritSword(0x5cffc8);
      sword.position.set(0.65, 1.5, 0.25);
      disciple.add(sword);
      group.add(disciple);
      sectDisciples.push({ group: disciple, sword, baseY: dy, phase: i * 0.45 + formation.z * 0.05 });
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
    const cult = createFigure(sectRobeMat, sectTrimMat, false, strawMat, 1.08);
    cult.add(createSpiritSword(sk.cA));
    const yao = createYaoWarrior(1.46);
    addDuel(cult, yao, sk.z, sk.ox, 0.0, 2.7, 2.3, sk.cA, sk.cB, sk.ph);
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
    const xian = createFigure(xianRobeMat, sectRobeMat, false, shendaoGoldMat, 1.15);
    const xianSword = createSpiritSword(0x7ef9ff);
    xianSword.position.set(0.6, 1.4, 0.4);
    xian.add(xianSword);

    const modao = createFigure(modaoRobeMat, modaoCrimsonMat, false, hornMat, 1.16);
    const moOrb = new THREE.Mesh(octGeo, modaoCrimsonMat);
    moOrb.position.set(-0.6, 1.5, 0.4);
    modao.add(moOrb);

    addDuel(xian, modao, d.z, d.ox, d.hy, 3.2, 2.8, 0x7ef9ff, 0xe82e6b, d.ph);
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
    const hull = new THREE.Mesh(boatGeo, woodMat);
    fg.add(hull);
    const lantern = new THREE.Mesh(octGeo, shendaoHaloMat);
    lantern.scale.setScalar(0.65);
    lantern.position.set(0, 1.25, 1.75);
    fg.add(lantern);
    const boatman = createFigure(modaoRobeMat, naiheStoneMat, true, strawMat, 0.9);
    boatman.position.set(0, 0.28, -0.9);
    fg.add(boatman);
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

  // ABYSSAL RIFT VISTA (West Chasm): 240m Animated Demon Rift + Sculpted Chained Abyssal Spires
  const abyssBaseY = underworldBaseY - 1.4;
  const abyssRift = new THREE.Mesh(new THREE.PlaneGeometry(22, 240, 1, 1), abyssLavaMat);
  abyssRift.rotation.x = -Math.PI / 2;
  abyssRift.position.set(pathCenterXAtZ(-140) - 22.0, abyssBaseY, -140);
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
    const px = pathCenterXAtZ(pz) - 21.0 - (p % 2) * 3.5;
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
  // 4. REALM 3: OUTER SPACE IMMORTAL REALM — SLOPWATER-GRADE GIANT DEMON GODS
  // =========================================================================
  function createDeadDemonGodTitan(
    x: number,
    y: number,
    z: number,
    scale: number,
    rotX: number,
    rotY: number,
    rotZ: number,
    variant: 'skull_ribs' | 'severed_claw' | 'impaled_sovereign' | 'void_wyrm'
  ) {
    const g = new THREE.Group();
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

  // Titans drift off the island rim so they read as colossal corpses hanging in
  // the void beside the pilgrimage, not as dark walls across the path.
  createDeadDemonGodTitan(pathCenterXAtZ(-314) - 38, groundHeightAt(pathCenterXAtZ(-314), -314) + 1.5, -314, 2.2, 0.22, 0.72, -0.16, 'skull_ribs');
  createDeadDemonGodTitan(pathCenterXAtZ(-358) + 37, groundHeightAt(pathCenterXAtZ(-358), -358) + 0.5, -358, 2.1, -0.32, -0.65, 0.38, 'severed_claw');
  createDeadDemonGodTitan(pathCenterXAtZ(-404) - 42, groundHeightAt(pathCenterXAtZ(-404), -404) + 4.0, -404, 2.45, 0.16, 0.52, 0.2, 'impaled_sovereign');
  createDeadDemonGodTitan(pathCenterXAtZ(-452) + 44, groundHeightAt(pathCenterXAtZ(-452), -452) + 5.0, -452, 2.05, 0.35, -0.85, -0.28, 'void_wyrm');
  createDeadDemonGodTitan(pathCenterXAtZ(-496) - 40, groundHeightAt(pathCenterXAtZ(-496), -496) + 2.5, -496, 2.15, -0.2, 0.62, 0.18, 'skull_ribs');
  createDeadDemonGodTitan(pathCenterXAtZ(-536) + 41, groundHeightAt(pathCenterXAtZ(-536), -536) + 5.5, -536, 2.25, 0.14, -0.58, -0.22, 'impaled_sovereign');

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
  const fDummy = new THREE.Object3D();
  const fCol = new THREE.Color();
  for (let i = 0; i < flockMembers.length; i++) {
    if (i < 22) fCol.setHex(0xc8fff0);
    else if (i < 36) fCol.setHex(0x69f7d6);
    else fCol.setHex(0xffe69c);
    flockInst.setColorAt(i, fCol);
  }
  if (flockInst.instanceColor) flockInst.instanceColor.needsUpdate = true;
  group.add(flockInst);

  // =========================================================================
  // 6. REALM 4: DIVINE APEX SHENDAOIST HERALDS & CELESTIAL GUARDIANS (z = -560..-860)
  // =========================================================================
  for (let gIdx = 0; gIdx < 8; gIdx++) {
    const gz = -605 - gIdx * 28;
    const gx = pathCenterXAtZ(gz) + (gIdx % 2 === 0 ? -5.8 : 5.8);
    const gy = groundHeightAt(gx, gz);
    const herald = createFigure(shendaoGoldMat, xianRobeMat, false, shendaoGoldMat, 1.35);
    herald.position.set(gx, gy, gz);
    herald.lookAt(pathCenterXAtZ(gz), gy + 1.4, gz);
    const spear = createSpiritSword(0xffe699);
    spear.scale.setScalar(1.3);
    spear.position.set(0.65, 1.5, 0.25);
    herald.add(spear);
    group.add(herald);
  }

  function update(elapsed: number, brightnessScale: number) {
    shendaoHaloMat.opacity = 0.65 * brightnessScale;
    yellowSpringsMat.uniforms.uTime.value = elapsed;
    yellowSpringsMat.uniforms.uBrightnessScale.value = brightnessScale;
    abyssLavaMat.uniforms.uTime.value = elapsed;
    abyssLavaMat.uniforms.uBrightnessScale.value = brightnessScale;

    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      const wave = Math.sin(elapsed * w.speed + w.phase);
      const offset = wave * w.range;
      const wx = w.originX + w.axisX * offset;
      const wz = w.originZ + w.axisZ * offset;
      const wy = groundHeightAt(wx, wz);
      const bob = Math.abs(Math.sin(elapsed * w.speed * 4.0 + w.phase)) * 0.08;
      w.mesh.position.set(wx, wy + bob, wz);
      const dirSign = Math.cos(elapsed * w.speed + w.phase) >= 0 ? 1 : -1;
      w.mesh.rotation.y = Math.atan2(w.axisX * dirSign, w.axisZ * dirSign);
    }

    for (let i = 0; i < preachers.length; i++) {
      const p = preachers[i];
      p.wheel.rotation.z = elapsed * 0.75;
      p.preacher.position.y = p.baseY + Math.sin(elapsed * 2.0 + i) * 0.05;
      for (let s = 0; s < p.scrolls.length; s++) {
        const a = elapsed * 0.9 + (s / p.scrolls.length) * Math.PI * 2;
        p.scrolls[s].position.set(Math.cos(a) * 1.75, 1.9 + Math.sin(elapsed * 2.4 + s) * 0.16, Math.sin(a) * 1.75);
        p.scrolls[s].rotation.y = -a;
      }
    }

    for (let i = 0; i < sectDisciples.length; i++) {
      const d = sectDisciples[i];
      const form = Math.sin(elapsed * 2.1 + d.phase);
      d.group.position.y = d.baseY + Math.max(0, form) * 0.35;
      d.group.rotation.y = Math.sin(elapsed * 1.1 + d.phase * 0.2) * 0.75;
      d.sword.rotation.z = Math.sin(elapsed * 3.6 + d.phase) * 0.85;
      d.sword.position.y = 1.55 + Math.cos(elapsed * 3.6 + d.phase) * 0.3;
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
