import * as THREE from 'three';
import { createWildlifeAgents, stepWildlifeAgents, type WildlifeAgent } from './continentEcology';
import { OrganicMeshBuilder } from './organicGeo';
import { ANCIENT_CLUES, CONTINENTAL_ROUTES, EXPLORATION_SITES, groundHeightAt, pathCenterXAtZ } from './worldData';
import { buildChineseRoofGeo, buildGnarledTreeGeos, buildTraditionalHouseGroup } from './xianxiaModels';

export interface ContinentSharedMaterials {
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

export interface OuterContinentSystem {
  group: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    brightnessScale: number,
    pulseWaveTimer: number,
    playerX: number,
    playerZ: number,
    playerDashing: boolean
  ) => void;
  dispose: () => void;
}

function buildSpiritDeerRig(
  disposables: { dispose: () => void }[]
): { root: THREE.Group; head: THREE.Group; legs: THREE.Mesh[] } {
  const root = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({
    color: 0xe6e0d2,
    roughness: 0.72,
    metalness: 0.04,
    envMapIntensity: 0.25,
  });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: 0x7ef9e0,
    emissive: 0x2ec4a3,
    emissiveIntensity: 0.55,
    roughness: 0.38,
  });
  const bodyGeo = new THREE.CapsuleGeometry(0.42, 1.08, 6, 10);
  bodyGeo.rotateX(Math.PI * 0.5);
  const legGeo = new THREE.CylinderGeometry(0.08, 0.06, 0.95, 6);
  const neckGeo = new THREE.CylinderGeometry(0.14, 0.2, 0.72, 6);
  const headGeo = new THREE.BoxGeometry(0.32, 0.3, 0.56);
  const antlerGeo = new THREE.CylinderGeometry(0.03, 0.055, 0.65, 5);
  disposables.push(coatMat, antlerMat, bodyGeo, legGeo, neckGeo, headGeo, antlerGeo);

  const body = new THREE.Mesh(bodyGeo, coatMat);
  body.position.set(0, 1.15, 0);
  body.castShadow = true;
  root.add(body);

  const legs: THREE.Mesh[] = [];
  for (const [lx, lz] of [
    [-0.24, 0.45],
    [0.24, 0.45],
    [-0.24, -0.45],
    [0.24, -0.45],
  ]) {
    const leg = new THREE.Mesh(legGeo, coatMat);
    leg.position.set(lx, 0.52, lz);
    root.add(leg);
    legs.push(leg);
  }

  const head = new THREE.Group();
  head.position.set(0, 1.38, 0.58);
  const neck = new THREE.Mesh(neckGeo, coatMat);
  neck.position.set(0, 0.25, 0.14);
  neck.rotation.x = 0.35;
  head.add(neck);

  const skull = new THREE.Mesh(headGeo, coatMat);
  skull.position.set(0, 0.58, 0.34);
  head.add(skull);

  for (const sx of [-1, 1]) {
    const ant = new THREE.Mesh(antlerGeo, antlerMat);
    ant.position.set(sx * 0.2, 0.92, 0.24);
    ant.rotation.set(-0.22, 0, sx * -0.42);
    head.add(ant);
  }
  root.add(head);
  return { root, head, legs };
}

