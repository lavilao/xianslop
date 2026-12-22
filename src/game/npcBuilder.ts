import * as THREE from 'three';
import { OrganicMeshBuilder } from './organicGeo';

export type NpcRole =
  | 'villager'
  | 'farmer'
  | 'merchant'
  | 'preacher'
  | 'listener'
  | 'disciple'
  | 'xian'
  | 'modao'
  | 'boatman'
  | 'general'
  | 'herald';

export interface NpcMaterials {
  robeMat: THREE.Material;
  trimMat: THREE.Material;
  underMat: THREE.Material;
  skinMat: THREE.Material;
  hairMat: THREE.Material;
  hatMat?: THREE.Material;
  goldMat: THREE.Material;
  bootMat: THREE.Material;
  woodMat: THREE.Material;
  accentMat?: THREE.Material;
}

export interface ArticulatedNpcRig {
  group: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  upperBody: THREE.Group;
  haloMesh?: THREE.Mesh;
  leftLeg?: THREE.Group;
  rightLeg?: THREE.Group;
  baseGreetTimer: number;
  role: NpcRole;
}

export interface NpcSharedGeos {
  skirtGeo: THREE.BufferGeometry;
  underSkirtGeo: THREE.BufferGeometry;
  torsoGeo: THREE.BufferGeometry;
  sashGeo: THREE.BufferGeometry;
  sleeveGeo: THREE.BufferGeometry;
  handGeo: THREE.BufferGeometry;
  legGeo: THREE.BufferGeometry;
  bootGeo: THREE.BufferGeometry;
  neckGeo: THREE.BufferGeometry;
  headGeo: THREE.BufferGeometry;
  hairCapGeo: THREE.BufferGeometry;
  bunGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
  douliHatGeo: THREE.BufferGeometry;
  rimTorusGeo: THREE.BufferGeometry;
  mantleGeo: THREE.BufferGeometry;
  basketGeo: THREE.BufferGeometry;
  basketRimGeo: THREE.BufferGeometry;
  poleGeo: THREE.BufferGeometry;
  tasselGeo: THREE.BufferGeometry;
  scrollGeo: THREE.BufferGeometry;
  kneelGeo: THREE.BufferGeometry;
  pauldronGeo: THREE.BufferGeometry;
  helmGeo: THREE.BufferGeometry;
  dispose: () => void;
}

