import * as THREE from 'three';
import {
  OrganicMeshBuilder,
  applyRimLitOrganicShader,
  applyStratifiedRockShader,
  createFlowingRiverMaterial,
  createGodRayMaterial,
} from './organicGeo';
import {
  APEX_ALTAR_X,
  APEX_ALTAR_Z,
  RELIC_SECRETS,
  SPIRIT_UPDRAFTS,
  SPUR_TRAILS,
  getRealmIndexAtZ,
  groundHeightAt,
  isOnSpur,
  isVignetteClear,
  pathCenterXAtZ,
  spurPointAt,
} from './worldData';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildLivingWorld } from './livingWorld';
import { buildSkyLife } from './skyLife';

/**
 * Batch static props that share a material into one mesh per 120 m road chunk.
 * Culling stays useful (a chunk is short), while draw calls drop by an order
 * of magnitude. Animated subtrees are passed in `excluded` and left untouched.
 */
function batchStaticGeometry(root: THREE.Group, excluded: THREE.Object3D[]): void {
  const skip = new Set<THREE.Object3D>();
  for (const ex of excluded) ex.traverse((o) => skip.add(o));

  const buckets = new Map<string, THREE.Mesh[]>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    const flags = mesh as unknown as { isMesh?: boolean; isInstancedMesh?: boolean };
    if (!flags.isMesh || flags.isInstancedMesh) return;
    if (skip.has(mesh)) return;
    const mat = mesh.material as THREE.Material;
    if (!mat || Array.isArray(mat)) return;
    if ((mat as unknown as { isShaderMaterial?: boolean }).isShaderMaterial) return;
    if (mat.transparent) return;
    mesh.updateWorldMatrix(true, false);
    const p = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld);
    const chunk = Math.floor(p.z / 200);
    const attrs = Object.keys(mesh.geometry.attributes).sort().join(',');
    const key = `${mat.uuid}|${attrs}|${mesh.geometry.index ? 1 : 0}|${chunk}`;
    const list = buckets.get(key);
    if (list) list.push(mesh);
    else buckets.set(key, [mesh]);
  });

  buckets.forEach((meshes) => {
    if (meshes.length < 4) return;
    const material = meshes[0].material as THREE.Material;
    const geos: THREE.BufferGeometry[] = [];
    for (const mesh of meshes) {
      const g = mesh.geometry.clone();
      g.applyMatrix4(mesh.matrixWorld);
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) return;
    const batched = new THREE.Mesh(merged, material);
    batched.matrixAutoUpdate = false;
    batched.castShadow = meshes.some((m) => m.castShadow);
    batched.receiveShadow = meshes.some((m) => m.receiveShadow);
    for (const mesh of meshes) mesh.parent?.remove(mesh);
    root.add(batched);
  });
}
import type { ProceduralTextureSet } from './textures';