function buildCelestialFoxRig(
  disposables: { dispose: () => void }[]
): { root: THREE.Group; tail: THREE.Mesh; head: THREE.Group } {
  const root = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({
    color: 0xf7eee6,
    roughness: 0.78,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });
  const tipMat = new THREE.MeshStandardMaterial({
    color: 0xc94f3e,
    roughness: 0.7,
    emissive: 0x6e2018,
    emissiveIntensity: 0.25,
  });
  const bodyGeo = new THREE.CapsuleGeometry(0.24, 0.68, 5, 8);
  bodyGeo.rotateX(Math.PI * 0.5);
  const tailGeo = new THREE.ConeGeometry(0.2, 0.85, 7);
  tailGeo.rotateX(-Math.PI * 0.42);
  const headGeo = new THREE.ConeGeometry(0.21, 0.42, 6);
  headGeo.rotateX(Math.PI * 0.5);
  const earGeo = new THREE.ConeGeometry(0.07, 0.22, 4);
  disposables.push(furMat, tipMat, bodyGeo, tailGeo, headGeo, earGeo);

  const body = new THREE.Mesh(bodyGeo, furMat);
  body.position.set(0, 0.48, 0);
  root.add(body);

  const head = new THREE.Group();
  head.position.set(0, 0.6, 0.46);
  const snout = new THREE.Mesh(headGeo, furMat);
  snout.position.z = 0.16;
  head.add(snout);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, tipMat);
    ear.position.set(sx * 0.11, 0.18, -0.02);
    head.add(ear);
  }
  root.add(head);

  const tail = new THREE.Mesh(tailGeo, tipMat);
  tail.position.set(0, 0.62, -0.64);
  root.add(tail);

  return { root, tail, head };
}

/**
 * Full Non-Linear Continent Builder:
 * 1. Six outer-continent provinces (beyond the old ±74m corridor) with curved architecture & trail spurs
 * 2. Enterable subterranean Jiuhuan Chao (九环朝) Vault Sanctuary behind the sealed tomb portal
 * 3. Autonomous roaming Spirit Deer herd & Celestial Foxes driven by continentEcology.ts
 * 4. Pulse-reactive Jiuhuan Chao nine-ring clue steles for the 5 outer-continent clues
 */
