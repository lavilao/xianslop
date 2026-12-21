import * as THREE from 'three';
import { OrganicMeshBuilder } from './organicGeo';

/**
 * Builds a true concave, flying-eave Chinese pagoda/hall roof (Xieshan / Wudian style)
 * with upturned corner tips (feiyan), hip ridges, and sculpted ridge finials (chiwen).
 */
export function buildChineseRoofGeo(
  halfW: number,
  halfD: number,
  height: number,
  eaveFlare = 0.24,
  tileDarkHex = 0x1e2b3c,
  tileLightHex = 0x3b536b,
  ridgeGoldHex = 0xd9a84e
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const cA = new THREE.Color(tileDarkHex);
  const cB = new THREE.Color(tileLightHex);
  const cRidge = new THREE.Color(ridgeGoldHex);
  const cTimber = new THREE.Color(0x2d1b12);
  const cTmp = new THREE.Color();

  const rings = 9; // Concave curve from ridge top down to overhanging eave
  const cols = 12; // Horizontal segments per roof face
  const ridgeHalfW = halfW * 0.44;
  const eaveThickness = Math.max(0.12, height * 0.085);

  function evalRoofPoint(uSide: number, sideIdx: number, t: number, yShift: number, out: THREE.Vector3) {
    // True concave Tang/Qing catenary roof drop: steep near ridge, sweeps gently toward eaves
    const dropFrac = 1.0 - Math.pow(1.0 - t, 1.6);
    const edgeDist = Math.abs(uSide - 0.5) * 2.0; // 0 = slope center, 1 = hip corner
    // Subtle upturned flying eave (feiyan) only at the outer corner tip
    const cornerLift = Math.pow(edgeDist, 2.5) * Math.pow(t, 2.8) * height * (0.14 + eaveFlare * 0.22);
    const y = height * (1.0 - dropFrac) + cornerLift + yShift;

    const cornerFlare = 1.0 + Math.pow(edgeDist, 2.2) * Math.pow(t, 2.0) * 0.14;
    const topX = (uSide - 0.5) * 2 * ridgeHalfW;
    const botX = (uSide - 0.5) * 2 * (halfW * cornerFlare);
    const maxW = halfW * cornerFlare;
    const maxD = halfD * cornerFlare;

    if (sideIdx === 0) {
      // Front (+Z)
      out.set(topX + (botX - topX) * t, y, maxD * t);
    } else if (sideIdx === 1) {
      // Right (+X)
      const rz = (0.5 - uSide) * 2 * maxD * t;
      out.set(ridgeHalfW + (maxW - ridgeHalfW) * t, y, rz);
    } else if (sideIdx === 2) {
      // Back (-Z)
      const bx = (0.5 - uSide) * 2;
      out.set(bx * ridgeHalfW + (bx * maxW - bx * ridgeHalfW) * t, y, -maxD * t);
    } else {
      // Left (-X)
      const lz = (uSide - 0.5) * 2 * maxD * t;
      out.set(-ridgeHalfW + (-maxW + ridgeHalfW) * t, y, lz);
    }
  }

  const pt = new THREE.Vector3();
  let vCount = 0;

  // Build Upper Glazed-Tile Shell + Solid Timber Underside Shell
  for (let shell = 0; shell < 2; shell++) {
    const isBottom = shell === 1;
    const yOff = isBottom ? -eaveThickness : 0;

    for (let side = 0; side < 4; side++) {
      const sideStart = vCount;
      for (let r = 0; r < rings; r++) {
        const t = r / (rings - 1);
        for (let c = 0; c <= cols; c++) {
          const u = c / cols;
          evalRoofPoint(u, side, t, yOff, pt);
          positions.push(pt.x, pt.y, pt.z);

          if (isBottom) {
            cTmp.copy(cTimber).multiplyScalar(0.85 + 0.15 * t);
          } else {
            const rib = 0.88 + 0.12 * Math.cos(u * cols * Math.PI * 2);
            const edgeDist = Math.abs(u - 0.5) * 2.0;
            const isRidge = r === 0 || (edgeDist > 0.93 && r > 0);
            if (isRidge) {
              cTmp.copy(cRidge);
            } else {
              cTmp.copy(cA).lerp(cB, 1.0 - t * 0.65).multiplyScalar(rib);
            }
          }
          colors.push(cTmp.r, cTmp.g, cTmp.b);
          vCount++;
        }
      }

      const stride = cols + 1;
      for (let r = 0; r < rings - 1; r++) {
        for (let c = 0; c < cols; c++) {
          const a = sideStart + r * stride + c;
          const b = sideStart + (r + 1) * stride + c;
          const cIdx = sideStart + (r + 1) * stride + (c + 1);
          const d = sideStart + r * stride + (c + 1);
          if (isBottom) {
            indices.push(a, d, b, b, d, cIdx);
          } else {
            indices.push(a, b, d, b, cIdx, d);
          }
        }
      }
    }
  }

  // Stitch outer eave fascia rim connecting top edge (r = rings-1) and bottom edge
  const sideVertCount = rings * (cols + 1);
  const shellStride = 4 * sideVertCount;
  for (let side = 0; side < 4; side++) {
    const topEdgeBase = side * sideVertCount + (rings - 1) * (cols + 1);
    const botEdgeBase = shellStride + side * sideVertCount + (rings - 1) * (cols + 1);
    for (let c = 0; c < cols; c++) {
      const t0 = topEdgeBase + c;
      const t1 = topEdgeBase + c + 1;
      const b0 = botEdgeBase + c;
      const b1 = botEdgeBase + c + 1;
      indices.push(t0, b0, t1, b0, b1, t1);
    }
  }

  const mainGeo = new THREE.BufferGeometry();
  mainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  mainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  mainGeo.setIndex(indices);
  mainGeo.computeVertexNormals();

  // Merge sculpted ridge beam & upturned Chiwen dragon-tail finials
  const mb = new OrganicMeshBuilder();
  const ridgePts = [
    new THREE.Vector3(-ridgeHalfW * 1.12, height + 0.22, 0),
    new THREE.Vector3(-ridgeHalfW * 0.58, height + 0.06, 0),
    new THREE.Vector3(0, height + 0.04, 0),
    new THREE.Vector3(ridgeHalfW * 0.58, height + 0.06, 0),
    new THREE.Vector3(ridgeHalfW * 1.12, height + 0.22, 0),
  ];
  mb.addTube(
    ridgePts,
    (t) => 0.13 + Math.pow(Math.abs(t - 0.5) * 2, 2.2) * 0.12,
    (_t, _a, out) => out.setHex(ridgeGoldHex),
    6
  );

  const ornamentGeo = mb.build();
  const p1 = mainGeo.attributes.position.array as Float32Array;
  const c1 = mainGeo.attributes.color.array as Float32Array;
  const i1 = mainGeo.index!.array;

  const p2 = ornamentGeo.attributes.position.array as Float32Array;
  const c2 = ornamentGeo.attributes.color.array as Float32Array;
  const i2 = ornamentGeo.index!.array;

  const combinedPos = new Float32Array(p1.length + p2.length);
  combinedPos.set(p1, 0);
  combinedPos.set(p2, p1.length);

  const combinedCol = new Float32Array(c1.length + c2.length);
  combinedCol.set(c1, 0);
  combinedCol.set(c2, c1.length);

  const vertOffset = p1.length / 3;
  const combinedIdx = new Uint32Array(i1.length + i2.length);
  combinedIdx.set(i1, 0);
  for (let k = 0; k < i2.length; k++) {
    combinedIdx[i1.length + k] = i2[k] + vertOffset;
  }

  mainGeo.dispose();
  ornamentGeo.dispose();

  const finalGeo = new THREE.BufferGeometry();
  finalGeo.setAttribute('position', new THREE.BufferAttribute(combinedPos, 3));
  finalGeo.setAttribute('color', new THREE.BufferAttribute(combinedCol, 3));
  finalGeo.setIndex(new THREE.BufferAttribute(combinedIdx, 1));
  finalGeo.computeVertexNormals();
  return finalGeo;
}

