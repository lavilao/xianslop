import * as THREE from 'three';
import { OrganicMeshBuilder } from './organicGeo';

/**
 * Builds a true concave, flying-eave Chinese pagoda/hall roof (Xieshan / Wudian style)
 * with UV-mapped glazed tile ridges, upturned corner tips (feiyan), curling Chiwen
 * dragon-fish ridge-end finials, marching Zoushou ridge beasts, hip ribs, and timber rafters.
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
  const uvs: number[] = [];
  const indices: number[] = [];
  const cA = new THREE.Color(tileDarkHex);
  const cB = new THREE.Color(tileLightHex);
  const cRidge = new THREE.Color(ridgeGoldHex);
  const cTimber = new THREE.Color(0x2d1b12);
  const cTmp = new THREE.Color();

  const rings = 11; // Finer concave catenary sweep from ridge top to overhanging eave
  const cols = 14; // Rich horizontal tile-rib density per roof face
  const ridgeHalfW = halfW * 0.44;
  const eaveThickness = Math.max(0.14, height * 0.09);

  function evalRoofPoint(
    uSide: number,
    sideIdx: number,
    t: number,
    yShift: number,
    out: THREE.Vector3
  ) {
    const dropFrac = 1.0 - Math.pow(1.0 - t, 1.62);
    const edgeDist = Math.abs(uSide - 0.5) * 2.0; // 0 = center, 1 = hip corner
    const cornerLift =
      Math.pow(edgeDist, 2.4) * Math.pow(t, 2.65) * height * (0.16 + eaveFlare * 0.28);
    // Subtle scalloped glazed tile wave along slope
    const tileWave = (1 - edgeDist * 0.8) * Math.sin(uSide * cols * Math.PI * 2) * 0.018 * (t > 0.04 ? 1 : 0);
    const y = height * (1.0 - dropFrac) + cornerLift + yShift + tileWave;

    const cornerFlare = 1.0 + Math.pow(edgeDist, 2.1) * Math.pow(t, 1.95) * 0.16;
    const topX = (uSide - 0.5) * 2 * ridgeHalfW;
    const botX = (uSide - 0.5) * 2 * (halfW * cornerFlare);
    const maxW = halfW * cornerFlare;
    const maxD = halfD * cornerFlare;

    if (sideIdx === 0) {
      out.set(topX + (botX - topX) * t, y, maxD * t);
    } else if (sideIdx === 1) {
      const rz = (0.5 - uSide) * 2 * maxD * t;
      out.set(ridgeHalfW + (maxW - ridgeHalfW) * t, y, rz);
    } else if (sideIdx === 2) {
      const bx = (0.5 - uSide) * 2;
      out.set(bx * ridgeHalfW + (bx * maxW - bx * ridgeHalfW) * t, y, -maxD * t);
    } else {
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
          uvs.push(u * 2.0, t);

          if (isBottom) {
            cTmp.copy(cTimber).multiplyScalar(0.84 + 0.16 * t);
          } else {
            const rib = 0.85 + 0.15 * Math.cos(u * cols * Math.PI * 2);
            const edgeDist = Math.abs(u - 0.5) * 2.0;
            const isRidge = r === 0 || (edgeDist > 0.92 && r > 0);
            const isWadang = r === rings - 1;
            if (isRidge || isWadang) {
              cTmp.copy(cRidge);
            } else {
              cTmp.copy(cA).lerp(cB, 1.0 - t * 0.62).multiplyScalar(rib);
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

  // Stitch outer eave fascia rim connecting top & bottom edges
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
  mainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  mainGeo.setIndex(indices);
  mainGeo.computeVertexNormals();

  // Merge rich sculptural ornaments: main ridge, curling Chiwen dragon-fish finials, hip ribs, Zoushou ridge beasts & eave rafters
  const mb = new OrganicMeshBuilder();

  // Main horizontal ridge crest beam
  const ridgePts = [
    new THREE.Vector3(-ridgeHalfW * 1.12, height + 0.16, 0),
    new THREE.Vector3(-ridgeHalfW * 0.56, height + 0.06, 0),
    new THREE.Vector3(0, height + 0.05, 0),
    new THREE.Vector3(ridgeHalfW * 0.56, height + 0.06, 0),
    new THREE.Vector3(ridgeHalfW * 1.12, height + 0.16, 0),
  ];
  mb.addTube(
    ridgePts,
    (t) => 0.12 + Math.pow(Math.abs(t - 0.5) * 2, 2.0) * 0.1,
    (_t, _a, out) => out.setHex(ridgeGoldHex),
    6
  );

  // Twin curling Chiwen (鸱吻) dragon-fish ridge-end finials
  for (const sx of [-1, 1]) {
    const rx = sx * ridgeHalfW * 1.06;
    const chiwenScale = Math.max(0.24, Math.min(0.68, height * 0.28));
    mb.addTube(
      [
        new THREE.Vector3(rx, height + 0.12, 0),
        new THREE.Vector3(rx + sx * chiwenScale * 0.28, height + 0.12 + chiwenScale * 0.52, 0),
        new THREE.Vector3(rx + sx * chiwenScale * 0.08, height + 0.12 + chiwenScale * 1.05, 0),
        new THREE.Vector3(rx - sx * chiwenScale * 0.24, height + 0.12 + chiwenScale * 1.24, 0),
      ],
      (t) => chiwenScale * (0.34 - t * 0.16),
      (t, _a, out) => out.setHex(ridgeGoldHex).multiplyScalar(0.88 + 0.22 * t),
      6
    );
  }

  // Center ridge ornamental jewel pearl (baoding)
  mb.addSculptedBoulder(
    new THREE.Vector3(0, height + 0.22, 0),
    Math.max(0.14, height * 0.1),
    Math.max(0.18, height * 0.14),
    Math.max(0.14, height * 0.1),
    0.05,
    ridgeGoldHex,
    0xffeec2,
    1,
    3.1,
    true
  );

  // Diagonal raised hip ridges & marching Zoushou (脊兽) ridge-beast silhouettes
  const hipPtA = new THREE.Vector3();
  const hipPtB = new THREE.Vector3();
  const corners: [number, number][] = [
    [0, 1],
    [1, 0],
    [2, 1],
    [3, 0],
  ];
  for (const [sideIdx, uVal] of corners) {
    const hipCurve: THREE.Vector3[] = [];
    for (let s = 0; s <= 5; s++) {
      const t = s / 5;
      evalRoofPoint(uVal, sideIdx, t, 0.04, hipPtA);
      hipCurve.push(hipPtA.clone());
    }
    mb.addTube(
      hipCurve,
      (t) => 0.075 + t * 0.035,
      (_t, _a, out) => out.setHex(ridgeGoldHex),
      5
    );
    // 3–5 miniature glazed ridge guardian beasts (Zoushou) along lower upturned tip
    for (const bt of [0.68, 0.78, 0.87, 0.96]) {
      evalRoofPoint(uVal, sideIdx, bt, 0.12, hipPtB);
      mb.addSculptedBoulder(
        hipPtB,
        0.075,
        0.13 + (bt === 0.96 ? 0.06 : 0),
        0.075,
        0.12,
        ridgeGoldHex,
        0xfff0c4,
        1,
        bt * 17
      );
    }
  }

  // Exposed projecting carved timber eave rafters (chuanzi) beneath front & back overhangs
  const rafterOrigin = new THREE.Vector3();
  for (const sideIdx of [0, 2]) {
    for (let c = 1; c < cols; c += 2) {
      const u = c / cols;
      evalRoofPoint(u, sideIdx, 0.84, -eaveThickness - 0.05, rafterOrigin);
      const endPt = rafterOrigin.clone();
      endPt.z += sideIdx === 0 ? halfD * 0.14 : -halfD * 0.14;
      endPt.y -= 0.03;
      mb.addTube(
        [rafterOrigin, endPt],
        () => 0.045,
        (_t, _a, out) => out.setHex(0x4b2a19),
        4
      );
    }
  }

  const ornamentGeo = mb.build();
  const p1 = mainGeo.attributes.position.array as Float32Array;
  const c1 = mainGeo.attributes.color.array as Float32Array;
  const uv1 = mainGeo.attributes.uv.array as Float32Array;
  const i1 = mainGeo.index!.array;

  const p2 = ornamentGeo.attributes.position.array as Float32Array;
  const c2 = ornamentGeo.attributes.color.array as Float32Array;
  const i2 = ornamentGeo.index!.array;

  const v1Count = p1.length / 3;
  const v2Count = p2.length / 3;

  const combinedPos = new Float32Array(p1.length + p2.length);
  combinedPos.set(p1, 0);
  combinedPos.set(p2, p1.length);

  const combinedCol = new Float32Array(c1.length + c2.length);
  combinedCol.set(c1, 0);
  combinedCol.set(c2, c1.length);

  const combinedUv = new Float32Array((v1Count + v2Count) * 2);
  combinedUv.set(uv1, 0);
  // Neutral flat UVs for gold ornaments so vertex color shines pure
  for (let k = v1Count; k < v1Count + v2Count; k++) {
    combinedUv[k * 2] = 0.5;
    combinedUv[k * 2 + 1] = 0.5;
  }

  const combinedIdx = new Uint32Array(i1.length + i2.length);
  combinedIdx.set(i1, 0);
  for (let k = 0; k < i2.length; k++) {
    combinedIdx[i1.length + k] = i2[k] + v1Count;
  }

  mainGeo.dispose();
  ornamentGeo.dispose();

  const finalGeo = new THREE.BufferGeometry();
  finalGeo.setAttribute('position', new THREE.BufferAttribute(combinedPos, 3));
  finalGeo.setAttribute('color', new THREE.BufferAttribute(combinedCol, 3));
  finalGeo.setAttribute('uv', new THREE.BufferAttribute(combinedUv, 2));
  finalGeo.setIndex(new THREE.BufferAttribute(combinedIdx, 1));
  finalGeo.computeVertexNormals();
  // Roof tiles/finials are extremely detailed; collision uses the roof's bounding box instead.
  finalGeo.userData.collisionBox = 'bounds';
  return finalGeo;
}

/**
 * Builds a traditional Chinese pleated round silk palace lantern with turned brass
 * top/bottom caps, belly rib bands, warm glowing silk core, and crimson tassel.
 */