export interface WorldVisualRig {
  group: THREE.Group;
  relicMeshes: Map<string, { group: THREE.Group; orb: THREE.Mesh; ring: THREE.Mesh }>;
  updraftGroups: THREE.Group[];
  astrolabeRings: THREE.Mesh[];
  floatingSwords: THREE.Group[];
  update: (elapsed: number, discoveredIds: string[], brightnessScale: number, viewerZ?: number) => void;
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
    roughness: 0.42,
    metalness: 0.68,
    envMapIntensity: 0.52,
    emissive: new THREE.Color(0xffb84d),
    emissiveIntensity: 0.42,
  });
  const warmPaperMat = new THREE.MeshStandardMaterial({
    color: 0xffe2a8,
    emissive: new THREE.Color(0xffb95e),
    emissiveIntensity: 0.72,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.1,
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
    warmPaperMat,
    lanternGlowMat,
    contactShadowMat,
    organicVertexMat,
    organicFoliageMat
  );

  // =========================================================================
  // 1. CONTINUOUS SCULPTED FIVE-REALM TERRAIN (STRATIFIED SHADER)
  // =========================================================================
  const terrainWidth = 240;
  const terrainLength = 1480;
  const terrainGeo = new THREE.PlaneGeometry(terrainWidth, terrainLength, 80, 320);
  terrainGeo.rotateX(-Math.PI / 2);
  terrainGeo.translate(0, 0, -150);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();
  const cPath = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const cx = pathCenterXAtZ(vz);
    const vxWorld = vx + cx * 0.15;
    let y = groundHeightAt(vxWorld, vz);

    const rIdx = getRealmIndexAtZ(vz);
    const distFromPath = Math.abs(vxWorld - cx);
    if (vz < -286 && vz > -556 && distFromPath > 17.5) {
      y -= 140;
    }
    posAttr.setXYZ(i, vxWorld, y, vz);
    const onPath = Math.max(0, 1 - distFromPath / 4.4);

    if (rIdx === 0) {
      cTmp.setHex(0x63513a);
      cPath.setHex(0x9a886b);
    } else if (rIdx === 1) {
      cTmp.setHex(0x284d3e);
      cPath.setHex(0x64826f);
    } else if (rIdx === 2) {
      cTmp.setHex(0x1f1d30);
      cPath.setHex(0x474566);
    } else if (rIdx === 3) {
      cTmp.setHex(0x070810);
      cPath.setHex(0x3c4258);
    } else {
      cTmp.setHex(0x7a7390);
      cPath.setHex(0xece5f3);
    }

    const rockTint = Math.min(0.25, Math.max(0, (distFromPath - 7) * 0.012));
    cTmp.lerp(cPath, onPath * 0.72);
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
  group.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // Shared primitive helpers for structural cores
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
  const shadowDiscGeo = new THREE.CircleGeometry(1.0, 20);
  shadowDiscGeo.rotateX(-Math.PI / 2);
  disposables.push(boxGeo, cylGeo, shadowDiscGeo);

  // Solid Continuous Sculpted Swept-Eave Roof Geometry (no gaps between ribs, true Xianxia flying eaves)
  function buildSweptEaveRoofGeometry(width = 5.4, depth = 4.6, peakH = 1.65): THREE.BufferGeometry {
    const segU = 14;
    const segV = 12;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const cRoofEdge = new THREE.Color(0x232a3d);
    const cRoofPeak = new THREE.Color(0x465270);
    const cTmpRoof = new THREE.Color();

    // Top surface + underside thickness
    const layers = [0, -0.18];
    for (let l = 0; l < 2; l++) {
      const yOff = layers[l];
      const baseIdx = l * (segU + 1) * (segV + 1);
      for (let iv = 0; iv <= segV; iv++) {
        const fv = iv / segV - 0.5;
        const z = fv * depth;
        const cornerLift = Math.pow(Math.abs(fv) * 2, 1.9) * 0.34;
        for (let iu = 0; iu <= segU; iu++) {
          const fu = iu / segU - 0.5;
          const flare = 1 + Math.pow(Math.abs(fv) * 2, 2.0) * 0.1;
          const x = fu * width * flare;
          const arch = (1 - Math.pow(Math.abs(fu) * 2, 1.32)) * peakH;
          const wingCurl = Math.pow(Math.abs(fu) * 2, 2.3) * 0.48 + cornerLift;
          const tileRipple = l === 0 ? Math.sin(fu * Math.PI * 16) * 0.035 : 0;
          positions.push(x, arch + wingCurl + yOff + tileRipple, z);

          const shade = (1 - Math.abs(fu) * 1.35) * (l === 0 ? 1.0 : 0.65);
          cTmpRoof.copy(cRoofEdge).lerp(cRoofPeak, Math.max(0, Math.min(1, shade)));
          colors.push(cTmpRoof.r, cTmpRoof.g, cTmpRoof.b);
        }
      }
      for (let iv = 0; iv < segV; iv++) {
        for (let iu = 0; iu < segU; iu++) {
          const a = baseIdx + iv * (segU + 1) + iu;
          const b = a + 1;
          const c = a + (segU + 1);
          const d = c + 1;
          if (l === 0) indices.push(a, c, b, b, c, d);
          else indices.push(a, b, c, b, d, c);
        }
      }
    }

    // Stitch perimeter rim so roof has solid eaves
    const topBase = 0;
    const botBase = (segU + 1) * (segV + 1);
    for (let iu = 0; iu < segU; iu++) {
      // Front & Back edges
      const t0 = topBase + iu;
      const b0 = botBase + iu;
      indices.push(t0, t0 + 1, b0, b0, t0 + 1, b0 + 1);
      const tEnd = topBase + segV * (segU + 1) + iu;
      const bEnd = botBase + segV * (segU + 1) + iu;
      indices.push(tEnd, bEnd, tEnd + 1, bEnd, bEnd + 1, tEnd + 1);
    }
    for (let iv = 0; iv < segV; iv++) {
      // Left & Right gable edges
      const tL = topBase + iv * (segU + 1);
      const bL = botBase + iv * (segU + 1);
      const tLNext = tL + (segU + 1);
      const bLNext = bL + (segU + 1);
      indices.push(tL, bL, tLNext, bL, bLNext, tLNext);

      const tR = tL + segU;
      const bR = bL + segU;
      const tRNext = tLNext + segU;
      const bRNext = bLNext + segU;
      indices.push(tR, tRNext, bR, bR, tRNext, bRNext);
    }

    const roofGeo = new THREE.BufferGeometry();
    roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roofGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    roofGeo.setIndex(indices);
    roofGeo.computeVertexNormals();

    // Add curved golden ridge beam on top
    const ridgeB = new OrganicMeshBuilder();
    const ridgePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8 - 0.5;
      ridgePts.push(new THREE.Vector3(0, peakH + 0.08 + Math.pow(Math.abs(u) * 2, 2.2) * 0.36, u * depth * 1.06));
    }
    ridgeB.addTube(
      ridgePts,
      (t) => 0.14 - Math.abs(t - 0.5) * 0.05,
      (_t, _a, out) => out.setHex(0xc4954c),
      7
    );
    const ridgeGeo = ridgeB.build();

    // Merge ridge into roofGeo cleanly
    const posA = roofGeo.attributes.position as THREE.BufferAttribute;
    const colA = roofGeo.attributes.color as THREE.BufferAttribute;
    const idxA = roofGeo.index!;
    const posB = ridgeGeo.attributes.position as THREE.BufferAttribute;
    const colB = ridgeGeo.attributes.color as THREE.BufferAttribute;
    const idxB = ridgeGeo.index!;

    const mergedPos = new Float32Array((posA.count + posB.count) * 3);
    mergedPos.set(posA.array as Float32Array, 0);
    mergedPos.set(posB.array as Float32Array, posA.count * 3);

    const mergedCol = new Float32Array((colA.count + colB.count) * 3);
    mergedCol.set(colA.array as Float32Array, 0);
    mergedCol.set(colB.array as Float32Array, colA.count * 3);

    const mergedIdx: number[] = [];
    for (let i = 0; i < idxA.count; i++) mergedIdx.push(idxA.getX(i));
    for (let i = 0; i < idxB.count; i++) mergedIdx.push(posA.count + idxB.getX(i));

    roofGeo.dispose();
    ridgeGeo.dispose();

    const finalGeo = new THREE.BufferGeometry();
    finalGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
    finalGeo.setAttribute('color', new THREE.BufferAttribute(mergedCol, 3));
    finalGeo.setIndex(mergedIdx);
    finalGeo.computeVertexNormals();
    return finalGeo;
  }
  const sweptRoofGeo = buildSweptEaveRoofGeometry(5.6, 4.8, 1.75);
  disposables.push(sweptRoofGeo);

  // Helper: Organic Xianxia Village House with solid swept eaves & recessed warm lattice doors
  function createVillageHouse(x: number, z: number, yaw: number, scale = 1): THREE.Group {
    const g = new THREE.Group();
    const y = groundHeightAt(x, z);
    g.position.set(x, y - 0.12, z);
    g.rotation.y = yaw;
    g.scale.setScalar(scale);

    // Sculpted mossy boulder foundation
    const plinthBuilder = new OrganicMeshBuilder();
    plinthBuilder.addSculptedBoulder(new THREE.Vector3(0, -0.35, 0), 2.5, 1.35, 2.2, 0.16, 0x45403a, 0x7c7468, 2, x + z, true);
    const plinthGeo = plinthBuilder.build();
    disposables.push(plinthGeo);
    const plinth = new THREE.Mesh(plinthGeo, organicVertexMat);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    // Timber hall walls
    const walls = new THREE.Mesh(boxGeo, woodMat);
    walls.scale.set(3.6, 2.35, 3.3);
    walls.position.y = 1.95;
    walls.castShadow = true;
    walls.receiveShadow = true;
    g.add(walls);

    // Recessed glowing paper shoji doors (only on front/back faces, flush inside columns)
    const shojiFront = new THREE.Mesh(boxGeo, warmPaperMat);
    shojiFront.scale.set(1.5, 1.45, 3.34);
    shojiFront.position.y = 1.72;
    g.add(shojiFront);

    // Timber door lintel & mullions across shoji
    const mullion = new THREE.Mesh(boxGeo, woodMat);
    mullion.scale.set(0.14, 1.5, 3.38);
    mullion.position.y = 1.72;
    g.add(mullion);

    // Crimson lacquered corner columns
    for (const sx of [-1.82, 1.82]) {
      for (const sz of [-1.62, 1.62]) {
        const col = new THREE.Mesh(cylGeo, crimsonLacquerMat);
        col.scale.set(0.24, 2.55, 0.24);
        col.position.set(sx, 2.0, sz);
        col.castShadow = true;
        g.add(col);
      }
    }

    // Swept flying-eave roof
    const roof = new THREE.Mesh(sweptRoofGeo, organicVertexMat);
    roof.position.y = 3.2;
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);

    // Hanging glowing paper lantern under front eave
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lanternGlowMat);
    lantern.scale.set(1, 1.35, 1);
    lantern.position.set(0, 2.75, 2.15);
    disposables.push(lantern.geometry);
    g.add(lantern);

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

    // Sculpted flanking monolith pillars via curved tapering tubes + boulder plinths
    for (const sx of [-4.7, 4.7]) {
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
      const ax = u * 12.6;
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

    // Swept upper roof canopy
    const cap = new THREE.Mesh(sweptRoofGeo, isDivine ? goldGlowMat : organicVertexMat);
    cap.scale.set(2.15, 0.95, 0.85);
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

  // Helper: Sculpted Relic Shrine
  function createRelicShrine(relicId: string, x: number, z: number): THREE.Group {
    const g = new THREE.Group();
    const y = groundHeightAt(x, z);
    g.position.set(x, y - 0.05, z);

    const rb = new OrganicMeshBuilder();
    rb.addSculptedBoulder(new THREE.Vector3(0, 0.15, 0), 1.85, 0.48, 1.85, 0.18, 0x3b404d, 0x727885, 2, x + z, true);
    rb.addTube(
      [new THREE.Vector3(0, 0.3, 0), new THREE.Vector3(0, 1.6, 0), new THREE.Vector3(0, 2.75, 0)],
      (t) => 0.62 - t * 0.18,
      (t, _a, out) => out.setHex(0x283242).lerp(new THREE.Color(0x526575), t),
      8
    );
    const shrineGeo = rb.build();
    disposables.push(shrineGeo);
    const shrineMesh = new THREE.Mesh(shrineGeo, organicVertexMat);
    shrineMesh.castShadow = true;
    shrineMesh.receiveShadow = true;
    g.add(shrineMesh);

    const plate = new THREE.Mesh(boxGeo, jadeMat);
    plate.scale.set(0.65, 1.75, 0.46);
    plate.position.y = 1.65;
    g.add(plate);

    const orbGeo = new THREE.OctahedronGeometry(0.46, 1);
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0x7ef9e0,
      emissive: new THREE.Color(0x38f2c8),
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.15,
    });
    disposables.push(orbGeo, orbMat);
    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.position.y = 3.55;
    g.add(orb);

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

    const cs = new THREE.Mesh(shadowDiscGeo, contactShadowMat);
    cs.scale.set(2.0, 1, 2.0);
    cs.position.y = 0.08;
    g.add(cs);

    relicMeshes.set(relicId, { group: g, orb, ring });
    return g;
  }

  // Helper: Gnarled Organic Xianxia Tree (TubeGeometry trunk + twisted limbs + organic blossom clusters)
  function createGnarledTree(x: number, z: number, leafBotHex: number, leafTopHex: number, seed: number): THREE.Group {
    const g = new THREE.Group();
    const y = groundHeightAt(x, z);
    g.position.set(x, y - 0.15, z);

    const trunkBuilder = new OrganicMeshBuilder();
    const lean = ((seed % 2 === 0 ? 1 : -1) * 0.85);
    const trunkPts = [
      new THREE.Vector3(0, -0.3, 0),
      new THREE.Vector3(lean * 0.25, 1.3, 0.15),
      new THREE.Vector3(lean * 0.65, 2.8, -0.2),
      new THREE.Vector3(lean * 0.4, 4.1, 0.1),
    ];
    trunkBuilder.addTube(
      trunkPts,
      (t) => 0.44 * (1 - t * 0.68),
      (t, _a, out) => out.setHex(0x3a261a).lerp(new THREE.Color(0x5c3e2c), t),
      8
    );
    // Two sweeping branches
    trunkBuilder.addTube(
      [
        new THREE.Vector3(lean * 0.55, 2.6, -0.1),
        new THREE.Vector3(lean * 1.45, 3.3, 0.55),
        new THREE.Vector3(lean * 2.1, 3.65, 0.85),
      ],
      (t) => 0.22 * (1 - t * 0.72),
      (_t, _a, out) => out.setHex(0x4d3324),
      6
    );
    trunkBuilder.addTube(
      [
        new THREE.Vector3(lean * 0.45, 3.0, 0.05),
        new THREE.Vector3(-lean * 0.7, 3.65, -0.7),
        new THREE.Vector3(-lean * 1.4, 3.9, -1.0),
      ],
      (t) => 0.2 * (1 - t * 0.72),
      (_t, _a, out) => out.setHex(0x4d3324),
      6
    );
    const trunkGeo = trunkBuilder.build();
    disposables.push(trunkGeo);
    const trunkMesh = new THREE.Mesh(trunkGeo, organicVertexMat);
    trunkMesh.castShadow = true;
    g.add(trunkMesh);

    // Airy blossom canopy: many small flattened puffs hung along the limbs
    // instead of a few large blobs, so the tree reads as branches in bloom.
    const canopyBuilder = new OrganicMeshBuilder();
    const crownCenters = [
      new THREE.Vector3(lean * 0.5, 4.5, 0.15),
      new THREE.Vector3(lean * 2.0, 3.95, 0.85),
      new THREE.Vector3(-lean * 1.45, 4.15, -0.95),
    ];
    for (let c = 0; c < crownCenters.length; c++) {
      const center = crownCenters[c];
      const puffCount = c === 0 ? 5 : 4;
      for (let p = 0; p < puffCount; p++) {
        const a = (p / puffCount) * Math.PI * 2 + seed * 0.7 + c * 1.3;
        const ringR = 0.55 + ((p * 37 + c * 19) % 60) / 100 * 0.75;
        const px = center.x + Math.cos(a) * ringR;
        const pz = center.z + Math.sin(a) * ringR * 0.9;
        const py = center.y + Math.sin(a * 2.1 + p) * 0.3;
        const rr = 0.55 + ((p * 23 + c * 11) % 50) / 100 * 0.42;
        canopyBuilder.addSculptedBoulder(
          new THREE.Vector3(px, py, pz),
          rr * 1.12,
          rr * 0.52,
          rr * 1.05,
          0.34,
          leafBotHex,
          leafTopHex,
          1,
          seed + c * 5.7 + p * 2.3
        );
      }
    }
    const canopyGeo = canopyBuilder.build();
    disposables.push(canopyGeo);
    const canopyMesh = new THREE.Mesh(canopyGeo, organicFoliageMat);
    canopyMesh.castShadow = true;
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
    const hx = h.x + pathCenterXAtZ(h.z) * 0.45;
    // Keep the road-side vignette sightlines open.
    if (isVignetteClear(hx, h.z)) continue;
    group.add(createVillageHouse(hx, h.z, h.yaw, h.s));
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
  const gDummy = new THREE.Object3D();
  const gColor = new THREE.Color();
  for (let i = 0; i < grassCount; i++) {
    const gz = 554 - (i / grassCount) * 820; // Mortal -> Spiritual -> Xuan
    const side = i % 2 === 0 ? -1 : 1;
    const dist = 4.2 + ((i * 43) % 190) / 10;
    const gx = pathCenterXAtZ(gz) + side * dist;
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
  for (let i = 0; i < boulderCount; i++) {
    const bz = 550 - (i / boulderCount) * 1360;
    const rIdx = getRealmIndexAtZ(bz);
    if (rIdx === 3) {
      gDummy.position.set(0, -500, bz);
      gDummy.scale.setScalar(0.001);
      gDummy.updateMatrix();
      boulderInst.setMatrixAt(i, gDummy.matrix);
      continue;
    }
    const side = i % 2 === 0 ? -1 : 1;
    const bx = pathCenterXAtZ(bz) + side * (6.2 + ((i * 37) % 16));
    if (isOnSpur(bx, bz) || isVignetteClear(bx, bz)) {
      gDummy.position.set(0, -900, bz);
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

  // --- FULL-PILGRIMAGE GROUND DRESSING ---
  // Foreground detail is what the camera looks at all game: spirit grass,
  // fallen plum petals and pebbles scattered along all five realms.
  const farGrassInst = new THREE.InstancedMesh(grassGeo, organicFoliageMat, 900);
  for (let i = 0; i < 900; i++) {
    const gz = 552 - (i / 900) * 1390;
    const rIdx = getRealmIndexAtZ(gz);
    const side = i % 2 === 0 ? -1 : 1;
    const gx = pathCenterXAtZ(gz) + side * (3.6 + ((i * 61) % 200) / 10);
    if (isOnSpur(gx, gz) || isVignetteClear(gx, gz)) {
      gDummy.position.set(0, -900, gz);
      gDummy.scale.setScalar(0.001);
      gDummy.updateMatrix();
      farGrassInst.setMatrixAt(i, gDummy.matrix);
      continue;
    }
    const gy = groundHeightAt(gx, gz);
    gDummy.position.set(gx, gy - 0.08, gz);
    gDummy.rotation.set(0, (i * 2.3) % (Math.PI * 2), 0);
    const sc = 0.55 + ((i * 37) % 80) / 100;
    gDummy.scale.set(sc, sc * (0.8 + (i % 4) * 0.22), sc);
    gDummy.updateMatrix();
    farGrassInst.setMatrixAt(i, gDummy.matrix);

    if (rIdx === 0) gColor.setHex(0x8d7a4e);
    else if (rIdx === 1) gColor.setHex(0x4f9b74);
    else if (rIdx === 2) gColor.setHex(0x453f63);
    else if (rIdx === 3) gColor.setHex(0x54618f);
    else gColor.setHex(0xc7b6e0);
    gColor.offsetHSL(0, 0, ((i % 7) - 3) * 0.03);
    farGrassInst.setColorAt(i, gColor);
  }
  farGrassInst.instanceMatrix.needsUpdate = true;
  if (farGrassInst.instanceColor) farGrassInst.instanceColor.needsUpdate = true;
  farGrassInst.computeBoundingSphere();
  group.add(farGrassInst);

  const petalBuilder = new OrganicMeshBuilder();
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    petalBuilder.addCurvedRibOrBlade(
      [new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(Math.cos(a) * 0.16, 0.03, Math.sin(a) * 0.16)],
      (t) => 0.075 * (1 - t * 0.7),
      () => 0.012,
      new THREE.Vector3(0, 1, 0),
      (t, out) => out.setHex(0xd98a8f).lerp(new THREE.Color(0xf6d9c4), t)
    );
  }
  const petalGeo = petalBuilder.build();
  const petalInst = new THREE.InstancedMesh(petalGeo, organicFoliageMat, 520);
  for (let i = 0; i < 520; i++) {
    const pz = 548 - (i / 520) * 1340;
    const rIdx = getRealmIndexAtZ(pz);
    const side = i % 2 === 0 ? -1 : 1;
    const px = pathCenterXAtZ(pz) + side * (2.8 + ((i * 53) % 160) / 10);
    const py = groundHeightAt(px, pz);
    gDummy.position.set(px, py + 0.02, pz);
    gDummy.rotation.set(0, (i * 1.7) % (Math.PI * 2), 0);
    const sc = 0.7 + ((i * 29) % 70) / 100;
    gDummy.scale.setScalar(sc);
    gDummy.updateMatrix();
    petalInst.setMatrixAt(i, gDummy.matrix);
    if (rIdx === 0) gColor.setHex(0xf3c8c0);
    else if (rIdx === 1) gColor.setHex(0xd9e7c4);
    else if (rIdx === 2) gColor.setHex(0xa08cd6);
    else if (rIdx === 3) gColor.setHex(0xb9c8f5);
    else gColor.setHex(0xffeec2);
    petalInst.setColorAt(i, gColor);
  }
  petalInst.instanceMatrix.needsUpdate = true;
  if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;
  petalInst.computeBoundingSphere();
  group.add(petalInst);
  disposables.push(petalGeo);

  const pebbleBuilder = new OrganicMeshBuilder();
  pebbleBuilder.addSculptedBoulder(
    new THREE.Vector3(0, 0.05, 0),
    0.17, 0.1, 0.15, 0.3,
    0x4a453f, 0x8d8478, 1, 3.7, true
  );
  const pebbleGeo = pebbleBuilder.build();
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, organicVertexMat, 600);
  for (let i = 0; i < 600; i++) {
    const qz = 550 - (i / 600) * 1370;
    const side = i % 2 === 0 ? -1 : 1;
    const qx = pathCenterXAtZ(qz) + side * (2.2 + ((i * 71) % 180) / 10);
    const qy = groundHeightAt(qx, qz);
    gDummy.position.set(qx, qy + 0.02, qz);
    gDummy.rotation.set(0, (i * 2.9) % (Math.PI * 2), 0);
    const sc = 0.6 + ((i * 41) % 90) / 100;
    gDummy.scale.set(sc, sc * 0.8, sc);
    gDummy.updateMatrix();
    pebbleInst.setMatrixAt(i, gDummy.matrix);
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  pebbleInst.computeBoundingSphere();
  group.add(pebbleInst);
  disposables.push(pebbleGeo);

  // Sculpted Stone Lanterns flanking the Mortal Village path — the bodies are
  // merged into one geometry and the cores and caps drawn as instanced meshes,
  // so 24 lanterns cost 3 draw calls instead of 72.
  {
    const lanternSpots: { x: number; y: number; z: number; seed: number }[] = [];
    for (let lz = 546; lz >= 370; lz -= 16) {
      for (const side of [-4.2, 4.2]) {
        const lx = pathCenterXAtZ(lz) + side;
        lanternSpots.push({ x: lx, y: groundHeightAt(lx, lz) - 0.1, z: lz, seed: lz + side });
      }
    }
    const lb = new OrganicMeshBuilder();
    for (const ls of lanternSpots) {
      lb.addSculptedBoulder(new THREE.Vector3(ls.x, ls.y + 0.22, ls.z), 0.48, 0.3, 0.48, 0.15, 0x4b4744, 0x7a736b, 1, ls.seed, true);
      lb.addTube([new THREE.Vector3(ls.x, ls.y + 0.3, ls.z), new THREE.Vector3(ls.x, ls.y + 1.85, ls.z)], (t) => 0.17 - t * 0.04, (_t, _a, out) => out.setHex(0x7c766e), 7);
    }
    const lGeo = lb.build();
    disposables.push(lGeo);
    group.add(new THREE.Mesh(lGeo, organicVertexMat));

    const coreGeo = new THREE.OctahedronGeometry(0.28, 0);
    disposables.push(coreGeo);
    const coreInst = new THREE.InstancedMesh(coreGeo, lanternGlowMat, lanternSpots.length);
    const capInst = new THREE.InstancedMesh(sweptRoofGeo, organicVertexMat, lanternSpots.length);
    const lDummy = new THREE.Object3D();
    lanternSpots.forEach((ls, i) => {
      lDummy.position.set(ls.x, ls.y + 2.05, ls.z);
      lDummy.rotation.set(0, 0, 0);
      lDummy.scale.setScalar(1);
      lDummy.updateMatrix();
      coreInst.setMatrixAt(i, lDummy.matrix);
      lDummy.position.set(ls.x, ls.y + 2.25, ls.z);
      lDummy.scale.set(0.18, 0.28, 0.18);
      lDummy.updateMatrix();
      capInst.setMatrixAt(i, lDummy.matrix);
    });
    coreInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    coreInst.computeBoundingSphere();
    capInst.computeBoundingSphere();
    group.add(coreInst, capInst);
  }

  // Gnarled Mortal Valley Plum Blossom Trees
  const treeSpots = [
    { x: -16, z: 536 },
    { x: 15, z: 510 },
    { x: -15, z: 482 },
    { x: 16, z: 454 },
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

  // Sculpted Irregular Natural Stone Path Slabs across all 1400m
  const slabBuilder = new OrganicMeshBuilder();
  slabBuilder.addSculptedBoulder(new THREE.Vector3(0, 0, 0), 1.32, 0.14, 0.78, 0.18, 0x6f6c66, 0xa8a196, 1, 7.1, true);
  const slabGeo = slabBuilder.build();
  const slabCount = 390;
  const slabInst = new THREE.InstancedMesh(slabGeo, organicVertexMat, slabCount);
  const slabDummy = new THREE.Object3D();
  for (let i = 0; i < slabCount; i++) {
    const sz = 552 - i * 3.55;
    const sx = pathCenterXAtZ(sz) + Math.sin(i * 1.45) * 0.55;
    const sy = groundHeightAt(sx, sz);
    const nextCx = pathCenterXAtZ(sz - 1.8);
    const yaw = Math.atan2(nextCx - pathCenterXAtZ(sz), -1.8) + Math.sin(i * 2.1) * 0.14;
    slabDummy.position.set(sx, sy + 0.02, sz);
    slabDummy.rotation.set(0, yaw, 0);
    slabDummy.scale.set(0.88 + (i % 3) * 0.14, 1, 0.85 + (i % 2) * 0.18);
    slabDummy.updateMatrix();
    slabInst.setMatrixAt(i, slabDummy.matrix);

    // Realm-tinted paving so the road belongs to its realm
    const rIdx = getRealmIndexAtZ(sz);
    if (rIdx === 0) gColor.setHex(0xa89a80);
    else if (rIdx === 1) gColor.setHex(0x7f9d92);
    else if (rIdx === 2) gColor.setHex(0x4a4666);
    else if (rIdx === 3) gColor.setHex(0x353b52);
    else gColor.setHex(0xe6dcc8);
    gColor.offsetHSL(0, 0, ((i % 5) - 2) * 0.02);
    slabInst.setColorAt(i, gColor);
  }
  slabInst.instanceMatrix.needsUpdate = true;
  if (slabInst.instanceColor) slabInst.instanceColor.needsUpdate = true;
  slabInst.computeBoundingSphere();
  slabInst.receiveShadow = true;
  group.add(slabInst);
  disposables.push(slabGeo);

  // --- SIDE TRAILS & WAYSIDE SHRINES ---
  // Each trail leaves the main road and ends at a small shrine, so the land
  // reads as a network of places you can choose to explore.
  const perSpur = 14;
  const spurSlabInst = new THREE.InstancedMesh(slabGeo, organicVertexMat, SPUR_TRAILS.length * perSpur);
  let spurIndex = 0;
  for (const spur of SPUR_TRAILS) {
    const rIdx = getRealmIndexAtZ(spur.z);
    for (let i = 0; i < perSpur; i++) {
      const u = i / (perSpur - 1);
      const p = spurPointAt(spur, u);
      const gy = groundHeightAt(p.x, p.z);
      const ahead = spurPointAt(spur, Math.min(1, u + 0.04));
      const yaw = Math.atan2(ahead.x - p.x, ahead.z - p.z);
      slabDummy.position.set(p.x, gy + 0.02, p.z);
      slabDummy.rotation.set(0, yaw, 0);
      slabDummy.scale.set(0.82, 1, 0.78);
      slabDummy.updateMatrix();
      spurSlabInst.setMatrixAt(spurIndex, slabDummy.matrix);
      if (rIdx === 0) gColor.setHex(0xa89a80);
      else if (rIdx === 1) gColor.setHex(0x7f9d92);
      else if (rIdx === 2) gColor.setHex(0x4a4666);
      else if (rIdx === 3) gColor.setHex(0x353b52);
      else gColor.setHex(0xe6dcc8);
      spurSlabInst.setColorAt(spurIndex, gColor);
      spurIndex++;
    }

    // Wayside shrine at the end of the trail
    const end = spurPointAt(spur, 1);
    const ey = groundHeightAt(end.x, end.z);
    const shrine = new THREE.Group();
    shrine.position.set(end.x, ey - 0.1, end.z);
    const sb = new OrganicMeshBuilder();
    sb.addSculptedBoulder(new THREE.Vector3(0, 0.2, 0), 1.7, 0.45, 1.7, 0.16, 0x3b404d, 0x7a808e, 2, spur.seed, true);
    sb.addTube(
      [new THREE.Vector3(0, 0.3, 0), new THREE.Vector3(0, 1.7, 0), new THREE.Vector3(0, 2.7, 0)],
      (t) => 0.55 - t * 0.16,
      (t, _a, out) => out.setHex(0x283242).lerp(new THREE.Color(0x53657a), t),
      8
    );
    const shrineGeo = sb.build();
    disposables.push(shrineGeo);
    const shrineMesh = new THREE.Mesh(shrineGeo, organicVertexMat);
    shrineMesh.castShadow = true;
    shrine.add(shrineMesh);

    const stele = new THREE.Mesh(boxGeo, jadeMat);
    stele.scale.set(0.5, 1.5, 0.36);
    stele.position.y = 1.8;
    shrine.add(stele);

    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), lanternGlowMat);
    lamp.position.y = 3.2;
    shrine.add(lamp);
    disposables.push(lamp.geometry);

    const cap = new THREE.Mesh(sweptRoofGeo, organicVertexMat);
    cap.scale.set(0.22, 0.3, 0.22);
    cap.position.y = 2.9;
    shrine.add(cap);

    group.add(shrine);
  }
  spurSlabInst.instanceMatrix.needsUpdate = true;
  if (spurSlabInst.instanceColor) spurSlabInst.instanceColor.needsUpdate = true;
  spurSlabInst.computeBoundingSphere();
  spurSlabInst.receiveShadow = true;
  group.add(spurSlabInst);

  // Village Entry Waygate & Mortal Boundary War Relics
  group.add(createRealmGate(502, false, false));
  for (let i = 0; i < 10; i++) {
    const sz = 352 - i * 5.8;
    const sx = pathCenterXAtZ(sz) + (i % 2 === 0 ? -1 : 1) * (6.2 + (i % 3) * 1.9);
    group.add(createGiantSword(sx, sz, 4.6, 0.25 - (i % 2) * 0.4, 0.18, i * 0.9));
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

  // Multi-Tier Swept-Eave Jade Sect Courtyard Pavilion at z = 148
  const sectZ = 148;
  const sectCx = pathCenterXAtZ(sectZ);
  const sectBase = new THREE.Group();
  sectBase.position.set(sectCx - 11.4, groundHeightAt(sectCx - 11.4, sectZ) - 0.1, sectZ);
  const sectPlinthBuilder = new OrganicMeshBuilder();
  sectPlinthBuilder.addSculptedBoulder(new THREE.Vector3(0, 0.2, 0), 5.8, 1.0, 5.8, 0.1, 0x878d96, 0xe8e4dc, 2, 148, true);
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
  const sectSanctuary = new THREE.Mesh(boxGeo, warmPaperMat);
  sectSanctuary.scale.set(4.8, 3.4, 4.8);
  sectSanctuary.position.y = 2.8;
  sectBase.add(sectSanctuary);

  const sectRoof1 = new THREE.Mesh(sweptRoofGeo, jadeMat);
  sectRoof1.scale.set(2.15, 1.35, 2.25);
  sectRoof1.position.y = 6.0;
  sectBase.add(sectRoof1);
  const sectRoof2 = new THREE.Mesh(sweptRoofGeo, jadeMat);
  sectRoof2.scale.set(1.4, 1.15, 1.45);
  sectRoof2.position.y = 8.4;
  sectBase.add(sectRoof2);
  group.add(sectBase);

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
  const watchRoof = new THREE.Mesh(sweptRoofGeo, jadeMat);
  watchRoof.scale.set(1.5, 1.1, 1.5);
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
    group.add(swordG);
  }

  // Curved Bamboo Grove + Overhead Leaf Canopies across Spiritual Realm (z = 272 to 12)
  const bambooCount = 420;
  const bambooBuilder = new OrganicMeshBuilder();
  bambooBuilder.addTube(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.18, 4.0, 0.05),
      new THREE.Vector3(0.45, 8.2, -0.05),
      new THREE.Vector3(0.75, 11.8, 0.12),
    ],
    (t) => 0.18 * (1 - t * 0.45) * (0.94 + 0.06 * Math.sin(t * 28)),
    (t, _a, out) => out.setHex(0x236348).lerp(new THREE.Color(0x52b886), t),
    6
  );
  const bambooGeo = bambooBuilder.build();
  const bambooInst = new THREE.InstancedMesh(bambooGeo, organicFoliageMat, bambooCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < bambooCount; i++) {
    const bz = 14 + ((i * 79) % 256);
    const side = i % 2 === 0 ? -1 : 1;
    const offset = 7.5 + ((i * 37) % 24);
    const bx = pathCenterXAtZ(bz) + side * offset;
    if (isOnSpur(bx, bz) || isVignetteClear(bx, bz)) {
      dummy.position.set(0, -900, bz);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      bambooInst.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const by = groundHeightAt(bx, bz);
    dummy.position.set(bx, by - 0.25, bz);
    dummy.rotation.set(((i % 5) - 2) * 0.03, (i * 1.1) % (Math.PI * 2), ((i % 7) - 3) * 0.03);
    const s = 0.85 + ((i * 23) % 30) / 100;
    dummy.scale.set(s, 0.85 + ((i * 19) % 45) / 100, s);
    dummy.updateMatrix();
    bambooInst.setMatrixAt(i, dummy.matrix);
  }
  bambooInst.instanceMatrix.needsUpdate = true;
  bambooInst.computeBoundingSphere();
  bambooInst.castShadow = true;
  group.add(bambooInst);
  disposables.push(bambooGeo);

  // Soft overhead Bamboo Leaf Canopies
  // Broken-up leaf clusters instead of one flat disc: reads as a bough of
  // bamboo leaves overhead rather than a flying saucer.
  const leafClusterBuilder = new OrganicMeshBuilder();
  for (let lc = 0; lc < 7; lc++) {
    const a = (lc / 7) * Math.PI * 2 + 0.4;
    const rad = 0.6 + ((lc * 31) % 100) / 100 * 1.7;
    leafClusterBuilder.addSculptedBoulder(
      new THREE.Vector3(Math.cos(a) * rad, Math.sin(a * 2.3) * 0.35, Math.sin(a) * rad * 0.9),
      1.05 + ((lc * 17) % 50) / 100 * 0.7,
      0.3 + ((lc * 23) % 40) / 100 * 0.22,
      0.95 + ((lc * 13) % 50) / 100 * 0.6,
      0.36,
      0x265c44,
      0x67c294,
      1,
      9.3 + lc * 1.7
    );
  }
  const leafClusterGeo = leafClusterBuilder.build();
  const canopyCount = 96;
  const bambooCanopyInst = new THREE.InstancedMesh(leafClusterGeo, organicFoliageMat, canopyCount);
  for (let i = 0; i < canopyCount; i++) {
    const bz = 16 + (i / canopyCount) * 250;
    const side = i % 2 === 0 ? -1 : 1;
    const bx = pathCenterXAtZ(bz) + side * (9.5 + ((i * 29) % 16));
    const by = groundHeightAt(bx, bz) + 9.5 + (i % 3) * 1.4;
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(0, i * 1.3, 0);
    dummy.scale.setScalar(0.85 + (i % 4) * 0.22);
    dummy.updateMatrix();
    bambooCanopyInst.setMatrixAt(i, dummy.matrix);
  }
  bambooCanopyInst.instanceMatrix.needsUpdate = true;
  bambooCanopyInst.computeBoundingSphere();
  group.add(bambooCanopyInst);
  disposables.push(leafClusterGeo);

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

  // --- POPULATE REALM 4: DIVINE APEX COLONNADE & ASCENSION ALTAR (z = -560..-860) ---
  group.add(createRealmGate(-560, false, true));
  addGodRay(APEX_ALTAR_X, 195, APEX_ALTAR_Z, 5.5, 25.0, 96, 0xffe8a6, 0.2, 0.15, -0.1);

  for (let pz = -588; pz >= -816; pz -= 18) {
    for (const side of [-8.8, 8.8]) {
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

  // Apex Ascension Altar & Celestial Astrolabe Rings at (0, y, -840)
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
      7
    );
    karstBuilder.addSculptedBoulder(new THREE.Vector3(-4.2, 6.5, 2.2), 4.6, 8.5, 4.4, 0.26, 0x45413c, 0x736c63, 1, 3.1);
    karstBuilder.addSculptedBoulder(new THREE.Vector3(4.4, 5.0, -2.0), 4.2, 7.2, 4.0, 0.26, 0x45413c, 0x736c63, 1, 6.7);
  const spireGeo = karstBuilder.build();

  const spireCount = 190;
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
    const minDist = rIdx === 2 ? 48 : 30;
    const distOut = minDist + ((i * 53) % 36);
    const sx = pathCenterXAtZ(sz) + side * distOut;
    if (isOnSpur(sx, sz, 8.5) || isVignetteClear(sx, sz)) {
      dummy.position.set(0, -900, sz);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      spireInst.setMatrixAt(i, dummy.matrix);
      sColor.setHex(0x111322);
      spireInst.setColorAt(i, sColor);
      continue;
    }
    const sy = groundHeightAt(sx, sz) - 6;
    dummy.position.set(sx, sy, sz);
    dummy.rotation.set(0, (i * 0.77) % (Math.PI * 2), ((i % 3) - 1) * 0.06);
    const scaleXZ = 0.85 + ((i * 31) % 70) / 100;
    const scaleY = 0.85 + ((i * 47) % 90) / 100;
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

  // --- LIVING WORLD ---
  const livingWorld = buildLivingWorld();
  group.add(livingWorld.group);

  // --- SKY LIFE: mythical creatures with their own habitats ---
  const skyLife = buildSkyLife();
  group.add(skyLife.group);

  // Batch every static prop that shares a material, chunked along the road so
  // frustum culling still works. Animated rigs are left alone.
  batchStaticGeometry(group, [
    livingWorld.group,
    skyLife.group,
    ...updraftGroups,
    ...floatingSwords,
    ...astrolabeRings,
    ...Array.from(relicMeshes.values()).map((e) => e.group),
  ]);

  function update(elapsed: number, discoveredIds: string[], brightnessScale: number, viewerZ = 0) {
    livingWorld.update(elapsed, brightnessScale);
    skyLife.update(elapsed, brightnessScale, viewerZ);

    for (let i = 0; i < godRayMats.length; i++) {
      godRayMats[i].uniforms.uTime.value = elapsed;
      godRayMats[i].uniforms.uBrightnessScale.value = brightnessScale;
    }
    for (let i = 0; i < waterfallMats.length; i++) {
      waterfallMats[i].uniforms.uTime.value = elapsed;
      waterfallMats[i].uniforms.uBrightnessScale.value = brightnessScale;
    }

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

    for (let i = 0; i < updraftGroups.length; i++) {
      const ug = updraftGroups[i];
      ug.rotation.y = elapsed * 1.8;
      for (let c = 0; c < ug.children.length; c++) {
        const ring = ug.children[c];
        const cycle = (elapsed * 2.6 + c * 3.5) % 14;
        ring.position.y = 0.8 + cycle;
        const s = 0.65 + (cycle / 14) * 0.55;
        ring.scale.setScalar(s);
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
      livingWorld.dispose();
      skyLife.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