/**
 * Builds sculpted multi-part gnarled Xianxia plum/pine trees with clustered natural
 * blossom/needle crowns (rounded organic sprays, never flat pancakes).
 */
export function buildGnarledTreeGeos(
  leafBotHex: number,
  leafTopHex: number,
  seed: number
): { trunkGeo: THREE.BufferGeometry; canopyGeo: THREE.BufferGeometry } {
  const tb = new OrganicMeshBuilder();
  const lean = (seed % 2 === 0 ? 1 : -1) * 1.1;

  // Exposed gnarled roots + S-curved trunk
  tb.addTube(
    [
      new THREE.Vector3(-lean * 0.2, -0.3, -0.1),
      new THREE.Vector3(lean * 0.15, 1.1, 0.2),
      new THREE.Vector3(lean * 0.65, 2.6, -0.25),
      new THREE.Vector3(lean * 0.35, 4.1, 0.1),
      new THREE.Vector3(lean * 0.55, 5.1, 0.05),
    ],
    (t) => 0.46 * (1 - t * 0.72),
    (t, _a, out) => out.setHex(0x2f1d14).lerp(new THREE.Color(0x5a3b29), t),
    8
  );

  // Sweeping painterly ink-wash limbs (4 asymmetrical boughs)
  const b1 = [
    new THREE.Vector3(lean * 0.52, 2.4, -0.18),
    new THREE.Vector3(lean * 1.65, 3.25, 0.55),
    new THREE.Vector3(lean * 2.65, 3.55, 0.85),
  ];
  const b2 = [
    new THREE.Vector3(lean * 0.4, 3.15, 0.0),
    new THREE.Vector3(-lean * 0.95, 3.85, -0.72),
    new THREE.Vector3(-lean * 1.95, 4.05, -1.15),
  ];
  const b3 = [
    new THREE.Vector3(lean * 0.45, 3.9, 0.08),
    new THREE.Vector3(lean * 0.15, 4.55, 1.25),
    new THREE.Vector3(-lean * 0.35, 4.85, 1.95),
  ];
  const b4 = [
    new THREE.Vector3(lean * 0.48, 3.65, -0.05),
    new THREE.Vector3(lean * 1.05, 4.45, -1.1),
    new THREE.Vector3(lean * 1.55, 4.65, -1.65),
  ];
  for (const br of [b1, b2, b3, b4]) {
    tb.addTube(
      br,
      (t) => 0.21 * (1 - t * 0.78),
      (_t, _a, out) => out.setHex(0x4a3122),
      6
    );
  }

  // Painterly tiered ink-wash foliage pads (wider, gracefully flattened cloud pads — zero blobby spheres)
  const cb = new OrganicMeshBuilder();
  const clusters = [
    { p: new THREE.Vector3(lean * 0.55, 5.45, 0.05), rx: 1.55, ry: 0.62, rz: 1.38 },
    { p: new THREE.Vector3(lean * 0.95, 5.15, 0.45), rx: 1.05, ry: 0.46, rz: 0.98 },
    { p: new THREE.Vector3(lean * 2.45, 3.72, 0.85), rx: 1.52, ry: 0.56, rz: 1.28 },
    { p: new THREE.Vector3(lean * 1.85, 4.02, 0.45), rx: 1.02, ry: 0.44, rz: 0.92 },
    { p: new THREE.Vector3(lean * 1.45, 4.65, 0.25), rx: 1.15, ry: 0.48, rz: 1.05 },
    { p: new THREE.Vector3(-lean * 1.75, 4.22, -1.05), rx: 1.45, ry: 0.54, rz: 1.22 },
    { p: new THREE.Vector3(-lean * 1.15, 4.48, -0.62), rx: 0.96, ry: 0.42, rz: 0.88 },
    { p: new THREE.Vector3(-lean * 0.28, 5.02, 1.72), rx: 1.28, ry: 0.48, rz: 1.14 },
    { p: new THREE.Vector3(lean * 0.22, 5.25, 1.2), rx: 0.88, ry: 0.38, rz: 0.84 },
    { p: new THREE.Vector3(lean * 1.45, 4.8, -1.5), rx: 1.26, ry: 0.48, rz: 1.12 },
    { p: new THREE.Vector3(lean * 0.92, 4.95, -0.95), rx: 0.86, ry: 0.38, rz: 0.8 },
  ];
  clusters.forEach((cl, idx) => {
    cb.addSculptedBoulder(cl.p, cl.rx, cl.ry, cl.rz, 0.34, leafBotHex, leafTopHex, 2, seed + idx * 2.7);
  });

  return { trunkGeo: tb.build(), canopyGeo: cb.build() };
}

