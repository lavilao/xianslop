import * as THREE from 'three';
import { OrganicMeshBuilder } from './organicGeo';
import { ANCIENT_CLUES, groundHeightAt, pathCenterXAtZ } from './worldData';
import { buildChineseRoofGeo, buildTraditionalHouseGroup } from './xianxiaModels';

export interface CivilizationsSharedMaterials {
  stoneMat: THREE.Material;
  darkStoneMat: THREE.Material;
  marbleMat: THREE.Material;
  bronzeMat: THREE.Material;
  jadeMat: THREE.Material;
  woodMat: THREE.Material;
  crimsonLacquerMat: THREE.Material;
  goldGlowMat: THREE.Material;
  warmPaperMat: THREE.Material;
  lanternGlowMat: THREE.Material;
  organicVertexMat: THREE.Material;
  boxGeo: THREE.BufferGeometry;
  cylGeo: THREE.BufferGeometry;
  octGeo: THREE.BufferGeometry;
}

export interface CivilizationsSystem {
  group: THREE.Group;
  sealedChainMeshes: THREE.Mesh[];
  update: (
    elapsed: number,
    brightnessScale: number,
    pulseWaveTimer: number,
    playerX: number,
    playerZ: number,
    windStrength: number
  ) => void;
  dispose: () => void;
}

/**
 * Phase 4 modular regional civilizations builder covering:
 * - Jade Sect Archive & Alchemy Court (spiritual-alchemy-court)
 * - Iron-Sword Ridge Sect (spiritual-sword-sect, austere dark-slate distinct culture)
 * - Wandering-Spirit Lantern Market (xuan-spirit-market)
 * - Lake of Still Reflections (xuan-memory-lake)
 * - Hall of the Soul Registry (xuan-judgment-court)
 * - Chained Abyssal Seal Mountain (xuan-chained-peak)
 * - Celestial Star-Archive Isle (immortal-star-archive)
 * - Twin Divine Silent Archives & Four-Directions Alignment (divine-archives-w/e)
 */
