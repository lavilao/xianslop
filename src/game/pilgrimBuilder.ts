import * as THREE from 'three';
import { OrganicMeshBuilder, applyRimLitOrganicShader } from './organicGeo';
import type { ProceduralTextureSet } from './textures';

export interface PilgrimVisualRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  scarfMesh: THREE.Mesh;
  haloGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  update: (
    dt: number,
    elapsed: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    facingYaw: number,
    grounded: boolean,
    gliding: boolean,
    qiRatio: number,
    scarfSegments: number,
    realmIndex: number,
    cultivationStageIndex: number,
    groundYBelow: number,
    brightnessScale: number,
    pulseWaveTimer?: number,
    pulseCharge?: number,
    dashing?: boolean
  ) => void;
  dispose: () => void;
}

const MAX_SCARF_NODES = 28;

export function createPilgrimRig(textures: ProceduralTextureSet): PilgrimVisualRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // --- Shared Calibrated Fabrics & Metals (matte cloth vs glossy jade & gold trim) ---
  const crimsonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9e2226,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.16,
      side: THREE.DoubleSide,
    })
  );
  applyRimLitOrganicShader(crimsonMat, 0xffd599, 0.42);

  const darkCrimsonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x6b141a,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.14,
      side: THREE.DoubleSide,
    })
  );
  applyRimLitOrganicShader(darkCrimsonMat, 0xffba80, 0.3);

  const ivoryMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4ead6,
      roughness: 0.86,
      metalness: 0.0,
      envMapIntensity: 0.16,
      side: THREE.DoubleSide,
    })
  );
  applyRimLitOrganicShader(ivoryMat, 0xffefc9, 0.28);

  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6c16a,
      roughness: 0.38,
      metalness: 0.62,
      envMapIntensity: 0.55,
    })
  );

  const darkWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7b562e,
      roughness: 0.86,
      metalness: 0.05,
      envMapIntensity: 0.16,
    })
  );

  const bootMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x261d22,
      roughness: 0.82,
      metalness: 0.05,
      envMapIntensity: 0.15,
    })
  );

  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdab696,
      roughness: 0.8,
      metalness: 0.0,
      envMapIntensity: 0.14,
    })
  );

  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e1820,
      roughness: 0.72,
      metalness: 0.08,
      envMapIntensity: 0.18,
    })
  );

  const jadeGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9efbe6,
      emissive: new THREE.Color(0x4cf7cf),
      emissiveIntensity: 1.05,
      roughness: 0.24,
      metalness: 0.15,
    })
  );

  const vertexClothMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.16,
      side: THREE.DoubleSide,
    })
  );
  applyRimLitOrganicShader(vertexClothMat, 0xffd79e, 0.38);

  // =========================================================================
  // 1. ARTICULATED LEGS & TRAVELER'S BOOTS (grounded at y = 0)
  // =========================================================================
  const legGeo = track(new THREE.CylinderGeometry(0.085, 0.075, 0.56, 10));
  const bootGeo = track(new THREE.BoxGeometry(0.15, 0.14, 0.28));
  const bootWrapGeo = track(new THREE.CylinderGeometry(0.09, 0.095, 0.22, 10));

  function makeLeg(side: number): THREE.Group {
    const hip = new THREE.Group();
    hip.position.set(side * 0.15, 0.62, 0);
    const thigh = new THREE.Mesh(legGeo, darkCrimsonMat);
    thigh.position.y = -0.24;
    hip.add(thigh);
    const wrap = new THREE.Mesh(bootWrapGeo, ivoryMat);
    wrap.position.y = -0.44;
    hip.add(wrap);
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(0, -0.55, -0.05);
    boot.castShadow = true;
    hip.add(boot);
    return hip;
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // =========================================================================
  // 2. LAYERED HANFU ROBE (Inner ivory under-robe + split billowing crimson cloak)
  // =========================================================================
  const upperGroup = new THREE.Group();
  upperGroup.position.set(0, 0.62, 0);
  bodyGroup.add(upperGroup);

  // Inner pleated ivory under-robe (slightly recessed so outer crimson panels frame it)
  const underPts = [
    new THREE.Vector2(0.0, -0.52),
    new THREE.Vector2(0.36, -0.5),
    new THREE.Vector2(0.33, -0.18),
    new THREE.Vector2(0.24, 0.36),
    new THREE.Vector2(0.27, 0.68),
    new THREE.Vector2(0.14, 0.86),
    new THREE.Vector2(0.0, 0.88),
  ];
  const underGeo = track(new THREE.LatheGeometry(underPts, 20));
  const underPos = underGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < underPos.count; i++) {
    const px = underPos.getX(i);
    const py = underPos.getY(i);
    const pz = underPos.getZ(i);
    if (py < 0.25) {
      const ang = Math.atan2(pz, px);
      const pleat = 1.0 + Math.sin(ang * 12) * 0.045 * (1.0 - (py + 0.52) / 0.8);
      underPos.setXYZ(i, px * pleat, py, pz * pleat);
    }
  }
  underGeo.computeVertexNormals();
  const underMesh = new THREE.Mesh(underGeo, ivoryMat);
  underMesh.castShadow = true;
  upperGroup.add(underMesh);

  // Outer Sculpted Cloak Skirt — front/back split billowing drapery panels (gold embroidered lower hem!)
  const cloakBuilder = new OrganicMeshBuilder();
  const buildCloakPanel = (startAng: number, endAng: number, flareZ: number, seed: number) => {
    const cols = 10;
    const rows = 8;
    const pts: THREE.Vector3[][] = [];
    for (let r = 0; r <= rows; r++) {
      const v = r / rows; // 0 = waist, 1 = hem
      const rowPts: THREE.Vector3[] = [];
      const y = 0.36 - v * 0.88;
      const rad = 0.26 + Math.pow(v, 1.25) * (0.28 + flareZ);
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const ang = startAng + (endAng - startAng) * u;
        const fold = Math.sin(u * Math.PI * 4 + seed) * 0.032 * v;
        const rLocal = rad + fold;
        rowPts.push(new THREE.Vector3(Math.sin(ang) * rLocal, y, Math.cos(ang) * rLocal));
      }
      pts.push(rowPts);
    }
    for (let r = 0; r < rows; r++) {
      const vMid = (r + 0.5) / rows;
      for (let c = 0; c < cols; c++) {
        const p0 = pts[r][c];
        const p1 = pts[r + 1][c];
        const p2 = pts[r + 1][c + 1];
        const p3 = pts[r][c + 1];
        const mid = p0.clone().add(p2).multiplyScalar(0.5);
        const colHex = vMid > 0.86 ? 0xe6c16a : vMid > 0.78 ? 0x6b141a : 0x9e2226;
        cloakBuilder.addCurvedRibOrBlade(
          [p0.clone().lerp(p3, 0.5), p1.clone().lerp(p2, 0.5)],
          () => p0.distanceTo(p3) * 0.56,
          () => 0.022,
          mid.normalize(),
          (_t, out) => out.setHex(colHex)
        );
      }
    }
  };
  // Back sweeping mantle cloak (wider, grander Journey silhouette!)
  buildCloakPanel(-Math.PI * 0.52, Math.PI * 0.52, 0.14, 0.4);
  // Left & Right front overlap skirts leaving a clean peek of the ivory under-robe & stride boots
  buildCloakPanel(Math.PI * 0.58, Math.PI * 0.94, 0.04, 1.8);
  buildCloakPanel(-Math.PI * 0.94, -Math.PI * 0.58, 0.04, 2.7);
  const cloakSkirtGeo = track(cloakBuilder.build());
  const cloakSkirtMesh = new THREE.Mesh(cloakSkirtGeo, vertexClothMat);
  cloakSkirtMesh.castShadow = true;
  upperGroup.add(cloakSkirtMesh);

  // Sculpted Upper Torso Coat (slightly wider shoulders, clean tapered waist)
  const torsoPts = [
    new THREE.Vector2(0.0, 0.34),
    new THREE.Vector2(0.24, 0.36),
    new THREE.Vector2(0.27, 0.56),
    new THREE.Vector2(0.32, 0.78),
    new THREE.Vector2(0.21, 0.92),
    new THREE.Vector2(0.0, 0.94),
  ];
  const torsoGeo = track(new THREE.LatheGeometry(torsoPts, 18));
  const torsoMesh = new THREE.Mesh(torsoGeo, crimsonMat);
  torsoMesh.castShadow = true;
  upperGroup.add(torsoMesh);

  // Jiaoling Cross-Collar gold & ivory lapels (on -Z front!)
  const lapelBuilder = new OrganicMeshBuilder();
  lapelBuilder.addTube(
    [
      new THREE.Vector3(-0.15, 0.91, -0.14),
      new THREE.Vector3(0.02, 0.66, -0.29),
      new THREE.Vector3(0.11, 0.41, -0.27),
    ],
    () => 0.036,
    (_t, _a, out) => out.setHex(0xf2e3c6),
    6
  );
  lapelBuilder.addTube(
    [
      new THREE.Vector3(0.15, 0.91, -0.14),
      new THREE.Vector3(-0.02, 0.69, -0.28),
    ],
    () => 0.034,
    (_t, _a, out) => out.setHex(0xe8c468),
    6
  );
  const lapelGeo = track(lapelBuilder.build());
  upperGroup.add(new THREE.Mesh(lapelGeo, vertexClothMat));

  // Scalloped Four-Lobe Yun-Jian Cloud-Shoulder Collar Mantle (replaces flat cone collar!)
  const mantleBuilder = new OrganicMeshBuilder();
  for (let i = 0; i < 4; i++) {
    const baseAng = (i * Math.PI) / 2;
    const lobePts: THREE.Vector3[] = [];
    for (let s = 0; s <= 6; s++) {
      const u = s / 6;
      const a = baseAng + (u - 0.5) * 1.15;
      const r = 0.25 + Math.sin(u * Math.PI) * 0.22;
      const y = 0.89 - Math.sin(u * Math.PI) * 0.14;
      lobePts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
    }
    mantleBuilder.addCurvedRibOrBlade(
      lobePts,
      (t) => 0.11 + Math.sin(t * Math.PI) * 0.05,
      () => 0.025,
      new THREE.Vector3(0, 1, 0),
      (t, out) => out.setHex(t > 0.15 && t < 0.85 ? 0xf5ebd8 : 0xe5be64)
    );
  }
  const mantleGeo = track(mantleBuilder.build());
  const mantleMesh = new THREE.Mesh(mantleGeo, vertexClothMat);
  mantleMesh.castShadow = true;
  upperGroup.add(mantleMesh);

  // Flowing back traveler capelet (drapes smoothly behind shoulders — hides seams & creates iconic Journey profile!)
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.87, 0.16);
  const capeBuilder = new OrganicMeshBuilder();
  capeBuilder.addCurvedRibOrBlade(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.34, 0.14),
      new THREE.Vector3(0, -0.78, 0.24),
      new THREE.Vector3(0, -1.08, 0.34),
    ],
    (t) => 0.34 + t * 0.26,
    () => 0.026,
    new THREE.Vector3(0, 0.15, 1),
    (t, out) => out.setHex(t > 0.84 ? 0xe6c16a : t < 0.18 ? 0xf4ead6 : 0x8f1d24)
  );
  const capeGeo = track(capeBuilder.build());
  const capeMesh = new THREE.Mesh(capeGeo, vertexClothMat);
  capeMesh.castShadow = true;
  capePivot.add(capeMesh);
  upperGroup.add(capePivot);

  // =========================================================================
  // 3. ARTICULATED ARMS, WIDE FLARED SILK SLEEVES & HANDS
  // =========================================================================
  function makeArm(side: number): THREE.Group {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.3, 0.81, 0);

    const ab = new OrganicMeshBuilder();
    // Upper fitted sleeve into broad sweeping hanfu cuff drape
    ab.addTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.14, -0.22, -0.02),
        new THREE.Vector3(side * 0.2, -0.44, -0.08),
      ],
      (t) => 0.095 + Math.pow(t, 1.3) * 0.09,
      (t, _a, out) => out.setHex(t > 0.82 ? 0xe8c468 : t > 0.68 ? 0xf4ead6 : 0x9e2226),
      8
    );
    // Hanging drape triangle under the forearm (iconic Xianxia sleeve silhouette!)
    ab.addCurvedRibOrBlade(
      [
        new THREE.Vector3(side * 0.06, -0.1, 0.0),
        new THREE.Vector3(side * 0.14, -0.34, 0.03),
        new THREE.Vector3(side * 0.18, -0.58, 0.06),
      ],
      (t) => 0.08 + t * 0.09,
      () => 0.02,
      new THREE.Vector3(side, 0, 0.2),
      (t, out) => out.setHex(t > 0.82 ? 0xe8c468 : 0x7d1920)
    );
    const armGeo = track(ab.build());
    const armMesh = new THREE.Mesh(armGeo, vertexClothMat);
    armMesh.castShadow = true;
    shoulder.add(armMesh);

    const handGeo = track(new THREE.SphereGeometry(0.058, 8, 8));
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(side * 0.21, -0.47, -0.11);
    shoulder.add(hand);

    return shoulder;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  upperGroup.add(leftArm, rightArm);

  // =========================================================================
  // 4. BRAIDED WAIST SASH, FRONT RIBBONS, SWINGING LANTERN & JADE YUPEI
  // =========================================================================
  const sashGeo = track(new THREE.CylinderGeometry(0.265, 0.285, 0.17, 18));
  const sashMesh = new THREE.Mesh(sashGeo, goldMat);
  sashMesh.position.y = 0.36;
  upperGroup.add(sashMesh);

  const beltTrimGeo = track(new THREE.TorusGeometry(0.278, 0.024, 6, 24));
  beltTrimGeo.rotateX(Math.PI / 2);
  const beltTrim = new THREE.Mesh(beltTrimGeo, darkCrimsonMat);
  beltTrim.position.y = 0.36;
  upperGroup.add(beltTrim);

  // Front waist sash knot & split flowing brocade tails (on -Z front)
  const ribbonBuilder = new OrganicMeshBuilder();
  for (const sx of [-1, 1]) {
    ribbonBuilder.addCurvedRibOrBlade(
      [
        new THREE.Vector3(sx * 0.04, 0.32, -0.28),
        new THREE.Vector3(sx * 0.09, 0.02, -0.35),
        new THREE.Vector3(sx * 0.12, -0.28, -0.38),
      ],
      (t) => 0.045 + t * 0.015,
      () => 0.014,
      new THREE.Vector3(0, 0, -1),
      (t, out) => out.setHex(t > 0.8 ? 0xe6c16a : 0xf4ead6)
    );
  }
  const ribbonGeo = track(ribbonBuilder.build());
  upperGroup.add(new THREE.Mesh(ribbonGeo, vertexClothMat));

  // Swinging Carved Jade Waist Lantern (right hip)
  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(0.32, 0.34, 0.08);
  const cordGeo = track(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 6));
  const cord = new THREE.Mesh(cordGeo, goldMat);
  cord.position.y = -0.1;
  lanternPivot.add(cord);

  const cageGeo = track(new THREE.OctahedronGeometry(0.11, 0));
  const lanternCore = new THREE.Mesh(cageGeo, jadeGlowMat);
  lanternCore.position.y = -0.22;
  lanternPivot.add(lanternCore);

  const capGeo = track(new THREE.CylinderGeometry(0.075, 0.045, 0.045, 6));
  const lCapTop = new THREE.Mesh(capGeo, goldMat);
  lCapTop.position.y = -0.12;
  const lCapBot = new THREE.Mesh(capGeo, goldMat);
  lCapBot.position.y = -0.32;
  lCapBot.rotation.x = Math.PI;
  lanternPivot.add(lCapTop, lCapBot);
  upperGroup.add(lanternPivot);

  // Swinging Jade Yupei Pendant Disc & Crimson Tassel (left hip)
  const yupeiPivot = new THREE.Group();
  yupeiPivot.position.set(-0.31, 0.34, 0.06);
  const yupeiGeo = track(new THREE.TorusGeometry(0.072, 0.022, 6, 18));
  const yupeiMesh = new THREE.Mesh(yupeiGeo, jadeGlowMat);
  yupeiMesh.position.y = -0.16;
  const tasselGeo = track(new THREE.ConeGeometry(0.028, 0.16, 6));
  const tassel = new THREE.Mesh(tasselGeo, crimsonMat);
  tassel.position.y = -0.3;
  tassel.rotation.x = Math.PI;
  yupeiPivot.add(yupeiMesh, tassel);
  upperGroup.add(yupeiPivot);

  // =========================================================================
  // 5. HEAD, EBONY HAIR, WOVEN DOULI HAT & REAR-ONLY SILK WEIMAO VEIL
  // =========================================================================
  const neckGeo = track(new THREE.CylinderGeometry(0.075, 0.095, 0.14, 10));
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = 0.96;
  upperGroup.add(neck);

  const headGeo = track(new THREE.SphereGeometry(0.155, 14, 12));
  const head = new THREE.Mesh(headGeo, skinMat);
  head.scale.set(0.95, 1.06, 1.0);
  head.position.y = 1.1;
  upperGroup.add(head);

  // Dark hair cap & back tied hair bun
  const hairCapGeo = track(new THREE.SphereGeometry(0.162, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62));
  const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
  hairCap.position.y = 1.11;
  hairCap.rotation.x = -0.18;
  upperGroup.add(hairCap);

  const bunGeo = track(new THREE.SphereGeometry(0.072, 10, 8));
  const bun = new THREE.Mesh(bunGeo, hairMat);
  bun.position.set(0, 1.11, 0.15);
  upperGroup.add(bun);

  // Conical Woven Bamboo Douli Hat (slightly tilted back slightly to catch rim light)
  const hatPts = [
    new THREE.Vector2(0.0, 0.28),
    new THREE.Vector2(0.18, 0.22),
    new THREE.Vector2(0.45, 0.08),
    new THREE.Vector2(0.64, 0.0),
    new THREE.Vector2(0.62, -0.02),
    new THREE.Vector2(0.0, 0.19),
  ];
  const hatGeo = track(new THREE.LatheGeometry(hatPts, 24));
  const hatMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9b87c,
      map: textures.woodMap,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.16,
      side: THREE.DoubleSide,
    })
  );
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 1.18, 0);
  hatGroup.rotation.x = 0.05;
  const hatMesh = new THREE.Mesh(hatGeo, hatMat);
  hatMesh.castShadow = true;
  hatGroup.add(hatMesh);

  const rimRingGeo = track(new THREE.TorusGeometry(0.625, 0.014, 6, 36));
  rimRingGeo.rotateX(Math.PI * 0.5);
  hatGroup.add(new THREE.Mesh(rimRingGeo, darkWoodMat));

  const midRingGeo = track(new THREE.TorusGeometry(0.39, 0.01, 6, 28));
  midRingGeo.rotateX(Math.PI * 0.5);
  const midRing = new THREE.Mesh(midRingGeo, darkWoodMat);
  midRing.position.y = 0.11;
  hatGroup.add(midRing);

  const finialGeo = track(new THREE.ConeGeometry(0.055, 0.13, 8));
  const finial = new THREE.Mesh(finialGeo, goldMat);
  finial.position.y = 0.31;
  hatGroup.add(finial);

  // Delicate curved rear/side Weimao silk veil ONLY across rear 210° (no 360° lampshade cylinder!)
  const veilArcGeo = track(
    new THREE.CylinderGeometry(0.56, 0.5, 0.34, 18, 1, true, -Math.PI * 0.62, Math.PI * 1.24)
  );
  const veilMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf7efe0,
      roughness: 0.85,
      metalness: 0.0,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  applyRimLitOrganicShader(veilMat, 0xffe4ad, 0.3);
  const veilMesh = new THREE.Mesh(veilArcGeo, veilMat);
  veilMesh.position.y = -0.17;
  hatGroup.add(veilMesh);

  // Two thin crimson woven wind ribbons hanging gracefully from the rear hat brim
  for (const sx of [-1, 1]) {
    const tiePts = [
      new THREE.Vector3(sx * 0.24, -0.02, 0.38),
      new THREE.Vector3(sx * 0.28, -0.28, 0.44),
      new THREE.Vector3(sx * 0.24, -0.54, 0.48),
    ];
    const tb = new OrganicMeshBuilder();
    tb.addCurvedRibOrBlade(tiePts, () => 0.028, () => 0.008, new THREE.Vector3(0, 0, 1), (_t, out) => out.setHex(0xb8242a));
    const tieGeo = track(tb.build());
    hatGroup.add(new THREE.Mesh(tieGeo, vertexClothMat));
  }

  upperGroup.add(hatGroup);

  const playerLight = new THREE.PointLight(0x9efbe6, 0.9, 15, 1.7);
  playerLight.position.set(0, 1.5, 0);
  root.add(playerLight);

  // =========================================================================
  // 6. CULTIVATION BREAKTHROUGH AURA (Golden Core & Back Halo Ring)
  // =========================================================================
  const haloGroup = new THREE.Group();
  haloGroup.position.set(0, 1.38, 0.38);
  const haloRingGeo = track(new THREE.TorusGeometry(0.42, 0.016, 8, 36));
  const haloMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffd982,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const haloRing = new THREE.Mesh(haloRingGeo, haloMat);
  haloGroup.add(haloRing);

  const goldenCoreGeo = track(new THREE.OctahedronGeometry(0.11, 1));
  const goldenCoreMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffd86b,
      transparent: true,
      opacity: 0.0,
    })
  );
  const goldenCoreMesh = new THREE.Mesh(goldenCoreGeo, goldenCoreMat);
  haloGroup.add(goldenCoreMesh);
  bodyGroup.add(haloGroup);

  // =========================================================================
  // 7. GROUND CONTACT SHADOW DISC
  // =========================================================================
  const csGeo = track(new THREE.CircleGeometry(0.88, 20));
  csGeo.rotateX(-Math.PI / 2);
  const csMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.54,
    })
  );
  const contactShadow = new THREE.Mesh(csGeo, csMat);

  // =========================================================================
  // 8. ICONIC JOURNEY-STYLE FLOWING SPIRIT SCARF (Always visibly billowing behind shoulders!)
  // =========================================================================
  const scarfNodes: THREE.Vector3[] = [];
  for (let i = 0; i < MAX_SCARF_NODES; i++) {
    scarfNodes.push(new THREE.Vector3(0, 1.48, 545 + i * 0.24));
  }
  const scarfVerts = new Float32Array(MAX_SCARF_NODES * 2 * 3);
  const scarfUvs = new Float32Array(MAX_SCARF_NODES * 2 * 2);
  const scarfIndices: number[] = [];
  for (let i = 0; i < MAX_SCARF_NODES; i++) {
    const v = i / (MAX_SCARF_NODES - 1);
    scarfUvs[i * 4] = 0;
    scarfUvs[i * 4 + 1] = v;
    scarfUvs[i * 4 + 2] = 1;
    scarfUvs[i * 4 + 3] = v;
    if (i < MAX_SCARF_NODES - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      scarfIndices.push(a, c, b, b, c, d);
    }
  }
  const scarfGeo = track(new THREE.BufferGeometry());
  scarfGeo.setAttribute('position', new THREE.BufferAttribute(scarfVerts, 3));
  scarfGeo.setAttribute('uv', new THREE.BufferAttribute(scarfUvs, 2));
  scarfGeo.setIndex(scarfIndices);

  const scarfMat = track(
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uColorBase: { value: new THREE.Color(0x9b1f24) },
        uColorTrim: { value: new THREE.Color(0xebd07e) },
        uColorGlow: { value: new THREE.Color(0x7ef9e0) },
        uQiRatio: { value: 1.0 },
        uActiveFrac: { value: 0.45 },
        uBrightnessScale: { value: 0.9 },
        uPulseGlow: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColorBase;
        uniform vec3 uColorTrim;
        uniform vec3 uColorGlow;
        uniform float uQiRatio;
        uniform float uActiveFrac;
        uniform float uBrightnessScale;
        uniform float uPulseGlow;
        varying vec2 vUv;
        void main() {
          if (vUv.y > uActiveFrac) discard;
          float normY = vUv.y / max(0.05, uActiveFrac);
          float edge = 1.0 - abs(vUv.x - 0.5) * 2.0;

          float borderBand = smoothstep(0.16, 0.28, edge);
          float diamond = abs(sin(normY * 32.0)) * cos((vUv.x - 0.5) * 7.5);
          float runeSigil = smoothstep(0.38, 0.72, diamond);

          float qiLit = smoothstep(uQiRatio + 0.08, uQiRatio - 0.08, normY);
          float wave = 0.85 + 0.15 * sin(uTime * 4.0 - normY * 14.0);

          vec3 cloth = mix(uColorTrim, uColorBase, borderBand);
          float glowAmt = (qiLit * (0.48 + 0.62 * runeSigil) * wave) + uPulseGlow * 0.55;
          vec3 litColor = mix(cloth, uColorGlow * (1.38 * uBrightnessScale), clamp(glowAmt, 0.0, 1.0));
          float alpha = smoothstep(1.0, 0.76, normY) * (0.85 + 0.15 * edge);
          gl_FragColor = vec4(litColor, alpha);
        }
      `,
    })
  );
  const scarfMesh = new THREE.Mesh(scarfGeo, scarfMat);
  scarfMesh.frustumCulled = false;

  let prevGrounded = true;
  let scaleX = 1;
  let scaleY = 1;
  let strideAccum = 0;

  const _anchor = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _side = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);

  function update(
    dt: number,
    elapsed: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    facingYaw: number,
    grounded: boolean,
    gliding: boolean,
    qiRatio: number,
    scarfSegments: number,
    realmIndex: number,
    cultivationStageIndex: number,
    groundYBelow: number,
    brightnessScale: number,
    pulseWaveTimer = 0,
    pulseCharge = 0,
    dashing = false
  ) {
    root.position.set(x, y, z);
    bodyGroup.rotation.y = facingYaw;

    // Squash & stretch on takeoff / landing
    if (prevGrounded && !grounded && vy > 3) {
      scaleX = 0.84;
      scaleY = 1.2;
    } else if (!prevGrounded && grounded) {
      scaleX = 1.22;
      scaleY = 0.78;
    }
    prevGrounded = grounded;

    const damp = 1 - Math.exp(-14 * dt);
    scaleX += (1 - scaleX) * damp;
    scaleY += (1 - scaleY) * damp;

    const speed = Math.hypot(vx, vz);
    const moving = grounded && speed > 0.5;
    if (moving) {
      strideAccum += speed * dt * 2.25;
    }

    const walkSin = moving ? Math.sin(strideAccum) : 0;
    const walkBob = moving ? Math.abs(Math.sin(strideAccum)) * 0.08 : Math.sin(elapsed * 2.1) * 0.015;
    const glideFloat = gliding ? Math.sin(elapsed * 5.2) * 0.09 : 0;
    const bowLean = pulseWaveTimer > 0.55 ? 0.22 * ((pulseWaveTimer - 0.55) / 0.55) : 0;

    bodyGroup.position.y = walkBob + glideFloat;
    bodyGroup.scale.set(scaleX, scaleY, scaleX);

    // Forward lean (negative X tilts toward -Z front of pilgrim!)
    const targetLean = gliding
      ? -0.34
      : dashing
        ? -0.28
        : moving
          ? -Math.min(0.18, speed * 0.015)
          : -bowLean;
    bodyGroup.rotation.x += (targetLean - bodyGroup.rotation.x) * damp;

    // Leg & Boot stride swing (tucked gracefully when gliding!)
    const lLegTarget = gliding ? 0.45 : moving ? walkSin * 0.52 : 0;
    const rLegTarget = gliding ? 0.3 : moving ? -walkSin * 0.52 : 0;
    leftLeg.rotation.x += (lLegTarget - leftLeg.rotation.x) * damp;
    rightLeg.rotation.x += (rLegTarget - rightLeg.rotation.x) * damp;

    // Arm / Wide-Sleeve Expressive Animation (wings out when gliding, raised glow when charging [F]!)
    const chargeLift = Math.min(1, pulseCharge);
    const lArmZTarget = gliding ? -0.95 : dashing ? -0.5 : -0.06 - chargeLift * 0.72;
    const rArmZTarget = gliding ? 0.95 : dashing ? 0.5 : 0.06 + chargeLift * 0.72;
    const lArmXTarget = gliding ? 0.35 : moving ? -walkSin * 0.42 : -bowLean * 1.4 - chargeLift * 0.55;
    const rArmXTarget = gliding ? 0.35 : moving ? walkSin * 0.42 : -bowLean * 1.4 - chargeLift * 0.55;
    leftArm.rotation.z += (lArmZTarget - leftArm.rotation.z) * damp;
    rightArm.rotation.z += (rArmZTarget - rightArm.rotation.z) * damp;
    leftArm.rotation.x += (lArmXTarget - leftArm.rotation.x) * damp;
    rightArm.rotation.x += (rArmXTarget - rightArm.rotation.x) * damp;

    // Billowing rear capelet & swinging waist ornaments
    const capeLift = gliding ? 0.65 : dashing ? 0.72 : Math.min(0.38, speed * 0.03) + 0.06 + Math.sin(elapsed * 3.1) * 0.05;
    capePivot.rotation.x += (capeLift - capePivot.rotation.x) * damp;
    lanternPivot.rotation.z = Math.sin(elapsed * 2.8) * 0.06 + (moving ? Math.cos(strideAccum) * 0.14 : 0);
    lanternPivot.rotation.x = Math.min(0.4, speed * 0.025);
    yupeiPivot.rotation.z = -Math.sin(elapsed * 2.6 + 0.7) * 0.08 - (moving ? Math.cos(strideAccum) * 0.12 : 0);

    // Subtle veil & cloak sway
    veilMesh.rotation.x = Math.min(0.35, speed * 0.028) + Math.sin(elapsed * 3.4) * 0.035;

    // Contact shadow pinned to ground below
    const heightAboveGround = Math.max(0, y - groundYBelow);
    contactShadow.position.set(x, groundYBelow + 0.03, z);
    const shadowScale = Math.max(0.35, 1.0 - heightAboveGround * 0.08);
    contactShadow.scale.setScalar(shadowScale);
    csMat.opacity = Math.max(0.1, 0.54 - heightAboveGround * 0.05);

    // Lantern & cultivation aura
    lanternCore.rotation.y = elapsed * 2.2;
    jadeGlowMat.emissiveIntensity = 0.85 + chargeLift * 1.4 + (pulseWaveTimer > 0.3 ? 0.9 : 0);
    playerLight.intensity = 0.88 + chargeLift * 1.2 + (pulseWaveTimer > 0.4 ? 0.9 : 0);

    if (cultivationStageIndex >= 2) {
      goldenCoreMat.opacity = 0.88 * brightnessScale;
      goldenCoreMesh.position.set(
        Math.cos(elapsed * 2.2) * 0.58,
        -0.16 + Math.sin(elapsed * 3.1) * 0.1,
        Math.sin(elapsed * 2.2) * 0.58
      );
      goldenCoreMesh.rotation.y = elapsed * 3.0;
    } else {
      goldenCoreMat.opacity = 0;
    }

    if (cultivationStageIndex >= 3 || realmIndex >= 3 || chargeLift > 0.08) {
      const baseOp = cultivationStageIndex >= 5 ? 0.72 : cultivationStageIndex >= 3 || realmIndex >= 3 ? 0.42 : 0;
      haloMat.opacity = Math.min(0.95, (baseOp + chargeLift * 0.65) * brightnessScale);
      haloRing.rotation.z = elapsed * (0.55 + chargeLift * 1.8);
      haloRing.scale.setScalar(0.85 + Math.min(0.35, cultivationStageIndex * 0.06) + chargeLift * 0.45);
    } else {
      haloMat.opacity = 0;
    }

    // =========================================================================
    // Iconic Flowing Spirit Scarf: always drifts cleanly behind the shoulders (+Z local!)
    // =========================================================================
    const activeNodes = Math.max(10, Math.min(MAX_SCARF_NODES, scarfSegments + 5));
    const backX = Math.sin(facingYaw);
    const backZ = Math.cos(facingYaw);
    _anchor.set(
      x + backX * 0.34,
      y + 1.44 + walkBob,
      z + backZ * 0.34
    );
    if (scarfNodes[0].distanceToSquared(_anchor) > 100) {
      for (let i = 0; i < MAX_SCARF_NODES; i++) {
        scarfNodes[i].set(
          _anchor.x + backX * i * 0.22 + Math.sin(i * 0.45) * 0.08,
          _anchor.y - i * 0.025 + Math.sin(i * 0.6) * 0.05,
          _anchor.z + backZ * i * 0.22
        );
      }
    } else {
      scarfNodes[0].copy(_anchor);
    }

    const segLen = 0.25;
    const windBias = 0.04 + Math.min(0.08, speed * 0.008) + (gliding ? 0.06 : 0);
    for (let i = 1; i < MAX_SCARF_NODES; i++) {
      const prev = scarfNodes[i - 1];
      const curr = scarfNodes[i];
      // Continuous graceful trailing wind behind the shoulders + sinusoidal silk ripple (never sinks into torso!)
      curr.x += backX * windBias + Math.cos(elapsed * 3.6 - i * 0.48) * 0.026;
      curr.z += backZ * windBias + Math.sin(elapsed * 3.2 - i * 0.42) * 0.018;
      curr.y += Math.sin(elapsed * 5.2 - i * 0.6) * 0.024 + (gliding ? 0.016 : -0.004);
      // Keep tail gracefully suspended above knee height
      const minY = y + 0.55;
      if (curr.y < minY) curr.y = minY;

      _dir.subVectors(curr, prev);
      const len = _dir.length();
      if (len > 0.0001) {
        _dir.divideScalar(len);
        curr.copy(prev).addScaledVector(_dir, segLen);
      }
    }

    const posAttr = scarfGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < MAX_SCARF_NODES; i++) {
      const node = scarfNodes[i];
      const next = scarfNodes[Math.min(MAX_SCARF_NODES - 1, i + 1)];
      const prev = scarfNodes[Math.max(0, i - 1)];
      _dir.subVectors(next, prev);
      if (_dir.lengthSq() < 0.0001) _dir.set(backX, 0, backZ);
      _side.crossVectors(_dir, _up).normalize();
      if (_side.lengthSq() < 0.0001) _side.set(1, 0, 0);

      const width = 0.28 * (1 - (i / MAX_SCARF_NODES) * 0.42);
      posAttr.setXYZ(i * 2, node.x - _side.x * width, node.y, node.z - _side.z * width);
      posAttr.setXYZ(i * 2 + 1, node.x + _side.x * width, node.y, node.z + _side.z * width);
    }
    posAttr.needsUpdate = true;

    scarfMat.uniforms.uTime.value = elapsed;
    scarfMat.uniforms.uQiRatio.value = qiRatio;
    scarfMat.uniforms.uActiveFrac.value = activeNodes / MAX_SCARF_NODES;
    scarfMat.uniforms.uBrightnessScale.value = brightnessScale;
    scarfMat.uniforms.uPulseGlow.value = Math.min(1, chargeLift + (pulseWaveTimer > 0.35 ? 0.65 : 0));
    if (realmIndex === 4) {
      scarfMat.uniforms.uColorGlow.value.setHex(0xffe680);
    } else if (realmIndex === 2) {
      scarfMat.uniforms.uColorGlow.value.setHex(0x9ea8ff);
    } else {
      scarfMat.uniforms.uColorGlow.value.setHex(0x7ef9e0);
    }
  }

  return {
    root,
    bodyGroup,
    scarfMesh,
    haloGroup,
    contactShadow,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
