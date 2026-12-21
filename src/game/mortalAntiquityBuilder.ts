import * as THREE from 'three';
import {
  OrganicMeshBuilder,
  applyRimLitOrganicShader,
  applyStratifiedRockShader,
} from './organicGeo';
import { groundHeightAt, pathCenterXAtZ } from './worldData';

export interface MortalAntiquityRig {
  group: THREE.Group;
  update: (
    elapsed: number,
    brightnessScale: number,
    pulseWaveTimer: number,
    playerX: number,
    playerZ: number
  ) => void;
  dispose: () => void;
}

interface PulseReactiveEntry {
  mat: THREE.MeshStandardMaterial;
  x: number;
  z: number;
  baseIntensity: number;
}

function createStarScriptTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141920';
  ctx.fillRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;
  for (let i = 1; i <= 9; i++) {
    const r = 22 + i * 22;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 219, 132, 0.88)' : 'rgba(126, 249, 224, 0.68)';
    ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
    ctx.stroke();
  }

  for (let a = 0; a < 12; a++) {
    const ang = (a / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * 44, cy + Math.sin(ang) * 44);
    ctx.lineTo(cx + Math.cos(ang) * 224, cy + Math.sin(ang) * 224);
    ctx.strokeStyle = a % 3 === 0 ? 'rgba(255, 224, 145, 0.78)' : 'rgba(126, 249, 224, 0.45)';
    ctx.lineWidth = a % 3 === 0 ? 4 : 2;
    ctx.stroke();

    const gx = cx + Math.cos(ang + 0.12) * 206;
    const gy = cy + Math.sin(ang + 0.12) * 206;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(ang);
    ctx.strokeStyle = 'rgba(158, 251, 230, 0.92)';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(-10, -6, 20, 12);
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.moveTo(cx, cy - 32);
  ctx.lineTo(cx + 24, cy);
  ctx.lineTo(cx, cy + 32);
  ctx.lineTo(cx - 24, cy);
  ctx.closePath();
  ctx.strokeStyle = '#ffe294';
  ctx.lineWidth = 5;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildMortalAntiquity(shared: {
  stoneMat: THREE.Material;
  darkStoneMat: THREE.Material;
  bronzeMat: THREE.Material;
  jadeMat: THREE.Material;
  organicVertexMat: THREE.Material;
  boxGeo: THREE.BufferGeometry;
  cylGeo: THREE.BufferGeometry;
  octGeo: THREE.BufferGeometry;
}): MortalAntiquityRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const pulseEntries: PulseReactiveEntry[] = [];

  const starScriptTex = createStarScriptTexture();
  const mossyBasaltMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.03,
    envMapIntensity: 0.14,
  });
  applyStratifiedRockShader(mossyBasaltMat, 1.3, 0x162b26, 0.07);

  const agedBronzeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.42,
    envMapIntensity: 0.3,
  });
  applyRimLitOrganicShader(agedBronzeMat, 0x9efbe6, 0.2);

  const solidPatinaBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x527565,
    roughness: 0.62,
    metalness: 0.46,
    envMapIntensity: 0.32,
  });

  const chamberVoidMat = new THREE.MeshBasicMaterial({ color: 0x090b10 });

  const rootMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });

  disposables.push(
    starScriptTex,
    mossyBasaltMat,
    agedBronzeMat,
    solidPatinaBronzeMat,
    chamberVoidMat,
    rootMat
  );

  function createPulseGlyphSlab(
    parent: THREE.Object3D,
    localX: number,
    localY: number,
    localZ: number,
    worldX: number,
    worldZ: number,
    w: number,
    h: number,
    d: number,
    rotY = 0,
    rotX = 0,
    baseIntensity = 0.22
  ): THREE.Mesh {
    const mat = new THREE.MeshStandardMaterial({
      map: starScriptTex,
      emissiveMap: starScriptTex,
      emissive: new THREE.Color(0x9efbe6),
      emissiveIntensity: baseIntensity,
      roughness: 0.72,
      metalness: 0.12,
      envMapIntensity: 0.18,
    });
    const mesh = new THREE.Mesh(shared.boxGeo, mat);
    mesh.scale.set(w, h, d);
    mesh.position.set(localX, localY, localZ);
    mesh.rotation.set(rotX, rotY, 0);
    parent.add(mesh);
    disposables.push(mat);
    pulseEntries.push({ mat, x: worldX, z: worldZ, baseIntensity });
    return mesh;
  }

  // Sculpted Sanxingdui-inspired Ceremonial Mask Geometry (reused across twin pillars)
  const maskBuilder = new OrganicMeshBuilder();
  // Arched sculptural mask plate (tapered crown, cheek contours)
  maskBuilder.addSculptedBoulder(new THREE.Vector3(0, 0, 0), 1.28, 0.95, 0.42, 0.14, 0x38574c, 0x739c88, 2, 11.4);
  // Heavy sweeping bronze brow ridge & nasal keel
  maskBuilder.addTube(
    [
      new THREE.Vector3(-1.35, 0.42, 0.34),
      new THREE.Vector3(-0.45, 0.26, 0.48),
      new THREE.Vector3(0, 0.42, 0.52),
      new THREE.Vector3(0.45, 0.26, 0.48),
      new THREE.Vector3(1.35, 0.42, 0.34),
    ],
    (t) => 0.16 + Math.sin(t * Math.PI) * 0.08,
    (_t, _a, out) => out.setHex(0xb88b44),
    7
  );
  // Sculpted curved flaring ear-scrolls
  for (const sx of [-1, 1]) {
    maskBuilder.addCurvedRibOrBlade(
      [
        new THREE.Vector3(sx * 1.05, 0.0, 0.15),
        new THREE.Vector3(sx * 1.68, 0.28, 0.08),
        new THREE.Vector3(sx * 2.02, 0.85, -0.04),
      ],
      (t) => 0.48 * (1 - t * 0.42),
      () => 0.12,
      new THREE.Vector3(0, 0, 1),
      (t, out) => out.setHex(0x466b5c).lerp(new THREE.Color(0xc4954b), t)
    );
  }
  // Curved central ceremonial crown-horn spire
  maskBuilder.addCurvedRibOrBlade(
    [
      new THREE.Vector3(0, 0.45, 0.38),
      new THREE.Vector3(0, 1.35, 0.52),
      new THREE.Vector3(0, 2.25, 0.36),
    ],
    (t) => 0.34 * (1 - t * 0.65),
    () => 0.14,
    new THREE.Vector3(1, 0, 0),
    (t, out) => out.setHex(0x9c7638).lerp(new THREE.Color(0xe6be6c), t)
  );
  const sculptedMaskGeo = maskBuilder.build();
  disposables.push(sculptedMaskGeo);

  function createCeremonialMaskPillar(x: number, z: number, height: number, yaw: number): THREE.Group {
    const g = new THREE.Group();
    const y = groundHeightAt(x, z);
    g.position.set(x, y - 0.35, z);
    g.rotation.y = yaw;

    const pb = new OrganicMeshBuilder();
    pb.addSculptedBoulder(new THREE.Vector3(0, 0.45, 0), 1.55, 0.82, 1.55, 0.16, 0x2c323a, 0x5c6e60, 2, x + z, true);
    pb.addTube(
      [
        new THREE.Vector3(0, 0.55, 0),
        new THREE.Vector3(0, height * 0.5, 0),
        new THREE.Vector3(0, height, 0),
      ],
      (t) => 0.78 - t * 0.16,
      (t, _a, out) => out.setHex(0x2a3038).lerp(new THREE.Color(0x4f665d), t * 0.85),
      9
    );
    // Crown collar
    pb.addSculptedBoulder(new THREE.Vector3(0, height * 0.96, 0), 0.98, 0.38, 0.98, 0.12, 0x3b444a, 0x6f7f75, 1, x * 2, true);
    const pillarGeo = pb.build();
    disposables.push(pillarGeo);
    const pillarMesh = new THREE.Mesh(pillarGeo, mossyBasaltMat);
    pillarMesh.castShadow = true;
    pillarMesh.receiveShadow = true;
    g.add(pillarMesh);

    const maskY = height * 0.72;
    const maskMesh = new THREE.Mesh(sculptedMaskGeo, agedBronzeMat);
    maskMesh.position.set(0, maskY, 0.58);
    maskMesh.castShadow = true;
    g.add(maskMesh);

    // Protruding jade eye-cylinders seated inside bronze eye sockets
    for (const sx of [-1, 1]) {
      const socket = new THREE.Mesh(shared.cylGeo, shared.bronzeMat);
      socket.scale.set(0.46, 0.28, 0.46);
      socket.rotation.x = Math.PI / 2;
      socket.position.set(sx * 0.56, maskY + 0.08, 0.92);
      g.add(socket);

      const eye = new THREE.Mesh(shared.cylGeo, shared.jadeMat);
      eye.scale.set(0.3, 0.52, 0.3);
      eye.rotation.x = Math.PI / 2;
      eye.position.set(sx * 0.56, maskY + 0.08, 1.08);
      g.add(eye);
    }

    return g;
  }

  // =========================================================================
  // 1. SITE A: SUNKEN PRE-SECT CEREMONIAL CITY (z = 432, x = cx - 44)
  // =========================================================================
  {
    const cityZ = 432;
    const cityCx = pathCenterXAtZ(cityZ);
    const cityX = cityCx - 44;
    const cityY = groundHeightAt(cityX, cityZ);

    // Sunken plaza flagstones + taller ruined retaining wall bastions
    const cityBuilder = new OrganicMeshBuilder();
    const wallSegments = [
      { ox: -14.2, oz: -7.2, rx: 1.8, ry: 4.8, rz: 6.4 },
      { ox: -14.2, oz: 7.4, rx: 1.8, ry: 4.1, rz: 5.8 },
      { ox: -5.5, oz: -13.8, rx: 6.6, ry: 3.6, rz: 1.6 },
      { ox: 6.2, oz: -13.2, rx: 5.0, ry: 2.5, rz: 1.5 },
      { ox: -5.2, oz: 13.8, rx: 6.0, ry: 2.8, rz: 1.5 },
      { ox: 6.8, oz: 13.0, rx: 4.4, ry: 1.8, rz: 1.4 },
    ];
    wallSegments.forEach((w, idx) => {
      cityBuilder.addSculptedBoulder(
        new THREE.Vector3(w.ox, w.ry * 0.48 - 0.5, w.oz),
        w.rx,
        w.ry,
        w.rz,
        0.18,
        0x2a2f38,
        0x5a6e59,
        2,
        432 + idx * 3.1,
        true
      );
    });
    for (let sx = -2; sx <= 2; sx++) {
      for (let sz = -2; sz <= 2; sz++) {
        cityBuilder.addSculptedBoulder(
          new THREE.Vector3(sx * 4.1, -0.18, sz * 4.1),
          1.85,
          0.32,
          1.85,
          0.08,
          0x373c45,
          0x636b64,
          1,
          sx * 5 + sz * 7 + 11,
          true
        );
      }
    }
    const cityGeo = cityBuilder.build();
    disposables.push(cityGeo);
    const cityMesh = new THREE.Mesh(cityGeo, mossyBasaltMat);
    cityMesh.position.set(cityX, cityY, cityZ);
    cityMesh.receiveShadow = true;
    cityMesh.castShadow = true;
    group.add(cityMesh);

    // Thick creeping gnarled roots draping closely down the western retaining bastions
    const cityRoots = new OrganicMeshBuilder();
    for (let r = 0; r < 5; r++) {
      const rz = -9 + r * 4.5;
      cityRoots.addTube(
        [
          new THREE.Vector3(-13.8, 5.2, rz),
          new THREE.Vector3(-12.8, 3.0, rz + 0.7),
          new THREE.Vector3(-12.2, 1.2, rz - 0.4),
          new THREE.Vector3(-11.3, -0.2, rz + 0.2),
        ],
        (t) => 0.36 * (1 - t * 0.58),
        (t, _a, out) => out.setHex(0x3a2c22).lerp(new THREE.Color(0x4a6b44), t),
        7
      );
    }
    const rootGeo = cityRoots.build();
    disposables.push(rootGeo);
    const rootMesh = new THREE.Mesh(rootGeo, rootMat);
    rootMesh.position.set(cityX, cityY, cityZ);
    group.add(rootMesh);

    // Twin Monumental Ceremonial Mask Pillars framing the western court
    group.add(createCeremonialMaskPillar(cityX - 7.5, cityZ - 6.8, 9.2, Math.PI * 0.36));
    group.add(createCeremonialMaskPillar(cityX - 7.5, cityZ + 6.8, 8.0, Math.PI * 0.62));

    // Stepped Altar Dais + Sculpted 3-Legged Ritual Bronze Ding with Loop Handles
    const altarLower = new THREE.Mesh(shared.boxGeo, shared.darkStoneMat);
    altarLower.scale.set(7.4, 0.85, 7.4);
    altarLower.position.set(cityX, cityY + 0.15, cityZ);
    altarLower.receiveShadow = true;
    group.add(altarLower);

    const altarPlinth = new THREE.Mesh(shared.boxGeo, shared.darkStoneMat);
    altarPlinth.scale.set(5.8, 1.15, 5.8);
    altarPlinth.position.set(cityX, cityY + 0.68, cityZ);
    altarPlinth.receiveShadow = true;
    group.add(altarPlinth);

    const dingBuilder = new OrganicMeshBuilder();
    // Flared belly profile for ritual ding cauldron
    dingBuilder.addTube(
      [
        new THREE.Vector3(0, 0.65, 0),
        new THREE.Vector3(0, 1.25, 0),
        new THREE.Vector3(0, 1.85, 0),
        new THREE.Vector3(0, 2.08, 0),
      ],
      (t) => (t < 0.35 ? 1.05 + t * 0.9 : t < 0.8 ? 1.36 - (t - 0.35) * 0.3 : 1.38),
      (t, _a, out) => out.setHex(0x3f5e50).lerp(new THREE.Color(0xb88b44), t * 0.65),
      14
    );
    // 3 arched bronze tripod legs + twin upright ceremonial loop-ears (er)
    for (let leg = 0; leg < 3; leg++) {
      const a = (leg / 3) * Math.PI * 2 + 0.4;
      dingBuilder.addTube(
        [
          new THREE.Vector3(Math.cos(a) * 0.95, 0.85, Math.sin(a) * 0.95),
          new THREE.Vector3(Math.cos(a) * 1.15, 0.4, Math.sin(a) * 1.15),
          new THREE.Vector3(Math.cos(a) * 0.9, 0.0, Math.sin(a) * 0.9),
        ],
        (t) => 0.28 * (1 - t * 0.35),
        (_t, _a, out) => out.setHex(0x4b6e5e),
        7
      );
    }
    for (const sz of [-1, 1]) {
      dingBuilder.addTube(
        [
          new THREE.Vector3(0, 1.95, sz * 1.25),
          new THREE.Vector3(0, 2.75, sz * 1.38),
          new THREE.Vector3(0, 2.75, sz * 0.92),
          new THREE.Vector3(0, 1.95, sz * 0.95),
        ],
        () => 0.16,
        (_t, _a, out) => out.setHex(0xc4954b),
        6
      );
    }
    const dingGeo = dingBuilder.build();
    disposables.push(dingGeo);
    const dingMesh = new THREE.Mesh(dingGeo, agedBronzeMat);
    dingMesh.position.set(cityX, cityY + 1.2, cityZ);
    dingMesh.castShadow = true;
    group.add(dingMesh);

    // Pulse-reactive Nine-Ring Star-Script tablet on the east altar face
    createPulseGlyphSlab(
      group,
      cityX + 2.94,
      cityY + 0.72,
      cityZ,
      cityX + 2.94,
      cityZ,
      0.16,
      1.05,
      1.8,
      0,
      0,
      0.24
    );

    // Flagstone spur-path from Mortal Road -> Buried City -> Sunken Observatory
    for (let s = 0; s < 8; s++) {
      const t = s / 7;
      const sx = cityCx - 8.5 - t * 26.5;
      const sz = 436 - t * 4 + Math.sin(t * Math.PI) * 2.5;
      const sy = groundHeightAt(sx, sz);
      const step = new THREE.Mesh(shared.cylGeo, shared.darkStoneMat);
      step.scale.set(1.5, 0.36, 1.25);
      step.position.set(sx, sy + 0.02, sz);
      step.rotation.y = s * 0.35;
      step.receiveShadow = true;
      group.add(step);
    }
    for (let s = 1; s < 7; s++) {
      const t = s / 7;
      const sx = cityX + t * (pathCenterXAtZ(388) - 34 - cityX);
      const sz = cityZ - t * (cityZ - 388);
      const sy = groundHeightAt(sx, sz);
      const step = new THREE.Mesh(shared.cylGeo, shared.darkStoneMat);
      step.scale.set(1.4, 0.38, 1.2);
      step.position.set(sx, sy + 0.02, sz);
      step.rotation.y = s * 0.4;
      group.add(step);
    }
  }

  // =========================================================================
  // 2. SITE B: TOMB ROAD, CHISELED-FLAT GUARDIANS & INSIDE-SEALED VAULT (z = 336)
  // =========================================================================
  {
    const tombZ = 336;
    const tombCx = pathCenterXAtZ(tombZ);
    const tombCenterX = tombCx - 38;
    const gateX = tombCx - 46.5;
    const gateY = groundHeightAt(gateX, tombZ);

    // Sculpted Basalt Guardian Bust with deliberately sheared-flat face & hollowed chest emblem (zero protruding patches)
    const defacedBuilder = new OrganicMeshBuilder();
    defacedBuilder.addSculptedBoulder(new THREE.Vector3(0, 0.32, 0), 1.05, 0.62, 1.05, 0.12, 0x2c3038, 0x555b61, 2, 31.1, true);
    defacedBuilder.addTube(
      [new THREE.Vector3(0, 0.55, 0), new THREE.Vector3(0, 1.65, 0), new THREE.Vector3(0, 2.48, 0)],
      (t) => 0.66 - t * 0.15,
      (t, _a, out) => out.setHex(0x333840).lerp(new THREE.Color(0x5c6269), t),
      9
    );
    defacedBuilder.addSculptedBoulder(new THREE.Vector3(0, 2.25, 0), 0.78, 0.36, 0.54, 0.12, 0x383d46, 0x62686e, 1, 33.4);
    // Flat-sheared head silhouette (thin back-weighted wedge with pale scraped basalt face plane)
    const headIco = new THREE.SphereGeometry(0.42, 10, 8);
    headIco.scale(0.95, 1.05, 0.75);
    const hPos = headIco.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < hPos.count; vi++) {
      if (hPos.getZ(vi) > 0.04) {
        hPos.setZ(vi, 0.04); // Razor-flat chiseled-away face plane!
      }
    }
    headIco.computeVertexNormals();
    disposables.push(headIco);
    const defacedGeo = defacedBuilder.build();
    disposables.push(defacedGeo);

    // Processional Tomb Road flagstones
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const px = tombCx - 12 - t * 30;
      const pz = 344 - t * 8;
      const py = groundHeightAt(px, pz);
      const paver = new THREE.Mesh(shared.boxGeo, shared.darkStoneMat);
      paver.scale.set(2.4, 0.3, 3.4);
      paver.position.set(px, py + 0.04, pz);
      paver.rotation.y = 0.25;
      paver.receiveShadow = true;
      group.add(paver);
    }

    // 6 Chiseled-Flat Guardians facing inward along the Tomb Road
    for (let gIdx = 0; gIdx < 3; gIdx++) {
      const t = (gIdx + 0.4) / 3;
      const sx = tombCx - 18 - t * 20;
      const szBase = 342 - t * 6;
      for (const sideZ of [-3.2, 3.2]) {
        const gz = szBase + sideZ;
        const gy = groundHeightAt(sx, gz);
        const statue = new THREE.Group();
        statue.position.set(sx, gy - 0.1, gz);
        statue.rotation.y = sideZ > 0 ? Math.PI : 0;
        const body = new THREE.Mesh(defacedGeo, mossyBasaltMat);
        body.castShadow = true;
        statue.add(body);

        const shearedHead = new THREE.Mesh(headIco, shared.darkStoneMat);
        shearedHead.position.set(0, 2.86, 0.02);
        shearedHead.castShadow = true;
        statue.add(shearedHead);
        group.add(statue);
      }
    }

    // Hillside Cliff Outcrop & Monumental Vault Arch framing the enterable subterranean sanctuary
    const cliffBuilder = new OrganicMeshBuilder();
    cliffBuilder.addSculptedBoulder(new THREE.Vector3(-2.6, 10.6, 0), 4.6, 3.2, 8.6, 0.24, 0x2a2f38, 0x576158, 2, 336.4, true);
    cliffBuilder.addSculptedBoulder(new THREE.Vector3(-2.2, 5.2, -7.8), 3.6, 5.6, 3.4, 0.24, 0x2e343e, 0x5b695e, 2, 339.2, true);
    cliffBuilder.addSculptedBoulder(new THREE.Vector3(-2.2, 5.0, 7.8), 3.5, 5.4, 3.4, 0.24, 0x2e343e, 0x5b695e, 2, 341.8, true);
    const cliffGeo = cliffBuilder.build();
    disposables.push(cliffGeo);
    const cliffMesh = new THREE.Mesh(cliffGeo, mossyBasaltMat);
    cliffMesh.position.set(gateX, gateY - 0.4, tombZ);
    cliffMesh.castShadow = true;
    cliffMesh.receiveShadow = true;
    group.add(cliffMesh);

    const portalGroup = new THREE.Group();
    portalGroup.position.set(gateX + 1.4, gateY, tombZ);
    portalGroup.rotation.y = 0.16;

    // Dark subterranean interior void visible through the narrow unlatched seam
    const interiorVoid = new THREE.Mesh(shared.boxGeo, chamberVoidMat);
    interiorVoid.scale.set(0.8, 5.7, 4.8);
    interiorVoid.position.set(-1.1, 2.85, 0);
    portalGroup.add(interiorVoid);

    for (const sz of [-3.2, 3.2]) {
      const jamb = new THREE.Mesh(shared.boxGeo, shared.darkStoneMat);
      jamb.scale.set(2.3, 6.6, 1.35);
      jamb.position.set(0, 3.1, sz);
      jamb.castShadow = true;
      portalGroup.add(jamb);
    }
    const lintel = new THREE.Mesh(shared.boxGeo, shared.darkStoneMat);
    lintel.scale.set(2.7, 1.75, 8.4);
    lintel.position.set(0.15, 6.78, 0);
    lintel.castShadow = true;
    portalGroup.add(lintel);

    // Twin bronze-clad doors parted slightly (0.45m seam) against an interior bronze cross-bar!
    for (const sz of [-1.45, 1.45]) {
      const leaf = new THREE.Mesh(shared.boxGeo, solidPatinaBronzeMat);
      leaf.scale.set(0.68, 5.8, 2.35);
      leaf.position.set(-0.22, 2.8, sz);
      portalGroup.add(leaf);
    }
    // Massive interior bronze locking bar & jade wedge clearly visible INSIDE the threshold gap
    const innerBar = new THREE.Mesh(shared.boxGeo, shared.bronzeMat);
    innerBar.scale.set(0.45, 0.56, 5.4);
    innerBar.position.set(-0.74, 2.65, 0);
    portalGroup.add(innerBar);

    const innerJadeLock = new THREE.Mesh(shared.boxGeo, shared.jadeMat);
    innerJadeLock.scale.set(0.32, 0.85, 0.24);
    innerJadeLock.position.set(-0.62, 2.65, 0);
    portalGroup.add(innerJadeLock);

    // Pulse-reactive Nine-Ring Star-Script frieze properly mounted flush on the front face of the lintel!
    createPulseGlyphSlab(
      portalGroup,
      1.52,
      6.78,
      0,
      gateX + 2.9,
      tombZ,
      0.16,
      1.3,
      2.6,
      0,
      0,
      0.24
    );

    group.add(portalGroup);

    // Trail markers north toward Observatory
    for (let s = 1; s < 6; s++) {
      const t = s / 6;
      const sx = tombCenterX + (pathCenterXAtZ(388) - 34 - tombCenterX) * (1 - t);
      const sz = 388 - t * (388 - 336);
      const sy = groundHeightAt(sx, sz);
      const marker = new THREE.Mesh(shared.cylGeo, shared.stoneMat);
      marker.scale.set(1.2, 0.35, 1.1);
      marker.position.set(sx, sy + 0.02, sz);
      group.add(marker);
    }
  }

  // =========================================================================
  // 3. SITE C: COLLAPSED HYDRAULIC AQUEDUCT & DRY RESERVOIR (z = 446, x = cx + 46)
  // =========================================================================
  {
    const aqZ = 446;
    const aqCx = pathCenterXAtZ(aqZ);
    const basinX = aqCx + 44;
    const basinY = groundHeightAt(basinX, aqZ);

    const basinGroup = new THREE.Group();
    basinGroup.position.set(basinX, basinY, aqZ);

    const wallSpecs = [
      { x: 0, z: -6.2, sx: 12.8, sy: 1.9, sz: 1.35 },
      { x: 0, z: 6.2, sx: 12.8, sy: 1.9, sz: 1.35 },
      { x: 6.2, z: 0, sx: 1.35, sy: 2.2, sz: 12.8 },
      { x: -6.2, z: -3.9, sx: 1.35, sy: 1.9, sz: 5.0 },
      { x: -6.2, z: 3.9, sx: 1.35, sy: 1.9, sz: 5.0 },
    ];
    for (const ws of wallSpecs) {
      const wMesh = new THREE.Mesh(shared.boxGeo, shared.darkStoneMat);
      wMesh.scale.set(ws.sx, ws.sy, ws.sz);
      wMesh.position.set(ws.x, ws.sy * 0.38 - 0.3, ws.z);
      wMesh.castShadow = true;
      wMesh.receiveShadow = true;
      basinGroup.add(wMesh);

      // Weathered mossy basalt coping cap (no jarring white contrast stripes)
      const cap = new THREE.Mesh(shared.boxGeo, solidPatinaBronzeMat);
      cap.scale.set(ws.sx + 0.18, 0.22, ws.sz + 0.18);
      cap.position.set(ws.x, ws.sy * 0.88 - 0.2, ws.z);
      basinGroup.add(cap);
    }

    const floor = new THREE.Mesh(shared.boxGeo, shared.darkStoneMat);
    floor.scale.set(11.4, 0.45, 11.4);
    floor.position.y = -0.35;
    floor.receiveShadow = true;
    basinGroup.add(floor);

    // Dry reservoir silt & moss mound inside empty basin
    const siltBuilder = new OrganicMeshBuilder();
    siltBuilder.addSculptedBoulder(new THREE.Vector3(1.5, -0.1, 1.2), 3.2, 0.55, 2.8, 0.16, 0x3b4436, 0x627355, 1, 446.2, true);
    siltBuilder.addSculptedBoulder(new THREE.Vector3(-2.1, -0.12, -1.8), 2.4, 0.45, 2.2, 0.16, 0x3b4436, 0x5c6b4f, 1, 448.1, true);
    const siltGeo = siltBuilder.build();
    disposables.push(siltGeo);
    basinGroup.add(new THREE.Mesh(siltGeo, mossyBasaltMat));

    // Toothed Bronze Sluice Gate facing west toward the valley river
    for (const sz of [-1.28, 1.28]) {
      const frame = new THREE.Mesh(shared.boxGeo, solidPatinaBronzeMat);
      frame.scale.set(0.65, 3.2, 0.45);
      frame.position.set(-6.2, 1.15, sz);
      basinGroup.add(frame);
    }
    const sluiceBeam = new THREE.Mesh(shared.boxGeo, shared.bronzeMat);
    sluiceBeam.scale.set(0.88, 0.5, 3.3);
    sluiceBeam.position.set(-6.2, 2.58, 0);
    basinGroup.add(sluiceBeam);
    for (let tooth = -2; tooth <= 2; tooth++) {
      const bar = new THREE.Mesh(shared.cylGeo, solidPatinaBronzeMat);
      bar.scale.set(0.16, 1.7, 0.16);
      bar.position.set(-6.2, 1.55, tooth * 0.42);
      basinGroup.add(bar);
    }
    group.add(basinGroup);

    createPulseGlyphSlab(
      group,
      basinX - 5.45,
      basinY + 1.05,
      aqZ - 2.6,
      basinX - 5.45,
      aqZ - 2.6,
      0.16,
      1.1,
      1.1,
      0,
      0,
      0.22
    );

    // 5-Span Ruined Vaulted Stone Aqueduct Arcade sweeping broadside along eastern terrace behind the dry reservoir
    const dirX = 0.08;
    const dirZ = -0.997;
    const yawAngle = Math.atan2(-dirZ, dirX);
    const pierStep = 5.1;
    const arcOriginX = basinX + 7.2;
    const arcOriginZ = aqZ + 8.5;

    const pierCoords: Array<{ px: number; pz: number; py: number; minFootY: number }> = [];
    let maxPierGroundY = -Infinity;
    for (let p = 0; p < 5; p++) {
      const dist = p * pierStep;
      const px = arcOriginX + dirX * dist;
      const pz = arcOriginZ + dirZ * dist;
      const py = groundHeightAt(px, pz);
      const minFootY = Math.min(
        py,
        groundHeightAt(px - 1.6, pz - 1.2),
        groundHeightAt(px + 1.6, pz + 1.2),
        groundHeightAt(px - 1.6, pz + 1.2),
        groundHeightAt(px + 1.6, pz - 1.2)
      );
      pierCoords.push({ px, pz, py, minFootY });
      if (py > maxPierGroundY) maxPierGroundY = py;
    }
    const archDeckY = Math.max(basinY + 6.4, maxPierGroundY + 3.2);

    const archBuilder = new OrganicMeshBuilder();
    const archPts: THREE.Vector3[] = [];
    for (let a = 0; a <= 10; a++) {
      const u = a / 10 - 0.5;
      archPts.push(new THREE.Vector3(u * pierStep, Math.cos(u * Math.PI) * 1.85 - 1.85, 0));
    }
    archBuilder.addTube(
      archPts,
      () => 0.52,
      (t, _a, out) => out.setHex(0x3a404a).lerp(new THREE.Color(0x6c756b), Math.sin(t * Math.PI)),
      7
    );
    const archRibGeo = archBuilder.build();
    disposables.push(archRibGeo);

    for (let p = 0; p < 5; p++) {
      const { px, pz, py, minFootY } = pierCoords[p];
      const pierBottom = minFootY - 3.0;
      const pierH = Math.max(1.2, archDeckY - pierBottom);

      const pier = new THREE.Mesh(shared.boxGeo, shared.darkStoneMat);
      pier.scale.set(1.75, pierH, 2.45);
      pier.position.set(px, pierBottom + pierH * 0.5, pz);
      pier.rotation.y = yawAngle;
      pier.castShadow = true;
      pier.receiveShadow = true;
      group.add(pier);

      // Wide stepped basalt plinth anchored deep into surrounding slope
      const plinthTop = py + 0.65;
      const plinthH = Math.max(1.8, plinthTop - pierBottom);
      const plinth = new THREE.Mesh(shared.boxGeo, mossyBasaltMat);
      plinth.scale.set(2.45, plinthH, 3.15);
      plinth.position.set(px, pierBottom + plinthH * 0.5, pz);
      plinth.rotation.y = yawAngle;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      group.add(plinth);

      if (p < 4 && p !== 1) {
        const { px: nextPx, pz: nextPz } = pierCoords[p + 1];
        const midX = (px + nextPx) * 0.5;
        const midZ = (pz + nextPz) * 0.5;

        const arch = new THREE.Mesh(archRibGeo, mossyBasaltMat);
        arch.position.set(midX, archDeckY - 0.18, midZ);
        arch.rotation.y = yawAngle;
        arch.castShadow = true;
        group.add(arch);

        const span = new THREE.Mesh(shared.boxGeo, shared.darkStoneMat);
        span.scale.set(pierStep + 0.55, 0.95, 2.4);
        span.position.set(midX, archDeckY + 0.25, midZ);
        span.rotation.y = yawAngle;
        span.castShadow = true;
        group.add(span);

        for (const sideOff of [-0.98, 0.98]) {
          const lip = new THREE.Mesh(shared.boxGeo, mossyBasaltMat);
          lip.scale.set(pierStep + 0.55, 0.52, 0.32);
          lip.position.set(
            midX - Math.sin(yawAngle) * sideOff,
            archDeckY + 0.9,
            midZ + Math.cos(yawAngle) * sideOff
          );
          lip.rotation.y = yawAngle;
          group.add(lip);
        }
      } else if (p === 1) {
        const midDist = 1.5 * pierStep;
        const midX = arcOriginX + dirX * midDist;
        const midZ = arcOriginZ + dirZ * midDist;
        const debris = new THREE.Mesh(shared.boxGeo, shared.darkStoneMat);
        debris.scale.set(3.4, 1.15, 2.2);
        debris.position.set(midX, groundHeightAt(midX, midZ) - 0.15, midZ);
        debris.rotation.set(0.2, yawAngle + 0.35, -0.3);
        debris.castShadow = true;
        group.add(debris);
      }
    }
  }

  // =========================================================================
  // 4. REUSED ANCIENT MASONRY IN CURRENT MORTAL VILLAGE (z = 510 & z = 468)
  // =========================================================================
  {
    const reuseZ = 510;
    const reuseX = pathCenterXAtZ(reuseZ) - 10.2;
    const reuseY = groundHeightAt(reuseX, reuseZ);

    const mortalWall = new THREE.Mesh(shared.boxGeo, shared.stoneMat);
    mortalWall.scale.set(1.3, 1.4, 4.6);
    mortalWall.position.set(reuseX, reuseY + 0.45, reuseZ);
    mortalWall.receiveShadow = true;
    group.add(mortalWall);

    const scavengedBlock = new THREE.Mesh(shared.boxGeo, solidPatinaBronzeMat);
    scavengedBlock.scale.set(1.42, 0.96, 1.35);
    scavengedBlock.position.set(reuseX + 0.08, reuseY + 0.35, reuseZ + 0.4);
    scavengedBlock.rotation.set(0.08, 0.04, 0.12);
    group.add(scavengedBlock);

    createPulseGlyphSlab(
      group,
      reuseX + 0.81,
      reuseY + 0.36,
      reuseZ + 0.4,
      reuseX + 0.81,
      reuseZ + 0.4,
      0.08,
      0.78,
      0.96,
      0.04,
      0.08,
      0.18
    );

    const pierStoneZ = 468;
    const pierStoneX = pathCenterXAtZ(pierStoneZ) + 12.2;
    const pierStoneY = groundHeightAt(pierStoneX, pierStoneZ);
    const bridgeBaseBlock = new THREE.Mesh(shared.boxGeo, shared.darkStoneMat);
    bridgeBaseBlock.scale.set(1.8, 0.85, 1.6);
    bridgeBaseBlock.position.set(pierStoneX, pierStoneY + 0.18, pierStoneZ - 2.1);
    bridgeBaseBlock.rotation.y = 0.42;
    group.add(bridgeBaseBlock);
  }

  function update(
    elapsed: number,
    brightnessScale: number,
    pulseWaveTimer: number,
    playerX: number,
    playerZ: number
  ): void {
    const pulseBoost = pulseWaveTimer > 0 ? Math.sin(Math.min(1, pulseWaveTimer) * Math.PI) * 1.15 : 0;
    for (let i = 0; i < pulseEntries.length; i++) {
      const e = pulseEntries[i];
      const dist = Math.hypot(playerX - e.x, playerZ - e.z);
      const proximity = Math.max(0, 1 - dist / 18);
      const shimmer = 0.06 * Math.sin(elapsed * 2.1 + i * 1.3);
      e.mat.emissiveIntensity =
        (e.baseIntensity + proximity * 0.45 + pulseBoost * (0.45 + 0.55 * proximity) + shimmer) *
        brightnessScale;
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
