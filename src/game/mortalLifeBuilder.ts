import * as THREE from 'three';
import { buildArticulatedNpc, createNpcSharedGeos, type ArticulatedNpcRig } from './npcBuilder';
import { OrganicMeshBuilder } from './organicGeo';
import { groundHeightAt, pathCenterXAtZ } from './worldData';
import { buildChineseRoofGeo, buildTraditionalHouseGroup } from './xianxiaModels';

export interface MortalLifeSharedMaterials {
  stoneMat: THREE.Material;
  darkStoneMat: THREE.Material;
  bronzeMat: THREE.Material;
  jadeMat: THREE.Material;
  woodMat: THREE.Material;
  crimsonLacquerMat: THREE.Material;
  warmPaperMat: THREE.Material;
  lanternGlowMat: THREE.Material;
  organicVertexMat: THREE.Material;
  boxGeo: THREE.BufferGeometry;
  cylGeo: THREE.BufferGeometry;
  octGeo: THREE.BufferGeometry;
}

export interface MortalLifeSystem {
  group: THREE.Group;
  update: (elapsed: number, brightnessScale: number, windStrength?: number) => void;
  dispose: () => void;
}

/**
 * Phase 2 completion module:
 * - Lantern-Crossroads Market Town (`mortal-market-town`, z=496, x=cx-30)
 * - Rotating Wooden Waterwheel & Fishing Skiff off `mortal-river-pier` (z=468, x=cx+38)
 * - Moving Trade Caravan Cart linking Market <-> Village <-> River Pier
 * - Carved Recessed Tomb Threshold Alcove at `mortal-sealed-necropolis` (z=336, x=cx-38)
 */
