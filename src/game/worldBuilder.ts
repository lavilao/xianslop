import * as THREE from 'three';
import {
  OrganicMeshBuilder,
  applyRimLitOrganicShader,
  applyStratifiedRockShader,
  createDriftingMistMaterial,
  createFlowingRiverMaterial,
  createGodRayMaterial,
} from './organicGeo';
import {
  APEX_ALTAR_X,
  DIVINE_COURT_Z,
  EXPLORATION_SITES,
  RELIC_SECRETS,
  SPIRIT_UPDRAFTS,
  getRealmIndexAtZ,
  groundHeightAt,
  pathCenterXAtZ,
} from './worldData';
import {
  buildBambooClumpGeo,
  buildChineseRoofGeo,
  buildGnarledTreeGeos,
  buildRelicShrineDetails,
  buildStoneArchBridgeGroup,
  buildTraditionalHouseGroup,
} from './xianxiaModels';
import { buildRegionalCivilizations } from './civilizationsBuilder';
import { buildOuterContinent } from './continentBuilder';
import { createExpandedRealms } from './expandedRealmsBuilder';
import { buildLivingWorld } from './livingWorld';
import { buildMortalAntiquity } from './mortalAntiquityBuilder';
import { buildMortalLifeExtensions } from './mortalLifeBuilder';
import { createMythicSkyAndEvents } from './mythicCreatures';
import { buildWorldEventsSystem } from './worldEventsSystem';
import { buildVerticalityWorld } from './verticalityBuilder';
import type { ProceduralTextureSet } from './textures';

export interface WorldVisualRig {
  group: THREE.Group;
  relicMeshes: Map<string, { group: THREE.Group; orb: THREE.Mesh; ring: THREE.Mesh }>;
  updraftGroups: THREE.Group[];
  astrolabeRings: THREE.Mesh[];
  floatingSwords: THREE.Group[];
  update: (
    elapsed: number,
    discoveredIds: string[],
    brightnessScale: number,
    pulseWaveTimer?: number,
    playerX?: number,
    playerZ?: number,
    playerDashing?: boolean,
    windStrength?: number,
    dt?: number,
    nightFactor?: number,
    activatedPuzzleNodeIds?: ReadonlyArray<string>,
    solvedPuzzleIds?: ReadonlyArray<string>,
    discoveredEggIds?: ReadonlyArray<string>
  ) => void;
  dispose: () => void;
}