export function createNpcSharedGeos(): NpcSharedGeos {
  // Sculpted pleated flared outer skirt (replaces stiff bowling-pin lathe)
  const skirtPts = [
    new THREE.Vector2(0.0, 0.06),
    new THREE.Vector2(0.42, 0.07),
    new THREE.Vector2(0.39, 0.34),
    new THREE.Vector2(0.31, 0.66),
    new THREE.Vector2(0.24, 0.96),
    new THREE.Vector2(0.0, 0.97),
  ];
  const skirtGeo = new THREE.LatheGeometry(skirtPts, 16);
  const sPos = skirtGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const px = sPos.getX(i);
    const py = sPos.getY(i);
    const pz = sPos.getZ(i);
    if (py < 0.85 && py > 0.06) {
      const ang = Math.atan2(pz, px);
      const pleat = 1.0 + Math.sin(ang * 8) * 0.06 * (1.0 - py / 0.85);
      sPos.setXYZ(i, px * pleat, py, pz * pleat);
    }
  }
  skirtGeo.computeVertexNormals();

  const underSkirtGeo = new THREE.CylinderGeometry(0.21, 0.34, 0.84, 12);

  // Tapered upper torso coat with sculpted shoulder width
  const torsoPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.02),
    new THREE.Vector2(0.25, 0.22),
    new THREE.Vector2(0.3, 0.44),
    new THREE.Vector2(0.18, 0.56),
    new THREE.Vector2(0.0, 0.58),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 14);

  const sashGeo = new THREE.CylinderGeometry(0.245, 0.26, 0.16, 14);

  // Wide flared curved hanfu sleeve oriented down from shoulder pivot
  const sb = new OrganicMeshBuilder();
  sb.addTube(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.05, -0.22, 0.02),
      new THREE.Vector3(0.08, -0.44, 0.08),
    ],
    (t) => 0.085 + t * 0.065,
    (_t, _a, out) => out.setHex(0xffffff),
    7
  );
  const sleeveGeo = sb.build();

  const handGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const legGeo = new THREE.CylinderGeometry(0.075, 0.065, 0.46, 8);
  const bootGeo = new THREE.BoxGeometry(0.13, 0.12, 0.24);
  const neckGeo = new THREE.CylinderGeometry(0.068, 0.088, 0.12, 8);
  const headGeo = new THREE.SphereGeometry(0.145, 12, 10);
  const hairCapGeo = new THREE.SphereGeometry(0.152, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const bunGeo = new THREE.SphereGeometry(0.068, 8, 8);
  const crownGeo = new THREE.CylinderGeometry(0.095, 0.072, 0.15, 8);

  const hatPts = [
    new THREE.Vector2(0.0, 0.24),
    new THREE.Vector2(0.16, 0.18),
    new THREE.Vector2(0.39, 0.06),
    new THREE.Vector2(0.52, 0.0),
    new THREE.Vector2(0.0, 0.15),
  ];
  const douliHatGeo = new THREE.LatheGeometry(hatPts, 18);
  const rimTorusGeo = new THREE.TorusGeometry(0.51, 0.014, 5, 24);
  rimTorusGeo.rotateX(Math.PI * 0.5);

  // Scalloped Yun-jian cloud-shoulder collar mantle
  const mb = new OrganicMeshBuilder();
  for (let i = 0; i < 4; i++) {
    const ba = (i * Math.PI) / 2;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 4; s++) {
      const u = s / 4;
      const a = ba + (u - 0.5) * 1.1;
      const r = 0.2 + Math.sin(u * Math.PI) * 0.18;
      pts.push(new THREE.Vector3(Math.sin(a) * r, 0.06 - Math.sin(u * Math.PI) * 0.1, Math.cos(a) * r));
    }
    mb.addCurvedRibOrBlade(pts, () => 0.085, () => 0.02, new THREE.Vector3(0, 1, 0), (_t, out) => out.setHex(0xffffff));
  }
  const mantleGeo = mb.build();

  // Woven carrying baskets (tapered concave bowl + rim torus)
  const basketPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.01),
    new THREE.Vector2(0.31, 0.22),
    new THREE.Vector2(0.28, 0.34),
    new THREE.Vector2(0.24, 0.33),
    new THREE.Vector2(0.18, 0.04),
    new THREE.Vector2(0.0, 0.04),
  ];
  const basketGeo = new THREE.LatheGeometry(basketPts, 14);
  const basketRimGeo = new THREE.TorusGeometry(0.295, 0.022, 5, 16);
  basketRimGeo.rotateX(Math.PI * 0.5);

  const poleGeo = new THREE.CylinderGeometry(0.028, 0.028, 1.75, 6);
  const tasselGeo = new THREE.ConeGeometry(0.032, 0.18, 6);
  const scrollGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.42, 8);

  // Kneeling meditation robe silhouette (tapered seated cushion fold instead of squashed standing peg!)
  const kneelPts = [
    new THREE.Vector2(0.0, 0.02),
    new THREE.Vector2(0.46, 0.04),
    new THREE.Vector2(0.44, 0.22),
    new THREE.Vector2(0.32, 0.48),
    new THREE.Vector2(0.26, 0.72),
    new THREE.Vector2(0.18, 0.9),
    new THREE.Vector2(0.0, 0.92),
  ];
  const kneelGeo = new THREE.LatheGeometry(kneelPts, 14);

  const pauldronGeo = new THREE.SphereGeometry(0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65);
  const helmGeo = new THREE.CylinderGeometry(0.12, 0.18, 0.22, 10);

  return {
    skirtGeo,
    underSkirtGeo,
    torsoGeo,
    sashGeo,
    sleeveGeo,
    handGeo,
    legGeo,
    bootGeo,
    neckGeo,
    headGeo,
    hairCapGeo,
    bunGeo,
    crownGeo,
    douliHatGeo,
    rimTorusGeo,
    mantleGeo,
    basketGeo,
    basketRimGeo,
    poleGeo,
    tasselGeo,
    scrollGeo,
    kneelGeo,
    pauldronGeo,
    helmGeo,
    dispose: () => {
      [
        skirtGeo,
        underSkirtGeo,
        torsoGeo,
        sashGeo,
        sleeveGeo,
        handGeo,
        legGeo,
        bootGeo,
        neckGeo,
        headGeo,
        hairCapGeo,
        bunGeo,
        crownGeo,
        douliHatGeo,
        rimTorusGeo,
        mantleGeo,
        basketGeo,
        basketRimGeo,
        poleGeo,
        tasselGeo,
        scrollGeo,
        kneelGeo,
        pauldronGeo,
        helmGeo,
      ].forEach((g) => g.dispose());
    },
  };
}