export function buildMortalLifeExtensions(mats: MortalLifeSharedMaterials): MortalLifeSystem {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const linenMat = new THREE.MeshStandardMaterial({
    color: 0xd4c39f,
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.14,
  });
  const indigoMat = new THREE.MeshStandardMaterial({
    color: 0x2f4359,
    roughness: 0.92,
    metalness: 0,
    envMapIntensity: 0.14,
  });
  const robeBrownMat = new THREE.MeshStandardMaterial({
    color: 0x6b4e38,
    roughness: 0.92,
    metalness: 0,
    envMapIntensity: 0.12,
  });
  const emberMat = new THREE.MeshBasicMaterial({
    color: 0xffc66e,
    transparent: true,
    opacity: 0.85,
  });
  disposables.push(linenMat, indigoMat, robeBrownMat, emberMat);

  // =========================================================================
  // 1. LANTERN-CROSSROADS MARKET TOWN (z = 496, x = cx - 30)
  // =========================================================================
  const mZ = 496;
  const mX = pathCenterXAtZ(mZ) - 30;
  const mY = groundHeightAt(mX, mZ);
  const marketGroup = new THREE.Group();
  marketGroup.position.set(mX, mY, mZ);

  // Flagstone market terrace
  const plaza = new THREE.Mesh(mats.cylGeo, mats.stoneMat);
  plaza.scale.set(14.5, 0.45, 13.0);
  plaza.position.y = -0.15;
  plaza.receiveShadow = true;
  marketGroup.add(plaza);

  // Tea House & Smithy Workshop
  const slateRoofGeo = buildChineseRoofGeo(4.1, 3.4, 2.05, 0.24, 0x222a38, 0x4b5c73, 0xcf9b4c);
  const timberRoofGeo = buildChineseRoofGeo(4.0, 3.3, 2.05, 0.22, 0x2b2421, 0x5c4738, 0xb88446);
  const mossRoofGeo = buildChineseRoofGeo(3.9, 3.2, 1.95, 0.2, 0x262926, 0x525c4c, 0xc29248);
  disposables.push(slateRoofGeo, timberRoofGeo, mossRoofGeo);

  const teaHouse = buildTraditionalHouseGroup(
    {
      stoneMat: mats.stoneMat,
      woodMat: mats.woodMat,
      crimsonMat: mats.crimsonLacquerMat,
      warmPaperMat: mats.warmPaperMat,
      roofMat: mats.organicVertexMat,
      lanternMat: mats.lanternGlowMat,
    },
    {
      boxGeo: mats.boxGeo,
      cylGeo: mats.cylGeo,
      roofGeo: slateRoofGeo,
      octGeo: mats.octGeo,
    },
    1.0
  );
  teaHouse.position.set(-5.8, 0, -4.2);
  teaHouse.rotation.y = 0.32;
  marketGroup.add(teaHouse);

  const innHall = buildTraditionalHouseGroup(
    {
      stoneMat: mats.stoneMat,
      woodMat: mats.woodMat,
      crimsonMat: mats.woodMat,
      warmPaperMat: mats.warmPaperMat,
      roofMat: mats.organicVertexMat,
      lanternMat: mats.lanternGlowMat,
    },
    {
      boxGeo: mats.boxGeo,
      cylGeo: mats.cylGeo,
      roofGeo: timberRoofGeo,
      octGeo: mats.octGeo,
    },
    0.94
  );
  innHall.position.set(6.2, 0, -4.8);
  innHall.rotation.y = 0.42;
  marketGroup.add(innHall);

  // Three Market Stalls with linen/indigo awnings & wares
  const lanternSwayList: THREE.Object3D[] = [];
  const stallSpecs = [
    { x: -3.2, z: 3.4, rot: 0.14, mat: indigoMat },
    { x: 2.2, z: 4.1, rot: -0.12, mat: linenMat },
    { x: 7.4, z: 1.8, rot: -1.1, mat: indigoMat },
  ];
  for (let i = 0; i < stallSpecs.length; i++) {
    const sp = stallSpecs[i];
    const stall = new THREE.Group();
    stall.position.set(sp.x, 0, sp.z);
    stall.rotation.y = sp.rot;

    for (const px of [-1.7, 1.7]) {
      for (const pz of [-0.9, 0.9]) {
        const post = new THREE.Mesh(mats.cylGeo, mats.woodMat);
        post.scale.set(0.11, 2.3, 0.11);
        post.position.set(px, 1.15, pz);
        stall.add(post);
      }
    }
    const counter = new THREE.Mesh(mats.boxGeo, mats.woodMat);
    counter.scale.set(3.4, 0.85, 1.3);
    counter.position.set(0, 0.42, 0);
    stall.add(counter);

    const awning = new THREE.Mesh(mats.boxGeo, sp.mat);
    awning.scale.set(3.9, 0.12, 2.35);
    awning.position.set(0, 2.35, 0.05);
    awning.rotation.x = 0.16;
    stall.add(awning);

    // Grain sacks / tea jars / bronze counterweights
    for (let j = -1; j <= 1; j++) {
      const jar = new THREE.Mesh(mats.cylGeo, j === 0 ? mats.bronzeMat : mats.stoneMat);
      jar.scale.set(0.24, 0.46, 0.24);
      jar.position.set(j * 0.95, 1.08, 0.05);
      stall.add(jar);
    }

    const lantern = new THREE.Mesh(mats.octGeo, mats.lanternGlowMat);
    lantern.scale.setScalar(0.32);
    lantern.position.set(1.55, 1.95, 1.0);
    lantern.userData.noCollide = true;
    stall.add(lantern);
    lanternSwayList.push(lantern);

    marketGroup.add(stall);
  }

  // Organic weathered flagstone spur connecting Market Town east to main valley road
  const spurSlabBuilder = new OrganicMeshBuilder();
  spurSlabBuilder.addSculptedBoulder(new THREE.Vector3(0, 0, 0), 1.45, 0.14, 1.05, 0.16, 0x6f6c66, 0xa8a196, 1, 14.3, true);
  const spurSlabGeo = spurSlabBuilder.build();
  disposables.push(spurSlabGeo);
  for (let s = 0; s < 6; s++) {
    const f = s / 5;
    const fx = THREE.MathUtils.lerp(mX + 12, pathCenterXAtZ(496) - 5, f);
    const fz = 496 + Math.sin(f * Math.PI) * 1.4;
    const step = new THREE.Mesh(spurSlabGeo, mats.stoneMat);
    step.position.set(fx - mX, groundHeightAt(fx, fz) - mY + 0.02, fz - mZ);
    step.rotation.y = (s % 2 === 0 ? 1 : -1) * 0.22;
    marketGroup.add(step);
  }

  // Articulated Market Merchants (replaces bare ConeGeometry + SphereGeometry pawns!)
  const wheelGeo = new THREE.TorusGeometry(0.75, 0.09, 6, 14);
  const npcGeos = createNpcSharedGeos();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9b391, roughness: 0.85, metalness: 0, envMapIntensity: 0.14 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x221b20, roughness: 0.78, metalness: 0.04, envMapIntensity: 0.14 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x292020, roughness: 0.85, metalness: 0.04, envMapIntensity: 0.14 });
  disposables.push(wheelGeo, npcGeos, skinMat, hairMat, bootMat);

  const marketNpcRigs: ArticulatedNpcRig[] = [];
  for (const figSpec of [
    { x: -3.2, z: 2.3, mat: indigoMat, yaw: 0.15, role: 'merchant' as const },
    { x: 2.2, z: 2.9, mat: robeBrownMat, yaw: -0.25, role: 'merchant' as const },
    { x: 1.9, z: 5.8, mat: linenMat, yaw: 2.9, role: 'villager' as const },
  ]) {
    const rig = buildArticulatedNpc(
      figSpec.role,
      npcGeos,
      {
        robeMat: figSpec.mat,
        trimMat: figSpec.role === 'merchant' ? mats.crimsonLacquerMat : linenMat,
        underMat: linenMat,
        skinMat,
        hairMat,
        hatMat: mats.warmPaperMat,
        goldMat: mats.bronzeMat,
        bootMat,
        woodMat: mats.woodMat,
      },
      1.02,
      figSpec.role === 'villager' ? 'scroll' : 'none'
    );
    rig.group.position.set(figSpec.x, 0.05, figSpec.z);
    rig.group.rotation.y = figSpec.yaw;
    marketGroup.add(rig.group);
    marketNpcRigs.push(rig);
  }

  // Timber-framed stone stele plinth for the unread bronze tally weight clue
  const clueBase = new THREE.Mesh(mats.cylGeo, mats.stoneMat);
  clueBase.scale.set(0.95, 0.25, 0.95);
  clueBase.position.set(2.0, 0.12, 0);
  marketGroup.add(clueBase);
  const cluePlinth = new THREE.Mesh(mats.boxGeo, mats.stoneMat);
  cluePlinth.scale.set(0.86, 0.85, 0.86);
  cluePlinth.position.set(2.0, 0.62, 0);
  marketGroup.add(cluePlinth);
  const clueCap = new THREE.Mesh(mats.boxGeo, mats.woodMat);
  clueCap.scale.set(1.05, 0.12, 1.05);
  clueCap.position.set(2.0, 1.06, 0);
  marketGroup.add(clueCap);
  const weightToken = new THREE.Mesh(mats.octGeo, mats.bronzeMat);
  weightToken.scale.setScalar(0.32);
  weightToken.position.set(2.0, 1.42, 0);
  marketGroup.add(weightToken);

  group.add(marketGroup);

  // =========================================================================
  // 2. RIVER WATERMILL & FISHING LANDING (z = 468, x = cx + 38)
  // =========================================================================
  const wZ = 468;
  const wX = pathCenterXAtZ(wZ) + 38;
  const wY = groundHeightAt(wX, wZ);
  const millGroup = new THREE.Group();
  millGroup.position.set(wX, wY, wZ);

  const millHut = buildTraditionalHouseGroup(
    {
      stoneMat: mats.stoneMat,
      woodMat: mats.woodMat,
      crimsonMat: mats.woodMat,
      warmPaperMat: mats.warmPaperMat,
      roofMat: mats.organicVertexMat,
      lanternMat: mats.lanternGlowMat,
    },
    {
      boxGeo: mats.boxGeo,
      cylGeo: mats.cylGeo,
      roofGeo: mossRoofGeo,
      octGeo: mats.octGeo,
    },
    0.78
  );
  millHut.position.set(2.6, 0, -1.8);
  millHut.rotation.y = -Math.PI * 0.5;
  millGroup.add(millHut);

  // Rotating wooden waterwheel with spokes & paddles
  const waterWheel = new THREE.Group();
  waterWheel.userData.noCollide = true;
  waterWheel.position.set(-0.6, 1.8, -1.8);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.14, 8, 18), mats.woodMat);
  disposables.push(rim.geometry);
  waterWheel.add(rim);
  for (let p = 0; p < 8; p++) {
    const ang = (p / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(mats.boxGeo, mats.woodMat);
    spoke.scale.set(0.14, 4.1, 0.16);
    spoke.rotation.z = ang;
    waterWheel.add(spoke);

    const paddle = new THREE.Mesh(mats.boxGeo, mats.woodMat);
    paddle.scale.set(0.14, 0.65, 1.05);
    paddle.position.set(Math.cos(ang) * 2.1, Math.sin(ang) * 2.1, 0);
    paddle.rotation.z = ang + Math.PI * 0.5;
    waterWheel.add(paddle);
  }
  millGroup.add(waterWheel);

  // Reed fishing skiff moored near river bank
  const skiffBuilder = new OrganicMeshBuilder();
  skiffBuilder.addTube(
    [
      new THREE.Vector3(-1.9, 0.25, 0),
      new THREE.Vector3(-0.6, 0.0, 0),
      new THREE.Vector3(0.6, 0.0, 0),
      new THREE.Vector3(1.9, 0.28, 0),
    ],
    (t) => 0.62 * Math.sin(t * Math.PI * 0.85 + 0.15),
    (_t, _a, out) => out.setHex(0x63452d),
    7
  );
  const skiffGeo = skiffBuilder.build();
  disposables.push(skiffGeo);
  const skiff = new THREE.Mesh(skiffGeo, mats.organicVertexMat);
  skiff.position.set(-4.8, -0.45, 3.6);
  skiff.rotation.y = 0.45;
  skiff.userData.noCollide = true;
  millGroup.add(skiff);

  group.add(millGroup);

  // =========================================================================
  // 3. MOVING TRADE CARAVAN CART (Market <-> Village <-> River Pier)
  // =========================================================================
  const cartCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(mX + 3.5, 0, mZ + 4.5),
      new THREE.Vector3(pathCenterXAtZ(504) - 4.0, 0, 504),
      new THREE.Vector3(pathCenterXAtZ(496) + 2.5, 0, 496),
      new THREE.Vector3(pathCenterXAtZ(476) + 8.0, 0, 476),
      new THREE.Vector3(pathCenterXAtZ(468) + 20.0, 0, 468),
      new THREE.Vector3(pathCenterXAtZ(486) + 4.0, 0, 486),
      new THREE.Vector3(pathCenterXAtZ(502) - 8.5, 0, 502),
    ],
    true,
    'catmullrom',
    0.5
  );
  const cartGroup = new THREE.Group();
  cartGroup.userData.noCollide = true;
  const cartBed = new THREE.Mesh(mats.boxGeo, mats.woodMat);
  cartBed.scale.set(1.6, 0.35, 2.7);
  cartBed.position.y = 0.95;
  cartGroup.add(cartBed);
  const cartCargo = new THREE.Mesh(mats.boxGeo, linenMat);
  cartCargo.scale.set(1.35, 0.95, 1.9);
  cartCargo.position.set(0, 1.55, -0.2);
  cartGroup.add(cartCargo);
  const cartWheels: THREE.Mesh[] = [];
  for (const wx of [-0.95, 0.95]) {
    const wh = new THREE.Mesh(wheelGeo, mats.woodMat);
    wh.position.set(wx, 0.75, 0);
    wh.rotation.y = Math.PI * 0.5;
    cartGroup.add(wh);
    cartWheels.push(wh);
  }
  const cartLantern = new THREE.Mesh(mats.octGeo, mats.lanternGlowMat);
  cartLantern.scale.setScalar(0.28);
  cartLantern.position.set(0, 2.25, 1.15);
  cartGroup.add(cartLantern);

  const driverRig = buildArticulatedNpc(
    'villager',
    npcGeos,
    {
      robeMat: robeBrownMat,
      trimMat: linenMat,
      underMat: linenMat,
      skinMat,
      hairMat,
      hatMat: mats.warmPaperMat,
      goldMat: mats.bronzeMat,
      bootMat,
      woodMat: mats.woodMat,
    },
    1.0,
    'none'
  );
  driverRig.group.position.set(1.12, 0, 1.85);
  cartGroup.add(driverRig.group);
  group.add(cartGroup);

  // =========================================================================
  // 4. RECESSED TOMB THRESHOLD ALCOVE AT SEALED NECROPOLIS (z=336, x=cx-38)
  // =========================================================================
  const tZ = 335;
  const tX = pathCenterXAtZ(336) - 44;
  const tY = groundHeightAt(tX, tZ);
  const alcove = new THREE.Group();
  alcove.position.set(tX, tY, tZ);
  for (const sz of [-3.4, 3.4]) {
    const jamb = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    jamb.scale.set(2.2, 5.2, 1.1);
    jamb.position.set(0.8, 2.4, sz);
    alcove.add(jamb);

    const brazierBowl = new THREE.Mesh(mats.cylGeo, mats.bronzeMat);
    brazierBowl.scale.set(0.7, 0.55, 0.7);
    brazierBowl.position.set(2.4, 1.1, sz * 0.75);
    alcove.add(brazierBowl);

    const flame = new THREE.Mesh(mats.octGeo, emberMat);
    flame.scale.set(0.28, 0.52, 0.28);
    flame.position.set(2.4, 1.75, sz * 0.75);
    alcove.add(flame);
    lanternSwayList.push(flame);
  }
  const lintel = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
  lintel.scale.set(2.6, 1.25, 8.6);
  lintel.position.set(0.8, 5.4, 0);
  alcove.add(lintel);
  group.add(alcove);

  // Pre-allocated scratch vectors (zero per-frame alloc)
  const _pt = new THREE.Vector3();
  const _look = new THREE.Vector3();

  function update(elapsed: number, brightnessScale: number, windStrength = 0.35) {
    waterWheel.rotation.z = -elapsed * 0.85;
    skiff.position.y = -0.45 + Math.sin(elapsed * 1.4) * 0.08;
    skiff.rotation.z = Math.sin(elapsed * 0.9) * 0.04;

    const ct = (elapsed * 0.022) % 1;
    cartCurve.getPointAt(ct, _pt);
    cartCurve.getPointAt((ct + 0.01) % 1, _look);
    const cy = groundHeightAt(_pt.x, _pt.z);
    cartGroup.position.set(_pt.x, cy, _pt.z);
    cartGroup.lookAt(_look.x, cy, _look.z);
    for (let i = 0; i < cartWheels.length; i++) {
      cartWheels[i].rotation.x = elapsed * 2.8;
    }
    const dStride = Math.sin(elapsed * 4.5);
    if (driverRig.leftLeg && driverRig.rightLeg) {
      driverRig.leftLeg.rotation.x = dStride * 0.4;
      driverRig.rightLeg.rotation.x = -dStride * 0.4;
    }
    driverRig.leftArm.rotation.x = -dStride * 0.28;
    driverRig.rightArm.rotation.x = -0.5;
    for (let i = 0; i < marketNpcRigs.length; i++) {
      marketNpcRigs[i].upperBody.rotation.x = Math.sin(elapsed * 1.6 + i * 1.7) * 0.03;
      marketNpcRigs[i].rightArm.rotation.x = -0.3 + Math.sin(elapsed * 1.9 + i) * 0.16;
    }

    for (let i = 0; i < lanternSwayList.length; i++) {
      lanternSwayList[i].rotation.z = Math.sin(elapsed * 2.4 + i) * 0.14 * (0.4 + windStrength);
    }
    emberMat.opacity = (0.72 + Math.sin(elapsed * 5.2) * 0.16) * brightnessScale;
  }

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