export function buildFiveRealmsWorld(textures: ProceduralTextureSet): WorldVisualRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const relicMeshes = new Map<string, { group: THREE.Group; orb: THREE.Mesh; ring: THREE.Mesh }>();
  const updraftGroups: THREE.Group[] = [];
  const astrolabeRings: THREE.Mesh[] = [];
  const floatingSwords: THREE.Group[] = [];
  const godRayMats: THREE.ShaderMaterial[] = [];
  const waterfallMats: THREE.ShaderMaterial[] = [];
  const mistMats: THREE.ShaderMaterial[] = [];

  // Calibrated matte & subtle-sheen materials (zero plastic glare)
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stoneMap,
    bumpMap: textures.stoneBump,
    bumpScale: 0.14,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.15,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b4156,
    map: textures.stoneMap,
    bumpMap: textures.stoneBump,
    bumpScale: 0.18,
    roughness: 0.91,
    metalness: 0.04,
    envMapIntensity: 0.18,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xf1ece1,
    map: textures.stoneMap,
    roughness: 0.74,
    metalness: 0.02,
    envMapIntensity: 0.24,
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
    roughness: 0.6,
    metalness: 0.04,
    envMapIntensity: 0.28,
  });
  const jadeMat = new THREE.MeshStandardMaterial({
    color: 0x3ac9a8,
    map: textures.jadeRuneMap,
    roughness: 0.48,
    metalness: 0.05,
    envMapIntensity: 0.34,
    emissive: new THREE.Color(0x13594a),
    emissiveIntensity: 0.3,
  });
  applyRimLitOrganicShader(jadeMat, 0x7ef9e0, 0.28);

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xc2934b,
    roughness: 0.48,
    metalness: 0.65,
    envMapIntensity: 0.55,
  });
  const rustedIronMat = new THREE.MeshStandardMaterial({
    color: 0x4f4541,
    roughness: 0.86,
    metalness: 0.32,
    envMapIntensity: 0.25,
  });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe08a,
    roughness: 0.48,
    metalness: 0.56,
    envMapIntensity: 0.42,
    emissive: new THREE.Color(0xffb84d),
    emissiveIntensity: 0.36,
  });
  const imperialRoofMat = new THREE.MeshStandardMaterial({
    color: 0xe6b64c,
    roughness: 0.56,
    metalness: 0.34,
    envMapIntensity: 0.32,
    emissive: new THREE.Color(0x6b450f),
    emissiveIntensity: 0.22,
  });
  const jadePoolWaterMat = createFlowingRiverMaterial(0x165a5e, 0x3bd4c2, 0xbefcf0, 0.35);
  waterfallMats.push(jadePoolWaterMat);
  const warmPaperMat = new THREE.MeshStandardMaterial({
    color: 0xd9a86c,
    emissive: new THREE.Color(0xc47a32),
    emissiveIntensity: 0.36,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.08,
  });
  const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd17a });
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.48,
  });
  const organicVertexMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.16,
  });
  applyStratifiedRockShader(organicVertexMat, 1.15, 0x162d3d, 0.08);

  const organicFoliageMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  applyRimLitOrganicShader(organicFoliageMat, 0xffd4a6, 0.24);

  const roofTileMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.roofTileMap,
    bumpMap: textures.roofTileBump,
    bumpScale: 0.14,
    roughness: 0.44,
    metalness: 0.22,
    envMapIntensity: 0.42,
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
    imperialRoofMat,
    jadePoolWaterMat,
    warmPaperMat,
    lanternGlowMat,
    contactShadowMat,
    organicVertexMat,
    organicFoliageMat,
    roofTileMat
  );

  // Coiling Golden Dragon helical ornament geometry for Divine Court / Jade Palace pillars
  const dragonCoilBuilder = new OrganicMeshBuilder();
  const dragonCoilPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 26; i++) {
    const u = i / 26;
    const ang = u * Math.PI * 5.2;
    dragonCoilPts.push(new THREE.Vector3(Math.cos(ang) * 0.76, u * 9.4, Math.sin(ang) * 0.76));
  }
  dragonCoilBuilder.addTube(
    dragonCoilPts,
    (t) => 0.14 + Math.sin(t * Math.PI) * 0.08,
    (t, _a, out) => out.setHex(0xc99334).lerp(new THREE.Color(0xffe08a), t),
    7
  );
  dragonCoilBuilder.addSculptedBoulder(dragonCoilPts[dragonCoilPts.length - 1], 0.32, 0.24, 0.42, 0.15, 0xd49d3b, 0xffe49c, 1, 9.1);
  const dragonCoilGeo = dragonCoilBuilder.build();
  disposables.push(dragonCoilGeo);

  // Helper: Crisp Imperial Gold-on-Crimson Plaque (CanvasTexture SRGBColorSpace)
  function createImperialPlaque(text: string, width = 5.4, height = 1.65): THREE.Mesh {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#4b1111';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#e6b84d';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.strokeStyle = '#ffd97d';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 476, 124);
    ctx.fillStyle = '#ffe38f';
    ctx.font = 'bold 74px "Noto Serif SC", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 84);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    const pGeo = new THREE.PlaneGeometry(width, height);
    const pMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.6,
      metalness: 0.15,
      emissive: new THREE.Color(0xffcf6b),
      emissiveMap: tex,
      emissiveIntensity: 0.48,
      envMapIntensity: 0.2,
    });
    disposables.push(tex, pGeo, pMat);
    return new THREE.Mesh(pGeo, pMat);
  }

  // =========================================================================
  // 1. CONTINUOUS SCULPTED FIVE-REALM TERRAIN (WIDENED OPEN VALLEYS + BRANCHING SITES)
  // =========================================================================
  const terrainWidth = 380;
  const terrainLength = 1480;
  const terrainGeo = new THREE.PlaneGeometry(terrainWidth, terrainLength, 140, 440);
  terrainGeo.rotateX(-Math.PI / 2);
  terrainGeo.translate(0, 0, -150);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();
  const cPath = new THREE.Color();
  const sanctuarySite = EXPLORATION_SITES.find((s) => s.id === 'immortal-sanctuary-isle');
  const sanctuaryX = sanctuarySite ? sanctuarySite.x : pathCenterXAtZ(-410) + 34;
  const sanctuaryZ = sanctuarySite ? sanctuarySite.z : -410;
  const archiveSite = EXPLORATION_SITES.find((s) => s.id === 'immortal-star-archive');
  const archiveX = archiveSite ? archiveSite.x : pathCenterXAtZ(-468) + 34;
  const archiveZ = archiveSite ? archiveSite.z : -468;
  const westIsleSite = EXPLORATION_SITES.find((s) => s.id === 'immortal-west-archipelago');
  const westIsleX = westIsleSite ? westIsleSite.x : pathCenterXAtZ(-392) - 90;
  const westIsleZ = westIsleSite ? westIsleSite.z : -392;

  const vaultZ = 336;
  const vaultAnchorX = pathCenterXAtZ(vaultZ) - 44;
  const vaultCenterX = vaultAnchorX - 11.2;
  const vaultFloorY = groundHeightAt(vaultAnchorX, vaultZ) - 0.25;

  const eastTerraceSite = EXPLORATION_SITES.find((s) => s.id === 'mortal-east-terraces');
  const eastTerraceY = eastTerraceSite ? groundHeightAt(eastTerraceSite.x, eastTerraceSite.z) : 0;
  const westPassSite = EXPLORATION_SITES.find((s) => s.id === 'mortal-west-pass');
  const westPassY = westPassSite ? groundHeightAt(westPassSite.x, westPassSite.z) : 0;

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const cx = pathCenterXAtZ(vz);
    const vxWorld = vx + cx * 0.15;
    let y = groundHeightAt(vxWorld, vz);

    // Flatten a generous basin beneath the enterable Jiuhuan Chao vault sanctuary (zero grass peeking inside walls)
    const dvx = Math.abs(vxWorld - vaultCenterX);
    const dvz = Math.abs(vz - vaultZ);
    if (dvx < 13.8 && dvz < 11.5) {
      const blendX = Math.min(1, Math.max(0, (dvx - 9.8) / 4.0));
      const blendZ = Math.min(1, Math.max(0, (dvz - 7.8) / 3.7));
      const blend = Math.max(blendX, blendZ);
      const s = blend * blend * (3 - 2 * blend);
      y = vaultFloorY * (1 - s) + y * s;
    }

    // Subtle level rock plateau beneath Cloud-Step Rice Hamlets & Jiuhuan Chao Watchtower
    if (eastTerraceSite) {
      const dEast = Math.hypot(vxWorld - eastTerraceSite.x, vz - eastTerraceSite.z);
      if (dEast < 24) {
        const t = Math.min(1, Math.max(0, (dEast - 14.5) / 9.5));
        const s = t * t * (3 - 2 * t);
        y = eastTerraceY * (1 - s) + y * s;
      }
    }
    if (westPassSite) {
      const dWest = Math.hypot(vxWorld - westPassSite.x, vz - westPassSite.z);
      if (dWest < 20) {
        const t = Math.min(1, Math.max(0, (dWest - 11.5) / 8.5));
        const s = t * t * (3 - 2 * t);
        y = westPassY * (1 - s) + y * s;
      }
    }

    const rIdx = getRealmIndexAtZ(vz);
    const distFromPath = Math.abs(vxWorld - cx);
    const distSanctuary = Math.hypot(vxWorld - sanctuaryX, vz - sanctuaryZ);
    const distArchive = Math.hypot(vxWorld - archiveX, vz - archiveZ);
    const distWestIsle = Math.hypot(vxWorld - westIsleX, vz - westIsleZ);
    const onSideIsle = distSanctuary < 19.5 || distArchive < 19.5 || distWestIsle < 21.5;
    let finalX = vxWorld;
    if (vz < -286 && vz > -556 && distFromPath > 15.5 && !onSideIsle) {
      const sign = vxWorld >= cx ? 1 : -1;
      if (distSanctuary < 27) {
        const st = (distSanctuary - 19.5) / 7.5;
        finalX = sanctuaryX + (vxWorld - sanctuaryX) * (1 - st * 0.45);
        y -= Math.pow(st, 1.2) * 16.0;
      } else if (distArchive < 27) {
        const st = (distArchive - 19.5) / 7.5;
        finalX = archiveX + (vxWorld - archiveX) * (1 - st * 0.45);
        y -= Math.pow(st, 1.2) * 16.0;
      } else if (distWestIsle < 29) {
        const st = (distWestIsle - 21.5) / 7.5;
        finalX = westIsleX + (vxWorld - westIsleX) * (1 - st * 0.45);
        y -= Math.pow(st, 1.2) * 16.0;
      } else {
        const edgeT = Math.min(1, (distFromPath - 15.5) / 13.5);
        // Taper inward beneath the floating causeway so it reads as an asteroid keel over open space
        finalX = cx + sign * (15.5 * (1 - edgeT * 0.82));
        y -= Math.pow(edgeT, 1.15) * 18.0;
      }
    }
    posAttr.setXYZ(i, finalX, y, vz);

    let trailBlend = Math.max(0, 1 - distFromPath / 5.2);
    for (let s = 0; s < EXPLORATION_SITES.length; s++) {
      const site = EXPLORATION_SITES[s];
      const sx = site.x;
      const sd = Math.hypot(vxWorld - sx, vz - site.z);
      if (sd < site.radius * 1.15) {
        trailBlend = Math.max(trailBlend, (1 - sd / (site.radius * 1.15)) * 0.72);
      }
    }

    if (rIdx === 0) {
      cTmp.setHex(0x52613b); // Lush painterly meadow moss-earth
      cPath.setHex(0xa8916c); // Warm packed pilgrim trail
    } else if (rIdx === 1) {
      cTmp.setHex(0x274d3e);
      cPath.setHex(0x6b8b76);
    } else if (rIdx === 2) {
      cTmp.setHex(0x1f1d30);
      cPath.setHex(0x4b496b);
    } else if (rIdx === 3) {
      cTmp.setHex(0x1f253f);
      cPath.setHex(0xd4dceb);
    } else {
      cTmp.setHex(0x887ba3);
      cPath.setHex(0xe8e0f4);
    }

    const rockTint = Math.min(0.25, Math.max(0, (distFromPath - 12) * 0.01));
    cTmp.lerp(cPath, trailBlend * 0.74);
    cTmp.offsetHSL(0, 0, rockTint * 0.22);

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: textures.stoneBump,
    bumpScale: 0.14,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });
  applyStratifiedRockShader(terrainMat, 1.35, 0x162b38, 0.07);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  // Terrain height is already solved analytically by groundHeightAt(); never voxelize the ground plane.
  terrainMesh.userData.noCollide = true;
  group.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // Shared primitive helpers for structural cores
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
  const octGeo = new THREE.OctahedronGeometry(0.5, 0);
  const shadowDiscGeo = new THREE.CircleGeometry(1.0, 20);
  shadowDiscGeo.rotateX(-Math.PI / 2);

  // True 4-sided Concave Flying-Eave Chinese Roofs (Xieshan / Wudian)
  const villageRoofGeo = buildChineseRoofGeo(3.8, 3.1, 1.85, 0.3, 0x202736, 0x45536b, 0xc7954a);
  const sectRoofGeo = buildChineseRoofGeo(3.6, 3.6, 2.15, 0.34, 0x164a3e, 0x3da88c, 0xe8c068);
  const imperialRoofGeo = buildChineseRoofGeo(4.0, 3.4, 2.35, 0.36, 0xb87b1e, 0xf2c95c, 0xfff0b0);
  const sweptRoofGeo = villageRoofGeo;
  disposables.push(boxGeo, cylGeo, octGeo, shadowDiscGeo, villageRoofGeo, sectRoofGeo, imperialRoofGeo);

  // Sculpted Traditional Xianxia Village Dwelling (grounded stone plinth, lattice screens, curved tile roof)
  function createVillageHouse(x: number, z: number, yaw: number, scale = 1): THREE.Group {
    const g = buildTraditionalHouseGroup(
      {
        stoneMat,
        woodMat,
        crimsonMat: crimsonLacquerMat,
        warmPaperMat,
        roofMat: roofTileMat,
        lanternMat: lanternGlowMat,
      },
      {
        boxGeo,
        cylGeo,
        roofGeo: villageRoofGeo,
        octGeo,
      },
      scale * 0.86
    );
    const y = groundHeightAt(x, z);
    g.position.set(x, y - 0.14, z);
    g.rotation.y = yaw;
    return g;
  }

  // Helper: Organic Carved Realm Moon-Gate / Paifang Archway
  function createRealmGate(z: number, isJade: boolean, isDivine = false): THREE.Group {
    const cx = pathCenterXAtZ(z);
    const y = groundHeightAt(cx, z);
    const g = new THREE.Group();
    g.position.set(cx, y - 0.15, z);

    const mb = new OrganicMeshBuilder();
    const baseHex = isDivine ? 0xd9cfe8 : isJade ? 0x266357 : 0x4b4642;
    const topHex = isDivine ? 0xfff3d4 : isJade ? 0x5eead4 : 0x8b7e72;

    // Sculpted flanking monolith pillars via curved tapering tubes + boulder plinths (wide clear sightline)
    for (const sx of [-6.2, 6.2]) {
      mb.addSculptedBoulder(new THREE.Vector3(sx, 0.55, 0), 1.35, 0.9, 1.35, 0.22, baseHex, topHex, 2, z + sx, true);
      const pillarPts = [
        new THREE.Vector3(sx, 0.6, 0),
        new THREE.Vector3(sx * 0.98, 3.8, 0),
        new THREE.Vector3(sx * 0.94, 7.2, 0),
        new THREE.Vector3(sx * 0.91, 9.5, 0),
      ];
      mb.addTube(
        pillarPts,
        (t) => 0.56 - t * 0.14,
        (t, _a, out) => out.setHex(baseHex).lerp(new THREE.Color(topHex), t * 0.85),
        10
      );
    }

    // Arching dragon-horn lintel beam spanning both pillars
    const archPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14 - 0.5; // -0.5..0.5
      const ax = u * 15.6;
      const ay = 7.75 + Math.cos(u * Math.PI) * 0.75 + Math.pow(Math.abs(u) * 2, 2.4) * 0.85;
      archPts.push(new THREE.Vector3(ax, ay, 0));
    }
    mb.addTube(
      archPts,
      (t) => 0.44 - Math.pow(Math.abs(t - 0.5) * 2, 1.5) * 0.24,
      (t, _a, out) => out.setHex(isDivine ? 0xffe08a : isJade ? 0xc2934b : 0x8f2922).lerp(new THREE.Color(topHex), 0.25 * (1 - Math.abs(t - 0.5))),
      8
    );

    const gateGeo = mb.build();
    disposables.push(gateGeo);
    const gateMesh = new THREE.Mesh(gateGeo, isDivine ? goldGlowMat : organicVertexMat);
    gateMesh.castShadow = true;
    gateMesh.receiveShadow = true;
    g.add(gateMesh);

    // Swept upper roof canopy matched to realm roof style
    const gateRoofGeo = isDivine ? imperialRoofGeo : isJade ? sectRoofGeo : villageRoofGeo;
    const cap = new THREE.Mesh(gateRoofGeo, organicVertexMat);
    cap.scale.set(1.68, 0.95, 0.72);
    cap.position.set(0, 8.95, 0);
    cap.castShadow = true;
    g.add(cap);

    // Glowing central jade/gold seal ring
    const seal = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.14, 10, 28), isDivine ? goldGlowMat : jadeMat);
    seal.position.set(0, 8.4, 0.35);
    disposables.push(seal.geometry);
    g.add(seal);

    return g;
  }

  // Helper: Sculpted Giant Ancient Sword (curved fuller, organic bronze crossguard, etched jade vein)
  function createGiantSword(x: number, z: number, height: number, tiltX: number, tiltZ: number, yaw: number): THREE.Group {
    const g = new THREE.Group();
    const y = groundHeightAt(x, z);
    g.position.set(x, y - 0.5, z);
    g.rotation.set(tiltX, yaw, tiltZ);

    const sb = new OrganicMeshBuilder();
    const bladePts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, height * 0.35, 0),
      new THREE.Vector3(0, height * 0.72, 0),
    ];
    sb.addCurvedRibOrBlade(
      bladePts,
      (t) => (0.48 + t * 0.24) * Math.min(1, height * 0.085),
      () => 0.18 * Math.min(1, height * 0.085),
      new THREE.Vector3(0, 0, 1),
      (t, out) => out.setHex(0x3a3538).lerp(new THREE.Color(0x635b5f), t)
    );
    // Swept curved wing-guard
    const guardPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8 - 0.5;
      guardPts.push(new THREE.Vector3(u * 4.4 * Math.min(1, height * 0.09), height * 0.72 + Math.pow(Math.abs(u) * 2, 2) * 0.45, 0));
    }
    sb.addTube(
      guardPts,
      (t) => (0.34 - Math.abs(t - 0.5) * 0.38) * Math.min(1, height * 0.09),
      (_t, _a, out) => out.setHex(0xc4954c),
      7
    );
    // Hilt
    sb.addTube(
      [new THREE.Vector3(0, height * 0.72, 0), new THREE.Vector3(0, height * 0.94, 0)],
      () => 0.22 * Math.min(1, height * 0.09),
      (_t, _a, out) => out.setHex(0x4b2f24),
      7
    );
    const swordGeo = sb.build();
    disposables.push(swordGeo);
    const swordMesh = new THREE.Mesh(swordGeo, organicVertexMat);
    swordMesh.castShadow = true;
    g.add(swordMesh);

    // Glowing jade spirit fuller channel
    const vein = new THREE.Mesh(boxGeo, jadeMat);
    vein.scale.set(0.18 * Math.min(1, height * 0.09), height * 0.62, 0.38 * Math.min(1, height * 0.09));
    vein.position.y = height * 0.38;
    g.add(vein);

    return g;
  }

  // Helper: Sculpted Ornate Relic Shrine (Xumizuo lotus plinth, dragon pillars, canopy eave, brazier)
  function createRelicShrine(relicId: string, x: number, z: number): THREE.Group {
    const g = new THREE.Group();
    const y = groundHeightAt(x, z);
    g.position.set(x, y - 0.05, z);

    const { orb, ring } = buildRelicShrineDetails(g, stoneMat, jadeMat, bronzeMat, goldGlowMat, disposables);

    const cs = new THREE.Mesh(shadowDiscGeo, contactShadowMat);
    cs.scale.set(2.35, 1, 2.35);
    cs.position.y = 0.06;
    g.add(cs);

    relicMeshes.set(relicId, { group: g, orb, ring });
    return g;
  }

  // Helper: Multi-fork Gnarled Organic Xianxia Tree (rounded blossom/needle clusters, never flat discs)
  function createGnarledTree(x: number, z: number, leafBotHex: number, leafTopHex: number, seed: number, scale = 1.0): THREE.Group {
    const g = new THREE.Group();
    const y = groundHeightAt(x, z);
    g.position.set(x, y - 0.16, z);
    g.scale.setScalar(scale);

    const { trunkGeo, canopyGeo } = buildGnarledTreeGeos(leafBotHex, leafTopHex, seed);
    disposables.push(trunkGeo, canopyGeo);

    const trunkMesh = new THREE.Mesh(trunkGeo, organicVertexMat);
    trunkMesh.castShadow = true;
    // Detailed branches/twigs are decorative; use a clean cylinder collider for the trunk.
    trunkMesh.userData.noCollide = true;
    g.userData.collisionCylinder = { radius: 0.52, height: 4.9 };
    g.add(trunkMesh);

    const canopyMesh = new THREE.Mesh(canopyGeo, organicFoliageMat);
    canopyMesh.castShadow = true;
    // Trunk is solid; leafy canopy lets the pilgrim glide/bob beneath branches.
    canopyMesh.userData.noCollide = true;
    g.add(canopyMesh);

    return g;
  }

  // Helper: Volumetric God-Ray Shaft
  function addGodRay(x: number, y: number, z: number, topR: number, botR: number, height: number, colorHex: number, opacity: number, tiltX: number, tiltZ: number) {
    const rayGeo = new THREE.CylinderGeometry(topR, botR, height, 18, 1, true);
    const rayMat = createGodRayMaterial(colorHex, opacity);
    const rayMesh = new THREE.Mesh(rayGeo, rayMat);
    rayMesh.position.set(x, y, z);
    rayMesh.rotation.set(tiltX, 0, tiltZ);
    rayMesh.renderOrder = 3;
    group.add(rayMesh);
    godRayMats.push(rayMat);
    disposables.push(rayGeo, rayMat);
  }

  // --- POPULATE REALM 0: MORTAL VILLAGE & WAR EDGE (z = 560..280) ---
  const villageLayout = [
    { x: -10.5, z: 540, yaw: 1.35, s: 1.05 },
    { x: 11.2, z: 534, yaw: -1.4, s: 0.98 },
    { x: -11.5, z: 516, yaw: 1.55, s: 1.1 },
    { x: 11.8, z: 492, yaw: -1.65, s: 1.0 },
    { x: -12.0, z: 468, yaw: 1.25, s: 0.96 },
    { x: 12.2, z: 446, yaw: -1.35, s: 1.08 },
    { x: -11.6, z: 424, yaw: 1.45, s: 1.02 },
    { x: 11.4, z: 404, yaw: -1.5, s: 0.95 },
    { x: -12.4, z: 382, yaw: 1.2, s: 1.04 },
    { x: 12.6, z: 362, yaw: -1.3, s: 0.98 },
  ];
  for (const h of villageLayout) {
    group.add(createVillageHouse(h.x + pathCenterXAtZ(h.z) * 0.45, h.z, h.yaw, h.s));
  }

  // Warm dusk god-rays over Mortal Village & Shendaoist Shrines
  addGodRay(pathCenterXAtZ(526) - 5, 16, 524, 2.8, 11.5, 38, 0xffd28e, 0.24, 0.25, -0.34);
  addGodRay(pathCenterXAtZ(440) + 6, 22, 438, 3.0, 12.5, 44, 0xffc67d, 0.22, 0.22, -0.3);
  addGodRay(pathCenterXAtZ(348) - 4, 30, 346, 3.2, 13.0, 48, 0xffbe73, 0.2, 0.2, -0.28);

  // Lush Instanced Swaying Spirit Grass Tufts & Sculpted Roadside Boulders
  const grassBuilder = new OrganicMeshBuilder();
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + 0.3;
    const lean = 0.28 + (b % 2) * 0.14;
    grassBuilder.addCurvedRibOrBlade(
      [
        new THREE.Vector3(Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08),
        new THREE.Vector3(Math.cos(a) * lean, 0.55, Math.sin(a) * lean),
        new THREE.Vector3(Math.cos(a) * (lean * 1.9), 1.05, Math.sin(a) * (lean * 1.9)),
      ],
      (t) => 0.11 * (1 - t * 0.85),
      () => 0.025,
      new THREE.Vector3(0, 0, 1),
      (t, out) => out.setHex(0x405435).lerp(new THREE.Color(0x9bb36b), t)
    );
  }
  const grassGeo = grassBuilder.build();
  const grassCount = 980;
  const grassInst = new THREE.InstancedMesh(grassGeo, organicFoliageMat, grassCount);
  // Soft ground grass never blocks movement.
  grassInst.userData.noCollide = true;
  const gDummy = new THREE.Object3D();
  const gColor = new THREE.Color();
  for (let i = 0; i < grassCount; i++) {
    const gz = 554 - (i / grassCount) * 820; // Mortal -> Spiritual -> Xuan
    const side = i % 2 === 0 ? -1 : 1;
    const dist = 4.2 + ((i * 43) % 190) / 10;
    const cxGrass = pathCenterXAtZ(gz);
    const gx = cxGrass + side * dist;
    // Keep market stalls, Shendaoist shrine plinth, and village house foundations free of tall grass blades
    const inMarket = gz > 482 && gz < 512 && gx < cxGrass - 14 && gx > cxGrass - 44;
    const nearShrine = Math.hypot(gx - (pathCenterXAtZ(527) - 6.6), gz - 527) < 4.5;
    let inHouse = false;
    for (let hi = 0; hi < villageLayout.length; hi++) {
      const vh = villageLayout[hi];
      const hx = vh.x + pathCenterXAtZ(vh.z) * 0.45;
      if (Math.abs(gx - hx) < 4.8 * vh.s && Math.abs(gz - vh.z) < 4.2 * vh.s) {
        inHouse = true;
        break;
      }
    }
    if (inMarket || nearShrine || inHouse) {
      gDummy.position.set(gx, -500, gz);
      gDummy.scale.setScalar(0.001);
      gDummy.updateMatrix();
      grassInst.setMatrixAt(i, gDummy.matrix);
      gColor.setHex(0x968252);
      grassInst.setColorAt(i, gColor);
      continue;
    }
    const gy = groundHeightAt(gx, gz);
    gDummy.position.set(gx, gy - 0.08, gz);
    gDummy.rotation.set(0, (i * 1.7) % (Math.PI * 2), 0);
    const sc = 0.65 + ((i * 29) % 75) / 100;
    gDummy.scale.set(sc, sc * (0.85 + (i % 3) * 0.25), sc);
    gDummy.updateMatrix();
    grassInst.setMatrixAt(i, gDummy.matrix);

    const rIdx = getRealmIndexAtZ(gz);
    if (rIdx === 0) gColor.setHex(0x968252);
    else if (rIdx === 1) gColor.setHex(0x4b9972);
    else gColor.setHex(0x444c75);
    gColor.offsetHSL(0, 0, ((i % 5) - 2) * 0.04);
    grassInst.setColorAt(i, gColor);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  group.add(grassInst);
  disposables.push(grassGeo);

  // Scattered Sculpted Roadside Boulders across all terrestrial realms
  const boulderBuilder = new OrganicMeshBuilder();
  boulderBuilder.addSculptedBoulder(new THREE.Vector3(0, 0.25, 0), 1.4, 0.85, 1.2, 0.26, 0x3b3835, 0x736d65, 2, 19.4, true);
  const boulderGeo = boulderBuilder.build();
  const boulderCount = 240;
  const boulderInst = new THREE.InstancedMesh(boulderGeo, organicVertexMat, boulderCount);
  const dCx158 = pathCenterXAtZ(158) - 5.2;
  const dCx82 = pathCenterXAtZ(82) + 6.4;
  const sCx527 = pathCenterXAtZ(527) - 6.6;
  for (let i = 0; i < boulderCount; i++) {
    const bz = 550 - (i / boulderCount) * 1360;
    const rIdx = getRealmIndexAtZ(bz);
    const side = i % 2 === 0 ? -1 : 1;
    const cxBoulder = pathCenterXAtZ(bz);
    const bx = cxBoulder + side * (6.2 + ((i * 37) % 16));
    const blocked =
      rIdx === 3 ||
      Math.hypot(bx - dCx158, bz - 158) < 8.5 ||
      Math.hypot(bx - dCx82, bz - 82) < 8.0 ||
      Math.hypot(bx - sCx527, bz - 527) < 6.5 ||
      (bz > 475 && bz < 518 && bx < cxBoulder - 12 && bx > cxBoulder - 44);
    if (blocked) {
      gDummy.position.set(0, -500, bz);
      gDummy.scale.setScalar(0.001);
      gDummy.updateMatrix();
      boulderInst.setMatrixAt(i, gDummy.matrix);
      continue;
    }
    const by = groundHeightAt(bx, bz);
    gDummy.position.set(bx, by - 0.15, bz);
    gDummy.rotation.set(0, (i * 2.3) % (Math.PI * 2), 0);
    const sc = 0.6 + ((i * 31) % 85) / 100;
    gDummy.scale.set(sc * 1.2, sc * 0.85, sc);
    gDummy.updateMatrix();
    boulderInst.setMatrixAt(i, gDummy.matrix);
  }
  boulderInst.instanceMatrix.needsUpdate = true;
  boulderInst.computeBoundingSphere();
  group.add(boulderInst);
  disposables.push(boulderGeo);

  // Carved Octagonal Stone Shidenglong Lanterns flanking the Mortal Village path
  const stoneLanternMat = new THREE.MeshStandardMaterial({
    color: 0x8f8a80,
    roughness: 0.9,
    metalness: 0.04,
    envMapIntensity: 0.15,
  });
  const stoneLanternDarkMat = new THREE.MeshStandardMaterial({
    color: 0x57524c,
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.1,
  });
  const lanternCoreAmberMat = new THREE.MeshStandardMaterial({
    color: 0xffdf9a,
    emissive: new THREE.Color(0xffb648),
    emissiveIntensity: 0.95,
    roughness: 0.4,
    metalness: 0.0,
  });
  disposables.push(stoneLanternMat, stoneLanternDarkMat, lanternCoreAmberMat);

  const lBaseGeo = new THREE.CylinderGeometry(0.36, 0.48, 0.24, 6);
  const lStepGeo = new THREE.CylinderGeometry(0.26, 0.34, 0.16, 6);
  const lShaftGeo = new THREE.CylinderGeometry(0.11, 0.15, 1.18, 6);
  const lTrayGeo = new THREE.CylinderGeometry(0.38, 0.16, 0.2, 6);
  const lPostGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.46, 5);
  const lCoreGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.38, 6);
  const lRoofLowGeo = new THREE.CylinderGeometry(0.18, 0.56, 0.22, 6);
  const lRoofTipGeo = new THREE.ConeGeometry(0.14, 0.22, 6);
  disposables.push(
    lBaseGeo,
    lStepGeo,
    lShaftGeo,
    lTrayGeo,
    lPostGeo,
    lCoreGeo,
    lRoofLowGeo,
    lRoofTipGeo
  );

  for (let lz = 546; lz >= 370; lz -= 16) {
    for (const side of [-4.2, 4.2]) {
      const lx = pathCenterXAtZ(lz) + side;
      const ly = groundHeightAt(lx, lz);
      const lg = new THREE.Group();
      lg.position.set(lx, ly - 0.06, lz);
      lg.rotation.y = (lz + side) * 0.17;

      const base = new THREE.Mesh(lBaseGeo, stoneLanternDarkMat);
      base.position.y = 0.12;
      base.castShadow = true;
      base.receiveShadow = true;
      lg.add(base);

      const step = new THREE.Mesh(lStepGeo, stoneLanternMat);
      step.position.y = 0.32;
      lg.add(step);

      const shaft = new THREE.Mesh(lShaftGeo, stoneLanternMat);
      shaft.position.y = 0.96;
      shaft.castShadow = true;
      lg.add(shaft);

      const tray = new THREE.Mesh(lTrayGeo, stoneLanternDarkMat);
      tray.position.y = 1.62;
      lg.add(tray);

      const lCore = new THREE.Mesh(lCoreGeo, lanternCoreAmberMat);
      lCore.position.y = 1.92;
      lg.add(lCore);

      for (let pi = 0; pi < 4; pi++) {
        const ang = (pi * Math.PI) / 2 + Math.PI / 4;
        const post = new THREE.Mesh(lPostGeo, stoneLanternDarkMat);
        post.position.set(Math.cos(ang) * 0.24, 1.92, Math.sin(ang) * 0.24);
        lg.add(post);
      }

      const roofLow = new THREE.Mesh(lRoofLowGeo, stoneLanternDarkMat);
      roofLow.position.y = 2.24;
      roofLow.castShadow = true;
      lg.add(roofLow);

      const roofTip = new THREE.Mesh(lRoofTipGeo, stoneLanternMat);
      roofTip.position.y = 2.45;
      lg.add(roofTip);

      group.add(lg);
    }
  }

  // Gnarled Mortal Valley Plum Blossom Trees
  const treeSpots = [
    { x: -16, z: 536 },
    { x: 15, z: 510 },
    { x: -15, z: 482 },
    { x: 20, z: 492 },
    { x: -14, z: 426 },
    { x: 15, z: 396 },
    { x: -15, z: 368 },
    { x: 14, z: 342 },
    { x: -14, z: 318 },
    { x: 15, z: 298 },
  ];
  treeSpots.forEach((ts, i) => {
    const tx = pathCenterXAtZ(ts.z) + ts.x;
    group.add(createGnarledTree(tx, ts.z, 0x7d3234, 0xd97268, i + 1));
  });

  // Natural Mortal Village Square Flagstones ONLY inside the village plaza (z = 552..498)
  const slabBuilder = new OrganicMeshBuilder();
  slabBuilder.addSculptedBoulder(new THREE.Vector3(0, 0, 0), 1.35, 0.12, 0.85, 0.14, 0x6f6c66, 0xa8a196, 1, 7.1, true);
  const slabGeo = slabBuilder.build();
  const villageSlabCount = 16;
  const slabInst = new THREE.InstancedMesh(slabGeo, organicVertexMat, villageSlabCount);
  const slabDummy = new THREE.Object3D();
  for (let i = 0; i < villageSlabCount; i++) {
    const sz = 552 - i * 3.5;
    const sx = pathCenterXAtZ(sz) + Math.sin(i * 1.45) * 0.45;
    const sy = groundHeightAt(sx, sz);
    const nextCx = pathCenterXAtZ(sz - 1.8);
    const yaw = Math.atan2(nextCx - pathCenterXAtZ(sz), -1.8) + Math.sin(i * 2.1) * 0.12;
    slabDummy.position.set(sx, sy + 0.02, sz);
    slabDummy.rotation.set(0, yaw, 0);
    slabDummy.scale.set(0.92 + (i % 3) * 0.12, 1, 0.88 + (i % 2) * 0.15);
    slabDummy.updateMatrix();
    slabInst.setMatrixAt(i, slabDummy.matrix);
  }
  slabInst.instanceMatrix.needsUpdate = true;
  slabInst.computeBoundingSphere();
  slabInst.receiveShadow = true;
  group.add(slabInst);
  disposables.push(slabGeo);

  // BRANCHING SITE 1: Reed-Crossing River, Arched Stone Bridge & Tea Pier (z = 468, +28)
  {
    const pierZ = 468;
    const riverCx = pathCenterXAtZ(pierZ) + 21;
    const riverY = groundHeightAt(riverCx, pierZ) + 0.08;
    const riverMat = createFlowingRiverMaterial(0x1b4d52, 0x459c9c, 0xc2f5ee, 0.52);
    const riverGeo = new THREE.PlaneGeometry(11.5, 68, 1, 1);
    const riverMesh = new THREE.Mesh(riverGeo, riverMat);
    riverMesh.rotation.x = -Math.PI / 2;
    riverMesh.rotation.z = 0.08;
    riverMesh.position.set(riverCx, riverY, pierZ);
    group.add(riverMesh);
    waterfallMats.push(riverMat);
    disposables.push(riverGeo, riverMat);

    const bridge = buildStoneArchBridgeGroup(15.5, 4.0, 2.35, stoneMat, jadeMat, disposables);
    bridge.position.set(riverCx, riverY + 0.06, pierZ);
    bridge.rotation.y = Math.PI * 0.5 + 0.08;
    group.add(bridge);

    // Lakeside Tea Pavilion on the eastern bank (+29)
    const pavX = pathCenterXAtZ(pierZ) + 31;
    const pavY = groundHeightAt(pavX, pierZ);
    const pav = new THREE.Group();
    pav.position.set(pavX, pavY - 0.1, pierZ - 2);
    for (const cx of [-2.0, 2.0]) {
      for (const cz of [-2.0, 2.0]) {
        const p = new THREE.Mesh(cylGeo, crimsonLacquerMat);
        p.scale.set(0.32, 3.6, 0.32);
        p.position.set(cx, 1.8, cz);
        pav.add(p);
      }
    }
    const pRoof = new THREE.Mesh(villageRoofGeo, organicVertexMat);
    pRoof.scale.set(0.95, 0.9, 0.95);
    pRoof.position.y = 3.55;
    pav.add(pRoof);
    group.add(pav);

    // Low drifting mist sheet above riverbend
    const riverMistMat = createDriftingMistMaterial(0xe8dfd0, 0.22, 0.04);
    const riverMistGeo = new THREE.PlaneGeometry(46, 76, 1, 1);
    const riverMist = new THREE.Mesh(riverMistGeo, riverMistMat);
    riverMist.rotation.x = -Math.PI / 2;
    riverMist.position.set(riverCx, riverY + 1.35, pierZ);
    group.add(riverMist);
    mistMats.push(riverMistMat);
    disposables.push(riverMistGeo, riverMistMat);
  }

  // Village Entry Waygate & Mortal Boundary War Relics
  group.add(createRealmGate(502, false, false));
  for (let i = 0; i < 10; i++) {
    const sz = 352 - i * 5.8;
    const sx = pathCenterXAtZ(sz) + (i % 2 === 0 ? -1 : 1) * (6.2 + (i % 3) * 1.9);
    group.add(createGiantSword(sx, sz, 4.6, 0.25 - (i % 2) * 0.4, 0.18, i * 0.9));
  }

  // BRANCHING SITE 2: Ancient Mortal Bronze-Jade Star Observatory & Sunken Ceremonial Plaza (z = 388, -34)
  const obsZ = 388;
  const obsCx = pathCenterXAtZ(obsZ);
  const obsX = obsCx - 34;
  const obsY = groundHeightAt(obsX, obsZ);
  const obsGroup = new THREE.Group();
  obsGroup.position.set(obsX, obsY, obsZ);

  const obsFoundation = new THREE.Mesh(cylGeo, darkStoneMat);
  obsFoundation.scale.set(9.2, 5.2, 9.2);
  obsFoundation.position.y = -2.25;
  obsFoundation.receiveShadow = true;
  obsGroup.add(obsFoundation);

  const obsUpperPlinth = new THREE.Mesh(cylGeo, stoneMat);
  obsUpperPlinth.scale.set(6.8, 1.15, 6.8);
  obsUpperPlinth.position.y = 0.58;
  obsUpperPlinth.receiveShadow = true;
  obsGroup.add(obsUpperPlinth);

  // Ring of 8 ancient carved stone pillars & ruined aqueduct lintels
  for (let p = 0; p < 8; p++) {
    const ang = (p / 8) * Math.PI * 2 + 0.2;
    const px = Math.cos(ang) * 5.6;
    const pz = Math.sin(ang) * 5.6;
    const intact = p % 2 === 0;
    const pHeight = intact ? 5.2 : 2.6 + (p % 3) * 0.45;
    const pillar = new THREE.Mesh(cylGeo, stoneMat);
    pillar.scale.set(0.52, pHeight, 0.52);
    pillar.position.set(px, 0.75 + pHeight * 0.48, pz);
    pillar.rotation.set(intact ? 0.02 : 0.14 * ((p % 2) - 0.5), ang, intact ? 0 : 0.12);
    pillar.castShadow = true;
    obsGroup.add(pillar);

    if (intact) {
      const capOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), jadeMat);
      capOrb.position.set(px, 0.75 + pHeight + 0.3, pz);
      disposables.push(capOrb.geometry);
      obsGroup.add(capOrb);
    }
  }

  // Central Star-Alignment Jade Stele & Tilted Bronze Armillary Sphere
  const stele = new THREE.Mesh(boxGeo, darkStoneMat);
  stele.scale.set(1.45, 3.4, 0.44);
  stele.position.set(0, 2.3, -2.0);
  stele.castShadow = true;
  obsGroup.add(stele);

  const steleRune = new THREE.Mesh(boxGeo, jadeMat);
  steleRune.scale.set(0.82, 2.2, 0.5);
  steleRune.position.set(0, 2.35, -2.0);
  obsGroup.add(steleRune);

  const armillaryPedestal = new THREE.Mesh(cylGeo, bronzeMat);
  armillaryPedestal.scale.set(0.76, 1.5, 0.76);
  armillaryPedestal.position.set(0, 1.75, 0.5);
  obsGroup.add(armillaryPedestal);

  const obsOuterRingGeo = new THREE.TorusGeometry(2.35, 0.15, 10, 36);
  const obsInnerRingGeo = new THREE.TorusGeometry(1.65, 0.12, 8, 32);
  const obsJadeRingGeo = new THREE.TorusGeometry(1.02, 0.09, 8, 24);
  disposables.push(obsOuterRingGeo, obsInnerRingGeo, obsJadeRingGeo);

  const obsOuterRing = new THREE.Mesh(obsOuterRingGeo, bronzeMat);
  obsOuterRing.position.set(0, 4.05, 0.5);
  obsOuterRing.rotation.set(0.45, 0.35, 0.2);
  obsOuterRing.userData.noCollide = true;
  astrolabeRings.push(obsOuterRing);
  obsGroup.add(obsOuterRing);

  const obsInnerRing = new THREE.Mesh(obsInnerRingGeo, bronzeMat);
  obsInnerRing.position.set(0, 4.05, 0.5);
  obsInnerRing.rotation.set(1.1, -0.5, 0.4);
  obsInnerRing.userData.noCollide = true;
  astrolabeRings.push(obsInnerRing);
  obsGroup.add(obsInnerRing);

  const obsJadeRing = new THREE.Mesh(obsJadeRingGeo, jadeMat);
  obsJadeRing.position.set(0, 4.05, 0.5);
  obsJadeRing.rotation.set(0.2, 0.9, 0.8);
  obsJadeRing.userData.noCollide = true;
  astrolabeRings.push(obsJadeRing);
  obsGroup.add(obsJadeRing);

  group.add(obsGroup);

  // Ruined aqueduct stone pillars & causeway stones leading from Mortal Road west to the Sunken Observatory
  for (let s = 0; s < 6; s++) {
    const stepT = s / 5;
    const sx = obsCx - 7.5 - stepT * 19.5;
    const sz = obsZ + Math.sin(stepT * Math.PI) * 2.1;
    const sy = groundHeightAt(sx, sz);
    const stepStone = new THREE.Mesh(cylGeo, stoneMat);
    stepStone.scale.set(1.35, 0.42, 1.1);
    stepStone.position.set(sx, sy + 0.02, sz);
    stepStone.rotation.y = 0.2 * s;
    stepStone.receiveShadow = true;
    group.add(stepStone);
  }

  // --- POPULATE REALM 1: SPIRITUAL MOUNTAIN & JADE SECT (z = 280..0) ---
  group.add(createRealmGate(280, true, false));
  addGodRay(pathCenterXAtZ(242) - 2, 54, 240, 3.2, 12.5, 56, 0x9efbe6, 0.16, 0.28, -0.25);
  addGodRay(pathCenterXAtZ(148) - 6, 68, 146, 3.5, 14.0, 60, 0xa8ffea, 0.17, 0.24, -0.32);
  addGodRay(pathCenterXAtZ(56) + 4, 80, 54, 3.4, 13.0, 58, 0x9efbe6, 0.15, 0.22, -0.28);

  // Jade Pine Trees flanking Spiritual Mountain pass
  for (const pSpot of [
    { x: -13, z: 266 },
    { x: 14, z: 232 },
    { x: -14, z: 196 },
    { x: 13, z: 162 },
    { x: -13, z: 124 },
    { x: 14, z: 86 },
    { x: -13, z: 54 },
    { x: 13, z: 24 },
  ]) {
    group.add(createGnarledTree(pathCenterXAtZ(pSpot.z) + pSpot.x, pSpot.z, 0x1e4a3d, 0x4ca683, Math.abs(pSpot.z)));
  }

  // Twin Flowing Spirit Waterfalls cascading down the Spiritual Mountain cliffs
  const wfMat = createFlowingRiverMaterial(0x286e68, 0x6ce8d0, 0xd6fff6, 1.45);
  const wfGeo = new THREE.PlaneGeometry(6.5, 28, 1, 1);
  const wfMesh1 = new THREE.Mesh(wfGeo, wfMat);
  wfMesh1.position.set(pathCenterXAtZ(206) + 22, groundHeightAt(pathCenterXAtZ(206), 206) + 9.5, 206);
  wfMesh1.rotation.y = -Math.PI * 0.42;
  wfMesh1.rotation.x = 0.12;
  group.add(wfMesh1);

  const wfMesh2 = new THREE.Mesh(wfGeo, wfMat);
  wfMesh2.position.set(pathCenterXAtZ(92) - 22, groundHeightAt(pathCenterXAtZ(92), 92) + 9.5, 92);
  wfMesh2.rotation.y = Math.PI * 0.42;
  wfMesh2.rotation.x = 0.12;
  group.add(wfMesh2);
  waterfallMats.push(wfMat);
  disposables.push(wfGeo, wfMat);

  // Multi-Tier Concave-Eave Jade Sect Courtyard Pavilion at z = 148
  const sectZ = 148;
  const sectCx = pathCenterXAtZ(sectZ);
  const sectBase = new THREE.Group();
  sectBase.position.set(sectCx - 11.4, groundHeightAt(sectCx - 11.4, sectZ) - 0.1, sectZ);
  const sectPlinthBuilder = new OrganicMeshBuilder();
  sectPlinthBuilder.addSculptedBoulder(new THREE.Vector3(0, 0.2, 0), 6.2, 1.0, 6.2, 0.08, 0x878d96, 0xe8e4dc, 2, 148, true);
  const sectPlinthGeo = sectPlinthBuilder.build();
  disposables.push(sectPlinthGeo);
  const sectPlinth = new THREE.Mesh(sectPlinthGeo, organicVertexMat);
  sectPlinth.receiveShadow = true;
  sectBase.add(sectPlinth);

  for (const px of [-3.6, 3.6]) {
    for (const pz of [-3.6, 3.6]) {
      const pillar = new THREE.Mesh(cylGeo, crimsonLacquerMat);
      pillar.scale.set(0.55, 5.2, 0.55);
      pillar.position.set(px, 3.6, pz);
      pillar.castShadow = true;
      sectBase.add(pillar);
    }
  }
  // Open-air Jade Sect courtyard interior: circular meditation dais, dark carved back screen, bronze ding tripod & hanging lanterns
  const sectDais = new THREE.Mesh(cylGeo, jadeMat);
  sectDais.scale.set(2.35, 0.24, 2.35);
  sectDais.position.y = 0.85;
  sectBase.add(sectDais);
  const sectDaisRim = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.06, 6, 32), goldGlowMat);
  sectDaisRim.rotation.x = Math.PI * 0.5;
  sectDaisRim.position.y = 0.96;
  disposables.push(sectDaisRim.geometry);
  sectBase.add(sectDaisRim);

  // Carved dark-timber back lattice screen framing the open pavilion
  const screenBack = new THREE.Mesh(boxGeo, stoneLanternDarkMat);
  screenBack.scale.set(4.8, 2.8, 0.22);
  screenBack.position.set(0, 2.35, -3.35);
  sectBase.add(screenBack);
  for (let si = -2; si <= 2; si++) {
    const mullion = new THREE.Mesh(boxGeo, bronzeMat);
    mullion.scale.set(0.1, 2.6, 0.28);
    mullion.position.set(si * 0.96, 2.35, -3.33);
    sectBase.add(mullion);
  }
  const screenCross = new THREE.Mesh(boxGeo, bronzeMat);
  screenCross.scale.set(4.9, 0.14, 0.3);
  screenCross.position.set(0, 2.85, -3.33);
  sectBase.add(screenCross);

  // Central three-legged bronze Ding incense cauldron with warm ember core
  const dingBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.52, 0.58, 12), bronzeMat);
  dingBowl.position.y = 1.68;
  disposables.push(dingBowl.geometry);
  sectBase.add(dingBowl);
  const dingRim = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.065, 6, 20), goldGlowMat);
  dingRim.rotation.x = Math.PI * 0.5;
  dingRim.position.y = 1.98;
  disposables.push(dingRim.geometry);
  sectBase.add(dingRim);
  const dingEmber = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), lanternCoreAmberMat);
  dingEmber.scale.set(1, 0.45, 1);
  dingEmber.position.y = 1.98;
  disposables.push(dingEmber.geometry);
  sectBase.add(dingEmber);
  for (let li = 0; li < 3; li++) {
    const la = (li * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(cylGeo, bronzeMat);
    leg.scale.set(0.1, 0.72, 0.1);
    leg.position.set(Math.cos(la) * 0.42, 1.32, Math.sin(la) * 0.42);
    sectBase.add(leg);
  }

  // Two hanging crimson silk lanterns under the front eaves
  for (const lx of [-2.4, 2.4]) {
    const cord = new THREE.Mesh(cylGeo, bronzeMat);
    cord.scale.set(0.03, 0.9, 0.03);
    cord.position.set(lx, 5.15, 3.2);
    sectBase.add(cord);
    const orb = new THREE.Mesh(octGeo, lanternCoreAmberMat);
    orb.scale.set(0.32, 0.44, 0.32);
    orb.position.set(lx, 4.55, 3.2);
    sectBase.add(orb);
    const tas = new THREE.Mesh(cylGeo, crimsonLacquerMat);
    tas.scale.set(0.06, 0.36, 0.06);
    tas.position.set(lx, 3.98, 3.2);
    sectBase.add(tas);
  }

  const sectRoof1 = new THREE.Mesh(sectRoofGeo, organicVertexMat);
  sectRoof1.scale.set(1.75, 1.35, 1.75);
  sectRoof1.position.y = 6.0;
  sectBase.add(sectRoof1);
  const sectRoof2 = new THREE.Mesh(sectRoofGeo, organicVertexMat);
  sectRoof2.scale.set(1.18, 1.15, 1.18);
  sectRoof2.position.y = 8.4;
  sectBase.add(sectRoof2);
  group.add(sectBase);

  // BRANCHING SITE 3: Cloud-Bridge Herb Hermitage & Steaming Elixir Cauldron (z = 165, +32)
  {
    const hZ = 165;
    const hX = pathCenterXAtZ(hZ) + 32;
    const hY = groundHeightAt(hX, hZ);
    const bridge = buildStoneArchBridgeGroup(17.5, 3.6, 2.2, stoneMat, jadeMat, disposables);
    bridge.position.set(pathCenterXAtZ(hZ) + 17.5, groundHeightAt(pathCenterXAtZ(hZ) + 17.5, hZ) + 0.4, hZ);
    bridge.rotation.y = Math.PI * 0.5;
    group.add(bridge);

    const herm = new THREE.Group();
    herm.position.set(hX, hY - 0.1, hZ);
    const hDeck = new THREE.Mesh(cylGeo, stoneMat);
    hDeck.scale.set(10.5, 2.2, 10.5);
    hDeck.position.y = -0.3;
    herm.add(hDeck);

    for (const px of [-2.8, 2.8]) {
      for (const pz of [-2.8, 2.8]) {
        const p = new THREE.Mesh(cylGeo, crimsonLacquerMat);
        p.scale.set(0.45, 4.6, 0.45);
        p.position.set(px, 2.6, pz);
        herm.add(p);
      }
    }
    const hRoof = new THREE.Mesh(sectRoofGeo, organicVertexMat);
    hRoof.scale.set(1.35, 1.2, 1.35);
    hRoof.position.y = 4.9;
    herm.add(hRoof);

    // Glowing Bronze Elixir Cauldron inside Hermitage
    const cauldron = new THREE.Mesh(cylGeo, bronzeMat);
    cauldron.scale.set(1.45, 1.25, 1.45);
    cauldron.position.set(0, 1.45, 0);
    herm.add(cauldron);
    const elixirCore = new THREE.Mesh(octGeo, jadeMat);
    elixirCore.scale.set(0.85, 0.85, 0.85);
    elixirCore.position.set(0, 2.35, 0);
    herm.add(elixirCore);
    group.add(herm);
  }

  // Secondary Outer Mountain Watch-Pavilion at z = 68
  const watchCx = pathCenterXAtZ(68) + 12.2;
  const watchG = new THREE.Group();
  watchG.position.set(watchCx, groundHeightAt(watchCx, 68) - 0.1, 68);
  for (const px of [-2.4, 2.4]) {
    for (const pz of [-2.4, 2.4]) {
      const p = new THREE.Mesh(cylGeo, crimsonLacquerMat);
      p.scale.set(0.42, 4.4, 0.42);
      p.position.set(px, 2.4, pz);
      watchG.add(p);
    }
  }
  const watchRoof = new THREE.Mesh(sectRoofGeo, organicVertexMat);
  watchRoof.scale.set(1.18, 1.05, 1.18);
  watchRoof.position.y = 4.6;
  watchG.add(watchRoof);
  group.add(watchG);

  // Hovering Spirit Sword Array beside Sect Hall
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const sx = sectCx + Math.cos(angle) * 7.8;
    const sz = sectZ + 2 + Math.sin(angle) * 6.8;
    const swordG = createGiantSword(sx, sz, 4.4, 0.1, -0.1, angle);
    swordG.position.y += 2.8;
    floatingSwords.push(swordG);
    swordG.userData.noCollide = true;
    group.add(swordG);
  }

  // Sumi-e Jointed Bamboo Clumps + Drooping Feathered Leaf Sprays (NO UFO pancakes!)
  const { culmGeo, leafGeo } = buildBambooClumpGeo();
  const clumpCount = 155;
  const bambooCulmInst = new THREE.InstancedMesh(culmGeo, organicFoliageMat, clumpCount);
  const bambooLeafInst = new THREE.InstancedMesh(leafGeo, organicFoliageMat, clumpCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < clumpCount; i++) {
    const bz = 14 + ((i * 79) % 256);
    const side = i % 2 === 0 ? -1 : 1;
    const offset = 11.4 + ((i * 37) % 24);
    const bx = pathCenterXAtZ(bz) + side * offset;
    const by = groundHeightAt(bx, bz);
    dummy.position.set(bx, by - 0.25, bz);
    dummy.rotation.set(((i % 5) - 2) * 0.025, (i * 1.1) % (Math.PI * 2), ((i % 7) - 3) * 0.025);
    const s = 0.82 + ((i * 23) % 35) / 100;
    dummy.scale.set(s, 0.85 + ((i * 19) % 40) / 100, s);
    dummy.updateMatrix();
    bambooCulmInst.setMatrixAt(i, dummy.matrix);
    bambooLeafInst.setMatrixAt(i, dummy.matrix);
  }
  bambooCulmInst.instanceMatrix.needsUpdate = true;
  bambooCulmInst.computeBoundingSphere();
  bambooCulmInst.castShadow = true;
  bambooLeafInst.instanceMatrix.needsUpdate = true;
  bambooLeafInst.computeBoundingSphere();
  // Foliage/grove decoration stays permeable; only architecture, rocks & trunks are solid.
  bambooCulmInst.userData.noCollide = true;
  bambooLeafInst.userData.noCollide = true;
  group.add(bambooCulmInst, bambooLeafInst);
  disposables.push(culmGeo, leafGeo);

  // Soft Drifting Valley Mist across Spiritual Bamboo Chasm & Xuan Yellow Springs
  for (const mSpec of [
    { x: pathCenterXAtZ(165) + 34, y: groundHeightAt(pathCenterXAtZ(165) + 34, 165) + 1.8, z: 165, w: 38, d: 86, col: 0xdff5ec, op: 0.16 },
    { x: pathCenterXAtZ(-140) + 14, y: groundHeightAt(pathCenterXAtZ(-140), -140) - 3.6, z: -140, w: 74, d: 180, col: 0x7291b8, op: 0.24 },
  ]) {
    const mMat = createDriftingMistMaterial(mSpec.col, mSpec.op, 0.05);
    const mGeo = new THREE.PlaneGeometry(mSpec.w, mSpec.d, 1, 1);
    const mMesh = new THREE.Mesh(mGeo, mMat);
    mMesh.rotation.x = -Math.PI / 2;
    mMesh.position.set(mSpec.x, mSpec.y, mSpec.z);
    group.add(mMesh);
    mistMats.push(mMat);
    disposables.push(mGeo, mMat);
  }

  // --- POPULATE REALM 2: XUAN ABYSS, ANCIENT BATTLEFIELD & WAR RUINS (z = 0..-280) ---
  group.add(createRealmGate(0, true, false));
  addGodRay(pathCenterXAtZ(-96) + 14, 96, -96, 4.0, 16.0, 68, 0x8ea6ff, 0.14, 0.18, 0.25);
  addGodRay(pathCenterXAtZ(-204) - 10, 108, -204, 4.0, 16.0, 68, 0x9b8eff, 0.13, 0.2, -0.22);

  const colossalSwords = [
    { x: -11, z: -24, h: 17, tx: 0.22, tz: -0.18, yaw: 0.4 },
    { x: 13, z: -56, h: 22, tx: -0.15, tz: 0.26, yaw: 1.2 },
    { x: -13, z: -92, h: 20, tx: 0.18, tz: 0.14, yaw: -0.6 },
    { x: 12, z: -128, h: 18, tx: -0.25, tz: -0.22, yaw: 0.8 },
    { x: -12, z: -164, h: 23, tx: 0.16, tz: 0.22, yaw: 1.6 },
    { x: 13, z: -202, h: 19, tx: -0.18, tz: -0.16, yaw: -0.9 },
    { x: -10, z: -242, h: 16, tx: 0.12, tz: 0.28, yaw: 2.1 },
  ];
  for (const s of colossalSwords) {
    const cx = pathCenterXAtZ(s.z);
    group.add(createGiantSword(cx + s.x, s.z, s.h, s.tx, s.tz, s.yaw));
  }

  // BRANCHING SITE 4: Xuan Soul-Lantern Pier & Abyssal Overlook (z = -140, -28)
  {
    const pierZ = -140;
    const pierX = pathCenterXAtZ(pierZ) - 28;
    const pierY = groundHeightAt(pierX, pierZ);
    const pier = new THREE.Group();
    pier.position.set(pierX, pierY, pierZ);

    const dockDeck = new THREE.Mesh(boxGeo, woodMat);
    dockDeck.scale.set(8.5, 0.45, 4.2);
    dockDeck.position.set(-2.5, 0.35, 0);
    pier.add(dockDeck);

    for (const px of [-6.2, -2.5, 1.0]) {
      for (const pz of [-1.8, 1.8]) {
        const post = new THREE.Mesh(cylGeo, crimsonLacquerMat);
        post.scale.set(0.24, 2.8, 0.24);
        post.position.set(px, 1.2, pz);
        pier.add(post);

        const lamp = new THREE.Mesh(octGeo, lanternGlowMat);
        lamp.scale.setScalar(0.45);
        lamp.position.set(px, 2.75, pz);
        pier.add(lamp);
      }
    }
    group.add(pier);
  }

  // Tattered War Banners & Broken Chariot Wheels along the Xuan Ancient Battlefield
  for (let b = 0; b < 18; b++) {
    const bz = -16 - b * 14.0;
    const side = b % 2 === 0 ? -1 : 1;
    const bx = pathCenterXAtZ(bz) + side * (7.2 + (b % 3) * 1.4);
    const by = groundHeightAt(bx, bz);
    const bg = new THREE.Group();
    bg.position.set(bx, by - 0.1, bz);
    bg.rotation.z = side * 0.14;

    const pole = new THREE.Mesh(cylGeo, rustedIronMat);
    pole.scale.set(0.16, 5.2, 0.16);
    pole.position.y = 2.5;
    bg.add(pole);

    const cloth = new THREE.Mesh(boxGeo, b % 2 === 0 ? crimsonLacquerMat : darkStoneMat);
    cloth.scale.set(1.3, 2.3, 0.08);
    cloth.position.set(0.65, 3.6, 0);
    bg.add(cloth);

    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.14, 6, 12), woodMat);
    wheel.position.set(-0.8, 0.35, 0.5);
    wheel.rotation.x = 1.15;
    bg.add(wheel);
    disposables.push(wheel.geometry);

    group.add(bg);
  }

  // --- POPULATE REALM 3: SHATTERED IMMORTAL COSMOS (OUTER SPACE PALACES & SCULPTED FLOATING ISLANDS, z = -280..-560) ---
  group.add(createRealmGate(-280, false, true));
  addGodRay(pathCenterXAtZ(-365), 135, -365, 4.2, 18.0, 74, 0x9fc4ff, 0.14, 0.28, -0.2);
  addGodRay(pathCenterXAtZ(-475), 148, -475, 4.2, 18.0, 74, 0xffe09c, 0.13, 0.24, 0.22);

  // Sculpted Floating Asteroid Roots beneath the Outer Space Islands
  const islandRootBuilder = new OrganicMeshBuilder();
  islandRootBuilder.addSculptedBoulder(new THREE.Vector3(0, -5.0, 0), 14.5, 4.2, 11.5, 0.22, 0x1d233b, 0x3b4469, 2, 17.4, false);
  islandRootBuilder.addSculptedBoulder(new THREE.Vector3(-4.0, -9.8, 1.2), 6.2, 5.8, 5.4, 0.28, 0x121526, 0x262d47, 2, 21.8, false);
  islandRootBuilder.addSculptedBoulder(new THREE.Vector3(4.2, -10.5, -1.4), 5.6, 6.2, 5.0, 0.28, 0x121526, 0x262d47, 2, 31.2, false);
  const islandRootGeo = islandRootBuilder.build();
  disposables.push(islandRootGeo);

  for (let iz = -296; iz >= -548; iz -= 14) {
    const cx = pathCenterXAtZ(iz);
    const baseY = groundHeightAt(cx, iz);
    const rootMesh = new THREE.Mesh(islandRootGeo, organicVertexMat);
    rootMesh.position.set(cx, baseY - 2.2, iz);
    rootMesh.rotation.y = (iz * 0.45) % (Math.PI * 2);
    group.add(rootMesh);
  }

  // BRANCHING SITE 5: Immortal Intact Sanctuary Isle, Sacred Peach Tree & Jade Pavilion (z = -410, +34)
  {
    const sZ = sanctuaryZ;
    const sX = sanctuaryX;
    const sY = groundHeightAt(sX, sZ);

    const sanctRoot = new THREE.Mesh(islandRootGeo, organicVertexMat);
    sanctRoot.scale.set(1.45, 1.35, 1.55);
    sanctRoot.position.set(sX, sY - 2.2, sZ);
    group.add(sanctRoot);

    // Intact Luminous Sacred Peach Tree & Serene Jade Sanctuary Pavilion
    const sacredTree = createGnarledTree(sX + 6.5, sZ - 4.0, 0x8a3b64, 0xffb3c8, 41, 2.15);
    group.add(sacredTree);

    const sanctPav = new THREE.Group();
    sanctPav.position.set(sX - 4.5, sY - 0.1, sZ + 2.0);
    const sBase = new THREE.Mesh(cylGeo, marbleMat);
    sBase.scale.set(9.2, 1.2, 9.2);
    sBase.position.y = 0.5;
    sanctPav.add(sBase);
    for (const px of [-2.8, 2.8]) {
      for (const pz of [-2.8, 2.8]) {
        const col = new THREE.Mesh(cylGeo, jadeMat);
        col.scale.set(0.48, 4.8, 0.48);
        col.position.set(px, 3.0, pz);
        sanctPav.add(col);
      }
    }
    const sRoof = new THREE.Mesh(sectRoofGeo, organicVertexMat);
    sRoof.scale.set(1.5, 1.25, 1.5);
    sRoof.position.y = 5.4;
    sanctPav.add(sRoof);
    group.add(sanctPav);
  }

  // Two Cleaved & Tilted Ruined Immortal Palace Courtyards in Outer Space (z = -345 & z = -485)
  for (const palaceSpec of [
    { z: -345, ox: 12.5, rotY: -0.35, rotZ: -0.14 },
    { z: -485, ox: -12.5, rotY: 0.42, rotZ: 0.16 },
  ]) {
    const px = pathCenterXAtZ(palaceSpec.z) + palaceSpec.ox;
    const py = groundHeightAt(px, palaceSpec.z);
    const palace = new THREE.Group();
    palace.position.set(px, py - 0.2, palaceSpec.z);
    palace.rotation.set(0.08, palaceSpec.rotY, palaceSpec.rotZ);

    const pb = new OrganicMeshBuilder();
    pb.addSculptedBoulder(new THREE.Vector3(0, -0.8, 0), 6.5, 1.5, 6.5, 0.14, 0x2a314d, 0xd8dce8, 2, Math.abs(palaceSpec.z), true);
    const pGeo = pb.build();
    disposables.push(pGeo);
    palace.add(new THREE.Mesh(pGeo, organicVertexMat));

    for (const sx of [-4, 4]) {
      for (const sz of [-4, 4]) {
        const brokenCol = new THREE.Mesh(cylGeo, marbleMat);
        const h = sx < 0 ? 5.6 : 2.8;
        brokenCol.scale.set(0.62, h, 0.62);
        brokenCol.position.set(sx, 0.8 + h * 0.5, sz);
        palace.add(brokenCol);
      }
    }

    const cleavedRoof = new THREE.Mesh(sweptRoofGeo, goldGlowMat);
    cleavedRoof.scale.set(1.85, 1.15, 1.95);
    cleavedRoof.position.set(-1.1, 6.7, 0);
    cleavedRoof.rotation.z = 0.22;
    palace.add(cleavedRoof);

    group.add(palace);
  }

  // Gilded Immortal Bell Pavilion (cracked & floating at z = -420)
  const bellZ = -420;
  const bellCx = pathCenterXAtZ(bellZ) - 10.5;
  const bellG = new THREE.Group();
  bellG.position.set(bellCx, groundHeightAt(bellCx, bellZ) - 0.1, bellZ);
  const bellBase = new THREE.Mesh(cylGeo, marbleMat);
  bellBase.scale.set(8.5, 1.4, 8.5);
  bellBase.position.y = 0.7;
  bellG.add(bellBase);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(cylGeo, goldGlowMat);
    p.scale.set(0.48, i === 2 ? 3.2 : 6.2, 0.48);
    p.position.set(Math.cos(a) * 3.4, i === 2 ? 2.8 : 4.3, Math.sin(a) * 3.4);
    bellG.add(p);
  }
  const pavilionRoof = new THREE.Mesh(sweptRoofGeo, bronzeMat);
  pavilionRoof.scale.set(1.9, 1.35, 1.9);
  pavilionRoof.position.y = 7.4;
  pavilionRoof.rotation.z = -0.09;
  bellG.add(pavilionRoof);
  const daoBell = new THREE.Mesh(cylGeo, goldGlowMat);
  daoBell.scale.set(1.8, 2.4, 1.8);
  daoBell.position.y = 4.6;
  bellG.add(daoBell);
  group.add(bellG);

  // Drifting Sculpted Asteroid Boulders & Ruined Jade Pillars in Outer Space
  const astBuilder = new OrganicMeshBuilder();
  astBuilder.addSculptedBoulder(new THREE.Vector3(0, 0, 0), 2.4, 1.3, 2.1, 0.28, 0x1f2542, 0x737fa3, 2, 44.1);
  const astGeo = astBuilder.build();
  disposables.push(astGeo);
  for (let f = 0; f < 36; f++) {
    const fz = -292 - f * 7.2;
    const side = f % 2 === 0 ? -1 : 1;
    const fx = pathCenterXAtZ(fz) + side * (22 + (f % 4) * 5.8);
    const fy = groundHeightAt(pathCenterXAtZ(fz), fz) + ((f % 3) - 1) * 6.2;
    const frag = new THREE.Group();
    frag.position.set(fx, fy, fz);
    frag.rotation.set(f * 0.4, f * 0.8, f * 0.25);
    const rock = new THREE.Mesh(astGeo, organicVertexMat);
    rock.scale.setScalar(0.75 + (f % 3) * 0.38);
    frag.add(rock);
    if (f % 2 === 0) {
      const brokenStump = new THREE.Mesh(cylGeo, jadeMat);
      brokenStump.scale.set(0.42, 2.6, 0.42);
      brokenStump.position.y = 1.5;
      frag.add(brokenStump);
    }
    group.add(frag);
  }

  // ANCIENT COSMIC STRUCTURES: Star-Teleportation Ring Gates, Floating Sky-Pagodas, Broken Bridges & Dao Obelisks
  function createStarGateRuins(
    x: number,
    y: number,
    z: number,
    radius: number,
    rotX: number,
    rotY: number,
    rotZ: number,
    archSpan = Math.PI * 1.45
  ) {
    const sg = new THREE.Group();
    sg.position.set(x, y, z);
    sg.rotation.set(rotX, rotY, rotZ);

    const outerRingGeo = new THREE.TorusGeometry(radius, 0.72, 10, 40, archSpan);
    const innerRuneGeo = new THREE.TorusGeometry(radius * 0.84, 0.24, 8, 36, Math.min(archSpan, Math.PI * 1.2));
    disposables.push(outerRingGeo, innerRuneGeo);

    sg.add(new THREE.Mesh(outerRingGeo, darkStoneMat));
    const runeArc = new THREE.Mesh(innerRuneGeo, jadeMat);
    runeArc.rotation.z = 0.22;
    sg.add(runeArc);

    for (let k = 0; k < 5; k++) {
      const a = 0.2 + (k / 4) * (archSpan - 0.4);
      const node = new THREE.Mesh(boxGeo, goldGlowMat);
      node.scale.set(0.9, 1.4, 1.1);
      node.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      node.rotation.z = a + Math.PI / 2;
      sg.add(node);
    }
    group.add(sg);
  }

  // 1. Towering Ancient Star-Teleportation Gate spanning high above the Astral Road at z = -334
  const sg1Cx = pathCenterXAtZ(-334);
  createStarGateRuins(sg1Cx, groundHeightAt(sg1Cx, -334) + 3.2, -334, 9.2, 0.06, 0.08, -0.35, Math.PI * 1.32);
  // 2. Fractured colossal Star-Gate Rings drifting in void off the flanks
  createStarGateRuins(pathCenterXAtZ(-436) + 25, groundHeightAt(pathCenterXAtZ(-436), -436) + 7.5, -436, 11.5, 0.45, -0.5, 0.35, Math.PI * 1.55);
  createStarGateRuins(pathCenterXAtZ(-516) - 24, groundHeightAt(pathCenterXAtZ(-516), -516) + 9.0, -516, 10.5, -0.35, 0.6, -0.42, Math.PI * 1.4);

  // 3. Multi-Tiered Floating Jade Sky-Pagodas in Outer Space (z = -390 & z = -466)
  for (const pagSpec of [
    { z: -390, ox: 14.2, tiltZ: -0.14 },
    { z: -466, ox: -14.5, tiltZ: 0.16 },
  ]) {
    const px = pathCenterXAtZ(pagSpec.z) + pagSpec.ox;
    const py = groundHeightAt(px, pagSpec.z) + 1.2;
    const pag = new THREE.Group();
    pag.position.set(px, py, pagSpec.z);
    pag.rotation.set(0.08, pagSpec.ox * 0.05, pagSpec.tiltZ);

    const baseRock = new THREE.Mesh(astGeo, organicVertexMat);
    baseRock.scale.set(2.4, 1.4, 2.4);
    baseRock.position.y = -1.2;
    pag.add(baseRock);

    for (let tier = 0; tier < 3; tier++) {
      const s = 1 - tier * 0.22;
      const ty = tier * 3.4;
      const core = new THREE.Mesh(boxGeo, crimsonLacquerMat);
      core.scale.set(3.2 * s, 2.5, 3.2 * s);
      core.position.y = ty + 1.4;
      pag.add(core);
      const roof = new THREE.Mesh(sweptRoofGeo, tier === 2 ? imperialRoofMat : jadeMat);
      roof.scale.set(1.25 * s, 0.85, 1.35 * s);
      roof.position.y = ty + 2.85;
      pag.add(roof);
    }
    const spire = new THREE.Mesh(cylGeo, goldGlowMat);
    spire.scale.set(0.24, 2.6, 0.24);
    spire.position.y = 11.4;
    pag.add(spire);
    group.add(pag);
  }

  // 4. Snapped Celestial Stone Bridges jutting into the starry void (z = -362 & z = -498)
  for (const brSpec of [
    { z: -362, dir: -1 },
    { z: -498, dir: 1 },
  ]) {
    const bx = pathCenterXAtZ(brSpec.z) + brSpec.dir * 12.5;
    const by = groundHeightAt(pathCenterXAtZ(brSpec.z), brSpec.z) - 0.1;
    const br = new THREE.Group();
    br.position.set(bx, by, brSpec.z);
    br.rotation.z = brSpec.dir * 0.08;
    const deck = new THREE.Mesh(boxGeo, marbleMat);
    deck.scale.set(11.0, 0.75, 4.4);
    deck.position.set(brSpec.dir * 4.5, 0.2, 0);
    br.add(deck);
    for (const rz of [-1.9, 1.9]) {
      const rail = new THREE.Mesh(boxGeo, marbleMat);
      rail.scale.set(9.8, 0.9, 0.36);
      rail.position.set(brSpec.dir * 4.2, 0.95, rz);
      br.add(rail);
    }
    group.add(br);
  }

  // 5. Ancient Carved Jade-Rune Dao Obelisks adrift in Outer Space
  for (const obZ of [-308, -365, -424, -482, -532]) {
    const side = obZ % 2 === 0 ? 1 : -1;
    const ox = pathCenterXAtZ(obZ) + side * 14.5;
    const oy = groundHeightAt(pathCenterXAtZ(obZ), obZ) + 2.5;
    const ob = new THREE.Mesh(boxGeo, jadeMat);
    ob.scale.set(1.25, 7.5, 0.85);
    ob.position.set(ox, oy, obZ);
    ob.rotation.set(0.12, side * 0.4, side * -0.18);
    group.add(ob);
  }

  // --- POPULATE REALM 4: THE DIVINE COURT (TIANTING 天庭), NANTIANMEN & JADE PALACE (z = -560..-860) ---
  group.add(createRealmGate(-560, false, true));
  addGodRay(APEX_ALTAR_X, 195, DIVINE_COURT_Z, 5.5, 25.0, 96, 0xffe8a6, 0.2, 0.15, -0.1);

  // Polished Slope-Aligned White-Jade Ceremonial Pavement (z = -564..-832)
  const jadePaverGeo = new THREE.BoxGeometry(10.8, 0.26, 7.2);
  disposables.push(jadePaverGeo);
  for (let pz = -566; pz >= -828; pz -= 6.8) {
    const px = pathCenterXAtZ(pz);
    const py = groundHeightAt(px, pz);
    const prevY = groundHeightAt(pathCenterXAtZ(pz + 2.0), pz + 2.0);
    const nextCx = pathCenterXAtZ(pz - 2.0);
    const nextY = groundHeightAt(nextCx, pz - 2.0);
    // Use positive +2.0 so local -Z stays pointed north (-Z) and positive pitch tilts uphill end up!
    const yaw = Math.atan2(px - nextCx, 2.0);
    const pitch = Math.atan2(nextY - prevY, 4.0);
    const paver = new THREE.Mesh(jadePaverGeo, marbleMat);
    paver.position.set(px, py - 0.08, pz);
    paver.rotation.order = 'YXZ';
    paver.rotation.y = yaw;
    paver.rotation.x = pitch;
    paver.receiveShadow = true;
    group.add(paver);
  }

  // Auspicious Xiangyun Cloud-Mist Cushions lining the flanks of the Divine Court (z = -572..-854)
  const cloudCushionBuilder = new OrganicMeshBuilder();
  cloudCushionBuilder.addSculptedBoulder(new THREE.Vector3(0, 0, 0), 5.6, 1.5, 4.8, 0.25, 0xc8c0dc, 0xf7f2ff, 2, 12.7);
  cloudCushionBuilder.addSculptedBoulder(new THREE.Vector3(3.2, -0.3, 1.8), 4.0, 1.2, 3.6, 0.24, 0xbfb6d4, 0xf2ecfc, 1, 15.1);
  const cloudCushionGeo = cloudCushionBuilder.build();
  const cloudCushionCount = 68;
  const cloudCushionInst = new THREE.InstancedMesh(cloudCushionGeo, organicVertexMat, cloudCushionCount);
  for (let i = 0; i < cloudCushionCount; i++) {
    const cz = -570 - Math.floor(i / 2) * 8.6;
    const side = i % 2 === 0 ? -1 : 1;
    const cx = pathCenterXAtZ(cz) + side * (16.5 + (i % 4) * 3.8);
    const cy = groundHeightAt(pathCenterXAtZ(cz), cz) - 0.65;
    dummy.position.set(cx, cy, cz);
    dummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0);
    dummy.scale.setScalar(0.85 + (i % 3) * 0.28);
    dummy.updateMatrix();
    cloudCushionInst.setMatrixAt(i, dummy.matrix);
  }
  cloudCushionInst.instanceMatrix.needsUpdate = true;
  cloudCushionInst.computeBoundingSphere();
  // Auspicious mist cushions are soft clouds, never solid walls.
  cloudCushionInst.userData.noCollide = true;
  group.add(cloudCushionInst);
  disposables.push(cloudCushionGeo);

  // NANTIANMEN (SOUTHERN HEAVENLY GATE 南天门) at z = -612 — framed with sky headroom inside Realm 4 vista!
  {
    const nCx = pathCenterXAtZ(-612);
    const nCy = groundHeightAt(nCx, -612);
    const nGate = new THREE.Group();
    nGate.position.set(nCx, nCy - 0.1, -612);

    // Sweeping White-Jade Defensive Wing Walls grounded deeply into the terrace
    for (const sx of [-1, 1]) {
      const wingWall = new THREE.Mesh(boxGeo, marbleMat);
      wingWall.scale.set(13.5, 7.0, 4.2);
      wingWall.position.set(sx * 14.2, 1.6, 0);
      nGate.add(wingWall);

      const wallCap = new THREE.Mesh(boxGeo, imperialRoofMat);
      wallCap.scale.set(14.1, 0.55, 4.7);
      wallCap.position.set(sx * 14.2, 5.25, 0);
      nGate.add(wallCap);

      // Enclosed Crimson & Warm-Lattice Corner Watchtower Pavilions
      const towerCore = new THREE.Mesh(boxGeo, warmPaperMat);
      towerCore.scale.set(2.4, 2.6, 2.4);
      towerCore.position.set(sx * 19.2, 6.8, 0);
      nGate.add(towerCore);

      for (const cxOff of [-1.45, 1.45]) {
        for (const czOff of [-1.45, 1.45]) {
          const tp = new THREE.Mesh(cylGeo, crimsonLacquerMat);
          tp.scale.set(0.38, 3.0, 0.38);
          tp.position.set(sx * 19.2 + cxOff, 6.9, czOff);
          nGate.add(tp);
        }
      }
      const towerRoof = new THREE.Mesh(sweptRoofGeo, imperialRoofMat);
      towerRoof.scale.set(1.2, 0.85, 1.2);
      towerRoof.position.set(sx * 19.2, 8.4, 0);
      nGate.add(towerRoof);
    }

    // Four Monumental Crimson Columns Coiled with 3D Golden Dragons framing the wide central portal
    for (const px of [-6.8, -4.4, 4.4, 6.8]) {
      for (const pz of [-1.6, 1.6]) {
        const col = new THREE.Mesh(cylGeo, crimsonLacquerMat);
        col.scale.set(0.9, 8.6, 0.9);
        col.position.set(px, 4.3, pz);
        nGate.add(col);
        if (Math.abs(px) < 5.0 && pz > 0) {
          const dragon = new THREE.Mesh(dragonCoilGeo, goldGlowMat);
          dragon.scale.set(0.82, 0.85, 0.82);
          dragon.position.set(px, 0.2, pz);
          nGate.add(dragon);
        }
      }
    }

    // Upper Gatehouse Hall + Double-Eaved Imperial Gold-Glazed Roof spanning over the portal
    const upperHall = new THREE.Mesh(boxGeo, crimsonLacquerMat);
    upperHall.scale.set(16.0, 2.6, 4.4);
    upperHall.position.set(0, 9.6, 0);
    nGate.add(upperHall);

    const roof1 = new THREE.Mesh(imperialRoofGeo, organicVertexMat);
    roof1.scale.set(2.4, 1.15, 1.35);
    roof1.position.set(0, 8.4, 0);
    nGate.add(roof1);

    const roof2 = new THREE.Mesh(imperialRoofGeo, organicVertexMat);
    roof2.scale.set(1.85, 1.15, 1.08);
    roof2.position.set(0, 10.8, 0);
    nGate.add(roof2);

    // Carved Golden-on-Crimson Plaque: 南天门 centered cleanly on the front eave beam facing +Z
    const nPlaque = createImperialPlaque('南天门', 5.4, 1.65);
    nPlaque.position.set(0, 8.3, 4.25);
    nGate.add(nPlaque);

    group.add(nGate);
  }

  // Divine Court White-Jade Dragon Colonnade & Mingyue Pearl-Lamps (z = -622..-804)
  for (let pz = -622; pz >= -804; pz -= 18) {
    for (const side of [-9.8, 9.8]) {
      const px = pathCenterXAtZ(pz) + side;
      const py = groundHeightAt(px, pz);
      const pGroup = new THREE.Group();
      pGroup.position.set(px, py - 0.2, pz);

      const pBase = new THREE.Mesh(boxGeo, marbleMat);
      pBase.scale.set(2.4, 1.4, 2.4);
      pBase.position.y = 0.7;
      pGroup.add(pBase);

      const pShaft = new THREE.Mesh(cylGeo, marbleMat);
      pShaft.scale.set(1.15, 13.5, 1.15);
      pShaft.position.y = 8.15;
      pGroup.add(pShaft);

      const pCoil = new THREE.Mesh(dragonCoilGeo, goldGlowMat);
      pCoil.scale.set(0.88, 1.3, 0.88);
      pCoil.position.y = 1.6;
      pGroup.add(pCoil);

      const pCrown = new THREE.Mesh(boxGeo, goldGlowMat);
      pCrown.scale.set(2.1, 0.8, 2.1);
      pCrown.position.y = 15.1;
      pGroup.add(pCrown);

      // Eternal Mingyue Pearl-Lamp atop each pillar
      const pearl = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 1), lanternGlowMat);
      pearl.position.y = 16.4;
      disposables.push(pearl.geometry);
      pGroup.add(pearl);

      group.add(pGroup);
    }
  }

  // HEAVENLY COURT FLANKING PALACES, YAOCHI JADE POOLS & BELL/DRUM TOWERS ABOVE THE CLOUD SEA
  function createHeavenlySidePalace(x: number, y: number, z: number, yaw: number, tiers = 2) {
    const pg = new THREE.Group();
    pg.position.set(x, y - 0.2, z);
    pg.rotation.y = yaw;

    // Deeply grounded white-jade terrace foundation so sloped terrain never leaves floating corners
    const dais = new THREE.Mesh(boxGeo, marbleMat);
    dais.scale.set(13.5, 4.4, 12.5);
    dais.position.y = -0.35;
    pg.add(dais);

    const hall = new THREE.Mesh(boxGeo, crimsonLacquerMat);
    hall.scale.set(8.8, 4.4, 7.6);
    hall.position.y = 4.0;
    pg.add(hall);

    const lattice = new THREE.Mesh(boxGeo, warmPaperMat);
    lattice.scale.set(6.4, 2.9, 7.72);
    lattice.position.y = 3.85;
    pg.add(lattice);

    for (const sx of [-4.8, 0, 4.8]) {
      for (const sz of [-4.1, 4.1]) {
        const col = new THREE.Mesh(cylGeo, crimsonLacquerMat);
        col.scale.set(0.56, 4.8, 0.56);
        col.position.set(sx, 4.3, sz);
        pg.add(col);
      }
    }

    const r1 = new THREE.Mesh(imperialRoofGeo, organicVertexMat);
    r1.scale.set(1.65, 1.35, 1.75);
    r1.position.y = 6.7;
    pg.add(r1);

    if (tiers >= 2) {
      const upper = new THREE.Mesh(boxGeo, crimsonLacquerMat);
      upper.scale.set(6.2, 2.5, 5.2);
      upper.position.y = 8.6;
      pg.add(upper);

      const r2 = new THREE.Mesh(imperialRoofGeo, organicVertexMat);
      r2.scale.set(1.25, 1.2, 1.32);
      r2.position.y = 9.95;
      pg.add(r2);
    }
    group.add(pg);
  }

  // Twin Star-Lord Palaces (z = -646)
  for (const side of [-1, 1]) {
    const px = pathCenterXAtZ(-646) + side * 21.5;
    createHeavenlySidePalace(px, groundHeightAt(pathCenterXAtZ(-646), -646), -646, side * -0.45, 2);
  }

  // BRANCHING SITES 6 & 7: Twin Yaochi Star-Lotus Gardens & Jade Pools (z = -720, ±32)
  for (const side of [-1, 1]) {
    const px = pathCenterXAtZ(-720) + side * 32;
    const py = groundHeightAt(px, -720);
    const poolG = new THREE.Group();
    poolG.position.set(px, py - 0.1, -720);

    const rim = new THREE.Mesh(cylGeo, marbleMat);
    rim.scale.set(18.0, 2.2, 18.0);
    rim.position.y = -0.2;
    poolG.add(rim);

    const water = new THREE.Mesh(new THREE.CircleGeometry(7.8, 28), jadePoolWaterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.94;
    disposables.push(water.geometry);
    poolG.add(water);

    const pavilionRoof = new THREE.Mesh(sectRoofGeo, organicVertexMat);
    pavilionRoof.scale.set(1.45, 1.2, 1.45);
    pavilionRoof.position.y = 6.2;
    poolG.add(pavilionRoof);

    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const col = new THREE.Mesh(cylGeo, crimsonLacquerMat);
      col.scale.set(0.46, 5.4, 0.46);
      col.position.set(Math.cos(a) * 3.8, 3.5, Math.sin(a) * 3.8);
      poolG.add(col);
    }
    group.add(poolG);
  }

  // Twin Heavenly Bell & Drum Watchtowers (z = -775)
  for (const side of [-1, 1]) {
    const px = pathCenterXAtZ(-775) + side * 22.0;
    createHeavenlySidePalace(px, groundHeightAt(pathCenterXAtZ(-775), -775), -775, side * -0.35, 2);
  }

  // =========================================================================
  // THE GRAND JADE PALACE (玉皇殿) & LINGXIAO BAODIAN (凌霄宝殿) AT THE APEX
  // =========================================================================
  const apexY = groundHeightAt(APEX_ALTAR_X, DIVINE_COURT_Z);
  const apexGroup = new THREE.Group();
  apexGroup.position.set(APEX_ALTAR_X, apexY - 0.1, DIVINE_COURT_Z);

  // Grand White-Jade Yutai Courtyard Terrace flanking the Ascension Altar (walkable central path clear!)
  for (const side of [-1, 1]) {
    const sideTerrace = new THREE.Mesh(boxGeo, marbleMat);
    sideTerrace.scale.set(18.0, 4.4, 34.0);
    sideTerrace.position.set(side * 20.5, -0.85, 2.0);
    sideTerrace.receiveShadow = true;
    apexGroup.add(sideTerrace);

    const rail = new THREE.Mesh(boxGeo, marbleMat);
    rail.scale.set(0.45, 1.1, 32.0);
    rail.position.set(side * 11.8, 1.85, 2.0);
    apexGroup.add(rail);

    createHeavenlySidePalace(side * 21.5, apexY + 1.2, DIVINE_COURT_Z + 4.0, side * -Math.PI * 0.5, 2);
  }

  // LINGXIAO BAODIAN (凌霄宝殿) — Towering Triple-Eaved Concave Golden Sanctum (z = -853)
  {
    const palaceZOff = -14.5;
    const podium = new THREE.Mesh(boxGeo, marbleMat);
    podium.scale.set(30.0, 2.2, 13.0);
    podium.position.set(0, 1.0, palaceZOff);
    podium.receiveShadow = true;
    apexGroup.add(podium);

    const upperPodium = new THREE.Mesh(boxGeo, marbleMat);
    upperPodium.scale.set(22.0, 1.2, 10.5);
    upperPodium.position.set(0, 2.6, palaceZOff);
    apexGroup.add(upperPodium);

    // Open-Fronted Crimson Imperial Sanctuary Walls + Warm Lantern Glow
    const backWall = new THREE.Mesh(boxGeo, crimsonLacquerMat);
    backWall.scale.set(21.0, 8.6, 1.6);
    backWall.position.set(0, 7.2, palaceZOff - 4.0);
    apexGroup.add(backWall);

    const warmSanctum = new THREE.Mesh(boxGeo, warmPaperMat);
    warmSanctum.scale.set(18.5, 7.4, 0.4);
    warmSanctum.position.set(0, 7.0, palaceZOff - 3.0);
    apexGroup.add(warmSanctum);

    // Six Colossal Coiling Golden Dragon Pillars across the Lingxiao Hall Facade
    for (const px of [-9.5, -5.8, -2.6, 2.6, 5.8, 9.5]) {
      for (const pz of [palaceZOff + 3.6, palaceZOff - 2.2]) {
        const col = new THREE.Mesh(cylGeo, crimsonLacquerMat);
        col.scale.set(0.88, 9.2, 0.88);
        col.position.set(px, 7.6, pz);
        apexGroup.add(col);
        if (pz > palaceZOff) {
          const coil = new THREE.Mesh(dragonCoilGeo, goldGlowMat);
          coil.scale.set(0.84, 0.92, 0.84);
          coil.position.set(px, 3.1, pz);
          apexGroup.add(coil);
        }
      }
    }

    // Triple-Eaved Concave Wudian Imperial Roofs of Lingxiao Baodian
    const roof1 = new THREE.Mesh(imperialRoofGeo, organicVertexMat);
    roof1.scale.set(3.45, 1.5, 1.85);
    roof1.position.set(0, 12.0, palaceZOff);
    apexGroup.add(roof1);

    const midTier = new THREE.Mesh(boxGeo, crimsonLacquerMat);
    midTier.scale.set(17.5, 3.2, 7.4);
    midTier.position.set(0, 14.5, palaceZOff);
    apexGroup.add(midTier);

    const roof2 = new THREE.Mesh(imperialRoofGeo, organicVertexMat);
    roof2.scale.set(2.75, 1.4, 1.48);
    roof2.position.set(0, 16.1, palaceZOff);
    apexGroup.add(roof2);

    const topTier = new THREE.Mesh(boxGeo, crimsonLacquerMat);
    topTier.scale.set(12.2, 2.4, 5.4);
    topTier.position.set(0, 18.2, palaceZOff);
    apexGroup.add(topTier);

    const roof3 = new THREE.Mesh(imperialRoofGeo, organicVertexMat);
    roof3.scale.set(2.05, 1.45, 1.15);
    roof3.position.set(0, 19.5, palaceZOff);
    apexGroup.add(roof3);

    // Golden Roof-Ridge Finials (Chiwen)
    for (const fx of [-4.2, 4.2]) {
      const finial = new THREE.Mesh(cylGeo, goldGlowMat);
      finial.scale.set(0.42, 1.8, 0.42);
      finial.position.set(fx, 23.0, palaceZOff);
      apexGroup.add(finial);
    }

    // Imperial Plaque: 凌霄宝殿 facing south (+Z) prominently on the front eave beam
    const lingxiaoPlaque = createImperialPlaque('凌霄宝殿', 6.8, 1.95);
    lingxiaoPlaque.position.set(0, 11.6, palaceZOff + 6.55);
    apexGroup.add(lingxiaoPlaque);

    // THE NINE-DRAGON JADE THRONE (九龙宝座) inside the Lingxiao Sanctum
    const throneZ = palaceZOff + 0.4;
    const throneBase = new THREE.Mesh(boxGeo, marbleMat);
    throneBase.scale.set(4.6, 1.1, 3.4);
    throneBase.position.set(0, 3.65, throneZ);
    apexGroup.add(throneBase);

    const throneSeat = new THREE.Mesh(boxGeo, goldGlowMat);
    throneSeat.scale.set(2.8, 1.2, 2.2);
    throneSeat.position.set(0, 4.7, throneZ);
    apexGroup.add(throneSeat);

    const dragonScreen = new THREE.Mesh(boxGeo, crimsonLacquerMat);
    dragonScreen.scale.set(5.4, 4.4, 0.45);
    dragonScreen.position.set(0, 6.2, throneZ - 1.15);
    apexGroup.add(dragonScreen);

    for (let d = -4; d <= 4; d++) {
      const arc = new THREE.Mesh(dragonCoilGeo, goldGlowMat);
      arc.scale.set(0.32, 0.44, 0.32);
      arc.position.set(d * 0.56, 4.3 + (4 - Math.abs(d)) * 0.16, throneZ - 0.9);
      apexGroup.add(arc);
    }
  }

  // Ascension Altar Dais & Celestial Astrolabe Rings at (0, y, -840)
  const dais1 = new THREE.Mesh(cylGeo, marbleMat);
  dais1.scale.set(18, 1.0, 18);
  dais1.position.y = 0.5;
  dais1.receiveShadow = true;
  apexGroup.add(dais1);

  const dais2 = new THREE.Mesh(cylGeo, goldGlowMat);
  dais2.scale.set(11.5, 0.45, 11.5);
  dais2.position.y = 1.15;
  apexGroup.add(dais2);

  const beaconGeo = new THREE.CylinderGeometry(1.3, 2.8, 280, 16, 1, true);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xffe8a3,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
  beaconMesh.position.y = 140;
  apexGroup.add(beaconMesh);
  disposables.push(beaconGeo, beaconMat);

  const astroMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: new THREE.Color(0xffc966),
    emissiveIntensity: 0.68,
    roughness: 0.44,
    metalness: 0.66,
    envMapIntensity: 0.48,
  });
  disposables.push(astroMat);
  for (let r = 0; r < 3; r++) {
    const rGeo = new THREE.TorusGeometry(6.2 + r * 2.4, 0.22, 10, 48);
    disposables.push(rGeo);
    const ring = new THREE.Mesh(rGeo, astroMat);
    ring.position.y = 11.5;
    ring.rotation.set(r * 0.6, r * 0.9, 0.3);
    ring.userData.noCollide = true;
    astrolabeRings.push(ring);
    apexGroup.add(ring);
  }
  group.add(apexGroup);

  // --- SCULPTED ORGANIC XIANXIA KARST MOUNTAIN PEAKS (INSTANCED) ---
  const karstBuilder = new OrganicMeshBuilder();
  karstBuilder.addTube(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.4, 9, 0.2),
      new THREE.Vector3(-0.3, 19, -0.3),
      new THREE.Vector3(0.2, 29, 0.1),
      new THREE.Vector3(0, 38, 0),
    ],
    (t) => 7.4 * Math.pow(1 - t * 0.88, 0.85) * (0.9 + 0.14 * Math.sin(t * 14)),
    (t, _a, out) => out.setHex(0x4f4a44).lerp(new THREE.Color(0x888177), t),
    10
  );
  karstBuilder.addSculptedBoulder(new THREE.Vector3(-4.2, 6.5, 2.2), 4.6, 8.5, 4.4, 0.26, 0x45413c, 0x736c63, 2, 3.1);
  karstBuilder.addSculptedBoulder(new THREE.Vector3(4.4, 5.0, -2.0), 4.2, 7.2, 4.0, 0.26, 0x45413c, 0x736c63, 2, 6.7);
  const spireGeo = karstBuilder.build();

  const spireCount = 260;
  const spireMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    bumpMap: textures.stoneBump,
    bumpScale: 0.24,
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  applyStratifiedRockShader(spireMat, 0.72, 0x162b38, 0.09);
  const spireInst = new THREE.InstancedMesh(spireGeo, spireMat, spireCount);
  // 260 detailed karst spires are baked as cheap per-instance cylinders instead of 200k+ triangles.
  spireInst.userData.collisionCylinder = { radius: 7.0, height: 38 };
  const sColor = new THREE.Color();
  for (let i = 0; i < spireCount; i++) {
    const sz = 568 - (i / spireCount) * 1428;
    const rIdx = getRealmIndexAtZ(sz);
    const side = i % 2 === 0 ? -1 : 1;
    if (rIdx === 3) {
      dummy.position.set(0, -500, sz);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      spireInst.setMatrixAt(i, dummy.matrix);
      sColor.setHex(0x111322);
      spireInst.setColorAt(i, sColor);
      continue;
    }
    const minDist = rIdx === 2 ? 58 : 54;
    const distOut = minDist + ((i * 53) % 44);
    const sx = pathCenterXAtZ(sz) + side * distOut;
    let overlapsSite = false;
    for (let s = 0; s < EXPLORATION_SITES.length; s++) {
      const site = EXPLORATION_SITES[s];
      const siteX = site.x;
      if (Math.hypot(sx - siteX, sz - site.z) < site.radius + 14) {
        overlapsSite = true;
        break;
      }
    }
    if (overlapsSite) {
      dummy.position.set(0, -500, sz);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      spireInst.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const sy = groundHeightAt(sx, sz) - 6;
    dummy.position.set(sx, sy, sz);
    dummy.rotation.set(0, (i * 0.77) % (Math.PI * 2), ((i % 3) - 1) * 0.06);
    const scaleXZ = 0.9 + ((i * 31) % 70) / 100;
    const scaleY = 0.9 + ((i * 47) % 90) / 100;
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();
    spireInst.setMatrixAt(i, dummy.matrix);

    if (rIdx === 0) sColor.setHex(0x88745e);
    else if (rIdx === 1) sColor.setHex(0x4b7766);
    else if (rIdx === 2) sColor.setHex(0x3a4060);
    else sColor.setHex(0xb3a8d1);
    sColor.offsetHSL(0, 0, ((i % 5) - 2) * 0.04);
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

  // --- SPIRIT UPDRAFT VORTEXES (Soft Ground Glyph + Spiral Mist Wisps; immune to edge-on bars) ---
  const updraftPadGeo = new THREE.RingGeometry(1.15, 1.42, 32);
  updraftPadGeo.rotateX(-Math.PI / 2);
  const updraftPadMat = new THREE.MeshBasicMaterial({
    color: 0x7ef9e0,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const updraftMoteCanvas = document.createElement('canvas');
  updraftMoteCanvas.width = 64;
  updraftMoteCanvas.height = 64;
  const umCtx = updraftMoteCanvas.getContext('2d')!;
  const umGrad = umCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
  umGrad.addColorStop(0, 'rgba(180,255,240,1)');
  umGrad.addColorStop(0.45, 'rgba(126,249,224,0.45)');
  umGrad.addColorStop(1, 'rgba(126,249,224,0)');
  umCtx.fillStyle = umGrad;
  umCtx.fillRect(0, 0, 64, 64);
  const updraftMoteTex = new THREE.CanvasTexture(updraftMoteCanvas);
  updraftMoteTex.colorSpace = THREE.SRGBColorSpace;

  const updraftMoteGeo = new THREE.BufferGeometry();
  const UPDRAFT_MOTE_COUNT = 36;
  const updraftMotePos = new Float32Array(UPDRAFT_MOTE_COUNT * 3);
  for (let k = 0; k < UPDRAFT_MOTE_COUNT; k++) {
    const t = k / UPDRAFT_MOTE_COUNT;
    const ang = t * Math.PI * 6;
    const rad = 1.65 + (k % 3) * 0.45;
    updraftMotePos[k * 3] = Math.cos(ang) * rad;
    updraftMotePos[k * 3 + 1] = 0.6 + t * 13.5;
    updraftMotePos[k * 3 + 2] = Math.sin(ang) * rad;
  }
  updraftMoteGeo.setAttribute('position', new THREE.BufferAttribute(updraftMotePos, 3));
  const updraftMoteMat = new THREE.PointsMaterial({
    size: 0.65,
    map: updraftMoteTex,
    color: 0x9efbe6,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(updraftPadGeo, updraftPadMat, updraftMoteTex, updraftMoteGeo, updraftMoteMat);

  for (const u of SPIRIT_UPDRAFTS) {
    const ug = new THREE.Group();
    const baseY = groundHeightAt(u.x, u.z);
    ug.position.set(u.x, baseY, u.z);

    const pad = new THREE.Mesh(updraftPadGeo, updraftPadMat);
    pad.position.y = 0.08;
    ug.add(pad);

    const wisps = new THREE.Points(updraftMoteGeo, updraftMoteMat);
    ug.add(wisps);

    updraftGroups.push(ug);
    ug.userData.noCollide = true;
    group.add(ug);
  }

  // --- MORTAL ANTIQUITY & LOST CIVILIZATIONS (PHASE 2) ---
  const mortalAntiquity = buildMortalAntiquity({
    stoneMat,
    darkStoneMat,
    bronzeMat,
    jadeMat,
    organicVertexMat,
    boxGeo,
    cylGeo,
    octGeo,
  });
  group.add(mortalAntiquity.group);

  // --- MORTAL LIVING TRADE & NECROPOLIS THRESHOLD (PHASE 2 COMPLETION) ---
  const mortalLife = buildMortalLifeExtensions({
    stoneMat,
    darkStoneMat,
    bronzeMat,
    jadeMat,
    woodMat,
    crimsonLacquerMat,
    warmPaperMat,
    lanternGlowMat,
    organicVertexMat,
    boxGeo,
    cylGeo,
    octGeo,
  });
  group.add(mortalLife.group);

  // --- REGIONAL CIVILIZATIONS, SECTS, UNDERWORLD & COSMOS (PHASE 4) ---
  const civilizations = buildRegionalCivilizations({
    stoneMat,
    darkStoneMat,
    marbleMat,
    bronzeMat,
    jadeMat,
    woodMat,
    crimsonLacquerMat,
    goldGlowMat,
    warmPaperMat,
    lanternGlowMat,
    organicVertexMat,
    boxGeo,
    cylGeo,
    octGeo,
  });
  group.add(civilizations.group);

  // --- FULL NON-LINEAR OUTER CONTINENT, ENTERABLE TOMB VAULT & WILDLIFE ---
  const outerContinent = buildOuterContinent({
    stoneMat,
    darkStoneMat,
    marbleMat,
    bronzeMat,
    jadeMat,
    woodMat,
    crimsonLacquerMat,
    goldGlowMat,
    warmPaperMat,
    lanternGlowMat,
    organicVertexMat,
    boxGeo,
    cylGeo,
    octGeo,
  });
  group.add(outerContinent.group);

  // --- AUTONOMOUS WORLD EVENTS WITH AFTERMATH (PHASE 5) ---
  const worldEventsSys = buildWorldEventsSystem();
  group.add(worldEventsSys.group);

  // --- LIVING WORLD & MYTHIC SKY ECOLOGY ---
  const livingWorld = buildLivingWorld();
  group.add(livingWorld.group);

  const mythicSky = createMythicSkyAndEvents(textures.scaleBump);
  group.add(mythicSky.group);

  // --- EXPANDED UPPER REALMS 5–8 (VOID SEA, EMBER WASTES, TRIBULATION PEAKS, ORIGIN SANCTUM) ---
  const expandedRealms = createExpandedRealms(textures);
  group.add(expandedRealms.group);

  // --- VERTICALITY, KARST PEAKS, SUSPENSION SKY-BRIDGES, PUZZLES & EASTER EGGS ---
  const verticalitySys = buildVerticalityWorld();
  group.add(verticalitySys.group);

  function update(
    elapsed: number,
    discoveredIds: string[],
    brightnessScale: number,
    pulseWaveTimer = 0,
    playerX = 0,
    playerZ = 545,
    playerDashing = false,
    windStrength = 0.35,
    dt = 0.016,
    nightFactor = 0,
    activatedPuzzleNodeIds: ReadonlyArray<string> = [],
    solvedPuzzleIds: ReadonlyArray<string> = [],
    discoveredEggIds: ReadonlyArray<string> = []
  ) {
    // Distance culling for macro regions to sustain crisp frame rates
    const nearMortal = playerZ > 40;
    const nearLowerCiv = playerZ > -960;
    const nearExpanded = playerZ < -640;

    mortalAntiquity.group.visible = nearMortal;
    mortalLife.group.visible = nearMortal;
    civilizations.group.visible = nearLowerCiv;
    expandedRealms.group.visible = nearExpanded;

    if (nearMortal) {
      mortalAntiquity.update(elapsed, brightnessScale, pulseWaveTimer, playerX, playerZ);
      mortalLife.update(elapsed, brightnessScale, windStrength);
    }
    if (nearLowerCiv) {
      civilizations.update(elapsed, brightnessScale, pulseWaveTimer, playerX, playerZ, windStrength);
    }
    outerContinent.update(dt, elapsed, brightnessScale, pulseWaveTimer, playerX, playerZ, playerDashing);
    worldEventsSys.update(elapsed, brightnessScale, playerX, playerZ, civilizations.sealedChainMeshes);
    livingWorld.update(elapsed, brightnessScale, playerX, playerZ, pulseWaveTimer);
    mythicSky.update(elapsed, brightnessScale, pulseWaveTimer, playerX, playerZ, playerDashing);
    if (nearExpanded) {
      expandedRealms.update(elapsed, brightnessScale);
    }
    verticalitySys.update(
      elapsed,
      brightnessScale,
      nightFactor,
      activatedPuzzleNodeIds,
      solvedPuzzleIds,
      discoveredEggIds
    );

    for (let i = 0; i < godRayMats.length; i++) {
      godRayMats[i].uniforms.uTime.value = elapsed;
      godRayMats[i].uniforms.uBrightnessScale.value = brightnessScale;
    }
    for (let i = 0; i < waterfallMats.length; i++) {
      waterfallMats[i].uniforms.uTime.value = elapsed;
      waterfallMats[i].uniforms.uBrightnessScale.value = brightnessScale;
    }
    for (let i = 0; i < mistMats.length; i++) {
      mistMats[i].uniforms.uTime.value = elapsed;
      mistMats[i].uniforms.uBrightnessScale.value = brightnessScale;
    }

    const discoveredSet = new Set(discoveredIds);
    relicMeshes.forEach((entry, id) => {
      const distZ = Math.abs(entry.group.position.z - playerZ);
      entry.group.visible = distZ < 280;
      if (!entry.group.visible) return;

      const discovered = discoveredSet.has(id);
      entry.orb.rotation.y = elapsed * (discovered ? 1.8 : 0.9);
      entry.orb.position.y = 4.05 + Math.sin(elapsed * 2.2 + id.length) * 0.25;
      entry.ring.position.y = entry.orb.position.y;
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

    for (let i = 0; i < updraftGroups.length; i++) {
      const ug = updraftGroups[i];
      const vis = Math.abs(ug.position.z - playerZ) < 300;
      ug.visible = vis;
      if (!vis) continue;
      ug.rotation.y = elapsed * 1.45;
      const wisps = ug.children[1];
      if (wisps) {
        wisps.position.y = (elapsed * 2.2 + i * 1.7) % 3.2;
      }
    }

    for (let i = 0; i < floatingSwords.length; i++) {
      floatingSwords[i].position.y += Math.sin(elapsed * 1.8 + i) * 0.004;
    }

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
      mortalAntiquity.dispose();
      mortalLife.dispose();
      civilizations.dispose();
      outerContinent.dispose();
      worldEventsSys.dispose();
      livingWorld.dispose();
      mythicSky.dispose();
      expandedRealms.dispose();
      verticalitySys.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