/**
 * Builds an artistic Ink-Wash Bamboo Clump: slender jointed culms with arched
 * feather-like bamboo leaf sprays fanning downward along upper nodes (no floating pancakes).
 */
export function buildBambooClumpGeo(): { culmGeo: THREE.BufferGeometry; leafGeo: THREE.BufferGeometry } {
  const cb = new OrganicMeshBuilder();
  const lb = new OrganicMeshBuilder();

  const stalks = [
    { x: 0, z: 0, leanX: 0.55, leanZ: 0.2, h: 12.2 },
    { x: -0.45, z: 0.3, leanX: -0.4, leanZ: 0.55, h: 10.4 },
    { x: 0.38, z: -0.35, leanX: 0.25, leanZ: -0.48, h: 11.2 },
  ];

  for (let s = 0; s < stalks.length; s++) {
    const st = stalks[s];
    const pts: THREE.Vector3[] = [];
    const segs = 7;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      pts.push(
        new THREE.Vector3(
          st.x + st.leanX * Math.pow(t, 1.4),
          t * st.h,
          st.z + st.leanZ * Math.pow(t, 1.4)
        )
      );
    }
    cb.addTube(
      pts,
      (t) => (0.14 - t * 0.06) * (0.92 + 0.08 * Math.abs(Math.sin(t * Math.PI * 10))),
      (t, _a, out) => {
        const ring = Math.abs(Math.sin(t * Math.PI * 10)) < 0.16 ? 0.65 : 1.0;
        out.setHex(0x215c42).lerp(new THREE.Color(0x54ba84), t).multiplyScalar(ring);
      },
      6
    );

    // Drooping arched bamboo leaf sprays along upper 45% of each stalk
    for (let node = 3; node <= 6; node++) {
      const origin = pts[node];
      for (let spray = 0; spray < 3; spray++) {
        const ang = node * 1.9 + spray * 2.1 + s * 1.3;
        const dirX = Math.cos(ang);
        const dirZ = Math.sin(ang);
        const len = 1.65 - (node - 3) * 0.2;
        lb.addCurvedRibOrBlade(
          [
            origin.clone(),
            new THREE.Vector3(origin.x + dirX * len * 0.5, origin.y + 0.25, origin.z + dirZ * len * 0.5),
            new THREE.Vector3(origin.x + dirX * len, origin.y - 0.45, origin.z + dirZ * len),
          ],
          (t) => 0.26 * Math.sin(t * Math.PI * 0.88 + 0.12),
          () => 0.02,
          new THREE.Vector3(0, 1, 0),
          (t, out) => out.setHex(0x2d7853).lerp(new THREE.Color(0x8be3ad), t)
        );
      }
    }
  }

  return { culmGeo: cb.build(), leafGeo: lb.build() };
}