export function buildOuterContinent(mats: ContinentSharedMaterials): OuterContinentSystem {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const clueMats: Array<{ mat: THREE.MeshStandardMaterial; x: number; z: number }> = [];
  const orreryRings: THREE.Mesh[] = [];
  const lanternFloats: THREE.Mesh[] = [];

  const siteById = new Map(EXPLORATION_SITES.map((s) => [s.id, s]));

  // Shared curved roof geos & gnarled pine geos for outer provinces
  const villageRoofGeo = buildChineseRoofGeo(4.1, 3.3, 2.1, 0.26, 0x263140, 0x4f647a, 0xc7954a);
  const slateRoofGeo = buildChineseRoofGeo(4.0, 3.4, 2.2, 0.24, 0x1c212b, 0x3b4454, 0xa89b82);
  const jadeRoofGeo = buildChineseRoofGeo(4.1, 3.5, 2.3, 0.3, 0x1a4f43, 0x42b093, 0xe8c068);
  const pineGeos = buildGnarledTreeGeos(0x1f4e3c, 0x5ca17b, 53);
  disposables.push(villageRoofGeo, slateRoofGeo, jadeRoofGeo, pineGeos.trunkGeo, pineGeos.canopyGeo);

  // Subtle connecting stone trail pavers along non-linear outer loops
  const stoneTrailMat = new THREE.MeshStandardMaterial({
    color: 0x8b8473,
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.14,
  });
  disposables.push(stoneTrailMat);
  for (const route of CONTINENTAL_ROUTES) {
    if (route.kind !== 'outer_loop') continue;
    const a = siteById.get(route.from);
    const b = siteById.get(route.to);
    if (!a || !b) continue;
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(4, Math.min(18, Math.floor(dist / 12)));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const tx = a.x + (b.x - a.x) * t;
      const tz = a.z + (b.z - a.z) * t;
      // Skip placing ground stones over the Immortal sky void between main causeway and west isle
      if (tz < -286 && tz > -556 && Math.abs(tx - pathCenterXAtZ(tz)) > 20 && Math.abs(tx - pathCenterXAtZ(tz)) < 72) {
        continue;
      }
      const ty = groundHeightAt(tx, tz);
      const stepStone = new THREE.Mesh(mats.cylGeo, stoneTrailMat);
      stepStone.scale.set(1.5, 0.25, 1.3);
      stepStone.position.set(tx, ty + 0.04, tz);
      group.add(stepStone);
    }
  }

  // 1. CLOUD-STEP RICE HAMLETS (mortal-east-terraces, z=406, x=cx+96)
  const terracesSite = siteById.get('mortal-east-terraces')!;
  {
    const tx = terracesSite.x;
    const tz = terracesSite.z;
    const ty = groundHeightAt(tx, tz);
    const hamlet = new THREE.Group();
    hamlet.position.set(tx, ty, tz);

    const terrace = new THREE.Mesh(mats.cylGeo, mats.stoneMat);
    terrace.scale.set(22, 4.8, 20);
    terrace.position.y = -2.2;
    hamlet.add(terrace);

    for (let i = 0; i < 2; i++) {
      const house = buildTraditionalHouseGroup(
        {
          stoneMat: mats.stoneMat,
          woodMat: mats.woodMat,
          crimsonMat: mats.crimsonLacquerMat,
          warmPaperMat: mats.warmPaperMat,
          roofMat: mats.organicVertexMat,
          lanternMat: mats.lanternGlowMat,
        },
        { boxGeo: mats.boxGeo, cylGeo: mats.cylGeo, roofGeo: villageRoofGeo, octGeo: mats.octGeo },
        0.9 - i * 0.08
      );
      house.position.set(i === 0 ? -7.2 : 6.8, 0.15, i === 0 ? -4.4 : 0.8);
      house.rotation.y = i === 0 ? 0.38 : -0.58;
      hamlet.add(house);
    }

    // Stepped mossy rice paddy beds with deep retaining skirts so nothing floats over the hill slope
    const paddyMat = new THREE.MeshStandardMaterial({ color: 0x5d7a47, roughness: 0.9 });
    disposables.push(paddyMat);
    for (let p = 0; p < 3; p++) {
      const bed = new THREE.Mesh(mats.boxGeo, paddyMat);
      bed.scale.set(9.2, 2.6, 3.0);
      bed.position.set(-2.0 + p * 1.4, -0.95 + p * 0.22, 5.4 + p * 2.6);
      hamlet.add(bed);
    }
    group.add(hamlet);
  }

  // 2. JIUHUAN CHAO (九环朝) OUTER WATCHTOWER (mortal-west-pass, z=362, x=cx-96)
  const watchSite = siteById.get('mortal-west-pass')!;
  {
    const wx = watchSite.x;
    const wz = watchSite.z;
    const wy = groundHeightAt(wx, wz);
    const tower = new THREE.Group();
    tower.position.set(wx, wy, wz);

    const bastion = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    bastion.scale.set(16.0, 7.6, 16.0);
    bastion.position.y = -3.4;
    tower.add(bastion);

    // Tall octagonal basalt beacon tower bearing bronze Nine-Ring collar bands & Meridian Crown
    const shaft = new THREE.Mesh(mats.cylGeo, mats.darkStoneMat);
    shaft.scale.set(5.4, 10.6, 5.4);
    shaft.position.y = 5.4;
    tower.add(shaft);

    for (const bandY of [2.6, 5.8, 9.0]) {
      const collarGeo = new THREE.TorusGeometry(2.85, 0.16, 8, 28);
      collarGeo.rotateX(Math.PI * 0.5);
      const collar = new THREE.Mesh(collarGeo, mats.bronzeMat);
      collar.position.y = bandY;
      tower.add(collar);
      disposables.push(collarGeo);
    }

    const crownRingGeo = new THREE.TorusGeometry(2.6, 0.24, 8, 28);
    const crownRing = new THREE.Mesh(crownRingGeo, mats.bronzeMat);
    crownRing.position.set(0, 12.6, 0);
    tower.add(crownRing);
    orreryRings.push(crownRing);
    disposables.push(crownRingGeo);

    const beaconOrb = new THREE.Mesh(mats.octGeo, mats.jadeMat);
    beaconOrb.scale.setScalar(1.05);
    beaconOrb.position.set(0, 12.6, 0);
    tower.add(beaconOrb);
    group.add(tower);
  }

  // 3. SPIRIT-MIST BEASTWOOD SANCTUARY (spiritual-east-beastwood, z=162, x=cx+94)
  const beastwoodSite = siteById.get('spiritual-east-beastwood')!;
  {
    const bx = beastwoodSite.x;
    const bz = beastwoodSite.z;
    const by = groundHeightAt(bx, bz);
    const grove = new THREE.Group();
    grove.position.set(bx, by, bz);

    // Ring of gnarled old-growth pines framing a clear meadow for the roaming Spirit Deer herd
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const dist = 14.2 + (i % 2) * 3.8;
      const tGroup = new THREE.Group();
      tGroup.position.set(Math.cos(ang) * dist, -0.35, Math.sin(ang) * dist);
      tGroup.rotation.y = ang * 1.7;
      tGroup.scale.setScalar(0.95 + (i % 3) * 0.16);
      tGroup.add(new THREE.Mesh(pineGeos.trunkGeo, mats.organicVertexMat));
      tGroup.add(new THREE.Mesh(pineGeos.canopyGeo, mats.organicVertexMat));
      grove.add(tGroup);
    }

    // Quiet moss-draped stone boundary shrine
    const altar = new THREE.Mesh(mats.cylGeo, mats.stoneMat);
    altar.scale.set(3.2, 1.1, 3.2);
    altar.position.set(0, 0.2, 0);
    grove.add(altar);
    const chimeRingGeo = new THREE.TorusGeometry(0.95, 0.1, 6, 18);
    const chimeRing = new THREE.Mesh(chimeRingGeo, mats.jadeMat);
    chimeRing.position.set(0, 2.2, 0);
    grove.add(chimeRing);
    orreryRings.push(chimeRing);
    disposables.push(chimeRingGeo);
    group.add(grove);
  }

  // 4. CLIFFSIDE CAVE OF ENLIGHTENMENT (spiritual-west-cave, z=92, x=cx-92)
  const caveSite = siteById.get('spiritual-west-cave')!;
  {
    const cx = caveSite.x;
    const cz = caveSite.z;
    const cy = groundHeightAt(cx, cz);
    const cave = new THREE.Group();
    cave.position.set(cx, cy, cz);

    const archBuilder = new OrganicMeshBuilder();
    archBuilder.addSculptedBoulder(new THREE.Vector3(-4.5, 3.2, 0), 3.6, 5.2, 7.6, 0.24, 0x223036, 0x4f6861, 2, 92.1, true);
    archBuilder.addSculptedBoulder(new THREE.Vector3(-1.8, 7.2, 0), 4.2, 2.5, 6.2, 0.22, 0x26353a, 0x5c756c, 2, 94.7, true);
    const archGeo = archBuilder.build();
    disposables.push(archGeo);
    cave.add(new THREE.Mesh(archGeo, mats.organicVertexMat));

    const pad = new THREE.Mesh(mats.cylGeo, mats.marbleMat);
    pad.scale.set(3.8, 0.45, 3.8);
    pad.position.set(1.5, 0.1, 0);
    cave.add(pad);

    const incense = new THREE.Mesh(mats.cylGeo, mats.bronzeMat);
    incense.scale.set(0.9, 1.0, 0.9);
    incense.position.set(3.8, 0.55, 0);
    cave.add(incense);
    group.add(cave);
  }

  // 5. LANTERN MARSH & FERRYMAN HAMLET (xuan-east-lantern-field, z=-148, x=cx+92)
  const marshSite = siteById.get('xuan-east-lantern-field')!;
  {
    const mx = marshSite.x;
    const mz = marshSite.z;
    const my = groundHeightAt(mx, mz);
    const marsh = new THREE.Group();
    marsh.position.set(mx, my, mz);

    const dock = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    dock.scale.set(20.0, 2.4, 18.0);
    dock.position.y = -0.9;
    marsh.add(dock);

    const hut = buildTraditionalHouseGroup(
      {
        stoneMat: mats.darkStoneMat,
        woodMat: mats.woodMat,
        crimsonMat: mats.crimsonLacquerMat,
        warmPaperMat: mats.warmPaperMat,
        roofMat: mats.organicVertexMat,
        lanternMat: mats.jadeMat,
      },
      { boxGeo: mats.boxGeo, cylGeo: mats.cylGeo, roofGeo: slateRoofGeo, octGeo: mats.octGeo },
      0.86
    );
    hut.position.set(4.5, 0.3, -3.2);
    hut.rotation.y = -0.85;
    marsh.add(hut);

    const ghostLampMat = new THREE.MeshBasicMaterial({
      color: 0x7ef9e0,
      transparent: true,
      opacity: 0.78,
    });
    disposables.push(ghostLampMat);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const lamp = new THREE.Mesh(mats.octGeo, ghostLampMat);
      lamp.scale.setScalar(0.45);
      lamp.position.set(Math.cos(ang) * 7.2, 1.8 + (i % 2) * 0.7, Math.sin(ang) * 6.5);
      marsh.add(lamp);
      lanternFloats.push(lamp);
    }
    group.add(marsh);
  }

  // 6. BROKEN SOVEREIGN OBSERVATORY ISLE (immortal-west-archipelago, z=-392, x=cx-90)
  const westIsleSite = siteById.get('immortal-west-archipelago')!;
  {
    const ix = westIsleSite.x;
    const iz = westIsleSite.z;
    const iy = groundHeightAt(ix, iz);
    const isle = new THREE.Group();
    isle.position.set(ix, iy, iz);

    const rootBuilder = new OrganicMeshBuilder();
    rootBuilder.addSculptedBoulder(new THREE.Vector3(0, -6.0, 0), 17.5, 5.2, 14.5, 0.24, 0x1b2038, 0x3b4469, 2, 77.2, false);
    const rootGeo = rootBuilder.build();
    disposables.push(rootGeo);
    isle.add(new THREE.Mesh(rootGeo, mats.organicVertexMat));

    const sanctPav = buildTraditionalHouseGroup(
      {
        stoneMat: mats.marbleMat,
        woodMat: mats.darkStoneMat,
        crimsonMat: mats.crimsonLacquerMat,
        warmPaperMat: mats.warmPaperMat,
        roofMat: mats.organicVertexMat,
        lanternMat: mats.goldGlowMat,
      },
      { boxGeo: mats.boxGeo, cylGeo: mats.cylGeo, roofGeo: jadeRoofGeo, octGeo: mats.octGeo },
      0.95
    );
    sanctPav.position.set(-4.5, 0.15, -2.5);
    sanctPav.rotation.y = 0.72;
    isle.add(sanctPav);

    for (let r = 0; r < 3; r++) {
      const rGeo = new THREE.TorusGeometry(3.2 + r * 1.15, 0.18, 8, 36);
      const ring = new THREE.Mesh(rGeo, r === 1 ? mats.jadeMat : mats.bronzeMat);
      ring.position.set(4.5, 5.2, 2.0);
      ring.rotation.set(r * 0.45, r * 0.65, 0);
      isle.add(ring);
      orreryRings.push(ring);
      disposables.push(rGeo);
    }
    group.add(isle);
  }

  // 7. ENTERABLE JIUHUAN CHAO (九环朝) SUBTERRANEAN VAULT SANCTUARY (behind mortal-sealed-necropolis)
  {
    const tombZ = 336;
    const tombX = pathCenterXAtZ(tombZ) - 44;
    const tombY = groundHeightAt(tombX, tombZ);
    const vault = new THREE.Group();
    vault.position.set(tombX - 11.2, tombY + 0.05, tombZ);

    // Recessed stone sanctuary enclosure with high ceiling for clean third-person camera framing
    const floor = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    floor.scale.set(16.8, 1.2, 13.4);
    floor.position.set(0, -0.55, 0);
    vault.add(floor);

    for (const wz of [-6.2, 6.2]) {
      const wall = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
      wall.scale.set(16.6, 8.6, 1.0);
      wall.position.set(0, 4.1, wz);
      vault.add(wall);
    }
    const backWall = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    backWall.scale.set(1.1, 8.6, 13.4);
    backWall.position.set(-7.9, 4.1, 0);
    vault.add(backWall);

    const roof = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    roof.scale.set(17.2, 1.0, 14.0);
    roof.position.set(0, 8.5, 0);
    vault.add(roof);

    // Glowing carved Nine-Ring Orrery Table in the center of the subterranean vault
    const ped = new THREE.Mesh(mats.cylGeo, mats.bronzeMat);
    ped.scale.set(2.4, 1.45, 2.4);
    ped.position.set(-0.8, 0.72, 0);
    vault.add(ped);

    for (let k = 0; k < 3; k++) {
      const rg = new THREE.TorusGeometry(1.18 + k * 0.45, 0.085, 8, 28);
      const mesh = new THREE.Mesh(rg, k === 1 ? mats.jadeMat : mats.goldGlowMat);
      mesh.position.set(-0.8, 2.6, 0);
      mesh.rotation.set(k * 0.55, k * 0.7, 0);
      vault.add(mesh);
      orreryRings.push(mesh);
      disposables.push(rg);
    }

    // Silent Jiuhuan Founder's Cenotaph & warm bronze braziers lighting the chamber
    const cenotaph = new THREE.Mesh(mats.boxGeo, mats.marbleMat);
    cenotaph.scale.set(1.4, 3.2, 3.2);
    cenotaph.position.set(-5.6, 1.6, 0);
    vault.add(cenotaph);

    const chamberGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe09c, transparent: true, opacity: 0.92 });
    disposables.push(chamberGlowMat);
    for (const bz of [-4.1, 4.1]) {
      const brazier = new THREE.Mesh(mats.cylGeo, mats.bronzeMat);
      brazier.scale.set(0.82, 1.3, 0.82);
      brazier.position.set(3.2, 0.65, bz);
      vault.add(brazier);
      const flame = new THREE.Mesh(mats.octGeo, chamberGlowMat);
      flame.scale.set(0.36, 0.62, 0.36);
      flame.position.set(3.2, 1.62, bz);
      vault.add(flame);
      lanternFloats.push(flame);
    }

    // Warm local point light illuminating the subterranean chamber without washing out daylight
    const vaultLight = new THREE.PointLight(0xffcf88, 10.5, 26, 1.4);
    vaultLight.position.set(-0.8, 4.6, 0);
    vault.add(vaultLight);

    group.add(vault);
  }

  // 8. PULSE-REACTIVE CLUE STELES for the 5 outer-continent Jiuhuan Chao clues
  const outerClueIds = new Set([
    'clue-east-terrace-sluice',
    'clue-west-watchtower',
    'clue-beastwood-moss',
    'clue-enlightenment-cave',
    'clue-immortal-west-orrery',
  ]);
  for (const clue of ANCIENT_CLUES) {
    if (!outerClueIds.has(clue.id)) continue;
    const cy = groundHeightAt(clue.x, clue.z);
    const stele = new THREE.Mesh(mats.boxGeo, mats.darkStoneMat);
    stele.scale.set(1.1, 2.5, 0.45);
    stele.position.set(clue.x, cy + 1.15, clue.z);
    group.add(stele);

    const gMat = new THREE.MeshStandardMaterial({
      color: 0x7ef9e0,
      emissive: 0x2fd6b2,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const glyph = new THREE.Mesh(mats.octGeo, gMat);
    glyph.scale.set(0.28, 0.42, 0.28);
    glyph.position.set(clue.x, cy + 2.7, clue.z);
    group.add(glyph);
    clueMats.push({ mat: gMat, x: clue.x, z: clue.z });
    disposables.push(gMat);
  }

  // 9. AUTONOMOUS ROAMING WILDLIFE (4 Spirit Deer + 2 Celestial Foxes)
  const agents: WildlifeAgent[] = createWildlifeAgents(
    beastwoodSite.x,
    beastwoodSite.z,
    terracesSite.x,
    terracesSite.z,
    caveSite.x,
    caveSite.z
  );
  const deerRigs: Array<{ root: THREE.Group; head: THREE.Group; legs: THREE.Mesh[] }> = [];
  const foxRigs: Array<{ root: THREE.Group; tail: THREE.Mesh; head: THREE.Group }> = [];
  for (const a of agents) {
    if (a.species === 'spirit_deer') {
      const rig = buildSpiritDeerRig(disposables);
      rig.root.position.set(a.x, groundHeightAt(a.x, a.z), a.z);
      group.add(rig.root);
      deerRigs.push(rig);
    } else {
      const rig = buildCelestialFoxRig(disposables);
      rig.root.position.set(a.x, groundHeightAt(a.x, a.z), a.z);
      group.add(rig.root);
      foxRigs.push(rig);
    }
  }

  function update(
    dt: number,
    elapsed: number,
    brightnessScale: number,
    pulseWaveTimer: number,
    playerX: number,
    playerZ: number,
    playerDashing: boolean
  ) {
    for (let i = 0; i < orreryRings.length; i++) {
      orreryRings[i].rotation.y = elapsed * (0.25 + (i % 3) * 0.14);
      orreryRings[i].rotation.x = Math.sin(elapsed * 0.3 + i) * 0.4;
    }
    for (let i = 0; i < lanternFloats.length; i++) {
      lanternFloats[i].position.y += Math.sin(elapsed * 2.1 + i * 1.3) * 0.004;
    }

    const pulseActive = pulseWaveTimer > 0.3;
    for (let i = 0; i < clueMats.length; i++) {
      const cm = clueMats[i];
      const dist = Math.hypot(playerX - cm.x, playerZ - cm.z);
      const glow =
        dist < 16 ? (pulseActive ? 1.8 : 0.95) : 0.38 + 0.12 * Math.sin(elapsed * 2.1 + i);
      cm.mat.emissiveIntensity = glow * brightnessScale;
    }

    stepWildlifeAgents(agents, dt, elapsed, playerX, playerZ, playerDashing);
    let dIdx = 0;
    let fIdx = 0;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const y = groundHeightAt(a.x, a.z);
      const speed = Math.hypot(a.vx, a.vz);
      if (a.species === 'spirit_deer') {
        const rig = deerRigs[dIdx++];
        rig.root.visible = a.detailTier !== 'dormant';
        if (!rig.root.visible) continue;
        rig.root.position.set(a.x, y, a.z);
        rig.root.rotation.y = a.facingYaw;
        const bob = a.mood === 'grazing' ? -0.35 : Math.sin(elapsed * (3.5 + speed * 1.4) + a.phaseOffset) * 0.08;
        rig.head.rotation.x = a.mood === 'grazing' ? 0.52 + Math.sin(elapsed * 1.6 + a.phaseOffset) * 0.12 : bob * 0.5;
        const stride = speed > 0.25 ? Math.sin(elapsed * (5.5 + speed * 2.0) + a.phaseOffset) * 0.45 : 0;
        for (let l = 0; l < rig.legs.length; l++) {
          rig.legs[l].rotation.x = l % 2 === 0 ? stride : -stride;
        }
      } else {
        const rig = foxRigs[fIdx++];
        rig.root.visible = a.detailTier !== 'dormant';
        if (!rig.root.visible) continue;
        rig.root.position.set(a.x, y, a.z);
        rig.root.rotation.y = a.facingYaw;
        rig.tail.rotation.y = Math.sin(elapsed * 3.8 + a.phaseOffset) * 0.35;
        rig.head.rotation.x = a.mood === 'grazing' ? 0.32 : 0;
      }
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
