import * as THREE from 'three';
import { OrganicMeshBuilder } from './organicGeo';
import {
  SECRET_EASTER_EGGS,
  WORLD_PUZZLES,
  getPuzzleNodeWorldY,
} from './puzzlesAndSecrets';
import {
  WALKABLE_PLATFORMS,
  getPlatformWorldY,
  type WalkablePlatform,
} from './verticalityData';
import { groundHeightAt } from './worldData';
import { buildGnarledTreeGeos, buildPalaceLanternGroup } from './xianxiaModels';

export interface VerticalityVisualRig {
  group: THREE.Group;
  update: (
    elapsed: number,
    brightnessScale: number,
    nightFactor: number,
    activatedNodeIds: ReadonlyArray<string>,
    solvedPuzzleIds: ReadonlyArray<string>,
    discoveredEggIds: ReadonlyArray<string>
  ) => void;
  dispose: () => void;
}

/**
 * Builds a stratified, craggy floating karst peak underside (inspired by Huangshan & RMJI donghua cliffs)
 * instead of a plain cylinder or inverted cone.
 */
function buildKarstPeakGeo(halfW: number, halfD: number, seed: number): THREE.BufferGeometry {
  const b = new OrganicMeshBuilder();
  const baseR = Math.max(halfW, halfD) * 0.96;
  const depth = Math.max(12, baseR * 1.9);

  // Layered stepped rock strata tapering organically downward to sharp craggy fangs
  const spine: THREE.Vector3[] = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7;
    const swayX = Math.sin(t * 4.5 + seed) * baseR * 0.14 * t;
    const swayZ = Math.cos(t * 3.8 + seed * 1.3) * baseR * 0.12 * t;
    spine.push(new THREE.Vector3(swayX, -t * depth, swayZ));
  }

  b.addTube(
    spine,
    (t) => {
      // Flat broad ledge at top, bulging limestone ribs in middle, razor tail below
      const ledge = Math.pow(1 - t, 0.72);
      const rib = 1.0 + Math.sin(t * Math.PI * 5.0 + seed) * 0.13 * (1 - t);
      return baseR * ledge * rib;
    },
    (t, _a, out) => {
      // Lush mossy rim at top fading into cool slate limestone & deep chasm shadow
      if (t < 0.18) {
        out.setHex(0x466b52).lerp(new THREE.Color(0x5d7a64), t / 0.18);
      } else {
        out.setHex(0x595e66).lerp(new THREE.Color(0x28303b), (t - 0.18) / 0.82);
      }
    },
    14
  );

  // Flanking crag spurs for rich silhouette asymmetry
  for (let s = 0; s < 3; s++) {
    const ang = (s / 3) * Math.PI * 2 + seed * 0.7;
    const ox = Math.cos(ang) * baseR * 0.62;
    const oz = Math.sin(ang) * baseR * 0.54;
    b.addSculptedBoulder(
      new THREE.Vector3(ox, -depth * (0.24 + s * 0.1), oz),
      baseR * 0.36,
      depth * 0.32,
      baseR * 0.34,
      0.24,
      0x343b46,
      0x687077,
      1,
      seed + s * 3.7
    );
  }

  return b.build();
}

