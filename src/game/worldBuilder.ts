import * as THREE from 'three';
import {
  APEX_ALTAR_Z,
  REALMS,
  RELIC_SECRETS,
  groundHeightAt,
  pathCenterXAtZ,
} from './worldData';
import { mergeColored } from './geoutils';
import { createTerrain } from './terrain';
import { createScatter } from './scatter';
import { createCreatures } from './creatures';
import { makeGodRay, emptyPart } from './props';
import type { KitPart } from './props';
import {
  addHouse,
  addLanternPole,
  addWaterWheel,
  addShrine,
  addRuinGate,
  addStele,
  addFence,
  addHaystack,
  addPagoda,
  addPaifangGate,
  addTrainingPlatform,
  addHerbTerrace,
  addAlchemyFurnace,
  addNaiheBridge,
  addGhostShrine,
  addAbyssMaw,
  addBonePile,
  addWeaponRack,
  addTrainingDummy,
  addBellFrame,
  addPavilion,
  addHeavenGateRuin,
  addDemonGodCorpse,
  addFloatingPalaceChunk,
  addDriftingArmor,
  addColumn,
  addApexAltar,
  addStairSteps,
} from './props';
import type { TextureBundle } from './textures';

/**
 * Assembles the five realms: terrain, architecture (one solid + one glow
 * mesh per realm), scatter, creatures and relic markers. Everything is
 * placed relative to the pilgrim road (pathCenterXAtZ) so the world and
 * the simulation always agree.
 */

export interface WorldRig {
  group: THREE.Group;
  update(
    dt: number,
    elapsed: number,
    playerZ: number,
    discoveredRelicIds: string[],
    brightness: number
  ): void;
  dispose(): void;
}

function cx(z: number): number {
  return pathCenterXAtZ(z);
}

function gy(x: number, z: number): number {
  return groundHeightAt(x, z);
}