/**
 * Builds a traditional Chinese Timber-Frame Dwelling with stepped stone foundation,
 * flared crimson columns, recessed lattice window screens (no flat yellow rectangles),
 * sculpted sweeping tile roof, and hanging warm silk lantern.
 */
export function buildTraditionalHouseGroup(
  materials: {
    stoneMat: THREE.Material;
    woodMat: THREE.Material;
    crimsonMat: THREE.Material;
    warmPaperMat: THREE.Material;
    roofMat: THREE.Material;
    lanternMat: THREE.Material;
  },
  sharedGeos: {
    boxGeo: THREE.BufferGeometry;
    cylGeo: THREE.BufferGeometry;
    roofGeo: THREE.BufferGeometry;
    octGeo: THREE.BufferGeometry;
  },
  scale = 1.0
): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  // 1. Deeply grounded stepped stone foundation plinth
  const basePlinth = new THREE.Mesh(sharedGeos.boxGeo, materials.stoneMat);
  basePlinth.scale.set(6.9, 3.6, 5.7);
  basePlinth.position.y = -1.25;
  basePlinth.receiveShadow = true;
  g.add(basePlinth);

  const frontStep = new THREE.Mesh(sharedGeos.boxGeo, materials.stoneMat);
  frontStep.scale.set(2.5, 0.55, 1.4);
  frontStep.position.set(0, 0.3, 2.8);
  g.add(frontStep);

  // 2. Timber wall body + recessed lattice paper screens
  const plasterBody = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
  plasterBody.scale.set(5.4, 3.0, 4.2);
  plasterBody.position.y = 2.05;
  plasterBody.castShadow = true;
  plasterBody.receiveShadow = true;
  g.add(plasterBody);

  // Corner & porch crimson columns with carved stone drum bases (zhuchu)
  for (const px of [-2.85, -1.1, 1.1, 2.85]) {
    for (const pz of [-2.25, 2.25]) {
      if (pz > 0 && Math.abs(px) < 1.5) continue;
      const drumBase = new THREE.Mesh(sharedGeos.cylGeo, materials.stoneMat);
      drumBase.scale.set(0.46, 0.32, 0.46);
      drumBase.position.set(px, 0.68, pz);
      g.add(drumBase);

      const col = new THREE.Mesh(sharedGeos.cylGeo, materials.crimsonMat);
      col.scale.set(0.28, 3.1, 0.28);
      col.position.set(px, 2.22, pz);
      col.castShadow = true;
      g.add(col);
    }
  }

  // Porch low crimson railing balustrade framing both sides of the entry steps
  for (const sx of [-1, 1]) {
    const railTop = new THREE.Mesh(sharedGeos.boxGeo, materials.crimsonMat);
    railTop.scale.set(1.75, 0.14, 0.14);
    railTop.position.set(sx * 1.98, 1.24, 2.35);
    g.add(railTop);
  }

  // Horizontal timber tie-beams & bracket frieze
  const beamF = new THREE.Mesh(sharedGeos.boxGeo, materials.crimsonMat);
  beamF.scale.set(6.2, 0.26, 4.85);
  beamF.position.y = 3.58;
  g.add(beamF);

  // Recessed warm shoji windows divided by full dark timber frame & 3x3 lattice mullions
  for (const wx of [-1.95, 1.95]) {
    const glowPane = new THREE.Mesh(sharedGeos.boxGeo, materials.warmPaperMat);
    glowPane.scale.set(1.12, 1.32, 0.12);
    glowPane.position.set(wx, 2.1, 2.11);
    g.add(glowPane);

    // Outer perimeter frame
    for (const fx of [-0.58, 0.58]) {
      const sideF = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
      sideF.scale.set(0.09, 1.42, 0.18);
      sideF.position.set(wx + fx, 2.1, 2.15);
      g.add(sideF);
    }
    const sill = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
    sill.scale.set(1.3, 0.11, 0.24);
    sill.position.set(wx, 1.4, 2.18);
    g.add(sill);

    // Delicate 3x3 lattice bars
    for (const ox of [-0.2, 0.2]) {
      const vBar = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
      vBar.scale.set(0.055, 1.34, 0.16);
      vBar.position.set(wx + ox, 2.1, 2.15);
      g.add(vBar);
    }
    for (const oy of [-0.24, 0.24]) {
      const hBar = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
      hBar.scale.set(1.16, 0.055, 0.16);
      hBar.position.set(wx, 2.1 + oy, 2.15);
      g.add(hBar);
    }

    const frameTop = new THREE.Mesh(sharedGeos.boxGeo, materials.crimsonMat);
    frameTop.scale.set(1.34, 0.12, 0.24);
    frameTop.position.set(wx, 2.8, 2.18);
    g.add(frameTop);
  }

  // Carved dark-timber double doorway with bronze knockers, transom lattice & hanging silk lantern
  const doorBack = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
  doorBack.scale.set(1.28, 1.88, 0.16);
  doorBack.position.set(0, 1.48, 2.09);
  g.add(doorBack);

  for (const sx of [-0.31, 0.31]) {
    const leaf = new THREE.Mesh(sharedGeos.boxGeo, materials.crimsonMat);
    leaf.scale.set(0.56, 1.78, 0.14);
    leaf.position.set(sx, 1.48, 2.14);
    g.add(leaf);
    // Bronze ring knocker
    const knocker = new THREE.Mesh(sharedGeos.octGeo, materials.lanternMat);
    knocker.scale.set(0.075, 0.075, 0.05);
    knocker.position.set(sx * 0.42, 1.56, 2.23);
    g.add(knocker);
  }
  const centerSeam = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
  centerSeam.scale.set(0.06, 1.86, 0.2);
  centerSeam.position.set(0, 1.48, 2.15);
  g.add(centerSeam);

  for (const jx of [-0.68, 0.68]) {
    const jamb = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
    jamb.scale.set(0.14, 2.22, 0.26);
    jamb.position.set(jx, 1.66, 2.17);
    g.add(jamb);
  }

  // Warm glowing transom lattice window above the double doors
  const transomGlow = new THREE.Mesh(sharedGeos.boxGeo, materials.warmPaperMat);
  transomGlow.scale.set(1.22, 0.32, 0.12);
  transomGlow.position.set(0, 2.58, 2.12);
  g.add(transomGlow);
  for (let tx = -0.4; tx <= 0.4; tx += 0.2) {
    const bar = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
    bar.scale.set(0.04, 0.34, 0.16);
    bar.position.set(tx, 2.58, 2.15);
    g.add(bar);
  }

  const doorLintel = new THREE.Mesh(sharedGeos.boxGeo, materials.crimsonMat);
  doorLintel.scale.set(1.74, 0.22, 0.32);
  doorLintel.position.set(0, 2.82, 2.2);
  g.add(doorLintel);

  const lantern = new THREE.Mesh(sharedGeos.octGeo, materials.lanternMat);
  lantern.scale.set(0.28, 0.38, 0.28);
  lantern.position.set(0, 3.12, 2.55);
  g.add(lantern);

  const tassel = new THREE.Mesh(sharedGeos.cylGeo, materials.crimsonMat);
  tassel.scale.set(0.05, 0.28, 0.05);
  tassel.position.set(0, 2.72, 2.55);
  g.add(tassel);

  // 3. Sculpted Curved Tile Pagoda Roof
  const roof = new THREE.Mesh(sharedGeos.roofGeo, materials.roofMat);
  roof.position.y = 3.62;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  return g;
}

