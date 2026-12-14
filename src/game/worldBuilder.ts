import * as THREE from 'three';
import {
  APEX_ALTAR_X,
  APEX_ALTAR_Z,
  RELIC_SECRETS,
  SPIRIT_UPDRAFTS,
  getRealmIndexAtZ,
  groundHeightAt,
  pathCenterXAtZ,
} from './worldData';
import type { ProceduralTextureSet } from './textures';

export interface WorldVisualRig {
  group: THREE.Group;
  relicMeshes: Map<string, { group: THREE.Group; orb: THREE.Mesh; ring: THREE.Mesh }>;
  updraftGroups: THREE.Group[];
  astrolabeRings: THREE.Mesh[];
  floatingSwords: THREE.Group[];
  update: (elapsed: number, discoveredIds: string[]) => void;
  dispose: () => void;
}

export function buildFiveRealmsWorld(textures: ProceduralTextureSet): WorldVisualRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const relicMeshes = new Map<string, { group: THREE.Group; orb: THREE.Mesh; ring: THREE.Mesh }>();
  const updraftGroups: THREE.Group[] = [];
  const astrolabeRings: THREE.Mesh[] = [];
  const floatingSwords: THREE.Group[] = [];

  // Shared PBR materials with calibrated matte vs metallic separation (no plastic shine)
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stoneMap,
    bumpMap: textures.stoneBump,
    bumpScale: 0.14,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b4054,
    map: textures.stoneMap,
    bumpMap: textures.stoneBump,
    bumpScale: 0.18,
    roughness: 0.9,
    metalness: 0.04,
    envMapIntensity: 0.2,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    map: textures.stoneMap,
    roughness: 0.7,
    metalness: 0.02,
    envMapIntensity: 0.28,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  const crimsonLacquerMat = new THREE.MeshStandardMaterial({
    color: 0x8f2922,
    roughness: 0.56,
    metalness: 0.05,
    envMapIntensity: 0.34,
  });
  const jadeMat = new THREE.MeshPhysicalMaterial({
    color: 0x3ac9a8,
    map: textures.jadeRuneMap,
    roughness: 0.42,
    metalness: 0.05,
    clearcoat: 0.3,
    clearcoatRoughness: 0.35,
    envMapIntensity: 0.42,
    emissive: new THREE.Color(0x13594a),
    emissiveIntensity: 0.28,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xc2934b,
    roughness: 0.44,
    metalness: 0.72,
    envMapIntensity: 0.65,
  });
  const rustedIronMat = new THREE.MeshStandardMaterial({
    color: 0x574c47,
    roughness: 0.84,
    metalness: 0.35,
    envMapIntensity: 0.3,
  });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe08a,
    roughness: 0.38,
    metalness: 0.75,
    envMapIntensity: 0.65,
    emissive: new THREE.Color(0xffb84d),
    emissiveIntensity: 0.45,
  });
  const lanternGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffd17a,
  });
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.48,
  });

  disposables.push(
    stoneMat,
    darkStoneMat,
    marbleMat,
    woodMat,
    crimsonLacquerMat,
    jadeMat,
    bronzeMat,
    rustedIronMat,
    goldGlowMat,
    lanternGlowMat,
    contactShadowMat
  );

  // 1. Continuous Sculpted Five-Realm Terrain Mesh (vertex-colored)
  const terrainWidth = 148;
  const terrainLength = 472;
  const segX = 76;
  const segZ = 220;
  const terrainGeo = new THREE.PlaneGeometry(terrainWidth, terrainLength, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);
  // Shift plane so Z runs from +196 to -276
  terrainGeo.translate(0, 0, -40);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();
  const cPath = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const cx = pathCenterXAtZ(vz);
    const vxWorld = vx + cx * 0.15; // gentle shift to stay centered on meandering curve
    const y = groundHeightAt(vxWorld, vz);
    posAttr.setXYZ(i, vxWorld, y, vz);

    const rIdx = getRealmIndexAtZ(vz);
    const distFromPath = Math.abs(vxWorld - cx);
    const onPath = Math.max(0, 1 - distFromPath / 4.2);

    if (rIdx === 0) {
      cTmp.setHex(0x6e5b43);
      cPath.setHex(0x9a886b);
    } else if (rIdx === 1) {
      cTmp.setHex(0x2d5444);
      cPath.setHex(0x6c8773);
    } else if (rIdx === 2) {
      cTmp.setHex(0x282b3f);
      cPath.setHex(0x4a4f6e);
    } else if (rIdx === 3) {
      cTmp.setHex(0xb8a384);
      cPath.setHex(0xeadcc7);
    } else {
      cTmp.setHex(0x9286ab);
      cPath.setHex(0xe9e1f5);
    }

    // Subtle elevation tinting
    const rockTint = Math.min(0.28, Math.max(0, (distFromPath - 7) * 0.012));
    cTmp.lerp(cPath, onPath * 0.72);
    cTmp.offsetHSL(0, 0, rockTint * 0.25);

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: textures.stoneBump,
    bumpScale: 0.12,
    roughness: 0.97,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // Shared reusable primitive geometries for composite structures
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  const coneGeo = new THREE.ConeGeometry(0.7, 1, 6);
  const shadowDiscGeo = new THREE.CircleGeometry(1.0, 20);
  shadowDiscGeo.rotateX(-Math.PI / 2);
  disposables.push(boxGeo, cylGeo, coneGeo, shadowDiscGeo);

  // Curved eaves roof geometry via ExtrudeGeometry
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.6, 0);
  roofShape.quadraticCurveTo(-1.3, 0.45, 0, 1.35);
  roofShape.quadraticCurveTo(1.3, 0.45, 2.6, 0);
  roofShape.lineTo(2.4, -0.2);
  roofShape.quadraticCurveTo(1.2, 0.22, 0, 1.0);
  roofShape.quadraticCurveTo(-1.2, 0.22, -2.4, -0.2);
  roofShape.closePath();
  const roofExtrudeGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 4.2,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  roofExtrudeGeo.center();
  disposables.push(roofExtrudeGeo);

  // Helper: Composite Xianxia Village House (6+ parts, bottom-center grounded)
  function createVillageHouse(x: number, z: number, yaw: number, scale = 1): THREE.Group {
    const g = new THREE.Group();
    const y = groundHeightAt(x, z);
    g.position.set(x, y - 0.1, z);
    g.rotation.y = yaw;
    g.scale.setScalar(scale);

    // 1. Deep-anchored stone foundation plinth (prevents slope corner floating)
    const plinth = new THREE.Mesh(boxGeo, stoneMat);
    plinth.scale.set(4.5, 2.8, 4.1);
    plinth.position.y = -0.7;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    // 2. Timber wall body
    const walls = new THREE.Mesh(boxGeo, woodMat);
    walls.scale.set(3.8, 2.3, 3.4);
    walls.position.y = 1.85;
    walls.castShadow = true;
    walls.receiveShadow = true;
    g.add(walls);

    // 3-6. Corner crimson/timber columns
    for (const sx of [-1.85, 1.85]) {
      for (const sz of [-1.65, 1.65]) {
        const col = new THREE.Mesh(cylGeo, crimsonLacquerMat);
        col.scale.set(0.24, 2.4, 0.24);
        col.position.set(sx, 1.9, sz);
        col.castShadow = true;
        g.add(col);
      }
    }

    // 7. Curved extruded roof + ridge beam
    const roof = new THREE.Mesh(roofExtrudeGeo, darkStoneMat);
    roof.position.set(0, 3.55, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);

    const ridge = new THREE.Mesh(boxGeo, bronzeMat);
    ridge.scale.set(0.25, 0.22, 4.4);
    ridge.position.set(0, 4.25, 0);
    g.add(ridge);

    // 8. Hanging warm paper lantern under eave
    const lantern = new THREE.Mesh(cylGeo, lanternGlowMat);
    lantern.scale.set(0.32, 0.45, 0.32);
    lantern.position.set(0, 2.65, 2.05);
    g.add(lantern);

    return g;
  }

  // Helper: Composite Xianxia Archway / Torii Realm Gate (7 parts)
  function createRealmGate(z: number, isJade: boolean, isDivine = false): THREE.Group {
    const cx = pathCenterXAtZ(z);
    const y = groundHeightAt(cx, z);
    const g = new THREE.Group();
    g.position.set(cx, y - 0.15, z);

    const pillarMat = isDivine ? marbleMat : isJade ? jadeMat : stoneMat;
    const beamMat = isDivine ? goldGlowMat : isJade ? bronzeMat : crimsonLacquerMat;

    // 1-2. Stone base pedestals
    for (const sx of [-4.6, 4.6]) {
      const base = new THREE.Mesh(boxGeo, darkStoneMat);
      base.scale.set(1.6, 1.4, 1.6);
      base.position.set(sx, 0.7, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      g.add(base);

      // 3-4. Tall main columns
      const col = new THREE.Mesh(cylGeo, pillarMat);
      col.scale.set(0.85, 8.8, 0.85);
      col.position.set(sx, 5.1, 0);
      col.castShadow = true;
      g.add(col);
    }

    // 5. Lower lintel beam
    const lintel = new THREE.Mesh(boxGeo, beamMat);
    lintel.scale.set(11.6, 0.65, 0.9);
    lintel.position.set(0, 7.6, 0);
    lintel.castShadow = true;
    g.add(lintel);

    // 6. Upper curved architrave roof
    const cap = new THREE.Mesh(roofExtrudeGeo, isDivine ? goldGlowMat : darkStoneMat);
    cap.rotation.y = Math.PI / 2;
    cap.scale.set(0.7, 0.9, 3.1);
    cap.position.set(0, 9.6, 0);
    cap.castShadow = true;
    g.add(cap);

    // 7. Central glowing seal medallion
    const seal = new THREE.Mesh(cylGeo, isDivine ? goldGlowMat : jadeMat);
    seal.rotation.x = Math.PI / 2;
    seal.scale.set(1.15, 0.3, 1.15);
    seal.position.set(0, 8.45, 0);
    g.add(seal);

    return g;
  }

  // Helper: Composite Giant Embedded Ancient Sword (for Xuan Battlefield & Sect Ruins)
  function createGiantSword(x: number, z: number, height: number, tiltX: number, tiltZ: number, yaw: number): THREE.Group {
    const g = new THREE.Group();
    const y = groundHeightAt(x, z);
    g.position.set(x, y - 0.5, z);
    g.rotation.set(tiltX, yaw, tiltZ);

    // 1. Blade (tapered multi-part)
    const blade = new THREE.Mesh(boxGeo, rustedIronMat);
    blade.scale.set(1.4, height * 0.72, 0.34);
    blade.position.y = height * 0.36;
    blade.castShadow = true;
    g.add(blade);

    // 2. Central glowing fuller vein
    const vein = new THREE.Mesh(boxGeo, jadeMat);
    vein.scale.set(0.24, height * 0.62, 0.38);
    vein.position.y = height * 0.35;
    g.add(vein);

    // 3. Crossguard
    const guard = new THREE.Mesh(boxGeo, bronzeMat);
    guard.scale.set(4.2, 0.75, 0.85);
    guard.position.y = height * 0.73;
    guard.castShadow = true;
    g.add(guard);

    // 4. Hilt grip
    const grip = new THREE.Mesh(cylGeo, woodMat);
    grip.scale.set(0.45, height * 0.18, 0.45);
    grip.position.y = height * 0.83;
    g.add(grip);

    // 5. Pommel orb
    const pommel = new THREE.Mesh(coneGeo, bronzeMat);
    pommel.scale.set(0.9, 1.1, 0.9);
    pommel.position.y = height * 0.94;
    g.add(pommel);

    return g;
  }

  // Helper: Composite Relic Stele Shrine (5 parts + interactive glowing orb)
  function createRelicShrine(relicId: string, x: number, z: number): THREE.Group {
    const g = new THREE.Group();
    const y = groundHeightAt(x, z);
    g.position.set(x, y - 0.05, z);

    // 1. Octagonal/circular stone base
    const base = new THREE.Mesh(cylGeo, stoneMat);
    base.scale.set(2.4, 0.55, 2.4);
    base.position.y = 0.25;
    base.receiveShadow = true;
    base.castShadow = true;
    g.add(base);

    // 2. Carved jade tablet stele
    const stele = new THREE.Mesh(boxGeo, darkStoneMat);
    stele.scale.set(1.15, 2.5, 0.45);
    stele.position.y = 1.6;
    stele.castShadow = true;
    g.add(stele);

    // 3. Inscribed jade face plate
    const plate = new THREE.Mesh(boxGeo, jadeMat);
    plate.scale.set(0.85, 1.9, 0.5);
    plate.position.y = 1.65;
    g.add(plate);

    // 4. Hovering spirit orb (glows teal -> turns bright gold when awakened)
    const orbGeo = new THREE.OctahedronGeometry(0.46, 0);
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0x7ef9e0,
      emissive: new THREE.Color(0x38f2c8),
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.3,
    });
    disposables.push(orbGeo, orbMat);
    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.position.y = 3.55;
    g.add(orb);

    // 5. Orbiting rune ring
    const ringGeo = new THREE.TorusGeometry(0.75, 0.05, 8, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x9efbe6,
      transparent: true,
      opacity: 0.85,
    });
    disposables.push(ringGeo, ringMat);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 3.55;
    g.add(ring);

    // Contact shadow
    const cs = new THREE.Mesh(shadowDiscGeo, contactShadowMat);
    cs.scale.set(2.0, 1, 2.0);
    cs.position.y = 0.08;
    g.add(cs);

    relicMeshes.set(relicId, { group: g, orb, ring });
    return g;
  }

  // --- POPULATE REALM 0: MORTAL VILLAGE & WAR EDGE ---
  const villageLayout = [
    { x: -10.5, z: 170, yaw: 1.35, s: 1.05 },
    { x: 11.2, z: 165, yaw: -1.4, s: 0.98 },
    { x: -11.5, z: 154, yaw: 1.55, s: 1.1 },
    { x: 11.8, z: 141, yaw: -1.65, s: 1.0 },
    { x: -12.0, z: 127, yaw: 1.25, s: 0.92 },
    { x: 12.2, z: 118, yaw: -1.35, s: 1.08 },
  ];
  for (const h of villageLayout) {
    group.add(createVillageHouse(h.x + pathCenterXAtZ(h.z) * 0.3, h.z, h.yaw, h.s));
  }

  // Stone Lanterns flanking the Mortal Village path
  for (let lz = 172; lz >= 122; lz -= 12) {
    for (const side of [-4.2, 4.2]) {
      const lx = pathCenterXAtZ(lz) + side;
      const ly = groundHeightAt(lx, lz);
      const lg = new THREE.Group();
      lg.position.set(lx, ly - 0.1, lz);
      const lBase = new THREE.Mesh(boxGeo, stoneMat);
      lBase.scale.set(0.7, 0.5, 0.7);
      lBase.position.y = 0.2;
      lg.add(lBase);
      const lPost = new THREE.Mesh(cylGeo, stoneMat);
      lPost.scale.set(0.28, 1.6, 0.28);
      lPost.position.y = 1.1;
      lg.add(lPost);
      const lCore = new THREE.Mesh(boxGeo, lanternGlowMat);
      lCore.scale.set(0.42, 0.48, 0.42);
      lCore.position.y = 2.05;
      lg.add(lCore);
      const lCap = new THREE.Mesh(coneGeo, darkStoneMat);
      lCap.scale.set(0.78, 0.42, 0.78);
      lCap.position.y = 2.48;
      lg.add(lCap);
      group.add(lg);
    }
  }

  // Gnarled Mortal Valley Plum/Pine Trees (composite 4-part)
  const treeSpots = [
    { x: -16, z: 168 },
    { x: 15, z: 156 },
    { x: -15, z: 138 },
    { x: 16, z: 124 },
    { x: -14, z: 109 },
    { x: 14, z: 102 },
  ];
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xa84d42,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  disposables.push(canopyMat);
  for (let i = 0; i < treeSpots.length; i++) {
    const ts = treeSpots[i];
    const tx = pathCenterXAtZ(ts.z) + ts.x;
    const ty = groundHeightAt(tx, ts.z);
    const tg = new THREE.Group();
    tg.position.set(tx, ty - 0.15, ts.z);
    const trunk = new THREE.Mesh(cylGeo, woodMat);
    trunk.scale.set(0.55, 3.8, 0.55);
    trunk.position.y = 1.8;
    trunk.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.12;
    tg.add(trunk);
    for (let k = 0; k < 3; k++) {
      const puff = new THREE.Mesh(coneGeo, canopyMat);
      puff.scale.set(2.4 - k * 0.35, 1.4, 2.4 - k * 0.35);
      puff.position.set((k - 1) * 0.8, 3.8 + k * 0.65, (k % 2 - 0.5) * 0.6);
      tg.add(puff);
    }
    group.add(tg);
  }

  // Paved Stone Path Slabs threading the entire pilgrimage route (InstancedMesh)
  const slabCount = 135;
  const slabGeo = new THREE.BoxGeometry(2.6, 0.18, 1.45);
  const slabInst = new THREE.InstancedMesh(slabGeo, stoneMat, slabCount);
  const slabDummy = new THREE.Object3D();
  for (let i = 0; i < slabCount; i++) {
    const sz = 181 - i * 3.1;
    const sx = pathCenterXAtZ(sz) + Math.sin(i * 1.3) * 0.55;
    const sy = groundHeightAt(sx, sz);
    const nextCx = pathCenterXAtZ(sz - 1.5);
    const yaw = Math.atan2(nextCx - pathCenterXAtZ(sz), -1.5);
    slabDummy.position.set(sx, sy + 0.02, sz);
    slabDummy.rotation.set(0, yaw, 0);
    slabDummy.scale.set(0.9 + (i % 3) * 0.12, 1, 0.92 + (i % 2) * 0.14);
    slabDummy.updateMatrix();
    slabInst.setMatrixAt(i, slabDummy.matrix);
  }
  slabInst.instanceMatrix.needsUpdate = true;
  slabInst.computeBoundingSphere();
  slabInst.receiveShadow = true;
  group.add(slabInst);
  disposables.push(slabGeo);

  // Village Entry Waygate
  group.add(createRealmGate(148, false, false));
  // Mortal boundary rusted spears & cairn at z = 110..115
  for (let i = 0; i < 6; i++) {
    const sx = (i % 2 === 0 ? -1 : 1) * (6.2 + (i % 3) * 1.9);
    const sz = 114 - i * 2.3;
    group.add(createGiantSword(sx, sz, 4.2, 0.25 - (i % 2) * 0.4, 0.18, i * 0.9));
  }

  // --- POPULATE REALM 1: SPIRITUAL MOUNTAIN & JADE SECT ---
  group.add(createRealmGate(95, true, false));

  // Ruined Multi-Tier Jade Sect Courtyard Pavilion at z = 42
  const sectZ = 42;
  const sectCx = pathCenterXAtZ(sectZ);
  const sectBase = new THREE.Group();
  sectBase.position.set(sectCx - 10.5, groundHeightAt(sectCx - 10.5, sectZ) - 0.1, sectZ);
  const sectPlinth = new THREE.Mesh(boxGeo, marbleMat);
  sectPlinth.scale.set(9.5, 1.2, 9.5);
  sectPlinth.position.y = 0.6;
  sectPlinth.receiveShadow = true;
  sectBase.add(sectPlinth);
  for (const px of [-3.8, 3.8]) {
    for (const pz of [-3.8, 3.8]) {
      const pillar = new THREE.Mesh(cylGeo, crimsonLacquerMat);
      pillar.scale.set(0.55, 5.2, 0.55);
      pillar.position.set(px, 3.8, pz);
      pillar.castShadow = true;
      sectBase.add(pillar);
    }
  }
  const sectRoof1 = new THREE.Mesh(roofExtrudeGeo, jadeMat);
  sectRoof1.scale.set(2.2, 1.2, 2.3);
  sectRoof1.position.y = 6.9;
  sectBase.add(sectRoof1);
  const sectRoof2 = new THREE.Mesh(roofExtrudeGeo, jadeMat);
  sectRoof2.scale.set(1.4, 1.0, 1.4);
  sectRoof2.position.y = 8.8;
  sectBase.add(sectRoof2);
  group.add(sectBase);

  // Hovering Broken Sword Array beside Sect Hall
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const sx = sectCx + Math.cos(angle) * 7.5;
    const sz = 44 + Math.sin(angle) * 6.5;
    const swordG = createGiantSword(sx, sz, 4.4, 0.1, -0.1, angle);
    swordG.position.y += 2.8;
    floatingSwords.push(swordG);
    group.add(swordG);
  }

  // Instanced Bamboo Grove in Spiritual Realm (z = 92 to 10)
  const bambooCount = 180;
  const bambooGeo = new THREE.CylinderGeometry(0.14, 0.2, 11, 6);
  bambooGeo.translate(0, 5.5, 0);
  const bambooMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });
  const bambooInst = new THREE.InstancedMesh(bambooGeo, bambooMat, bambooCount);
  const dummy = new THREE.Object3D();
  const bColor = new THREE.Color();
  for (let i = 0; i < bambooCount; i++) {
    const bz = 12 + ((i * 79) % 80);
    const side = i % 2 === 0 ? -1 : 1;
    const offset = 7.5 + ((i * 37) % 24);
    const bx = pathCenterXAtZ(bz) + side * offset;
    const by = groundHeightAt(bx, bz);
    dummy.position.set(bx, by - 0.2, bz);
    dummy.rotation.set(((i % 5) - 2) * 0.03, (i * 1.1) % Math.PI, ((i % 7) - 3) * 0.03);
    const s = 0.85 + ((i * 23) % 30) / 100;
    dummy.scale.set(s, 0.85 + ((i * 19) % 45) / 100, s);
    dummy.updateMatrix();
    bambooInst.setMatrixAt(i, dummy.matrix);

    bColor.setHex(0x3ca374).offsetHSL(((i % 9) - 4) * 0.015, 0, ((i % 7) - 3) * 0.03);
    bambooInst.setColorAt(i, bColor);
  }
  bambooInst.instanceMatrix.needsUpdate = true;
  if (bambooInst.instanceColor) bambooInst.instanceColor.needsUpdate = true;
  bambooInst.computeBoundingSphere();
  bambooInst.castShadow = true;
  group.add(bambooInst);
  disposables.push(bambooGeo, bambooMat);

  // --- POPULATE REALM 2: XUAN ABYSS & ANCIENT BATTLEFIELD ---
  group.add(createRealmGate(5, true, false));
  const colossalSwords = [
    { x: -12, z: -18, h: 17, tx: 0.22, tz: -0.18, yaw: 0.4 },
    { x: 14, z: -27, h: 21, tx: -0.15, tz: 0.26, yaw: 1.2 },
    { x: -15, z: -42, h: 19, tx: 0.18, tz: 0.14, yaw: -0.6 },
    { x: 13, z: -55, h: 15, tx: -0.25, tz: -0.22, yaw: 0.8 },
    { x: -10, z: -70, h: 14, tx: 0.12, tz: 0.28, yaw: 2.1 },
  ];
  for (const s of colossalSwords) {
    const cx = pathCenterXAtZ(s.z);
    group.add(createGiantSword(cx + s.x, s.z, s.h, s.tx, s.tz, s.yaw));
  }

  // --- POPULATE REALM 3: IMMORTAL CLOUD SEA & GILDED PAVILION ---
  group.add(createRealmGate(-85, false, true));

  // Gilded Immortal Bell Pavilion at z = -132
  const bellZ = -132;
  const bellCx = pathCenterXAtZ(bellZ) - 10;
  const bellG = new THREE.Group();
  bellG.position.set(bellCx, groundHeightAt(bellCx, bellZ) - 0.1, bellZ);
  const bellBase = new THREE.Mesh(cylGeo, marbleMat);
  bellBase.scale.set(8.5, 1.4, 8.5);
  bellBase.position.y = 0.7;
  bellG.add(bellBase);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(cylGeo, goldGlowMat);
    p.scale.set(0.48, 6.2, 0.48);
    p.position.set(Math.cos(a) * 3.4, 4.3, Math.sin(a) * 3.4);
    bellG.add(p);
  }
  const pavilionRoof = new THREE.Mesh(coneGeo, bronzeMat);
  pavilionRoof.scale.set(6.8, 3.6, 6.8);
  pavilionRoof.position.y = 9.0;
  bellG.add(pavilionRoof);
  const daoBell = new THREE.Mesh(cylGeo, goldGlowMat);
  daoBell.scale.set(1.8, 2.4, 1.8);
  daoBell.position.y = 4.6;
  bellG.add(daoBell);
  group.add(bellG);

  // --- POPULATE REALM 4: DIVINE APEX COLONNADE & ASCENSION ALTAR ---
  group.add(createRealmGate(-175, false, true));

  // Grand Divine Pillar Colonnade (z = -188 to -226)
  for (let pz = -188; pz >= -226; pz -= 12) {
    for (const side of [-8.5, 8.5]) {
      const px = pathCenterXAtZ(pz) + side;
      const py = groundHeightAt(px, pz);
      const pGroup = new THREE.Group();
      pGroup.position.set(px, py - 0.2, pz);

      const pBase = new THREE.Mesh(boxGeo, marbleMat);
      pBase.scale.set(2.4, 1.4, 2.4);
      pBase.position.y = 0.7;
      pGroup.add(pBase);

      const pShaft = new THREE.Mesh(cylGeo, marbleMat);
      pShaft.scale.set(1.25, 14, 1.25);
      pShaft.position.y = 8.4;
      pGroup.add(pShaft);

      const pCrown = new THREE.Mesh(boxGeo, goldGlowMat);
      pCrown.scale.set(2.1, 0.8, 2.1);
      pCrown.position.y = 15.6;
      pGroup.add(pCrown);

      group.add(pGroup);
    }
  }

  // Apex Ascension Altar & Celestial Astrolabe Rings at (0, y, -242)
  const apexY = groundHeightAt(APEX_ALTAR_X, APEX_ALTAR_Z);
  const apexGroup = new THREE.Group();
  apexGroup.position.set(APEX_ALTAR_X, apexY - 0.1, APEX_ALTAR_Z);

  const dais1 = new THREE.Mesh(cylGeo, marbleMat);
  dais1.scale.set(18, 1.0, 18);
  dais1.position.y = 0.5;
  dais1.receiveShadow = true;
  apexGroup.add(dais1);

  const dais2 = new THREE.Mesh(cylGeo, goldGlowMat);
  dais2.scale.set(11.5, 0.45, 11.5);
  dais2.position.y = 1.15;
  apexGroup.add(dais2);

  // Beacon pillar of light visible across the entire world horizon!
  const beaconGeo = new THREE.CylinderGeometry(1.1, 2.4, 180, 16, 1, true);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xffe8a3,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
  beaconMesh.position.y = 91;
  apexGroup.add(beaconMesh);
  disposables.push(beaconGeo, beaconMat);

  // Rotating Celestial Astrolabe Rings above the Apex Altar
  const astroMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: new THREE.Color(0xffc966),
    emissiveIntensity: 0.68,
    roughness: 0.4,
    metalness: 0.72,
    envMapIntensity: 0.55,
  });
  disposables.push(astroMat);
  for (let r = 0; r < 3; r++) {
    const rGeo = new THREE.TorusGeometry(6.2 + r * 2.4, 0.22, 10, 48);
    disposables.push(rGeo);
    const ring = new THREE.Mesh(rGeo, astroMat);
    ring.position.y = 10.5;
    ring.rotation.set(r * 0.6, r * 0.9, 0.3);
    astrolabeRings.push(ring);
    apexGroup.add(ring);
  }
  group.add(apexGroup);

  // --- INSTANCED KARST MOUNTAIN SPIRES FLANKING THE WORLD ---
  const spireCount = 130;
  const spireGeo = new THREE.ConeGeometry(7.5, 36, 6);
  spireGeo.translate(0, 14, 0);
  const spireMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    bumpMap: textures.stoneBump,
    bumpScale: 0.25,
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  const spireInst = new THREE.InstancedMesh(spireGeo, spireMat, spireCount);
  const sColor = new THREE.Color();
  for (let i = 0; i < spireCount; i++) {
    const sz = 188 - (i / spireCount) * 448;
    const side = i % 2 === 0 ? -1 : 1;
    const distOut = 28 + ((i * 53) % 42);
    const sx = pathCenterXAtZ(sz) + side * distOut;
    const sy = groundHeightAt(sx, sz) - 6;
    dummy.position.set(sx, sy, sz);
    dummy.rotation.set(0, (i * 0.77) % (Math.PI * 2), ((i % 3) - 1) * 0.08);
    const scaleXZ = 0.85 + ((i * 31) % 70) / 100;
    const scaleY = 0.85 + ((i * 47) % 90) / 100;
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();
    spireInst.setMatrixAt(i, dummy.matrix);

    const rIdx = getRealmIndexAtZ(sz);
    if (rIdx === 0) sColor.setHex(0x6d5a47);
    else if (rIdx === 1) sColor.setHex(0x305849);
    else if (rIdx === 2) sColor.setHex(0x282c44);
    else if (rIdx === 3) sColor.setHex(0xb8a384);
    else sColor.setHex(0x9a8fb8);
    sColor.offsetHSL(0, 0, ((i % 5) - 2) * 0.03);
    spireInst.setColorAt(i, sColor);
  }
  spireInst.instanceMatrix.needsUpdate = true;
  if (spireInst.instanceColor) spireInst.instanceColor.needsUpdate = true;
  spireInst.computeBoundingSphere();
  group.add(spireInst);
  disposables.push(spireGeo, spireMat);

  // --- 15 RELIC SECRET SHRINES ---
  for (const relic of RELIC_SECRETS) {
    group.add(createRelicShrine(relic.id, relic.x, relic.z));
  }

  // --- SPIRIT UPDRAFT VORTEXES ---
  const updraftRingGeo = new THREE.TorusGeometry(2.6, 0.08, 8, 32);
  updraftRingGeo.rotateX(Math.PI / 2);
  const updraftMat = new THREE.MeshBasicMaterial({
    color: 0x7ef9e0,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(updraftRingGeo, updraftMat);

  for (const u of SPIRIT_UPDRAFTS) {
    const ug = new THREE.Group();
    const baseY = groundHeightAt(u.x, u.z);
    ug.position.set(u.x, baseY, u.z);
    for (let k = 0; k < 4; k++) {
      const ring = new THREE.Mesh(updraftRingGeo, updraftMat);
      ring.position.y = 1.5 + k * 3.5;
      ring.scale.setScalar(0.65 + k * 0.16);
      ug.add(ring);
    }
    updraftGroups.push(ug);
    group.add(ug);
  }

  function update(elapsed: number, discoveredIds: string[]) {
    // Animate Relic orbs & rings
    relicMeshes.forEach((entry, id) => {
      const discovered = discoveredIds.includes(id);
      entry.orb.rotation.y = elapsed * (discovered ? 1.8 : 0.9);
      entry.orb.position.y = 3.55 + Math.sin(elapsed * 2.2 + id.length) * 0.25;
      entry.ring.rotation.x = Math.PI / 2 + Math.sin(elapsed * 1.4) * 0.35;
      entry.ring.rotation.y = elapsed * 1.2;

      const orbMat = entry.orb.material as THREE.MeshStandardMaterial;
      const ringMat = entry.ring.material as THREE.MeshBasicMaterial;
      if (discovered) {
        orbMat.color.setHex(0xffe08a);
        orbMat.emissive.setHex(0xffb84d);
        orbMat.emissiveIntensity = 1.6;
        ringMat.color.setHex(0xffe08a);
      } else {
        orbMat.color.setHex(0x7ef9e0);
        orbMat.emissive.setHex(0x38f2c8);
        orbMat.emissiveIntensity = 1.3 + 0.3 * Math.sin(elapsed * 3);
        ringMat.color.setHex(0x9efbe6);
      }
    });

    // Animate Spirit Updraft vortex rings rising
    for (let i = 0; i < updraftGroups.length; i++) {
      const ug = updraftGroups[i];
      ug.rotation.y = elapsed * 1.8;
      for (let c = 0; c < ug.children.length; c++) {
        const ring = ug.children[c];
        const cycle = ((elapsed * 2.6 + c * 3.5) % 14);
        ring.position.y = 0.8 + cycle;
        const s = 0.65 + (cycle / 14) * 0.55;
        ring.scale.setScalar(s);
      }
    }

    // Animate hovering broken swords in Sect Courtyard
    for (let i = 0; i < floatingSwords.length; i++) {
      floatingSwords[i].position.y += Math.sin(elapsed * 1.8 + i) * 0.004;
    }

    // Rotate Divine Apex Astrolabe rings
    for (let i = 0; i < astrolabeRings.length; i++) {
      astrolabeRings[i].rotation.x += 0.004 * (i + 1);
      astrolabeRings[i].rotation.y += 0.006 * (i % 2 === 0 ? 1 : -1);
    }
  }

  return {
    group,
    relicMeshes,
    updraftGroups,
    astrolabeRings,
    floatingSwords,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