export function buildPalaceLanternGroup(
  lanternMat: THREE.Material,
  brassMat: THREE.Material,
  crimsonMat: THREE.Material,
  scale = 1.0
): THREE.Group {
  const g = new THREE.Group();
  // Swinging lanterns are decor and must never block walkways or archways.
  g.userData.noCollide = true;
  g.scale.setScalar(scale);

  const pts = [
    new THREE.Vector2(0.0, -0.34),
    new THREE.Vector2(0.18, -0.3),
    new THREE.Vector2(0.28, -0.14),
    new THREE.Vector2(0.31, 0.0),
    new THREE.Vector2(0.28, 0.14),
    new THREE.Vector2(0.18, 0.3),
    new THREE.Vector2(0.0, 0.34),
  ];
  const bodyGeo = new THREE.LatheGeometry(pts, 12);
  const body = new THREE.Mesh(bodyGeo, lanternMat);
  g.add(body);

  const capGeo = new THREE.CylinderGeometry(0.19, 0.14, 0.09, 8);
  const topCap = new THREE.Mesh(capGeo, brassMat);
  topCap.position.y = 0.35;
  const botCap = new THREE.Mesh(capGeo, brassMat);
  botCap.position.y = -0.35;
  botCap.rotation.x = Math.PI;
  g.add(topCap, botCap);

  const ribGeo = new THREE.TorusGeometry(0.305, 0.018, 5, 16);
  const rib = new THREE.Mesh(ribGeo, brassMat);
  rib.rotation.x = Math.PI * 0.5;
  g.add(rib);

  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 6), brassMat);
  cord.position.y = 0.5;
  g.add(cord);

  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.34, 6), crimsonMat);
  tassel.rotation.x = Math.PI;
  tassel.position.y = -0.54;
  g.add(tassel);

  return g;
}