export function buildRegionalCivilizations(mats: CivilizationsSharedMaterials): CivilizationsSystem {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const slateMat = new THREE.MeshStandardMaterial({
    color: 0x2d3540,
    roughness: 0.88,
    metalness: 0.16,
    envMapIntensity: 0.24,
  });
  const ironPennantMat = new THREE.MeshStandardMaterial({
    color: 0x243b5c,
    roughness: 0.86,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const spiritTealMat = new THREE.MeshBasicMaterial({
    color: 0x7ef9e0,
    transparent: true,
    opacity: 0.72,
  });
  const mirrorWaterMat = new THREE.MeshStandardMaterial({
    color: 0x0b1621,
    roughness: 0.16,
    metalness: 0.42,
    envMapIntensity: 0.55,
  });
  const chainMat = new THREE.MeshStandardMaterial({
    color: 0x3b353c,
    roughness: 0.55,
    metalness: 0.78,
    emissive: 0x2a0f18,
    emissiveIntensity: 0.25,
  });
  const emberMat = new THREE.MeshBasicMaterial({
    color: 0xffa852,
    transparent: true,
    opacity: 0.78,
  });
  disposables.push(slateMat, ironPennantMat, spiritTealMat, mirrorWaterMat, chainMat, emberMat);

  const armillaryRings: THREE.Mesh[] = [];
  const swayingPennants: THREE.Object3D[] = [];
  const sealedChainMeshes: THREE.Mesh[] = [];
  const spiritLanterns: THREE.Object3D[] = [];

  // Shared clue stele glyphs (for regional clues added in Phase 4)
  const regionalClueGlyphs: Array<{ x: number; z: number; mat: THREE.MeshBasicMaterial }> = [];

  const phase4ClueIds = new Set([
    'clue-market-ledger',
    'clue-alchemy-recipe',
    'clue-iron-sword-oath',
    'clue-spirit-market-lamp',
    'clue-memory-lake-mirror',
    'clue-chained-seal',
    'clue-star-archive-tablet',
    'clue-divine-four-markers',
  ]);
  for (const clue of ANCIENT_CLUES) {
    if (!phase4ClueIds.has(clue.id)) continue;
    const cy = groundHeightAt(clue.x, clue.z);
    const stele = new THREE.Group();
    stele.position.set(clue.x, cy, clue.z);
    const slab = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    slab.scale.set(0.95, 2.2, 0.36);
    slab.position.y = 1.1;
    stele.add(slab);

    const gMat = new THREE.MeshBasicMaterial({
      color: 0x7ef9e0,
      transparent: true,
      opacity: 0.28,
    });
    const glyph = new THREE.Mesh(mats.octGeo, gMat);
    glyph.scale.set(0.28, 0.28, 0.08);
    glyph.position.set(0, 1.45, 0.22);
    stele.add(glyph);
    group.add(stele);
    disposables.push(gMat);
    regionalClueGlyphs.push({ x: clue.x, z: clue.z, mat: gMat });
  }

  // =========================================================================
  // 1. JADE SECT ARCHIVE & ALCHEMY COURT (z = 198, x = cx - 34)
  // =========================================================================
  {
    const z = 198;
    const x = pathCenterXAtZ(z) - 34;
    const y = groundHeightAt(x, z);
    const court = new THREE.Group();
    court.position.set(x, y, z);

    const terrace = new THREE.Mesh(mats.cylGeo, mats.stoneMat);
    terrace.scale.set(14.0, 0.6, 13.5);
    terrace.position.y = -0.1;
    terrace.receiveShadow = true;
    court.add(terrace);

    const jadeRoofGeo = buildChineseRoofGeo(4.2, 3.5, 2.25, 0.28, 0x164a3e, 0x3da88c, 0xe8c068);
    disposables.push(jadeRoofGeo);
    const archiveHall = buildTraditionalHouseGroup(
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
        roofGeo: jadeRoofGeo,
        octGeo: mats.octGeo,
      },
      1.18
    );
    archiveHall.position.set(-4.2, 0.1, -4.2);
    archiveHall.rotation.y = 0.28;
    court.add(archiveHall);

    // Three Bronze Pill-Refining Furnaces
    for (let f = 0; f < 3; f++) {
      const fx = 2.8 + f * 2.8;
      const fz = 1.6 - (f % 2) * 3.0;
      const cauldron = new THREE.Mesh(mats.cylGeo, mats.bronzeMat);
      cauldron.scale.set(1.15, 1.35, 1.15);
      cauldron.position.set(fx, 0.78, fz);
      court.add(cauldron);

      const fire = new THREE.Mesh(mats.octGeo, emberMat);
      fire.scale.set(0.5, 0.72, 0.5);
      fire.position.set(fx, 1.65, fz);
      court.add(fire);
    }

    // Herb planter troughs
    for (const pz of [4.8, 7.2]) {
      const bed = new THREE.Mesh(mats.boxGeo, mats.stoneMat);
      bed.scale.set(6.2, 0.5, 1.35);
      bed.position.set(-1.5, 0.25, pz);
      court.add(bed);
      const herbs = new THREE.Mesh(mats.boxGeo, mats.jadeMat);
      herbs.scale.set(5.6, 0.35, 0.9);
      herbs.position.set(-1.5, 0.6, pz);
      court.add(herbs);
    }
    group.add(court);
  }

  // =========================================================================
  // 2. IRON-SWORD RIDGE PAVILION (z = 112, x = cx - 36) — distinct austere sect
  // =========================================================================
  {
    const z = 112;
    const x = pathCenterXAtZ(z) - 36;
    const y = groundHeightAt(x, z);
    const sect = new THREE.Group();
    sect.position.set(x, y, z);

    const plinth = new THREE.Mesh(mats.boxGeo, slateMat);
    plinth.scale.set(18.5, 3.2, 16.5);
    plinth.position.y = -1.35;
    plinth.receiveShadow = true;
    sect.add(plinth);

    // Stark austere slate sanctuary with curved flying-eave roof
    const swordRoofGeo = buildChineseRoofGeo(4.4, 3.6, 2.35, 0.26, 0x1d2330, 0x3b485f, 0xa89b82);
    disposables.push(swordRoofGeo);
    const swordHall = buildTraditionalHouseGroup(
      {
        stoneMat: slateMat,
        woodMat: mats.darkStoneMat,
        crimsonMat: slateMat,
        warmPaperMat: mats.warmPaperMat,
        roofMat: mats.organicVertexMat,
        lanternMat: mats.bronzeMat,
      },
      {
        boxGeo: mats.boxGeo,
        cylGeo: mats.cylGeo,
        roofGeo: swordRoofGeo,
        octGeo: mats.octGeo,
      },
      1.08
    );
    swordHall.position.set(-3.4, 0.2, -3.2);
    swordHall.rotation.y = 0.28;
    sect.add(swordHall);

    // Tapered monolithic stone & bronze sword-tablets set on pedestals
    const swordGeo = new THREE.ConeGeometry(0.55, 5.2, 4);
    disposables.push(swordGeo);
    for (let i = 0; i < 6; i++) {
      const sx = 3.2 + (i % 3) * 2.25;
      const sz = -2.8 + Math.floor(i / 3) * 4.6;
      const ped = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
      ped.scale.set(1.15, 0.7, 1.15);
      ped.position.set(sx, 0.45, sz);
      sect.add(ped);

      const blade = new THREE.Mesh(swordGeo, i % 2 === 0 ? slateMat : mats.bronzeMat);
      blade.scale.set(0.45, 0.85 + (i % 3) * 0.14, 1.05);
      blade.position.set(sx, 2.65, sz);
      blade.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
      sect.add(blade);
    }
    for (const bx of [-6.8, 6.8]) {
      const pole = new THREE.Mesh(mats.cylGeo, slateMat);
      pole.scale.set(0.12, 7.0, 0.12);
      pole.position.set(bx, 3.6, 5.6);
      sect.add(pole);
      const pennant = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 3.0), ironPennantMat);
      pennant.position.set(bx + 0.7, 5.3, 5.6);
      pennant.userData.noCollide = true;
      sect.add(pennant);
      disposables.push(pennant.geometry);
      swayingPennants.push(pennant);
    }
    group.add(sect);
  }

  // =========================================================================
  // 3. WANDERING-SPIRIT LANTERN MARKET (z = -78, x = cx + 38)
  // =========================================================================
  {
    const z = -78;
    const x = pathCenterXAtZ(z) + 38;
    const y = groundHeightAt(x, z);
    const market = new THREE.Group();
    market.position.set(x, y, z);

    const deck = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    deck.scale.set(16.0, 0.65, 18.0);
    deck.position.y = -0.2;
    market.add(deck);

    for (let s = 0; s < 4; s++) {
      const sz = -6.0 + s * 4.2;
      const sx = s % 2 === 0 ? -4.2 : 4.2;
      const stall = new THREE.Group();
      stall.position.set(sx, 0.15, sz);
      const roof = new THREE.Mesh(mats.boxGeo, slateMat);
      roof.scale.set(3.4, 0.28, 3.2);
      roof.position.y = 2.8;
      stall.add(roof);
      for (const px of [-1.4, 1.4]) {
        const post = new THREE.Mesh(mats.cylGeo, mats.woodMat);
        post.scale.set(0.14, 2.8, 0.14);
        post.position.set(px, 1.4, 1.2);
        stall.add(post);
      }
      const lantern = new THREE.Mesh(mats.octGeo, spiritTealMat);
      lantern.scale.setScalar(0.38);
      lantern.position.set(0, 2.15, 1.2);
      lantern.userData.noCollide = true;
      stall.add(lantern);
      spiritLanterns.push(lantern);
      market.add(stall);
    }
    group.add(market);
  }

  // =========================================================================
  // 4. LAKE OF STILL REFLECTIONS (z = -114, x = cx - 28)
  // =========================================================================
  {
    const z = -114;
    const x = pathCenterXAtZ(z) - 28;
    const y = groundHeightAt(x, z);
    const lake = new THREE.Group();
    lake.position.set(x, y, z);

    const basin = new THREE.Mesh(mats.cylGeo, mirrorWaterMat);
    basin.scale.set(10.5, 0.14, 10.5);
    basin.position.y = 0.04;
    lake.add(basin);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(10.6, 0.72, 8, 28), mats.darkStoneMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = 0.12;
    lake.add(rim);
    disposables.push(rim.geometry);

    for (let t = 0; t < 4; t++) {
      const ang = (t / 4) * Math.PI * 2 + 0.4;
      const tree = new THREE.Mesh(mats.cylGeo, mats.darkStoneMat);
      tree.scale.set(0.35, 5.2, 0.35);
      tree.position.set(Math.cos(ang) * 11.4, 2.5, Math.sin(ang) * 11.4);
      tree.rotation.z = Math.cos(ang) * 0.18;
      lake.add(tree);

      const hangLamp = new THREE.Mesh(mats.octGeo, spiritTealMat);
      hangLamp.scale.setScalar(0.34);
      hangLamp.position.set(Math.cos(ang) * 9.8, 3.8, Math.sin(ang) * 9.8);
      hangLamp.userData.noCollide = true;
      lake.add(hangLamp);
      spiritLanterns.push(hangLamp);
    }
    group.add(lake);
  }

  // =========================================================================
  // 5. HALL OF THE SOUL REGISTRY (z = -188, x = cx + 38)
  // =========================================================================
  {
    const z = -188;
    const x = pathCenterXAtZ(z) + 38;
    const y = groundHeightAt(x, z);
    const court = new THREE.Group();
    court.position.set(x, y, z);

    const base = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    base.scale.set(16.0, 1.1, 16.0);
    base.position.y = 0;
    court.add(base);

    // Monumental basalt Paifang archway
    for (const px of [-4.2, 4.2]) {
      const col = new THREE.Mesh(mats.boxGeo, slateMat);
      col.scale.set(1.1, 8.2, 1.1);
      col.position.set(px, 4.4, 3.2);
      court.add(col);
    }
    const crossBeam = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    crossBeam.scale.set(11.6, 1.4, 1.4);
    crossBeam.position.set(0, 8.2, 3.2);
    court.add(crossBeam);

    // Twin Soul-Judge Tablets + Incense Brazier
    for (const tx of [-2.8, 2.8]) {
      const tab = new THREE.Mesh(mats.boxGeo, mats.jadeMat);
      tab.scale.set(1.2, 4.8, 0.45);
      tab.position.set(tx, 2.8, -2.5);
      court.add(tab);
    }
    const brazier = new THREE.Mesh(mats.cylGeo, mats.bronzeMat);
    brazier.scale.set(1.4, 1.1, 1.4);
    brazier.position.set(0, 1.0, -0.5);
    court.add(brazier);
    const flame = new THREE.Mesh(mats.octGeo, spiritTealMat);
    flame.scale.set(0.55, 1.1, 0.55);
    flame.position.set(0, 2.2, -0.5);
    flame.userData.noCollide = true;
    court.add(flame);
    spiritLanterns.push(flame);
    group.add(court);
  }

  // =========================================================================
  // 6. CHAINED ABYSSAL SEAL MOUNTAIN (z = -222, x = cx - 34)
  // =========================================================================
  {
    const z = -222;
    const x = pathCenterXAtZ(z) - 34;
    const y = groundHeightAt(x, z);
    const peakGroup = new THREE.Group();
    peakGroup.position.set(x, y, z);

    const spireBuilder = new OrganicMeshBuilder();
    spireBuilder.addTube(
      [
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(0.4, 6, -0.2),
        new THREE.Vector3(-0.3, 14, 0.3),
        new THREE.Vector3(0, 22, 0),
      ],
      (t) => 4.2 * (1 - t * 0.72),
      (t, _a, out) => out.setHex(0x161224).lerp(new THREE.Color(0x3a2648), t),
      8
    );
    const spireGeo = spireBuilder.build();
    disposables.push(spireGeo);
    peakGroup.add(new THREE.Mesh(spireGeo, mats.organicVertexMat));

    // Engraved crimson-iron seal collar snug around the spire waist
    const collarGeo = new THREE.TorusGeometry(2.75, 0.32, 8, 24);
    collarGeo.rotateX(Math.PI * 0.5);
    const collar = new THREE.Mesh(collarGeo, chainMat);
    collar.position.set(0.05, 11.2, 0);
    peakGroup.add(collar);
    disposables.push(collarGeo);

    // Four colossal sagging catenary iron-rune chains anchored from perimeter seal pillars straight to the collar
    for (let c = 0; c < 4; c++) {
      const ang = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
      const ax = Math.cos(ang) * 11.5;
      const az = Math.sin(ang) * 11.5;
      const pillar = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
      pillar.scale.set(1.5, 6.6, 1.5);
      pillar.position.set(ax, 2.4, az);
      peakGroup.add(pillar);

      const anchorCap = new THREE.Mesh(mats.octGeo, chainMat);
      anchorCap.scale.set(0.7, 0.55, 0.7);
      anchorCap.position.set(ax, 5.75, az);
      peakGroup.add(anchorCap);

      const pStart = new THREE.Vector3(ax, 5.5, az);
      const pEnd = new THREE.Vector3(Math.cos(ang) * 2.65, 11.2, Math.sin(ang) * 2.65);
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const p = new THREE.Vector3().lerpVectors(pStart, pEnd, t);
        // Natural gravitational catenary sag in the middle
        p.y -= Math.sin(t * Math.PI) * 1.45;
        pts.push(p);
      }
      const cb = new OrganicMeshBuilder();
      cb.addTube(
        pts,
        (t) => 0.16 + Math.abs(Math.sin(t * Math.PI * 16)) * 0.12,
        (t, _a, out) => out.setHex(0x2d2438).lerp(new THREE.Color(0x8c3a56), Math.pow(t, 1.6) * 0.55),
        6
      );
      const chainGeo = cb.build();
      disposables.push(chainGeo);
      const chain = new THREE.Mesh(chainGeo, mats.organicVertexMat);
      chain.userData.noCollide = true;
      peakGroup.add(chain);
      sealedChainMeshes.push(chain);
    }
    group.add(peakGroup);
  }

  // =========================================================================
  // 7. CELESTIAL STAR-ARCHIVE ISLE (z = -468, x = cx + 34)
  // =========================================================================
  {
    const z = -468;
    const x = pathCenterXAtZ(z) + 34;
    const y = groundHeightAt(x, z);
    const isle = new THREE.Group();
    isle.position.set(x, y, z);

    const root = new THREE.Mesh(new THREE.ConeGeometry(13.5, 16.0, 9), mats.darkStoneMat);
    root.rotation.x = Math.PI;
    root.position.y = -8.4;
    isle.add(root);
    disposables.push(root.geometry);

    const floor = new THREE.Mesh(mats.cylGeo, mats.marbleMat);
    floor.scale.set(11.5, 0.8, 11.5);
    floor.position.y = 0;
    isle.add(floor);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(mats.cylGeo, mats.jadeMat);
      col.scale.set(0.45, 5.2, 0.45);
      col.position.set(Math.cos(ang) * 7.8, 2.9, Math.sin(ang) * 7.8);
      isle.add(col);
    }

    // Rotating Golden Celestial Armillary echoing Mortal Valley Observatory
    const armGeo = new THREE.TorusGeometry(3.2, 0.14, 8, 28);
    disposables.push(armGeo);
    for (let r = 0; r < 2; r++) {
      const ring = new THREE.Mesh(armGeo, mats.goldGlowMat);
      ring.position.set(0, 4.4, 0);
      ring.scale.setScalar(1 - r * 0.24);
      ring.userData.noCollide = true;
      isle.add(ring);
      armillaryRings.push(ring);
    }

    // Broken stepping-slab bridge connecting west to main immortal causeway
    for (let b = 0; b < 4; b++) {
      const slab = new THREE.Mesh(mats.boxGeo, mats.marbleMat);
      slab.scale.set(3.2, 0.45, 3.6);
      slab.position.set(-11.5 - b * 4.2, 0.2 + (b % 2) * 0.25, b * 0.6);
      slab.rotation.z = (b % 2 === 0 ? 1 : -1) * 0.05;
      isle.add(slab);
    }
    group.add(isle);
  }

  // =========================================================================
  // 8. DIVINE APEX SILENT ARCHIVES & FOUR-DIRECTIONS ALIGNMENT (z=-668, x=cx±32)
  // =========================================================================
  const cardinalColors = [0x3da88c, 0xc94238, 0xe8edf5, 0x2c3645];
  for (const side of [-1, 1]) {
    const z = -668;
    const x = pathCenterXAtZ(z) + side * 32;
    const y = groundHeightAt(x, z);
    const arc = new THREE.Group();
    arc.position.set(x, y, z);

    const base = new THREE.Mesh(mats.boxGeo, mats.marbleMat);
    base.scale.set(13.0, 1.0, 13.0);
    base.position.y = 0.2;
    arc.add(base);

    const imperialRoofGeo = buildChineseRoofGeo(4.2, 3.6, 2.35, 0.3, 0xb87b1e, 0xf2c95c, 0xfff0b0);
    disposables.push(imperialRoofGeo);
    const archive = buildTraditionalHouseGroup(
      {
        stoneMat: mats.marbleMat,
        woodMat: mats.woodMat,
        crimsonMat: mats.crimsonLacquerMat,
        warmPaperMat: mats.warmPaperMat,
        roofMat: mats.organicVertexMat,
        lanternMat: mats.goldGlowMat,
      },
      {
        boxGeo: mats.boxGeo,
        cylGeo: mats.cylGeo,
        roofGeo: imperialRoofGeo,
        octGeo: mats.octGeo,
      },
      1.12
    );
    archive.position.set(0, 0.6, 0);
    archive.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    arc.add(archive);

    if (side === 1) {
      // Four Cardinal Alignment Plinths echoing the Four Symbols
      for (let c = 0; c < 4; c++) {
        const ang = (c / 4) * Math.PI * 2;
        const cMat = new THREE.MeshBasicMaterial({ color: cardinalColors[c] });
        const marker = new THREE.Mesh(mats.octGeo, cMat);
        marker.scale.setScalar(0.55);
        marker.position.set(Math.cos(ang) * 7.8, 2.4, Math.sin(ang) * 7.8);
        arc.add(marker);
        disposables.push(cMat);
      }
    }
    group.add(arc);
  }

  function update(
    elapsed: number,
    brightnessScale: number,
    pulseWaveTimer: number,
    playerX: number,
    playerZ: number,
    windStrength: number
  ) {
    for (let i = 0; i < armillaryRings.length; i++) {
      armillaryRings[i].rotation.x = elapsed * (0.28 + i * 0.14);
      armillaryRings[i].rotation.y = elapsed * (i % 2 === 0 ? 0.35 : -0.25);
    }
    for (let i = 0; i < swayingPennants.length; i++) {
      swayingPennants[i].rotation.y = Math.sin(elapsed * 2.1 + i * 1.4) * (0.15 + windStrength * 0.32);
    }
    for (let i = 0; i < spiritLanterns.length; i++) {
      spiritLanterns[i].position.y += Math.sin(elapsed * 1.8 + i) * 0.0025;
    }
    for (let i = 0; i < regionalClueGlyphs.length; i++) {
      const g = regionalClueGlyphs[i];
      const d = Math.hypot(playerX - g.x, playerZ - g.z);
      const prox = Math.max(0, 1 - d / 26);
      const flare = pulseWaveTimer > 0.15 && d < 20 ? 0.55 : 0;
      g.mat.opacity = Math.min(0.95, (0.22 + prox * 0.38 + flare) * brightnessScale);
    }
  }

  return {
    group,
    sealedChainMeshes,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