/**
 * Builds an articulated, multi-part Xianxia NPC rig tailored to its narrative role.
 * Replaces stiff cones, bowling-pin bodies, and chess-pawn merchants across all realms.
 */
export function buildArticulatedNpc(
  role: NpcRole,
  geos: NpcSharedGeos,
  mats: NpcMaterials,
  scale = 1.0,
  propType?: 'baskets' | 'broom' | 'scroll' | 'none'
): ArticulatedNpcRig {
  const group = new THREE.Group();
  // NPCs are animated/ambulatory; they must never become static collision walls.
  group.userData.noCollide = true;
  group.scale.setScalar(scale);

  const upperBody = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const headGroup = new THREE.Group();
  let leftLeg: THREE.Group | undefined;
  let rightLeg: THREE.Group | undefined;

  if (role === 'listener') {
    // Graceful seated/kneeling devotee silhouette
    const robe = new THREE.Mesh(geos.kneelGeo, mats.robeMat);
    robe.castShadow = true;
    upperBody.add(robe);

    const mantle = new THREE.Mesh(geos.mantleGeo, mats.trimMat);
    mantle.position.y = 0.84;
    mantle.scale.setScalar(0.85);
    upperBody.add(mantle);

    leftArm.position.set(-0.22, 0.72, 0.05);
    leftArm.rotation.set(-0.7, 0.0, 0.35);
    const lSl = new THREE.Mesh(geos.sleeveGeo, mats.trimMat);
    lSl.scale.setScalar(0.75);
    leftArm.add(lSl);

    rightArm.position.set(0.22, 0.72, 0.05);
    rightArm.rotation.set(-0.7, 0.0, -0.35);
    const rSl = new THREE.Mesh(geos.sleeveGeo, mats.trimMat);
    rSl.scale.setScalar(0.75);
    rSl.scale.x = -0.75;
    rightArm.add(rSl);

    upperBody.add(leftArm, rightArm);

    headGroup.position.set(0, 0.94, 0.04);
    const head = new THREE.Mesh(geos.headGeo, mats.skinMat);
    head.position.y = 0.14;
    headGroup.add(head);
    const hair = new THREE.Mesh(geos.hairCapGeo, mats.hairMat);
    hair.position.y = 0.15;
    headGroup.add(hair);
    const bun = new THREE.Mesh(geos.bunGeo, mats.hairMat);
    bun.position.set(0, 0.25, -0.06);
    headGroup.add(bun);
    upperBody.add(headGroup);

    group.add(upperBody);
    return {
      group,
      leftArm,
      rightArm,
      headGroup,
      upperBody,
      baseGreetTimer: 0,
      role,
    };
  }

  // --- Standing Articulated Legs & Boots ---
  const makeLeg = (sx: number): THREE.Group => {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.13, 0.48, 0);
    const leg = new THREE.Mesh(geos.legGeo, mats.underMat);
    leg.position.y = -0.2;
    hip.add(leg);
    const boot = new THREE.Mesh(geos.bootGeo, mats.bootMat);
    boot.position.set(0, -0.42, 0.05);
    boot.castShadow = true;
    hip.add(boot);
    return hip;
  };
  leftLeg = makeLeg(-1);
  rightLeg = makeLeg(1);
  group.add(leftLeg, rightLeg);

  // --- Layered Skirt & Upper Body ---
  upperBody.position.set(0, 0.0, 0);
  const underSkirt = new THREE.Mesh(geos.underSkirtGeo, mats.underMat);
  underSkirt.position.y = 0.52;
  upperBody.add(underSkirt);

  const skirt = new THREE.Mesh(geos.skirtGeo, mats.robeMat);
  skirt.castShadow = true;
  upperBody.add(skirt);

  const torso = new THREE.Mesh(geos.torsoGeo, mats.robeMat);
  torso.position.y = 0.9;
  torso.castShadow = true;
  upperBody.add(torso);

  // Braided Waist Sash + Hanging Tassel
  const sash = new THREE.Mesh(geos.sashGeo, role === 'preacher' || role === 'general' || role === 'herald' ? mats.goldMat : mats.trimMat);
  sash.position.y = 0.93;
  upperBody.add(sash);

  const sashTail = new THREE.Mesh(geos.tasselGeo, mats.trimMat);
  sashTail.scale.set(1.2, 2.2, 0.6);
  sashTail.position.set(0.0, 0.72, 0.25);
  sashTail.rotation.x = Math.PI;
  upperBody.add(sashTail);

  // Cloud-shoulder collar mantle (Yun-jian) for cultivators, preachers, generals, merchants
  if (role === 'preacher' || role === 'disciple' || role === 'xian' || role === 'modao' || role === 'general' || role === 'herald' || role === 'merchant') {
    const mantle = new THREE.Mesh(geos.mantleGeo, role === 'preacher' || role === 'general' || role === 'herald' ? mats.goldMat : mats.trimMat);
    mantle.position.y = 1.38;
    upperBody.add(mantle);
  }

  // Armored Pauldrons for Heavenly Generals
  if (role === 'general') {
    for (const sx of [-0.32, 0.32]) {
      const p = new THREE.Mesh(geos.pauldronGeo, mats.goldMat);
      p.position.set(sx, 1.38, 0);
      p.rotation.z = sx > 0 ? -0.35 : 0.35;
      upperBody.add(p);
    }
  }

  // --- Articulated Arms & Flared Sleeves ---
  const buildArm = (sx: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.28, 1.36, 0);
    const sl = new THREE.Mesh(geos.sleeveGeo, role === 'villager' || role === 'farmer' || role === 'boatman' ? mats.robeMat : mats.trimMat);
    if (sx < 0) sl.scale.x = -1;
    sl.castShadow = true;
    pivot.add(sl);
    const hand = new THREE.Mesh(geos.handGeo, mats.skinMat);
    hand.position.set(sx * 0.09, -0.46, 0.09);
    pivot.add(hand);
    return pivot;
  };
  leftArm.copy(buildArm(-1));
  rightArm.copy(buildArm(1));
  upperBody.add(leftArm, rightArm);

  // --- Sculpted Head, Hair & Role Headgear ---
  headGroup.position.set(0, 1.46, 0);
  const neck = new THREE.Mesh(geos.neckGeo, mats.skinMat);
  neck.position.y = 0.04;
  headGroup.add(neck);

  const head = new THREE.Mesh(geos.headGeo, mats.skinMat);
  head.scale.set(0.95, 1.05, 1.0);
  head.position.y = 0.18;
  headGroup.add(head);

  const hair = new THREE.Mesh(geos.hairCapGeo, mats.hairMat);
  hair.position.y = 0.19;
  hair.rotation.x = 0.14;
  headGroup.add(hair);

  if (role === 'villager' || role === 'farmer' || role === 'boatman') {
    const hat = new THREE.Mesh(geos.douliHatGeo, mats.hatMat ?? mats.goldMat);
    hat.position.y = 0.25;
    hat.castShadow = true;
    headGroup.add(hat);
    const rim = new THREE.Mesh(geos.rimTorusGeo, mats.woodMat);
    rim.position.y = 0.25;
    headGroup.add(rim);
  } else if (role === 'general') {
    const helm = new THREE.Mesh(geos.helmGeo, mats.goldMat);
    helm.position.y = 0.34;
    headGroup.add(helm);
    const plume = new THREE.Mesh(geos.tasselGeo, mats.accentMat ?? mats.trimMat);
    plume.scale.set(1.1, 1.6, 1.1);
    plume.position.set(0, 0.48, -0.02);
    headGroup.add(plume);
  } else if (role === 'preacher' || role === 'xian' || role === 'herald') {
    const bun = new THREE.Mesh(geos.bunGeo, mats.hairMat);
    bun.position.y = 0.32;
    headGroup.add(bun);
    const crown = new THREE.Mesh(geos.crownGeo, mats.goldMat);
    crown.position.y = 0.36;
    headGroup.add(crown);
  } else {
    const bun = new THREE.Mesh(geos.bunGeo, mats.hairMat);
    bun.position.y = 0.32;
    headGroup.add(bun);
    if (role === 'disciple' || role === 'merchant') {
      const band = new THREE.Mesh(geos.crownGeo, role === 'disciple' ? mats.trimMat : mats.woodMat);
      band.scale.set(0.75, 0.6, 0.75);
      band.position.y = 0.33;
      headGroup.add(band);
    }
  }
  upperBody.add(headGroup);

  // --- Role-Specific Props ---
  if (propType === 'baskets') {
    const pole = new THREE.Mesh(geos.poleGeo, mats.woodMat);
    pole.rotation.z = Math.PI / 2;
    pole.position.set(0, 1.4, -0.05);
    upperBody.add(pole);
    for (const bx of [-0.76, 0.76]) {
      const basket = new THREE.Mesh(geos.basketGeo, mats.hatMat ?? mats.woodMat);
      basket.position.set(bx, 0.85, -0.05);
      upperBody.add(basket);
      const bRim = new THREE.Mesh(geos.basketRimGeo, mats.woodMat);
      bRim.position.set(bx, 1.18, -0.05);
      upperBody.add(bRim);
    }
    rightArm.rotation.x = -0.75;
    leftArm.rotation.x = -0.45;
  } else if (propType === 'broom') {
    const handle = new THREE.Mesh(geos.poleGeo, mats.woodMat);
    handle.scale.set(0.85, 0.82, 0.85);
    handle.position.set(0.08, -0.25, 0.14);
    handle.rotation.x = -0.45;
    rightArm.add(handle);
    const bristles = new THREE.Mesh(geos.tasselGeo, mats.hatMat ?? mats.goldMat);
    bristles.scale.set(3.2, 2.2, 1.8);
    bristles.position.set(0.08, -0.92, 0.45);
    bristles.rotation.x = -0.45;
    rightArm.add(bristles);
    rightArm.rotation.x = -0.65;
  } else if (propType === 'scroll') {
    const scroll = new THREE.Mesh(geos.scrollGeo, mats.goldMat);
    scroll.rotation.z = Math.PI * 0.5;
    scroll.position.set(0.05, -0.44, 0.16);
    rightArm.add(scroll);
    rightArm.rotation.x = -0.85;
  }

  group.add(upperBody);

  return {
    group,
    leftArm,
    rightArm,
    headGroup,
    upperBody,
    leftLeg,
    rightLeg,
    baseGreetTimer: 0,
    role,
  };
}