/**
 * Builds sculpted multi-part gnarled Xianxia plum/pine trees with flared buttress root claws,
 * gnarled trunk burls, secondary & tertiary twigs, and layered painterly cloud foliage pads.
 */
export function buildGnarledTreeGeos(
  leafBotHex: number,
  leafTopHex: number,
  seed: number
): { trunkGeo: THREE.BufferGeometry; canopyGeo: THREE.BufferGeometry } {
  const tb = new OrganicMeshBuilder();
  const lean = (seed % 2 === 0 ? 1 : -1) * 1.12;

  // Exposed flared buttress root claws gripping terrain
  for (let r = 0; r < 4; r++) {
    const a = (r * Math.PI) / 2 + seed * 0.4;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    tb.addTube(
      [
        new THREE.Vector3(dx * 0.14, 0.72, dz * 0.14),
        new THREE.Vector3(dx * 0.58, 0.24, dz * 0.58),
        new THREE.Vector3(dx * 1.05, -0.22, dz * 1.05),
      ],
      (t) => 0.19 * (1 - t * 0.72),
      (t, _a, out) => out.setHex(0x281811).lerp(new THREE.Color(0x4c3222), t),
      6
    );
  }

  // S-curved gnarled trunk with subtle bark burl swelling
  tb.addTube(
    [
      new THREE.Vector3(-lean * 0.18, -0.35, -0.08),
      new THREE.Vector3(lean * 0.16, 1.05, 0.22),
      new THREE.Vector3(lean * 0.68, 2.55, -0.24),
      new THREE.Vector3(lean * 0.32, 4.05, 0.12),
      new THREE.Vector3(lean * 0.58, 5.25, 0.04),
    ],
    (t) => 0.49 * (1 - t * 0.74) * (1 + 0.08 * Math.sin(t * 16 + seed)),
    (t, _a, out) => out.setHex(0x2f1d14).lerp(new THREE.Color(0x63402c), t),
    9
  );

  // Sweeping painterly ink-wash primary boughs + forked tertiary twigs
  const branches = [
    [
      new THREE.Vector3(lean * 0.52, 2.35, -0.18),
      new THREE.Vector3(lean * 1.65, 3.22, 0.58),
      new THREE.Vector3(lean * 2.75, 3.55, 0.88),
    ],
    [
      new THREE.Vector3(lean * 0.38, 3.12, 0.0),
      new THREE.Vector3(-lean * 0.98, 3.85, -0.75),
      new THREE.Vector3(-lean * 2.08, 4.08, -1.2),
    ],
    [
      new THREE.Vector3(lean * 0.44, 3.88, 0.1),
      new THREE.Vector3(lean * 0.12, 4.58, 1.28),
      new THREE.Vector3(-lean * 0.38, 4.92, 2.02),
    ],
    [
      new THREE.Vector3(lean * 0.48, 3.65, -0.05),
      new THREE.Vector3(lean * 1.08, 4.46, -1.12),
      new THREE.Vector3(lean * 1.62, 4.68, -1.72),
    ],
  ];
  for (let bi = 0; bi < branches.length; bi++) {
    const br = branches[bi];
    tb.addTube(
      br,
      (t) => 0.22 * (1 - t * 0.78),
      (_t, _a, out) => out.setHex(0x4a3122),
      6
    );
    // Tertiary twig splitting gracefully upward
    const mid = br[1];
    const sideDir = bi % 2 === 0 ? 1 : -1;
    tb.addTube(
      [
        mid.clone(),
        new THREE.Vector3(mid.x + lean * 0.35 * sideDir, mid.y + 0.55, mid.z + 0.42 * sideDir),
        new THREE.Vector3(mid.x + lean * 0.65 * sideDir, mid.y + 0.78, mid.z + 0.72 * sideDir),
      ],
      (t) => 0.095 * (1 - t * 0.75),
      (_t, _a, out) => out.setHex(0x523626),
      5
    );
  }

  // Painterly multi-tiered ink-wash blossom / pine cloud pads
  const cb = new OrganicMeshBuilder();
  const clusters = [
    { p: new THREE.Vector3(lean * 0.58, 5.55, 0.04), rx: 1.68, ry: 0.64, rz: 1.48 },
    { p: new THREE.Vector3(lean * 0.98, 5.24, 0.48), rx: 1.12, ry: 0.46, rz: 1.02 },
    { p: new THREE.Vector3(lean * 0.14, 5.38, -0.45), rx: 0.98, ry: 0.42, rz: 0.92 },
    { p: new THREE.Vector3(lean * 2.55, 3.74, 0.88), rx: 1.62, ry: 0.58, rz: 1.38 },
    { p: new THREE.Vector3(lean * 1.92, 4.05, 0.45), rx: 1.08, ry: 0.46, rz: 0.98 },
    { p: new THREE.Vector3(lean * 1.45, 4.68, 0.25), rx: 1.22, ry: 0.48, rz: 1.08 },
    { p: new THREE.Vector3(-lean * 1.88, 4.24, -1.08), rx: 1.56, ry: 0.54, rz: 1.3 },
    { p: new THREE.Vector3(-lean * 1.18, 4.5, -0.62), rx: 1.02, ry: 0.44, rz: 0.92 },
    { p: new THREE.Vector3(-lean * 0.3, 5.05, 1.76), rx: 1.36, ry: 0.5, rz: 1.2 },
    { p: new THREE.Vector3(lean * 0.24, 5.28, 1.22), rx: 0.94, ry: 0.38, rz: 0.88 },
    { p: new THREE.Vector3(lean * 1.52, 4.82, -1.56), rx: 1.32, ry: 0.48, rz: 1.18 },
    { p: new THREE.Vector3(lean * 0.94, 4.98, -0.98), rx: 0.92, ry: 0.38, rz: 0.84 },
    { p: new THREE.Vector3(lean * 2.15, 4.02, 1.45), rx: 0.86, ry: 0.34, rz: 0.78 },
  ];
  clusters.forEach((cl, idx) => {
    cb.addSculptedBoulder(cl.p, cl.rx, cl.ry, cl.rz, 0.32, leafBotHex, leafTopHex, 2, seed + idx * 2.7);
  });

  return { trunkGeo: tb.build(), canopyGeo: cb.build() };
}

