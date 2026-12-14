import * as THREE from 'three';
import {
  OrganicMeshBuilder,
  applyRimLitOrganicShader,
  applyStratifiedRockShader,
} from './organicGeo';
import { APEX_ALTAR_Z, groundHeightAt, pathCenterXAtZ } from './worldData';
import type { ProceduralTextureSet } from './textures';

/**
 * Realm landmarks — architecture at three scales for the realms that still
 * read as an empty diorama:
 *
 *   Xuan      the Gate of Yellow Springs, a sword graveyard, a broken sect
 *             wall, the underworld lookout, and abyssal chains.
 *   Divine    terraced ascent, celestial arch, a floating palace, the
 *             Sovereign colossus and drifting marble platforms.
 *   Immortal  shards of the shattered astral dome, lit by one cold god-light
 *             so the demon-god corpses read as bodies in the void.
 *
 * All of it is off the walkable corridor, so nothing blocks the pilgrimage.
 */

export interface RealmLandmarksRig {
  group: THREE.Group;
  update: (elapsed: number, brightness: number) => void;
  dispose: () => void;
}

export function buildRealmLandmarks(textures: ProceduralTextureSet): RealmLandmarksRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const animated: { mesh: THREE.Object3D; kind: 'bob' | 'spin' | 'sway'; baseY: number; speed: number; phase: number }[] = [];

  // --- materials -----------------------------------------------------------
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xbdb6aa,
    map: textures.stoneMap,
    bumpMap: textures.stoneBump,
    bumpScale: 0.2,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  const paleStoneMat = new THREE.MeshStandardMaterial({
    color: 0xe7e0d2,
    map: textures.stoneMap,
    roughness: 0.82,
    metalness: 0.02,
    envMapIntensity: 0.22,
  });
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x2b2438,
    roughness: 0.56,
    metalness: 0.18,
    envMapIntensity: 0.3,
    emissive: new THREE.Color(0x140c22),
    emissiveIntensity: 0.5,
  });
  applyStratifiedRockShader(obsidianMat, 0.7, 0x2b1230, 0.12);
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe4,
    map: textures.stoneMap,
    roughness: 0.66,
    metalness: 0.03,
    envMapIntensity: 0.32,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd8b268,
    roughness: 0.38,
    metalness: 0.75,
    envMapIntensity: 0.55,
  });
  const jadeMat = new THREE.MeshStandardMaterial({
    color: 0x39b99c,
    map: textures.jadeRuneMap,
    roughness: 0.44,
    metalness: 0.06,
    envMapIntensity: 0.4,
    emissive: new THREE.Color(0x0f5b48),
    emissiveIntensity: 0.45,
  });
  applyRimLitOrganicShader(jadeMat, 0x8ffbec, 0.3);
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xd9d0c2,
    roughness: 0.72,
    metalness: 0.04,
    envMapIntensity: 0.2,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color: 0x8a2a28,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.12,
  });
  const chainMat = new THREE.MeshStandardMaterial({
    color: 0x2b2a34,
    roughness: 0.6,
    metalness: 0.55,
    envMapIntensity: 0.28,
  });
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffcb78 });
  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0xff6a78,
    transparent: true,
    opacity: 0.85,
  });
  const soulMat = new THREE.MeshBasicMaterial({
    color: 0x8cf7e4,
    transparent: true,
    opacity: 0.8,
  });
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0x9fb6e8,
    roughness: 0.3,
    metalness: 0.25,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    emissive: new THREE.Color(0x5f7fd6),
    emissiveIntensity: 0.55,
    envMapIntensity: 0.5,
  });

  disposables.push(
    stoneMat, paleStoneMat, obsidianMat, marbleMat, goldMat, jadeMat,
    boneMat, clothMat, chainMat, lanternMat, ghostMat, soulMat, shardMat
  );

  // --- shared primitives ---------------------------------------------------
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  const sphereGeo = new THREE.SphereGeometry(0.5, 14, 10);
  const torusGeo = new THREE.TorusGeometry(0.5, 0.07, 8, 22);
  const ringGeo = new THREE.TorusGeometry(1, 0.04, 6, 40);
  const octGeo = new THREE.OctahedronGeometry(0.5, 0);
  disposables.push(boxGeo, cylGeo, sphereGeo, torusGeo, ringGeo, octGeo);

  function sweptRoof(w: number, d: number, h: number): THREE.BufferGeometry {
    const segU = 10;
    const segV = 6;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let iv = 0; iv <= segV; iv++) {
      const fv = iv / segV - 0.5;
      for (let iu = 0; iu <= segU; iu++) {
        const fu = iu / segU - 0.5;
        const arch = (1 - Math.pow(Math.abs(fu) * 2, 1.3)) * h;
        const wing = Math.pow(Math.abs(fu) * 2, 2.4) * h * 0.32 * (1 + Math.abs(fv));
        const z = fv * d * (1 + Math.pow(Math.abs(fu) * 2, 2) * 0.12);
        pos.push(fu * w, arch + wing, z);
      }
    }
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * (segU + 1) + iu;
        idx.push(a, a + segU + 1, a + 1, a + 1, a + segU + 1, a + segU + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  const roofGeoSmall = sweptRoof(1, 1, 1);
  disposables.push(roofGeoSmall);

  function addColumn(
    parent: THREE.Object3D,
    x: number, y: number, z: number,
    height: number, radius: number,
    mat: THREE.Material,
    withCrown = true
  ): void {
    const base = new THREE.Mesh(boxGeo, mat);
    base.scale.set(radius * 2.6, height * 0.07, radius * 2.6);
    base.position.set(x, y + height * 0.035, z);
    parent.add(base);

    const shaft = new THREE.Mesh(cylGeo, mat);
    shaft.scale.set(radius * 2, height, radius * 2);
    shaft.position.set(x, y + height * 0.5, z);
    parent.add(shaft);

    if (withCrown) {
      const crown = new THREE.Mesh(boxGeo, mat);
      crown.scale.set(radius * 3.1, height * 0.05, radius * 3.1);
      crown.position.set(x, y + height * 0.97, z);
      parent.add(crown);
    }
  }

  function addBanner(parent: THREE.Object3D, x: number, y: number, z: number, h: number, mat: THREE.Material): void {
    const pole = new THREE.Mesh(cylGeo, chainMat);
    pole.scale.set(0.14, h, 0.14);
    pole.position.set(x, y + h * 0.5, z);
    parent.add(pole);
    const cloth = new THREE.Mesh(boxGeo, mat);
    cloth.scale.set(1.9, h * 0.42, 0.06);
    cloth.position.set(x + 0.95, y + h * 0.72, z);
    parent.add(cloth);
  }

  // =========================================================================
  // XUAN: GATE OF YELLOW SPRINGS
  // =========================================================================
  {
    const z = -96;
    const cx = pathCenterXAtZ(z);
    const y = groundHeightAt(cx, z);
    const gate = new THREE.Group();
    gate.position.set(cx, y - 0.4, z);

    for (const sx of [-7.4, 7.4]) {
      addColumn(gate, sx, 0, 0, 26, 1.55, obsidianMat);
      const rune = new THREE.Mesh(cylGeo, jadeMat);
      rune.scale.set(2.4, 1.1, 2.4);
      rune.position.set(sx, 13, 0);
      gate.add(rune);
    }

    // Angled lintel with a hanging bronze bell
    const lintel = new THREE.Mesh(boxGeo, obsidianMat);
    lintel.scale.set(21, 1.9, 2.6);
    lintel.position.y = 27.2;
    gate.add(lintel);
    const lintelRoof = new THREE.Mesh(roofGeoSmall, obsidianMat);
    lintelRoof.scale.set(23, 3.2, 4.4);
    lintelRoof.position.y = 28.4;
    gate.add(lintelRoof);

    const bell = new THREE.Mesh(cylGeo, goldMat);
    bell.scale.set(1.7, 2.6, 1.7);
    bell.position.y = 24.4;
    gate.add(bell);
    const bellRing = new THREE.Mesh(torusGeo, goldMat);
    bellRing.scale.setScalar(2.2);
    bellRing.rotation.x = Math.PI / 2;
    bellRing.position.y = 25.8;
    gate.add(bellRing);
    animated.push({ mesh: bell, kind: 'sway', baseY: 24.4, speed: 0.7, phase: 0.3 });

    // Hanging chains and paper lanterns
    for (let i = 0; i < 8; i++) {
      const sx = -6 + i * 1.7;
      const len = 5 + (i % 3) * 2.4;
      const chain = new THREE.Mesh(cylGeo, chainMat);
      chain.scale.set(0.09, len, 0.09);
      chain.position.set(sx, 25.4 - len * 0.5, 0.3);
      gate.add(chain);
      const lantern = new THREE.Mesh(octGeo, i % 4 === 0 ? ghostMat : lanternMat);
      lantern.scale.setScalar(0.85);
      lantern.position.set(sx, 25.2 - len, 0.3);
      gate.add(lantern);
      animated.push({ mesh: lantern, kind: 'bob', baseY: 25.2 - len, speed: 1.1 + i * 0.1, phase: i });
    }

    for (const sx of [-9.2, 9.2]) {
      addBanner(gate, sx, 0, 1.2, 15, clothMat);
    }
    group.add(gate);
  }

  // =========================================================================
  // XUAN: SWORD GRAVEYARD + BROKEN SECT WALL + OBSIDIAN SPIRES
  // =========================================================================
  {
    const bladeBuilder = new OrganicMeshBuilder();
    bladeBuilder.addCurvedRibOrBlade(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 3.4, 0), new THREE.Vector3(0, 7.4, 0)],
      (t) => 0.34 - t * 0.12,
      () => 0.1,
      new THREE.Vector3(0, 0, 1),
      (t, out) => out.setHex(0x4a4550).lerp(new THREE.Color(0x8d8792), t)
    );
    bladeBuilder.addTube(
      [new THREE.Vector3(0, 7.3, 0), new THREE.Vector3(0, 8.4, 0)],
      () => 0.16,
      (_t, _a, out) => out.setHex(0x2c2620),
      6
    );
    const bladeGeo = bladeBuilder.build();
    const swordCount = 42;
    const swordInst = new THREE.InstancedMesh(bladeGeo, stoneMat, swordCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < swordCount; i++) {
      const sz = -18 - (i / swordCount) * 236;
      const side = i % 2 === 0 ? -1 : 1;
      const dist = 9.5 + ((i * 47) % 300) / 10;
      const sx = pathCenterXAtZ(sz) + side * dist;
      const sy = groundHeightAt(sx, sz);
      dummy.position.set(sx, sy - 0.7, sz);
      dummy.rotation.set(
        ((i % 5) - 2) * 0.09,
        (i * 1.7) % (Math.PI * 2),
        side * (0.05 + ((i * 13) % 30) / 100)
      );
      const s = 0.75 + ((i * 31) % 110) / 100;
      dummy.scale.set(s, s * (0.8 + (i % 3) * 0.3), s);
      dummy.updateMatrix();
      swordInst.setMatrixAt(i, dummy.matrix);
    }
    swordInst.instanceMatrix.needsUpdate = true;
    swordInst.computeBoundingSphere();
    group.add(swordInst);
    disposables.push(bladeGeo);

    // Broken sect wall: crenellated segments with gaps
    for (let i = 0; i < 22; i++) {
      const wz = -10 - i * 12.4;
      for (const side of [-1, 1]) {
        if ((i + (side > 0 ? 1 : 0)) % 5 === 4) continue;
        const wx = pathCenterXAtZ(wz) + side * (27 + (i % 3) * 2.4);
        const wy = groundHeightAt(wx, wz);
        const wall = new THREE.Group();
        wall.position.set(wx, wy - 0.3, wz);
        wall.rotation.y = side * 0.02;
        const h = 6.5 + ((i * 17) % 50) / 10;
        const body = new THREE.Mesh(boxGeo, stoneMat);
        body.scale.set(3.4, h, 11.4);
        body.position.y = h * 0.5;
        wall.add(body);
        for (let c = 0; c < 3; c++) {
          const merlon = new THREE.Mesh(boxGeo, stoneMat);
          merlon.scale.set(3.4, 1.4, 2.1);
          merlon.position.set(0, h + 0.6, -3.6 + c * 3.6);
          wall.add(merlon);
        }
        group.add(wall);
      }
    }

    // Mid-ground obsidian spires between the walls and the far ridges
    for (let i = 0; i < 18; i++) {
      const sz = -20 - (i / 18) * 248;
      const side = i % 2 === 0 ? -1 : 1;
      const sx = pathCenterXAtZ(sz) + side * (52 + ((i * 37) % 42));
      const sy = groundHeightAt(sx, sz) - 8;
      const spire = new THREE.Mesh(cylGeo, obsidianMat);
      const h = 26 + ((i * 29) % 46);
      spire.scale.set(6 + (i % 4) * 2.2, h, 6 + (i % 3) * 2.4);
      spire.position.set(sx, sy + h * 0.5, sz);
      spire.rotation.z = side * 0.04;
      group.add(spire);
    }
  }

  // =========================================================================
  // XUAN: UNDERWORLD LOOKOUT STAIR + ABYSSAL CHAINS
  // =========================================================================
  {
    // Descending stair to the Yellow Springs bank on the east rim
    const stairZ = -150;
    const stairBase = pathCenterXAtZ(stairZ) + 13.5;
    const topY = groundHeightAt(stairBase, stairZ);
    for (let s = 0; s < 11; s++) {
      const step = new THREE.Mesh(boxGeo, stoneMat);
      step.scale.set(4.4, 0.6, 2.6);
      step.position.set(stairBase + s * 1.9, topY - 1.6 - s * 1.5, stairZ);
      step.rotation.y = 0.06;
      group.add(step);
    }
    for (let l = 0; l < 6; l++) {
      const lx = stairBase + 1.2 + l * 3.6;
      const ly = topY - 1.2 - l * 3.0;
      const post = new THREE.Mesh(cylGeo, stoneMat);
      post.scale.set(0.38, 3.4, 0.38);
      post.position.set(lx, ly + 1.7, stairZ + 1.9);
      group.add(post);
      const lamp = new THREE.Mesh(octGeo, ghostMat);
      lamp.scale.setScalar(0.7);
      lamp.position.set(lx, ly + 3.7, stairZ + 1.9);
      group.add(lamp);
      animated.push({ mesh: lamp, kind: 'bob', baseY: ly + 3.7, speed: 1.2 + l * 0.12, phase: l });
    }

    // Ghost lanterns over the Yellow Springs
    for (let i = 0; i < 14; i++) {
      const lz = -30 - i * 16;
      const lx = pathCenterXAtZ(lz) + 17 + ((i * 23) % 22);
      const ly = groundHeightAt(pathCenterXAtZ(lz), lz) - 22 + ((i * 13) % 10);
      const lamp = new THREE.Mesh(octGeo, i % 3 === 0 ? soulMat : ghostMat);
      lamp.scale.setScalar(0.85 + (i % 3) * 0.3);
      lamp.position.set(lx, ly, lz);
      group.add(lamp);
      animated.push({ mesh: lamp, kind: 'bob', baseY: ly, speed: 0.6 + (i % 5) * 0.14, phase: i * 1.3 });
    }

    // Chains descending into the western abyss
    for (let c = 0; c < 9; c++) {
      const cz = -34 - c * 24;
      const cx2 = pathCenterXAtZ(cz) - 21.5 - (c % 2) * 2.6;
      const topY2 = groundHeightAt(pathCenterXAtZ(cz), cz) + 24;
      const len = 40 + (c % 3) * 12;
      const chain = new THREE.Mesh(cylGeo, chainMat);
      chain.scale.set(0.32, len, 0.32);
      chain.position.set(cx2, topY2 - len * 0.5, cz);
      chain.rotation.z = (c % 2 === 0 ? 1 : -1) * 0.05;
      group.add(chain);
      const hook = new THREE.Mesh(torusGeo, chainMat);
      hook.scale.set(2.2, 2.2, 2.2);
      hook.rotation.x = Math.PI / 2;
      hook.position.set(cx2, topY2 - len, cz);
      group.add(hook);
      animated.push({ mesh: chain, kind: 'sway', baseY: topY2 - len * 0.5, speed: 0.35, phase: c });
    }

    // Demon gate over the abyss mouth
    const gateZ = -216;
    const gateX = pathCenterXAtZ(gateZ) - 26;
    const gateY = groundHeightAt(pathCenterXAtZ(gateZ), gateZ) - 16;
    const demonGate = new THREE.Group();
    demonGate.position.set(gateX, gateY, gateZ);
    for (const sx of [-5, 5]) {
      const horn = new THREE.Mesh(cylGeo, obsidianMat);
      horn.scale.set(1.5, 22, 1.5);
      horn.position.set(sx, 11, 0);
      horn.rotation.z = sx > 0 ? -0.12 : 0.12;
      demonGate.add(horn);
    }
    const arch = new THREE.Mesh(torusGeo, obsidianMat);
    arch.scale.set(6.4, 6.4, 6.4);
    arch.rotation.y = Math.PI / 2;
    arch.position.y = 21.5;
    demonGate.add(arch);
    const archGlow = new THREE.Mesh(ringGeo, ghostMat);
    archGlow.scale.setScalar(5.2);
    archGlow.rotation.y = Math.PI / 2;
    archGlow.position.y = 21.5;
    demonGate.add(archGlow);
    animated.push({ mesh: archGlow, kind: 'spin', baseY: 21.5, speed: 0.25, phase: 0 });
    group.add(demonGate);
  }

  // =========================================================================
  // DIVINE: TERRACED ASCENT
  // =========================================================================
  {
    for (let t = 0; t < 9; t++) {
      const tz = -602 - t * 10;
      const cx = pathCenterXAtZ(tz);
      for (const side of [-1, 1]) {
        const tx = cx + side * (12.5 + t * 0.6);
        const ty = groundHeightAt(tx, tz) - 0.4;
        const terrace = new THREE.Group();
        terrace.position.set(tx, ty, tz);
        const slab = new THREE.Mesh(boxGeo, marbleMat);
        slab.scale.set(9, 1.6, 9.6);
        slab.position.y = 0.8;
        terrace.add(slab);
        const rail = new THREE.Mesh(boxGeo, goldMat);
        rail.scale.set(9.4, 0.35, 0.6);
        rail.position.set(0, 1.9, side > 0 ? -4.5 : 4.5);
        terrace.add(rail);
        // Guardian lion silhouette
        const lionBody = new THREE.Mesh(boxGeo, marbleMat);
        lionBody.scale.set(1.5, 1.5, 3.2);
        lionBody.position.set(0, 2.3, 1.6);
        terrace.add(lionBody);
        const lionHead = new THREE.Mesh(sphereGeo, marbleMat);
        lionHead.scale.setScalar(1.9);
        lionHead.position.set(0, 3.6, 0.1);
        terrace.add(lionHead);
        group.add(terrace);
      }
    }
  }

  // =========================================================================
  // DIVINE: CELESTIAL ARCH + FLOATING PALACE + SOVEREIGN COLOSSUS
  // =========================================================================
  {
    const archZ = -800;
    const archCx = pathCenterXAtZ(archZ);
    const archY = groundHeightAt(archCx, archZ);
    const arch = new THREE.Group();
    arch.position.set(archCx, archY - 0.3, archZ);

    for (const sx of [-17, -8.2, 8.2, 17]) {
      addColumn(arch, sx, 0, 0, 30, 1.15, marbleMat);
      const lamp = new THREE.Mesh(octGeo, lanternMat);
      lamp.scale.setScalar(0.9);
      lamp.position.set(sx, 31.4, 0);
      arch.add(lamp);
    }
    const beam = new THREE.Mesh(boxGeo, goldMat);
    beam.scale.set(40, 1.8, 3.4);
    beam.position.y = 31.2;
    arch.add(beam);
    const beamRoof = new THREE.Mesh(roofGeoSmall, marbleMat);
    beamRoof.scale.set(42, 4.2, 6.4);
    beamRoof.position.y = 32.4;
    arch.add(beamRoof);

    for (let r = 0; r < 3; r++) {
      const ring = new THREE.Mesh(ringGeo, r === 1 ? jadeMat : goldMat);
      ring.scale.setScalar(5.4 + r * 2.1);
      ring.position.y = 20 + r * 4.2;
      ring.rotation.x = Math.PI / 2 + r * 0.28;
      arch.add(ring);
      animated.push({ mesh: ring, kind: 'spin', baseY: ring.position.y, speed: 0.18 + r * 0.08, phase: r });
    }
    group.add(arch);

    // Floating palace
    const palZ = -700;
    const palX = pathCenterXAtZ(palZ) + 40;
    const palY = groundHeightAt(pathCenterXAtZ(palZ), palZ) + 44;
    const palace = new THREE.Group();
    palace.position.set(palX, palY, palZ);
    const plinthBuilder = new OrganicMeshBuilder();
    plinthBuilder.addSculptedBoulder(new THREE.Vector3(0, -1.2, 0), 13, 2.6, 10, 0.12, 0x6f6a78, 0xd7d2e2, 2, 5.5);
    plinthBuilder.addSculptedBoulder(new THREE.Vector3(0, -9, 1.4), 7.4, 7.2, 6.2, 0.24, 0x2b2b3d, 0x555a75, 2, 9.1);
    const plinthGeo = plinthBuilder.build();
    disposables.push(plinthGeo);
    palace.add(new THREE.Mesh(plinthGeo, stoneMat));

    for (const sx of [-6, 6]) {
      for (const sz of [-4.6, 4.6]) {
        addColumn(palace, sx, 0.4, sz, 10, 0.75, marbleMat);
      }
    }
    const hall = new THREE.Mesh(boxGeo, jadeMat);
    hall.scale.set(11, 7, 8);
    hall.position.y = 4.2;
    palace.add(hall);
    for (let t = 0; t < 3; t++) {
      const roof = new THREE.Mesh(roofGeoSmall, goldMat);
      roof.scale.set(20 - t * 4.4, 5 - t * 0.9, 15 - t * 3.2);
      roof.position.y = 9 + t * 3.4;
      palace.add(roof);
    }
    const spire = new THREE.Mesh(cylGeo, goldMat);
    spire.scale.set(0.7, 6, 0.7);
    spire.position.y = 20;
    palace.add(spire);
    animated.push({ mesh: palace, kind: 'bob', baseY: palY, speed: 0.28, phase: 0.8 });
    palace.userData.float = true;
    group.add(palace);

    // Sovereign colossus
    const stZ = -756;
    const stX = pathCenterXAtZ(stZ) - 34;
    const stY = groundHeightAt(pathCenterXAtZ(stZ), stZ) - 2;
    const statue = new THREE.Group();
    statue.position.set(stX, stY, stZ);
    statue.rotation.y = 0.55;
    const robePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(7.6, 0.6),
      new THREE.Vector2(5.6, 10.5),
      new THREE.Vector2(3.1, 21.5),
      new THREE.Vector2(4.1, 24.6),
      new THREE.Vector2(2.1, 27.2),
      new THREE.Vector2(0.0, 27.6),
    ];
    const robeGeo = new THREE.LatheGeometry(robePts, 22);
    disposables.push(robeGeo);
    statue.add(new THREE.Mesh(robeGeo, marbleMat));

    const head = new THREE.Mesh(sphereGeo, marbleMat);
    head.scale.setScalar(5.4);
    head.position.y = 29.4;
    statue.add(head);

    const crown = new THREE.Mesh(cylGeo, goldMat);
    crown.scale.set(4.6, 3.2, 4.6);
    crown.position.y = 32.4;
    statue.add(crown);

    const halo = new THREE.Mesh(ringGeo, goldMat);
    halo.scale.setScalar(9);
    halo.position.set(0, 30, -1.6);
    statue.add(halo);
    animated.push({ mesh: halo, kind: 'spin', baseY: 30, speed: 0.2, phase: 1.4 });

    // Arm holding a downward sword
    const arm = new THREE.Mesh(cylGeo, marbleMat);
    arm.scale.set(1.5, 13, 1.5);
    arm.position.set(3.4, 17.4, 1.4);
    arm.rotation.z = -0.22;
    statue.add(arm);
    const sword = new THREE.Mesh(boxGeo, marbleMat);
    sword.scale.set(1.3, 18, 0.55);
    sword.position.set(4.6, 6.2, 1.8);
    statue.add(sword);
    group.add(statue);

    // Drifting marble platforms between the palace and the arch
    for (let p = 0; p < 7; p++) {
      const pz = -640 - p * 30;
      const side = p % 2 === 0 ? -1 : 1;
      const px = pathCenterXAtZ(pz) + side * (26 + (p % 3) * 9);
      const py = groundHeightAt(pathCenterXAtZ(pz), pz) + 16 + (p % 4) * 9;
      const plat = new THREE.Group();
      plat.position.set(px, py, pz);
      const disc = new THREE.Mesh(cylGeo, paleStoneMat);
      disc.scale.set(6.5, 0.8, 6.5);
      plat.add(disc);
      const post = new THREE.Mesh(cylGeo, goldMat);
      post.scale.set(0.42, 4.4, 0.42);
      post.position.y = 2.6;
      plat.add(post);
      const lamp = new THREE.Mesh(octGeo, lanternMat);
      lamp.scale.setScalar(1.1);
      lamp.position.y = 5.2;
      plat.add(lamp);
      animated.push({ mesh: plat, kind: 'bob', baseY: py, speed: 0.4 + (p % 3) * 0.1, phase: p * 1.7 });
      group.add(plat);
    }
  }

  // =========================================================================
  // IMMORTAL: SHARDS OF THE SHATTERED ASTRAL DOME
  // =========================================================================
  {
    const shardBuilder = new THREE.BufferGeometry();
    shardBuilder.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0,
      14, 22, 6,
      26, 2, -4,
      6, -4, 8,
    ], 3));
    shardBuilder.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 1]);
    shardBuilder.computeVertexNormals();
    disposables.push(shardBuilder);

    for (let s = 0; s < 12; s++) {
      const sz = -300 - s * 21;
      const side = s % 2 === 0 ? -1 : 1;
      const sx = pathCenterXAtZ(sz) + side * (46 + ((s * 29) % 60));
      const sy = groundHeightAt(pathCenterXAtZ(sz), sz) + 26 + ((s * 37) % 70);
      const shard = new THREE.Mesh(shardBuilder, shardMat);
      shard.position.set(sx, sy, sz);
      shard.rotation.set(s * 0.4, s * 0.9, (s % 3) * 0.3);
      shard.scale.setScalar(1.4 + (s % 3) * 0.8);
      group.add(shard);
      animated.push({ mesh: shard, kind: 'spin', baseY: sy, speed: 0.06 + (s % 4) * 0.03, phase: s });
    }

    // One cold god-light so the drifting demon bodies are lit from one side
    const godLight = new THREE.PointLight(0xbcd4ff, 900, 260, 1.6);
    godLight.position.set(pathCenterXAtZ(-420) + 10, groundHeightAt(pathCenterXAtZ(-420), -420) + 46, -420);
    group.add(godLight);
  }

  // =========================================================================
  // APEX: ceremonial approach banners
  // =========================================================================
  {
    for (let b = 0; b < 6; b++) {
      const bz = APEX_ALTAR_Z + 40 + b * 16;
      const cx = pathCenterXAtZ(bz);
      for (const side of [-1, 1]) {
        const bx = cx + side * 11;
        const by = groundHeightAt(bx, bz);
        const bannerGroup = new THREE.Group();
        bannerGroup.position.set(bx, by, bz);
        addBanner(bannerGroup, 0, 0, 0, 12, clothMat);
        const lamp = new THREE.Mesh(octGeo, lanternMat);
        lamp.scale.setScalar(0.8);
        lamp.position.set(0, 12.4, 0);
        bannerGroup.add(lamp);
        group.add(bannerGroup);
      }
    }
  }

  // --- animation -----------------------------------------------------------
  function update(elapsed: number, brightness: number): void {
    for (let i = 0; i < animated.length; i++) {
      const a = animated[i];
      if (a.kind === 'bob') {
        a.mesh.position.y = a.baseY + Math.sin(elapsed * a.speed + a.phase) * 0.55;
      } else if (a.kind === 'spin') {
        a.mesh.rotation.y = elapsed * a.speed + a.phase;
      } else {
        a.mesh.rotation.z = Math.sin(elapsed * a.speed + a.phase) * 0.035;
      }
    }
    lanternMat.color.setRGB(1.0 * brightness, 0.8 * brightness, 0.47 * brightness);
    ghostMat.opacity = Math.min(1, 0.5 + brightness * 0.45);
    shardMat.emissiveIntensity = 0.4 + brightness * 0.3;
  }

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
    },
  };
}