export function buildFiveRealmsWorld(textures: TextureBundle): WorldRig {
  const group = new THREE.Group();
  group.name = 'world';

  const disposables: Array<{ dispose(): void }> = [];

  // --- Terrain ---------------------------------------------------------------
  const terrain = createTerrain(textures);
  terrain.mesh.receiveShadow = true;
  group.add(terrain.mesh, terrain.skirt);
  for (const dg of terrain.distant) group.add(dg);
  disposables.push(terrain.mesh.geometry, terrain.mesh.material as THREE.Material);
  disposables.push(terrain.skirt.geometry, terrain.skirt.material as THREE.Material);

  // --- Scatter ----------------------------------------------------------------
  const scatter = createScatter();
  for (const sg of scatter.groups) group.add(sg);

  // --- Creatures ---------------------------------------------------------------
  const creatures = createCreatures();
  group.add(creatures.group);

  // --- Architecture materials ----------------------------------------------------
  const archSolidMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.1,
  });
  const archGlowMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(archSolidMat, archGlowMat);

  const godRays: THREE.Mesh[] = [];
  const archGroups: THREE.Group[] = [];

  function addRay(
    x: number,
    z: number,
    height: number,
    radius: number,
    color: string,
    opacity: number,
    yBase?: number
  ): void {
    const y = yBase ?? gy(x, z);
    const ray = makeGodRay(x, y, z, radius, height, color, opacity);
    godRays.push(ray);
    group.add(ray);
  }

  // ===========================================================================
  // REALM 0 — Mortal Village (z 186..95)
  // ===========================================================================
  {
    const part = emptyPart();
    const arch = new THREE.Group();
    arch.name = 'arch-r0';

    // Entrance gate behind the spawn point.
    addPaifangGate(part, cx(181), 181, 1.25);

    // Village core: houses flanking the road around the hearth (relic z 162).
    const houseRows: Array<[number, number]> = [
      [1, 168], [-1, 165], [1, 158], [-1, 156], [1, 151], [-1, 149],
      [1, 146], [-1, 143], [1, 139], [-1, 137],
    ];
    for (const [side, z] of houseRows) {
      const x = cx(z) + side * (8.5 + (z % 7) * 0.9);
      addHouse(part, x, z, side > 0 ? -0.5 : 0.5, 0.9 + ((z * 13) % 5) * 0.05, z % 3 === 0);
    }
    // The Shendao incense shrine sits at the hearth relic.
    addShrine(part, cx(162) - 9.5, 162, 1.15);
    addLanternPole(part, cx(162) - 6.4, 162);
    addLanternPole(part, cx(170.5), 170.5);

    // Farmlands: fences, haystacks, a water wheel by the mill.
    for (const [z0, z1, side] of [
      [128, 142, 1], [124, 138, -1],
    ] as Array<[number, number, number]>) {
      addFence(part, cx((z0 + z1) / 2) + side * 14, z0, cx((z0 + z1) / 2) + side * 14, z1);
      addFence(part, cx((z0 + z1) / 2) + side * 20, z1, cx((z0 + z1) / 2) + side * 20, z0);
    }
    addHaystack(part, cx(134) + 17, 134);
    addHaystack(part, cx(129) - 16, 129);
    addHaystack(part, cx(140) + 19, 140);
    addWaterWheel(part, cx(138) - 22, 138, 3.4);
    addHaystack(part, cx(120) + 15, 120);

    // A ruin gate from a forgotten era, half-swallowed by fields (z ~ 112).
    addRuinGate(part, cx(112) + 13, 112, 0.4);

    // Wayfarer stele at the realm's end (relic z 105).
    addStele(part, cx(105) - 7.5, 105, 0.3);

    // Road lanterns guiding toward the sect boundary.
    for (const z of [168, 154, 141, 127, 113]) {
      addLanternPole(part, cx(z) + 3.6, z, 4.4);
    }

    finalizeRealm(part, arch, 0);
    // Warm hearth light shaft over the shrine.
    addRay(cx(162) - 9.5, 162, 11, 3.4, '#ffcf8e', 0.2);
  }

  // ===========================================================================
  // REALM 1 — Jade Sect Grounds (z 95..5)
  // ===========================================================================
  {
    const part = emptyPart();
    const arch = new THREE.Group();
    arch.name = 'arch-r1';

    // Outer gate of the sect, grand in scale.
    addPaifangGate(part, cx(92), 92, 1.9);

    // Herb terraces climbing the slopes.
    addHerbTerrace(part, cx(87) - 16, 87, 3);
    addHerbTerrace(part, cx(84) + 15, 84, 2);
    addHerbTerrace(part, cx(30) - 14, 30, 3);

    // The great pagoda watches over the training courtyard from a
    // terraced spur beside the road.
    addPagoda(part, cx(66) - 17, 66, gy(cx(66) - 17, 66) + 5, 7, 1.35);
    addAlchemyFurnace(part, cx(64) - 11, 66);
    addAlchemyFurnace(part, cx(72) + 18, 72);

    // Roadside pavilions where strolling cultivators rest.
    addPavilion(part, cx(78) + 6, 78, 1.1, -0.3);
    addPavilion(part, cx(48) - 6.5, 48, 1.0, 0.4);

    // Training platforms where disciples drill (creatures match this band).
    addTrainingPlatform(part, cx(70) + 9, 70);
    addTrainingPlatform(part, cx(63) - 8, 63);
    addTrainingPlatform(part, cx(57) + 12, 57);
    addWeaponRack(part, cx(66) + 4.5, 66, 0.4);
    addWeaponRack(part, cx(60) - 4, 60, -0.9);
    // Straw training dummies ring the courtyard.
    addTrainingDummy(part, cx(71) + 12.5, 71, 0.4);
    addTrainingDummy(part, cx(68) + 5, 68, -0.8);
    addTrainingDummy(part, cx(64) - 12.5, 64, 1.2);
    addTrainingDummy(part, cx(61) - 5, 61, 0.2);
    addTrainingDummy(part, cx(58) + 15, 58, -0.5);
    addTrainingDummy(part, cx(56) + 7, 56, 1.7);
    // Bronze bell marks sect time beside the pagoda.
    addBellFrame(part, cx(66) - 13, 68, 0.9);

    // Yao-bane boundary array: a rune-stelae ring at the relic (z 42).
    {
      const ringZ = 42;
      const center = { x: cx(ringZ) - 11.5, z: ringZ };
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const r = 7.5 + (i % 3) * 1.6;
        addStele(part, center.x + Math.cos(a) * r, center.z + Math.sin(a) * r, a + Math.PI / 2);
      }
    }

    // Ruins of a fallen elder sect near the descent.
    addRuinGate(part, cx(24) + 12, 24, -0.3);
    addRuinGate(part, cx(12) - 10, 12, 0.8);

    // Cool jade lanterns along the mountain path.
    for (const z of [88, 74, 60, 46, 32, 18]) {
      addLanternPole(part, cx(z) - 3.6, z, 4.2, true);
    }

    finalizeRealm(part, arch, 1);
    // Jade shafts through the bamboo canopy.
    addRay(cx(20) + 6, 20, 15, 4.2, '#b9f5d8', 0.13);
    addRay(cx(36) - 9, 36, 13, 3.6, '#b9f5d8', 0.1);
  }

  // ===========================================================================
  // REALM 2 — Xuan Abyss & Underworld (z 5..-85)
  // ===========================================================================
  {
    const part = emptyPart();
    const arch = new THREE.Group();
    arch.name = 'arch-r2';

    // The Naihe Bridge spans the abyss mouth (relic xuan-hilt z -18).
    addNaiheBridge(part, cx(-14), -14, 17);
    addGhostShrine(part, cx(-27) + 6, -27);

    // The Abyss Maw waits in the deep.
    addAbyssMaw(part, cx(-46) - 4, -46);
    addAbyssMaw(part, cx(-64) + 7, -64);

    // Ancient battlefield grave (relic xuan-stand z -78 band).
    addBonePile(part, cx(-72) + 9, -72, 6);
    addBonePile(part, cx(-82) - 8, -82, 7);
    addBonePile(part, cx(-88) + 5, -88, 5);
    addWeaponRack(part, cx(-74) - 5, -74, 1.2);
    addWeaponRack(part, cx(-84) + 9, -84, -0.6);

    // Broken gates of the two warring paths.
    addRuinGate(part, cx(-52) + 11, -52, 0.9);
    addRuinGate(part, cx(-95) - 9, -95, -0.4);

    // Cold ghostfire lanterns for the dead.
    for (const z of [-6, -22, -38, -54, -70]) {
      addLanternPole(part, cx(z) + 3.2, z, 4.0, true);
    }

    finalizeRealm(part, arch, 2);
    // Ghostfire shafts rising from the underworld.
    addRay(cx(-33), -33, 17, 5.0, '#7ef2d0', 0.14);
    addRay(cx(-80) + 8, -80, 15, 4.2, '#7ef2d0', 0.11);
  }

  // ===========================================================================
  // REALM 3 — Shattered Immortal Heavens / Outer Space (z -85..-175)
  // ===========================================================================
  {
    const part = emptyPart();
    const arch = new THREE.Group();
    arch.name = 'arch-r3';

    // Heaven's gate, toppled: the golden pillars mark the fall of the immortal realm.
    addHeavenGateRuin(part, cx(-108) - 6, -108);

    // Shattered palace islands drift through the void.
    const chunks: Array<[number, number, number, number]> = [
      // [x offset, y, z, seed]
      [-26, 10, -114, 1],
      [22, 16, -120, 2],
      [-18, 12, -128, 3],
      [28, 8, -133, 4],
      [-30, 18, -143, 5],
      [24, 13, -150, 6],
      [-16, 21, -164, 7],
    ];
    for (const [dx, y, z, seed] of chunks) {
      addFloatingPalaceChunk(part, cx(z) + dx, y, z, seed, 1.6);
    }

    // The Demon God's corpse: a dead titan whose ribcage arches OVER the road.
    addDemonGodCorpse(part, -146, -168, cx(-157) + 2);

    // Armors of the fallen immortal host, still drifting on patrol.
    const armors: Array<[number, number, number, number]> = [
      [-9, 6, -114, 0.4], [12, 8, -121, 2.1], [-14, 10, -129, 1.3],
      [8, 12, -134, 4.0], [-20, 13, -142, 5.2], [16, 9, -158, 2.8],
      [-10, 15, -170, 0.9],
    ];
    for (const [dx, y, z, ry] of armors) {
      addDriftingArmor(part, cx(z) + dx, y, z, ry, Math.floor(100 + z));
    }

    finalizeRealm(part, arch, 3);
    // A dying star's pale light + the corpse's ember-red heartglow.
    addRay(cx(-124) - 18, -124, 26, 6.5, '#9fc8ff', 0.16, 4);
    addRay(cx(-157) + 2, -157, 28, 7.0, '#ff6a4a', 0.24, gy(cx(-157) + 2, -157) + 5);
  }

  // ===========================================================================
  // REALM 4 — Divine Apex (z -175..-256)
  // ===========================================================================
  {
    const part = emptyPart();
    const arch = new THREE.Group();
    arch.name = 'arch-r4';

    // Second heaven gate: the threshold of the gods.
    addHeavenGateRuin(part, cx(-184) - 5, -184);
    addHeavenGateRuin(part, cx(-206) + 6, -206);

    // Grand colonnade climbing to the altar: tall inner rows plus a
    // shorter outer colonnade so the approach reads as a processional.
    for (let z = -196; z >= -228; z -= 5) {
      addColumn(part, cx(z) - 5.4, z, 12.5 + ((z * 7) % 3));
      addColumn(part, cx(z) + 5.4, z, 12.5 + ((z * 11) % 3));
      addColumn(part, cx(z) - 10.5, z - 2.5, 8 + ((z * 13) % 3));
      addColumn(part, cx(z) + 10.5, z - 2.5, 8 + ((z * 17) % 3));
    }

    // The final stair and the Apex Altar.
    addStairSteps(part, cx(APEX_ALTAR_Z), -228, -239, 12);
    addApexAltar(part, cx(APEX_ALTAR_Z), APEX_ALTAR_Z);

    finalizeRealm(part, arch, 4);
    // The god-light pillar above the altar and the colonnade dawn glow.
    addRay(cx(APEX_ALTAR_Z), APEX_ALTAR_Z, 34, 7.5, '#ffe9b8', 0.22, gy(cx(APEX_ALTAR_Z), APEX_ALTAR_Z) + 2);
    addRay(cx(-198), -198, 24, 5.5, '#ffe9b8', 0.14);
  }

  // --- Relic markers -------------------------------------------------------------
  const relicCount = RELIC_SECRETS.length;
  const relicGeo = new THREE.OctahedronGeometry(0.42, 0);
  relicGeo.scale(1, 1.5, 1);
  const relicMat = new THREE.MeshBasicMaterial({
    vertexColors: false,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const relics = new THREE.InstancedMesh(relicGeo, relicMat, relicCount);
  relics.frustumCulled = false;
  disposables.push(relicGeo, relicMat);
  const relicDiscovered = new Array<boolean>(relicCount).fill(false);
  const relicColor = new THREE.Color();
  {
    const m = new THREE.Matrix4();
    RELIC_SECRETS.forEach((relic, i) => {
      const x = relic.x;
      const z = relic.z;
      const y = Math.max(gy(x, z), -6) + 1.35;
      m.makeTranslation(x, y, z);
      relics.setMatrixAt(i, m);
      relics.setColorAt(i, relicColor.setHex(0x8a7f6a));
    });
    relics.instanceMatrix.needsUpdate = true;
    if (relics.instanceColor) relics.instanceColor.needsUpdate = true;
  }
  group.add(relics);

  // --- Realm-visibility helper ------------------------------------------------------
  function setRealmVisibility(groups: THREE.Group[], playerZ: number): void {
    const current = REALMS.findIndex((r) => playerZ >= r.zEnd && playerZ <= r.zStart);
    for (let i = 0; i < groups.length; i++) {
      groups[i].visible = current < 0 || Math.abs(i - current) <= 1;
    }
  }

  // --- Update loop --------------------------------------------------------------------
  const relicM = new THREE.Matrix4();
  const relicQ = new THREE.Quaternion();
  const relicE = new THREE.Euler();
  const relicV = new THREE.Vector3();
  const relicS = new THREE.Vector3(1, 1, 1);

  function update(
    dt: number,
    elapsed: number,
    playerZ: number,
    discoveredRelicIds: string[],
    brightness: number
  ): void {
    scatter.update(elapsed);
    creatures.update(dt, elapsed, playerZ);
    setRealmVisibility(scatter.groups, playerZ);
    setRealmVisibility(archGroups, playerZ);
    setRealmVisibility(terrain.distant, playerZ);

    // God rays breathe.
    for (const ray of godRays) {
      const mat = ray.material as THREE.ShaderMaterial;
      mat.uniforms.uTime.value = elapsed;
    }

    // Relic cores: spin, bob, and ignite when discovered.
    for (let i = 0; i < RELIC_SECRETS.length; i++) {
      const relic = RELIC_SECRETS[i];
      const discovered = discoveredRelicIds.includes(relic.id);
      if (discovered !== relicDiscovered[i]) {
        relicDiscovered[i] = discovered;
        relics.setColorAt(i, relicColor.setHex(discovered ? 0xffe9a0 : 0x8a7f6a));
        if (relics.instanceColor) relics.instanceColor.needsUpdate = true;
      }
      const spin = elapsed * (relicDiscovered[i] ? 1.8 : 0.45) + i * 1.7;
      const bob = Math.sin(elapsed * 1.1 + i) * 0.22;
      const y = Math.max(gy(relic.x, relic.z), -6) + 1.35 + bob;
      relicE.set(0, spin, 0.18 * Math.sin(spin * 0.7));
      relicQ.setFromEuler(relicE);
      relicV.set(relic.x, y, relic.z);
      relicS.setScalar(relicDiscovered[i] ? 1.15 : 0.8);
      relicM.compose(relicV, relicQ, relicS);
      relics.setMatrixAt(i, relicM);
    }
    relics.instanceMatrix.needsUpdate = true;
    relicMat.opacity = 0.75 + 0.2 * Math.sin(elapsed * 2.1);

    // HDR glow budget for architecture.
    const glowScale = 1.55 * brightness;
    archGlowMat.color.setRGB(glowScale, glowScale, glowScale);
  }

  function finalizeRealm(part: KitPart, arch: THREE.Group, realmIdx: number): void {
    const solidGeo = mergeColored(part.solid);
    if (solidGeo) {
      const mesh = new THREE.Mesh(solidGeo, archSolidMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = `arch-solid-r${realmIdx}`;
      arch.add(mesh);
      disposables.push(solidGeo);
    }
    const glowGeo = mergeColored(part.glow);
    if (glowGeo) {
      const glowMesh = new THREE.Mesh(glowGeo, archGlowMat);
      glowMesh.name = `arch-glow-r${realmIdx}`;
      arch.add(glowMesh);
      disposables.push(glowGeo);
    }
    archGroups.push(arch);
    group.add(arch);
  }

  function dispose(): void {
    creatures.dispose();
    for (const g of scatter.groups) {
      g.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
        }
      });
    }
    for (const d of disposables) d.dispose();
    for (const ray of godRays) {
      (ray.material as THREE.Material).dispose();
      ray.geometry.dispose();
    }
    relicGeo.dispose();
    relicMat.dispose();
    group.clear();
  }

  return { group, update, dispose };
}