/**
 * Builds an artistic Ink-Wash Bamboo Clump: 4 multi-diameter jointed culms with
 * raised segment rings, delicate angled side twigs, and cascading arched feathery leaf sprays.
 */
export function buildBambooClumpGeo(): { culmGeo: THREE.BufferGeometry; leafGeo: THREE.BufferGeometry } {
  const cb = new OrganicMeshBuilder();
  const lb = new OrganicMeshBuilder();

  const stalks = [
    { x: 0, z: 0, leanX: 0.58, leanZ: 0.22, h: 12.6, r: 0.145 },
    { x: -0.46, z: 0.32, leanX: -0.42, leanZ: 0.58, h: 10.6, r: 0.12 },
    { x: 0.4, z: -0.36, leanX: 0.28, leanZ: -0.5, h: 11.4, r: 0.13 },
    { x: -0.18, z: -0.48, leanX: -0.25, leanZ: -0.32, h: 8.8, r: 0.1 },
  ];

  for (let s = 0; s < stalks.length; s++) {
    const st = stalks[s];
    const pts: THREE.Vector3[] = [];
    const segs = 8;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      pts.push(
        new THREE.Vector3(
          st.x + st.leanX * Math.pow(t, 1.45),
          t * st.h,
          st.z + st.leanZ * Math.pow(t, 1.45)
        )
      );
    }
    cb.addTube(
      pts,
      (t) => (st.r - t * (st.r * 0.42)) * (0.9 + 0.14 * Math.abs(Math.sin(t * Math.PI * 11))),
      (t, _a, out) => {
        const ring = Math.abs(Math.sin(t * Math.PI * 11)) < 0.14 ? 0.58 : 1.0;
        out.setHex(0x1f593f).lerp(new THREE.Color(0x5ec990), t).multiplyScalar(ring);
      },
      7
    );

    // Delicate arched side twigs & slender drooping bamboo leaf sprays along upper canopy
    for (let node = 4; node <= 7; node++) {
      const origin = pts[node];
      for (let spray = 0; spray < 5; spray++) {
        const ang = node * 1.9 + spray * 1.28 + s * 1.3;
        const dirX = Math.cos(ang);
        const dirZ = Math.sin(ang);
        const len = 1.65 - (node - 4) * 0.14;
        lb.addCurvedRibOrBlade(
          [
            origin.clone(),
            new THREE.Vector3(
              origin.x + dirX * len * 0.34,
              origin.y + 0.24,
              origin.z + dirZ * len * 0.34
            ),
            new THREE.Vector3(
              origin.x + dirX * len * 0.72,
              origin.y + 0.04,
              origin.z + dirZ * len * 0.72
            ),
            new THREE.Vector3(origin.x + dirX * len, origin.y - 0.56, origin.z + dirZ * len),
          ],
          (t) => 0.105 * Math.sin(Math.pow(t, 0.75) * Math.PI),
          () => 0.012,
          new THREE.Vector3(0, 1, 0),
          (t, out) => out.setHex(0x215c40).lerp(new THREE.Color(0x8be3ae), t)
        );
      }
    }
  }

  return { culmGeo: cb.build(), leafGeo: lb.build() };
}