export function buildVerticalityWorld(): VerticalityVisualRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xa69882,
    roughness: 0.88,
    metalness: 0.04,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x574e44,
    roughness: 0.92,
    metalness: 0.05,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6b452c,
    roughness: 0.82,
    metalness: 0.04,
  });
  const vermilionMat = new THREE.MeshStandardMaterial({
    color: 0x8f2922,
    roughness: 0.48,
    metalness: 0.12,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a24c,
    roughness: 0.36,
    metalness: 0.68,
  });
  const jadeMat = new THREE.MeshStandardMaterial({
    color: 0x6ee7d4,
    emissive: new THREE.Color(0x1f8a7a),
    emissiveIntensity: 0.35,
    roughness: 0.28,
    metalness: 0.18,
  });
  const lotusMat = new THREE.MeshStandardMaterial({
    color: 0xf7efe0,
    emissive: new THREE.Color(0xffdca0),
    emissiveIntensity: 0.28,
    roughness: 0.35,
    metalness: 0.1,
  });
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x26293a,
    emissive: new THREE.Color(0x3a2a5c),
    emissiveIntensity: 0.22,
    roughness: 0.45,
    metalness: 0.35,
  });
  const karstMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe6b0,
    emissive: new THREE.Color(0xff9f38),
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.0,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0x4f3822,
    roughness: 0.92,
    metalness: 0.0,
  });
  const waterfallMat = new THREE.MeshBasicMaterial({
    color: 0xd9f6ff,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const pineTrunkMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
  });
  const pineCanopyMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.0,
  });
  const pineGeos = buildGnarledTreeGeos(0x2d4f3f, 0x4a7a5c, 4.2);

  disposables.push(
    stoneMat,
    darkStoneMat,
    woodMat,
    vermilionMat,
    brassMat,
    jadeMat,
    lotusMat,
    obsidianMat,
    karstMat,
    lanternGlowMat,
    ropeMat,
    waterfallMat,
    pineTrunkMat,
    pineCanopyMat,
    pineGeos.trunkGeo,
    pineGeos.canopyGeo
  );

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
  disposables.push(boxGeo, cylGeo);

  const puzzleLockedPlatforms = new Map<string, THREE.Object3D[]>();
  const waterfallMeshes: THREE.Mesh[] = [];
  const lanternLights: Array<{ pos: THREE.Vector3; glow: THREE.Mesh }> = [];
  const swayingLanterns: THREE.Object3D[] = [];

  function registerLocked(p: WalkablePlatform, obj: THREE.Object3D) {
    if (!p.requiresPuzzleId) return;
    let list = puzzleLockedPlatforms.get(p.requiresPuzzleId);
    if (!list) {
      list = [];
      puzzleLockedPlatforms.set(p.requiresPuzzleId, list);
    }
    list.push(obj);
    obj.visible = false;
  }

  for (let i = 0; i < WALKABLE_PLATFORMS.length; i++) {
    const p = WALKABLE_PLATFORMS[i];
    const deckY = getPlatformWorldY(p);
    const groundY = groundHeightAt(p.x, p.z);
    const pg = new THREE.Group();
    pg.position.set(p.x, deckY, p.z);
    if (p.yaw) pg.rotation.y = p.yaw;

    const w = p.halfW * 2;
    const d = p.halfD * 2;

    if (p.style === 'aqueduct') {
      // Open-vista Zhaozhou-style arched stone aqueduct: outer-edge piers ONLY (open center road!)
      const deck = new THREE.Mesh(boxGeo, stoneMat);
      deck.scale.set(w, p.thickness, d);
      deck.position.y = -p.thickness * 0.5;
      deck.receiveShadow = true;
      deck.castShadow = true;
      pg.add(deck);

      // Carved stone cornice molding under the deck
      const cornice = new THREE.Mesh(boxGeo, darkStoneMat);
      cornice.scale.set(w + 0.6, 0.34, d + 0.55);
      cornice.position.y = -p.thickness;
      pg.add(cornice);

      // Parapet balustrades with traditional carved stone posts
      for (const sz of [-p.halfD + 0.25, p.halfD - 0.25]) {
        const rail = new THREE.Mesh(boxGeo, stoneMat);
        rail.scale.set(w, 0.72, 0.38);
        rail.position.set(0, 0.36, sz);
        pg.add(rail);
        const capRail = new THREE.Mesh(boxGeo, darkStoneMat);
        capRail.scale.set(w + 0.2, 0.16, 0.5);
        capRail.position.set(0, 0.76, sz);
        pg.add(capRail);
        for (let bx = -p.halfW + 1.2; bx <= p.halfW - 1.2; bx += 4.6) {
          const post = new THREE.Mesh(boxGeo, darkStoneMat);
          post.scale.set(0.46, 1.15, 0.54);
          post.position.set(bx, 0.57, sz);
          pg.add(post);
        }
      }

      // Outer-edge buttressed piers ONLY — leaving a soaring 33m open vista over the Pilgrim Road!
      const pierH = Math.max(9, deckY - groundY + 4.5);
      const innerPierX = p.halfW - 3.4;
      for (const ox of [-innerPierX, innerPierX]) {
        const pier = new THREE.Mesh(boxGeo, darkStoneMat);
        pier.scale.set(3.4, pierH, d * 1.04);
        pier.position.set(ox, -p.thickness - pierH * 0.5, 0);
        pier.castShadow = true;
        pier.receiveShadow = true;
        pg.add(pier);

        // Stepped masonry pier plinth & cornice cap
        const pCap = new THREE.Mesh(boxGeo, stoneMat);
        pCap.scale.set(4.1, 0.55, d * 1.16);
        pCap.position.set(ox, -p.thickness - 0.25, 0);
        pg.add(pCap);
      }

      // True Zhaozhou masonry arch hugging tightly beneath the deck crown with vertical spandrel ribs
      const archSpan = innerPierX - 1.5;
      const archSpringY = -p.thickness - 4.2;
      const archCrownY = -p.thickness - 0.35;
      const archCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-archSpan, archSpringY, 0),
        new THREE.Vector3(0, archCrownY * 2 - archSpringY, 0),
        new THREE.Vector3(archSpan, archSpringY, 0)
      );
      for (const fz of [-p.halfD + 0.55, p.halfD - 0.55]) {
        const archGeo = new THREE.TubeGeometry(archCurve, 26, 0.52, 8, false);
        disposables.push(archGeo);
        const archRib = new THREE.Mesh(archGeo, stoneMat);
        archRib.position.z = fz;
        archRib.scale.set(1, 0.72, 1.35);
        pg.add(archRib);
      }

      // Vertical masonry spandrel columns tying the arch cleanly into the deck above
      const spandrelFracs = [0.12, 0.24, 0.37, 0.63, 0.76, 0.88];
      for (let s = 0; s < spandrelFracs.length; s++) {
        const pt = archCurve.getPoint(spandrelFracs[s]);
        const ribH = Math.max(0.5, -p.thickness - pt.y + 0.2);
        const spandrel = new THREE.Mesh(boxGeo, darkStoneMat);
        spandrel.scale.set(0.75, ribH, d * 0.94);
        spandrel.position.set(pt.x, -p.thickness - ribH * 0.5, 0);
        pg.add(spandrel);
      }

      // Warm hanging palace lanterns tucked directly beneath the arch soffit
      for (const lx of [-6.0, 0, 6.0]) {
        const lan = buildPalaceLanternGroup(lanternGlowMat, brassMat, vermilionMat, 1.3);
        const frac = (lx + archSpan) / (archSpan * 2);
        const pt = archCurve.getPoint(Math.max(0.1, Math.min(0.9, frac)));
        lan.position.set(lx, pt.y - 0.72, p.halfD - 0.55);
        pg.add(lan);
        swayingLanterns.push(lan);
      }
    } else if (p.style === 'karst_peak') {
      // Sculpted stratified floating karst limestone cliff
      const karstGeo = buildKarstPeakGeo(p.halfW, p.halfD, i * 2.13 + p.x * 0.1);
      disposables.push(karstGeo);
      const rock = new THREE.Mesh(karstGeo, karstMat);
      rock.position.y = -0.3;
      rock.castShadow = true;
      rock.receiveShadow = true;
      pg.add(rock);

      // Walkable moss-rimmed stone cap
      const cap = new THREE.Mesh(cylGeo, stoneMat);
      cap.scale.set(p.halfW * 0.94, 0.75, p.halfD * 0.94);
      cap.position.y = -0.38;
      cap.receiveShadow = true;
      pg.add(cap);
    } else if (p.style === 'wood_rope') {
      // Catenary suspension sky-bridge with vermilion end towers, sagging rope cables & glowing lanterns
      const planks = Math.max(8, Math.floor(w / 1.55));
      for (let k = 0; k < planks; k++) {
        const t = (k + 0.5) / planks - 0.5;
        const plank = new THREE.Mesh(boxGeo, woodMat);
        plank.scale.set(1.22, 0.34, d * 0.94);
        const sagY = -Math.sin((t + 0.5) * Math.PI) * 0.38;
        plank.position.set(t * w, -0.18 + sagY, 0);
        plank.receiveShadow = true;
        pg.add(plank);
      }

      // Vermilion torii-inspired end towers anchoring both sides
      for (const ex of [-p.halfW, p.halfW]) {
        for (const ez of [-p.halfD + 0.25, p.halfD - 0.25]) {
          const post = new THREE.Mesh(cylGeo, vermilionMat);
          post.scale.set(0.24, 3.8, 0.24);
          post.position.set(ex, 1.7, ez);
          pg.add(post);
        }
        const beam = new THREE.Mesh(boxGeo, vermilionMat);
        beam.scale.set(0.42, 0.32, d + 0.8);
        beam.position.set(ex, 3.45, 0);
        pg.add(beam);
      }

      // Catenary suspension ropes on both sides + hanging lanterns
      for (const side of [-1, 1]) {
        const sz = side * (p.halfD - 0.22);
        const cable = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(-p.halfW, 3.1, sz),
          new THREE.Vector3(0, 1.05, sz),
          new THREE.Vector3(p.halfW, 3.1, sz)
        );
        const cableGeo = new THREE.TubeGeometry(cable, 20, 0.08, 6, false);
        disposables.push(cableGeo);
        pg.add(new THREE.Mesh(cableGeo, ropeMat));

        // Vertical drop cords + glowing night lanterns
        for (const frac of [0.22, 0.5, 0.78]) {
          const pt = cable.getPoint(frac);
          const lan = buildPalaceLanternGroup(lanternGlowMat, brassMat, vermilionMat, 0.92);
          lan.position.set(pt.x, pt.y - 0.45, pt.z);
          pg.add(lan);
          swayingLanterns.push(lan);
        }
      }
    } else if (p.style === 'jade_slab') {
      const slab = new THREE.Mesh(boxGeo, jadeMat);
      slab.scale.set(w, p.thickness, d);
      slab.position.y = -p.thickness * 0.5;
      pg.add(slab);
      const trim = new THREE.Mesh(boxGeo, brassMat);
      trim.scale.set(w + 0.3, 0.16, d + 0.3);
      trim.position.y = -p.thickness - 0.05;
      pg.add(trim);
    } else if (p.style === 'lotus_deck') {
      const base = new THREE.Mesh(cylGeo, lotusMat);
      base.scale.set(p.halfW, p.thickness, p.halfD);
      base.position.y = -p.thickness * 0.5;
      pg.add(base);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(p.halfW * 0.88, 0.18, 8, 28), brassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.05;
      disposables.push(ring.geometry);
      pg.add(ring);
    } else if (p.style === 'obsidian_slab') {
      const slab = new THREE.Mesh(boxGeo, obsidianMat);
      slab.scale.set(w, p.thickness, d);
      slab.position.y = -p.thickness * 0.5;
      pg.add(slab);
      const trim = new THREE.Mesh(boxGeo, brassMat);
      trim.scale.set(w * 0.96, 0.14, d * 0.96);
      trim.position.y = 0.04;
      pg.add(trim);
    } else {
      const slab = new THREE.Mesh(boxGeo, stoneMat);
      slab.scale.set(w, p.thickness, d);
      slab.position.y = -p.thickness * 0.5;
      slab.receiveShadow = true;
      pg.add(slab);
    }

    // Optional solid grounded masonry staircase descending cleanly into hillside (no floating steps!)
    if (p.hasStairs) {
      const steps = 14;
      const drop = Math.max(4, deckY - groundY);
      const stairLen = drop * 1.25;
      for (let s = 0; s < steps; s++) {
        const f = s / steps;
        const stepTop = -f * drop;
        const colH = Math.max(1.8, (drop - f * drop) + 3.2);
        const zOff = p.halfD + 0.55 + f * stairLen;
        const tread = new THREE.Mesh(boxGeo, s % 2 === 0 ? stoneMat : darkStoneMat);
        tread.scale.set(3.4, colH, stairLen / steps + 0.25);
        tread.position.set(0, stepTop - colH * 0.5, zOff);
        tread.receiveShadow = true;
        tread.castShadow = true;
        pg.add(tread);
      }
      // Flanking sloped vermilion/dark-stone parapet rails
      const slopeAng = Math.atan2(drop, stairLen);
      const railLen = Math.hypot(drop, stairLen);
      for (const sx of [-1.85, 1.85]) {
        const rail = new THREE.Mesh(boxGeo, darkStoneMat);
        rail.scale.set(0.32, 0.95, railLen + 0.6);
        rail.position.set(sx, -drop * 0.5 + 0.45, p.halfD + 0.55 + stairLen * 0.5);
        rail.rotation.x = slopeAng;
        pg.add(rail);
      }
    }

    // Optional clinging gnarled pines framing floating karst ledges
    if (p.hasPines) {
      for (const ang of [0.7, 2.5, 4.4]) {
        const pine = new THREE.Group();
        const r = Math.min(p.halfW, p.halfD) * 0.72;
        pine.position.set(Math.cos(ang) * r, -0.25, Math.sin(ang) * r);
        pine.rotation.y = ang * 1.7;
        pine.scale.setScalar(0.58 + (Math.sin(ang * 3 + i) * 0.14));
        const trunk = new THREE.Mesh(pineGeos.trunkGeo, pineTrunkMat);
        const canopy = new THREE.Mesh(pineGeos.canopyGeo, pineCanopyMat);
        pine.add(trunk, canopy);
        pg.add(pine);
      }
    }

    // Optional drifting mist-waterfall ribbon tumbling off elevated peak
    if (p.hasWaterfall) {
      const wfGeo = new THREE.PlaneGeometry(2.6, 26, 1, 1);
      disposables.push(wfGeo);
      const wf = new THREE.Mesh(wfGeo, waterfallMat);
      wf.position.set(p.halfW * 0.68, -13.2, 0);
      wf.rotation.y = Math.PI * 0.35;
      pg.add(wf);
      waterfallMeshes.push(wf);
    }

    registerLocked(p, pg);
    group.add(pg);
  }

  // === PUZZLE LIGHT NODES & BONUS UPDRAFTS ===
  const nodeVisuals = new Map<
    string,
    { ring: THREE.Mesh; core: THREE.Mesh; beam: THREE.Mesh; baseColor: number }
  >();
  const updraftVisuals = new Map<string, THREE.Group>();

  for (let i = 0; i < WORLD_PUZZLES.length; i++) {
    const puzzle = WORLD_PUZZLES[i];
    for (let j = 0; j < puzzle.nodes.length; j++) {
      const node = puzzle.nodes[j];
      const ny = getPuzzleNodeWorldY(node);
      const ng = new THREE.Group();
      ng.position.set(node.x, ny, node.z);

      const plinth = new THREE.Mesh(cylGeo, darkStoneMat);
      plinth.scale.set(0.85, node.yOffset + 0.4, 0.85);
      plinth.position.y = -node.yOffset * 0.5;
      ng.add(plinth);

      const coreMat = new THREE.MeshStandardMaterial({
        color: node.colorHex,
        emissive: new THREE.Color(node.colorHex),
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.3,
      });
      const coreGeo = new THREE.OctahedronGeometry(0.68, 0);
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = 0.7;
      core.userData.noCollide = true;
      ng.add(core);

      const ringGeo = new THREE.TorusGeometry(1.15, 0.08, 8, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: node.colorHex,
        transparent: true,
        opacity: 0.42,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.7;
      ng.add(ring);

      const beamGeo = new THREE.CylinderGeometry(0.14, 0.38, 22, 8, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: node.colorHex,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 11.7;
      ng.add(beam);

      disposables.push(coreMat, coreGeo, ringGeo, ringMat, beamGeo, beamMat);
      nodeVisuals.set(node.id, { ring, core, beam, baseColor: node.colorHex });
      group.add(ng);
    }

    // Hidden bonus updraft revealed once puzzle is solved
    const ug = new THREE.Group();
    const uY = groundHeightAt(puzzle.unlockUpdraft.x, puzzle.unlockUpdraft.z);
    ug.position.set(puzzle.unlockUpdraft.x, uY, puzzle.unlockUpdraft.z);
    const spiralGeo = new THREE.CylinderGeometry(
      puzzle.unlockUpdraft.radius * 0.55,
      puzzle.unlockUpdraft.radius * 0.35,
      puzzle.unlockUpdraft.height,
      12,
      1,
      true
    );
    const spiralMat = new THREE.MeshBasicMaterial({
      color: 0x9efbe6,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(spiralGeo, spiralMat);
    const spiral = new THREE.Mesh(spiralGeo, spiralMat);
    spiral.position.y = puzzle.unlockUpdraft.height * 0.5;
    ug.add(spiral);
    ug.visible = false;
    updraftVisuals.set(puzzle.id, ug);
    group.add(ug);
  }

  // === 5 SILENT RMJI-INSPIRED EASTER EGGS ===
  const eggVisuals = new Map<string, THREE.Group>();
  for (let i = 0; i < SECRET_EASTER_EGGS.length; i++) {
    const egg = SECRET_EASTER_EGGS[i];
    const eg = new THREE.Group();
    // Easter-egg relics gently rotate; a static voxel collider would go stale.
    eg.userData.noCollide = true;
    const baseY = groundHeightAt(egg.x, egg.z) + egg.yOffset;
    eg.position.set(egg.x, baseY, egg.z);

    if (egg.kind === 'green_bottle') {
      // Han Li's Heaven-Palm Bottle (emerald glowing gourd floating above waterfall ledge)
      const gMat = new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: new THREE.Color(0x16a34a),
        emissiveIntensity: 1.15,
        roughness: 0.14,
        metalness: 0.22,
      });
      const bodyGeo = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.55),
          new THREE.Vector2(0.28, -0.45),
          new THREE.Vector2(0.36, -0.15),
          new THREE.Vector2(0.22, 0.12),
          new THREE.Vector2(0.11, 0.3),
          new THREE.Vector2(0.15, 0.45),
          new THREE.Vector2(0.0, 0.52),
        ],
        18
      );
      disposables.push(gMat, bodyGeo);
      const bottle = new THREE.Mesh(bodyGeo, gMat);
      bottle.scale.setScalar(1.4);
      eg.add(bottle);
      const aura = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.04, 8, 24), jadeMat);
      disposables.push(aura.geometry);
      eg.add(aura);
      lanternLights.push({ pos: eg.position, glow: bottle });
    } else if (egg.kind === 'weiqi_table') {
      // Immortal stone Go (Weiqi) table overlooking the cloud peaks
      const tbl = new THREE.Mesh(cylGeo, stoneMat);
      tbl.scale.set(1.45, 0.22, 1.45);
      eg.add(tbl);
      const leg = new THREE.Mesh(cylGeo, darkStoneMat);
      leg.scale.set(0.45, 0.9, 0.45);
      leg.position.y = -0.5;
      eg.add(leg);
      const whiteMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
      const blackMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
      const stoneGeo = new THREE.SphereGeometry(0.09, 8, 6);
      disposables.push(whiteMat, blackMat, stoneGeo);
      for (let s = 0; s < 10; s++) {
        const piece = new THREE.Mesh(stoneGeo, s % 2 === 0 ? whiteMat : blackMat);
        piece.position.set(
          Math.cos(s * 1.4) * (0.25 + (s % 4) * 0.2),
          0.14,
          Math.sin(s * 1.7) * (0.25 + (s % 3) * 0.25)
        );
        piece.scale.y = 0.45;
        eg.add(piece);
      }
    } else if (egg.kind === 'broken_titan_blade') {
      // Colossal shattered sword buried diagonally inside the floating archipelago cliff
      const bladeMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        emissive: new THREE.Color(0x38bdf8),
        emissiveIntensity: 0.32,
        roughness: 0.32,
        metalness: 0.85,
      });
      const bladeGeo = new THREE.BoxGeometry(1.1, 14, 0.28);
      disposables.push(bladeMat, bladeGeo);
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.rotation.set(0.22, 0.4, -0.35);
      blade.position.y = 4.2;
      eg.add(blade);
      const guard = new THREE.Mesh(boxGeo, brassMat);
      guard.scale.set(3.4, 0.48, 0.72);
      guard.position.set(-0.9, 9.2, -0.2);
      guard.rotation.set(0.22, 0.4, -0.35);
      eg.add(guard);
    } else if (egg.kind === 'void_bell') {
      // Ancient cracked bronze star-bell suspended over the Void Sea
      const bellGeo = new THREE.CylinderGeometry(0.45, 1.35, 2.2, 16);
      disposables.push(bellGeo);
      const bell = new THREE.Mesh(bellGeo, brassMat);
      bell.position.y = 1.6;
      eg.add(bell);
      const frame = new THREE.Mesh(boxGeo, obsidianMat);
      frame.scale.set(4.2, 0.35, 0.45);
      frame.position.y = 3.0;
      eg.add(frame);
    } else {
      // Spinning Nine-Ring Conduit linking back to the Mortal Valley aqueduct seals
      for (let r = 0; r < 3; r++) {
        const ringGeo = new THREE.TorusGeometry(1.1 + r * 0.55, 0.08, 8, 28);
        disposables.push(ringGeo);
        const ring = new THREE.Mesh(ringGeo, r === 1 ? jadeMat : brassMat);
        ring.position.y = 1.4;
        ring.rotation.set(r * 0.7, r * 0.9, 0.2);
        eg.add(ring);
      }
    }

    eggVisuals.set(egg.id, eg);
    group.add(eg);
  }

  function update(
    elapsed: number,
    brightnessScale: number,
    nightFactor: number,
    activatedNodeIds: ReadonlyArray<string>,
    solvedPuzzleIds: ReadonlyArray<string>,
    discoveredEggIds: ReadonlyArray<string>
  ) {
    // Lantern glow intensifies dramatically as night descends!
    lanternGlowMat.emissiveIntensity = (0.55 + nightFactor * 2.2) * brightnessScale;
    jadeMat.emissiveIntensity = (0.28 + nightFactor * 0.65) * brightnessScale;

    for (let i = 0; i < swayingLanterns.length; i++) {
      swayingLanterns[i].rotation.z = Math.sin(elapsed * 1.4 + i * 0.9) * 0.08;
    }

    for (let i = 0; i < waterfallMeshes.length; i++) {
      waterfallMeshes[i].scale.y = 0.96 + Math.sin(elapsed * 3.2 + i) * 0.05;
    }

    // Unlock puzzle-gated bridges & bonus updrafts
    puzzleLockedPlatforms.forEach((objs, puzzleId) => {
      const unlocked = solvedPuzzleIds.includes(puzzleId);
      for (let i = 0; i < objs.length; i++) {
        objs[i].visible = unlocked;
      }
    });
    updraftVisuals.forEach((ug, puzzleId) => {
      const unlocked = solvedPuzzleIds.includes(puzzleId);
      ug.visible = unlocked;
      if (unlocked) {
        ug.rotation.y = elapsed * 2.1;
      }
    });

    // Animate puzzle light nodes & rising beams
    nodeVisuals.forEach((nv, nodeId) => {
      const lit = activatedNodeIds.includes(nodeId);
      const coreMat = nv.core.material as THREE.MeshStandardMaterial;
      const beamMat = nv.beam.material as THREE.MeshBasicMaterial;
      const ringMat = nv.ring.material as THREE.MeshBasicMaterial;
      nv.core.rotation.y = elapsed * (lit ? 2.4 : 0.7);
      nv.core.position.y = 0.7 + Math.sin(elapsed * 2.1 + nodeId.length) * 0.14;
      nv.ring.rotation.z = elapsed * (lit ? 1.8 : 0.45);
      coreMat.emissiveIntensity = (lit ? 2.2 : 0.45 + nightFactor * 0.5) * brightnessScale;
      beamMat.opacity = lit ? (0.34 + 0.08 * Math.sin(elapsed * 4)) * brightnessScale : 0.0;
      ringMat.opacity = lit ? 0.92 : 0.36;
    });

    // Gentle hover / glow on easter eggs
    eggVisuals.forEach((eg, eggId) => {
      const found = discoveredEggIds.includes(eggId);
      if (eg.children[0]) {
        eg.rotation.y = elapsed * (found ? 0.9 : 0.35);
      }
    });
  }

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