/**
 * Builds a carved Chinese stone arch bridge spanning a stream or river channel.
 */
export function buildStoneArchBridgeGroup(
  spanLength: number,
  deckWidth: number,
  archRise: number,
  stoneMat: THREE.Material,
  jadeMat: THREE.Material,
  disposables: { dispose: () => void }[]
): THREE.Group {
  const g = new THREE.Group();
  const steps = 11;
  const plankGeo = new THREE.BoxGeometry(deckWidth, 0.45, spanLength / steps + 0.18);
  const postGeo = new THREE.CylinderGeometry(0.14, 0.18, 1.1, 8);
  const orbGeo = new THREE.OctahedronGeometry(0.2, 0);
  disposables.push(plankGeo, postGeo, orbGeo);

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const zPos = (t - 0.5) * spanLength;
    const yPos = Math.sin(t * Math.PI) * archRise;
    const slope = Math.cos(t * Math.PI) * (archRise / spanLength) * Math.PI;

    const slab = new THREE.Mesh(plankGeo, stoneMat);
    slab.position.set(0, yPos, zPos);
    slab.rotation.x = -Math.atan(slope);
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);

    if (i % 2 === 0) {
      for (const sx of [-deckWidth * 0.46, deckWidth * 0.46]) {
        const post = new THREE.Mesh(postGeo, stoneMat);
        post.position.set(sx, yPos + 0.65, zPos);
        g.add(post);

        const bud = new THREE.Mesh(orbGeo, jadeMat);
        bud.position.set(sx, yPos + 1.28, zPos);
        g.add(bud);
      }
    }
  }

  return g;
}