/**
 * Builds a traditional Chinese Timber-Frame Dwelling with stepped Xumizuo stone plinth,
 * turned zhuchu column drum bases, multi-tier Dougong bracket frieze, carved porch balustrades,
 * double doors with bronze knockers, transom lattice, round side moon-windows, hanging pleated
 * silk palace lanterns, and grounded courtyard ceramic wine-jars.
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

  // 1. Stepped Xumizuo stone foundation plinth with decorative waist band & entry cheek-walls
  const basePlinth = new THREE.Mesh(sharedGeos.boxGeo, materials.stoneMat);
  basePlinth.scale.set(7.1, 3.6, 5.9);
  basePlinth.position.y = -1.3;
  basePlinth.receiveShadow = true;
  g.add(basePlinth);

  const plinthTrim = new THREE.Mesh(sharedGeos.boxGeo, materials.stoneMat);
  plinthTrim.scale.set(7.24, 0.18, 6.04);
  plinthTrim.position.y = 0.45;
  g.add(plinthTrim);

  const frontStepLow = new THREE.Mesh(sharedGeos.boxGeo, materials.stoneMat);
  frontStepLow.scale.set(2.55, 0.34, 1.75);
  frontStepLow.position.set(0, 0.17, 3.05);
  g.add(frontStepLow);

  const frontStepTop = new THREE.Mesh(sharedGeos.boxGeo, materials.stoneMat);
  frontStepTop.scale.set(2.45, 0.32, 1.05);
  frontStepTop.position.set(0, 0.42, 2.68);
  g.add(frontStepTop);

  // Entry stone cheek-walls framing stairs
  for (const sx of [-1.32, 1.32]) {
    const cheek = new THREE.Mesh(sharedGeos.boxGeo, materials.stoneMat);
    cheek.scale.set(0.22, 0.56, 1.38);
    cheek.position.set(sx, 0.34, 2.98);
    g.add(cheek);
  }

  // 2. Timber wall body
  const plasterBody = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
  plasterBody.scale.set(5.4, 3.05, 4.2);
  plasterBody.position.y = 2.06;
  plasterBody.castShadow = true;
  plasterBody.receiveShadow = true;
  g.add(plasterBody);

  // Corner & porch crimson columns with carved stone drum bases (zhuchu) & upper gold collar bands
  for (const px of [-2.85, -1.12, 1.12, 2.85]) {
    for (const pz of [-2.25, 2.25]) {
      if (pz > 0 && Math.abs(px) < 1.5) continue;
      const drumBase = new THREE.Mesh(sharedGeos.cylGeo, materials.stoneMat);
      drumBase.scale.set(0.48, 0.34, 0.48);
      drumBase.position.set(px, 0.68, pz);
      g.add(drumBase);

      const col = new THREE.Mesh(sharedGeos.cylGeo, materials.crimsonMat);
      col.scale.set(0.26, 3.08, 0.26);
      col.position.set(px, 2.22, pz);
      col.castShadow = true;
      g.add(col);

      const colCollar = new THREE.Mesh(sharedGeos.cylGeo, materials.lanternMat);
      colCollar.scale.set(0.31, 0.12, 0.31);
      colCollar.position.set(px, 3.4, pz);
      g.add(colCollar);
    }
  }

  // Carved porch Meirenkao balustrade railing + vertical balusters flanking both sides of entry steps
  for (const sx of [-1, 1]) {
    const railTop = new THREE.Mesh(sharedGeos.boxGeo, materials.crimsonMat);
    railTop.scale.set(1.75, 0.12, 0.14);
    railTop.position.set(sx * 1.98, 1.24, 2.38);
    g.add(railTop);
    const railMid = new THREE.Mesh(sharedGeos.boxGeo, materials.crimsonMat);
    railMid.scale.set(1.75, 0.08, 0.1);
    railMid.position.set(sx * 1.98, 0.88, 2.38);
    g.add(railMid);
    for (let bi = -2; bi <= 2; bi++) {
      const bal = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
      bal.scale.set(0.06, 0.66, 0.08);
      bal.position.set(sx * 1.98 + bi * 0.34, 0.9, 2.38);
      g.add(bal);
    }
  }

  // Horizontal tie-beams & interlocking Dougong (斗拱) bracket frieze beneath eaves
  const beamF = new THREE.Mesh(sharedGeos.boxGeo, materials.crimsonMat);
  beamF.scale.set(6.25, 0.24, 4.92);
  beamF.position.y = 3.56;
  g.add(beamF);

  for (let dx = -2.6; dx <= 2.61; dx += 0.86) {
    for (const sz of [-2.42, 2.42]) {
      const block = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
      block.scale.set(0.26, 0.16, 0.34);
      block.position.set(dx, 3.68, sz);
      g.add(block);
      const arm = new THREE.Mesh(sharedGeos.boxGeo, materials.crimsonMat);
      arm.scale.set(0.42, 0.1, 0.44);
      arm.position.set(dx, 3.78, sz + Math.sign(sz) * 0.06);
      g.add(arm);
    }
  }

  // Recessed warm shoji windows divided by full dark timber frame & 3x3 lattice mullions
  for (const wx of [-1.95, 1.95]) {
    const glowPane = new THREE.Mesh(sharedGeos.boxGeo, materials.warmPaperMat);
    glowPane.scale.set(1.12, 1.32, 0.12);
    glowPane.position.set(wx, 2.1, 2.11);
    g.add(glowPane);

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

  // Carved circular moon-windows (lou-chuang) on east & west side walls
  for (const sx of [-1, 1]) {
    const rim = new THREE.Mesh(sharedGeos.cylGeo, materials.woodMat);
    rim.rotation.z = Math.PI * 0.5;
    rim.scale.set(0.72, 0.16, 0.72);
    rim.position.set(sx * 2.71, 2.18, 0);
    g.add(rim);

    const paper = new THREE.Mesh(sharedGeos.cylGeo, materials.warmPaperMat);
    paper.rotation.z = Math.PI * 0.5;
    paper.scale.set(0.58, 0.18, 0.58);
    paper.position.set(sx * 2.72, 2.18, 0);
    g.add(paper);

    const mV = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
    mV.scale.set(0.2, 1.15, 0.06);
    mV.position.set(sx * 2.74, 2.18, 0);
    g.add(mV);
    const mH = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
    mH.scale.set(0.2, 0.06, 1.15);
    mH.position.set(sx * 2.74, 2.18, 0);
    g.add(mH);
  }

  // Carved dark-timber double doorway with bronze knockers, transom lattice & door jambs
  const doorBack = new THREE.Mesh(sharedGeos.boxGeo, materials.woodMat);
  doorBack.scale.set(1.28, 1.88, 0.16);
  doorBack.position.set(0, 1.48, 2.09);
  g.add(doorBack);

  for (const sx of [-0.31, 0.31]) {
    const leaf = new THREE.Mesh(sharedGeos.boxGeo, materials.crimsonMat);
    leaf.scale.set(0.56, 1.78, 0.14);
    leaf.position.set(sx, 1.48, 2.14);
    g.add(leaf);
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
  doorLintel.scale.set(1.78, 0.22, 0.32);
  doorLintel.position.set(0, 2.82, 2.2);
  g.add(doorLintel);

  // Twin flanking pleated silk palace lanterns under the entry eaves
  for (const lx of [-1.05, 1.05]) {
    const pLantern = buildPalaceLanternGroup(
      materials.lanternMat,
      materials.stoneMat,
      materials.crimsonMat,
      0.72
    );
    pLantern.position.set(lx, 3.04, 2.75);
    g.add(pLantern);
  }

  // Grounded ceramic wine-jar prop resting on stone porch corner
  const jar = new THREE.Mesh(sharedGeos.cylGeo, materials.stoneMat);
  jar.scale.set(0.28, 0.52, 0.28);
  jar.position.set(2.38, 0.78, 2.68);
  g.add(jar);
  const jarLid = new THREE.Mesh(sharedGeos.cylGeo, materials.crimsonMat);
  jarLid.scale.set(0.24, 0.1, 0.24);
  jarLid.position.set(2.38, 1.06, 2.68);
  g.add(jarLid);

  // 3. Sculpted Curved Glazed-Tile Pagoda Roof (with Chiwen finials, Zoushou beasts & rafters!)
  const roof = new THREE.Mesh(sharedGeos.roofGeo, materials.roofMat);
  roof.position.y = 3.74;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  return g;
}

/**
 * Builds a carved Chinese stone arch bridge with individual voussoir arch blocks,
 * turned lotus-finial wangzhu parapet posts, stone panel rails, and side water-dragon spouts.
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
  const segs = 14;
  const segLen = spanLength / segs;
  const deckGeo = new THREE.BoxGeometry(deckWidth, 0.42, segLen * 1.12);
  const voussoirGeo = new THREE.BoxGeometry(deckWidth * 1.04, 0.58, segLen * 0.72);
  const railPostGeo = new THREE.BoxGeometry(0.24, 1.12, 0.24);
  const lotusCapGeo = new THREE.OctahedronGeometry(0.18, 0);
  const railPanelGeo = new THREE.BoxGeometry(0.14, 0.62, segLen * 1.02);
  const railTopGeo = new THREE.BoxGeometry(0.26, 0.16, segLen * 1.06);
  const spoutGeo = new THREE.CylinderGeometry(0.12, 0.2, 0.85, 6);
  spoutGeo.rotateZ(Math.PI * 0.5);
  disposables.push(deckGeo, voussoirGeo, railPostGeo, lotusCapGeo, railPanelGeo, railTopGeo, spoutGeo);

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const z = (u - 0.5) * spanLength;
    const y = Math.sin(u * Math.PI) * archRise;
    const slope = Math.cos(u * Math.PI) * (archRise / (spanLength * 0.5)) * 0.9;

    const slab = new THREE.Mesh(deckGeo, stoneMat);
    slab.position.set(0, y, z);
    slab.rotation.x = -Math.atan(slope);
    slab.receiveShadow = true;
    slab.castShadow = true;
    g.add(slab);

    // Individual carved voussoir stone block framing arch belly
    if (i > 0 && i < segs) {
      const vBlock = new THREE.Mesh(voussoirGeo, stoneMat);
      vBlock.position.set(0, y - 0.34, z);
      vBlock.rotation.x = -Math.atan(slope);
      g.add(vBlock);
    }

    for (const sx of [-1, 1]) {
      const px = sx * (deckWidth * 0.5 - 0.16);
      if (i % 2 === 0) {
        const post = new THREE.Mesh(railPostGeo, stoneMat);
        post.position.set(px, y + 0.64, z);
        g.add(post);
        const cap = new THREE.Mesh(lotusCapGeo, jadeMat);
        cap.scale.set(0.95, 1.35, 0.95);
        cap.position.set(px, y + 1.32, z);
        g.add(cap);
      }
      if (i < segs) {
        const nextU = (i + 1) / segs;
        const midZ = z + segLen * 0.5;
        const midY = Math.sin((u + 0.5 / segs) * Math.PI) * archRise;
        const midSlope = Math.cos((u + nextU) * 0.5 * Math.PI) * (archRise / (spanLength * 0.5)) * 0.9;

        const panel = new THREE.Mesh(railPanelGeo, stoneMat);
        panel.position.set(px, midY + 0.5, midZ);
        panel.rotation.x = -Math.atan(midSlope);
        g.add(panel);

        const rTop = new THREE.Mesh(railTopGeo, stoneMat);
        rTop.position.set(px, midY + 0.88, midZ);
        rTop.rotation.x = -Math.atan(midSlope);
        g.add(rTop);
      }
      // Mid-span water-dragon guardian spouts (Baxi)
      if (i === Math.floor(segs / 2)) {
        const spout = new THREE.Mesh(spoutGeo, jadeMat);
        spout.position.set(sx * (deckWidth * 0.5 + 0.25), y - 0.18, z);
        g.add(spout);
      }
    }
  }
  return g;
}

/**
 * Builds an ornate Xianxia Relic Shrine with three-tier octagonal Xumizuo lotus pedestal,
 * carved dragon-scroll side pillars, curved mini-canopy eaves, glowing jade tablet,
 * twin interlocking rotating bi-disc rings, spirit core, and bronze foot-brazier.
 */
export function buildRelicShrineDetails(
  g: THREE.Group,
  stoneMat: THREE.Material,
  jadeMat: THREE.Material,
  bronzeMat: THREE.Material,
  goldMat: THREE.Material,
  disposables: { dispose: () => void }[]
): { orb: THREE.Mesh; ring: THREE.Mesh } {
  const tier1Geo = new THREE.CylinderGeometry(1.75, 2.05, 0.34, 8);
  const tier2Geo = new THREE.CylinderGeometry(1.32, 1.56, 0.28, 8);
  const tier3Geo = new THREE.CylinderGeometry(1.0, 1.18, 0.24, 8);
  const pillarGeo = new THREE.CylinderGeometry(0.11, 0.13, 2.4, 8);
  const tabletGeo = new THREE.BoxGeometry(0.84, 1.85, 0.32);
  const canopyGeo = new THREE.CylinderGeometry(0.28, 1.48, 0.52, 8);
  const brazierGeo = new THREE.CylinderGeometry(0.32, 0.2, 0.3, 8);
  const orbGeo = new THREE.OctahedronGeometry(0.46, 1);
  const ringGeo = new THREE.TorusGeometry(0.78, 0.055, 8, 32);
  disposables.push(
    tier1Geo,
    tier2Geo,
    tier3Geo,
    pillarGeo,
    tabletGeo,
    canopyGeo,
    brazierGeo,
    orbGeo,
    ringGeo
  );

  const t1 = new THREE.Mesh(tier1Geo, stoneMat);
  t1.position.y = 0.17;
  t1.receiveShadow = true;
  t1.castShadow = true;
  g.add(t1);

  const t2 = new THREE.Mesh(tier2Geo, stoneMat);
  t2.position.y = 0.48;
  t2.receiveShadow = true;
  g.add(t2);

  const t3 = new THREE.Mesh(tier3Geo, jadeMat);
  t3.position.y = 0.74;
  g.add(t3);

  // Twin side bronze-jade dragon pillars framing the carved tablet
  for (const sx of [-0.66, 0.66]) {
    const pil = new THREE.Mesh(pillarGeo, bronzeMat);
    pil.position.set(sx, 1.98, 0);
    pil.castShadow = true;
    g.add(pil);
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), goldMat);
    fin.position.set(sx, 3.22, 0);
    disposables.push(fin.geometry);
    g.add(fin);
  }

  // Carved glowing jade inscription tablet
  const tablet = new THREE.Mesh(tabletGeo, jadeMat);
  tablet.position.y = 1.85;
  tablet.castShadow = true;
  g.add(tablet);

  // Swept octagonal protective shrine canopy eave
  const canopy = new THREE.Mesh(canopyGeo, bronzeMat);
  canopy.position.y = 3.26;
  canopy.castShadow = true;
  g.add(canopy);

  // Grounded bronze incense brazier at front of shrine dais
  const brazier = new THREE.Mesh(brazierGeo, bronzeMat);
  brazier.position.set(0, 0.34, 1.55);
  g.add(brazier);
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), goldMat);
  ember.scale.set(1, 0.45, 1);
  ember.position.set(0, 0.5, 1.55);
  disposables.push(ember.geometry);
  g.add(ember);

  const orbMat = new THREE.MeshStandardMaterial({
    color: 0x7ef9e0,
    emissive: new THREE.Color(0x38f2c8),
    emissiveIntensity: 1.4,
    roughness: 0.22,
    metalness: 0.2,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffe49e,
    transparent: true,
    opacity: 0.88,
  });
  disposables.push(orbMat, ringMat);

  const orb = new THREE.Mesh(orbGeo, orbMat);
  orb.position.y = 4.05;
  orb.userData.noCollide = true; // hovering animated orb
  g.add(orb);

  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 4.05;
  ring.userData.noCollide = true; // spinning ring
  g.add(ring);

  return { orb, ring };
}
