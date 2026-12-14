import * as THREE from 'three';
import { APEX_ALTAR_Z, REALMS, groundHeightAt, pathCenterXAtZ } from './worldData';
import { makeRng, mat4, mergeColored, prepareGeom } from './geoutils';

/**
 * Living-world inhabitants, one InstancedMesh per realm (plus glow layers
 * and a beast mesh). All figures are CPU-animated: the counts are small
 * (< 90 total) so per-frame matrix composition is negligible, while the
 * GPU still sees only a handful of draw calls.
 *
 * Cast:
 *  Realm 0 — mortal farmers hoeing, villagers walking the road, an idle crowd.
 *  Realm 1 — Jade Sect disciples drilling with swords, strolling cultivators,
 *            yao spirit-beasts pacing the wild slopes.
 *  Realm 2 — ghost wisps drifting above the battlefield, two duelling shades.
 *  Realm 3 — meditating immortals floating among the ruins.
 *  Realm 4 — golden priests bowing in a ring around the Apex Altar.
 */

export interface CreatureRig {
  group: THREE.Group;
  update(dt: number, elapsed: number, playerZ: number): void;
  dispose(): void;
}

type Role = 'farm' | 'walk' | 'idle' | 'drill' | 'ghost' | 'meditate' | 'priest' | 'beast' | 'duel';

interface FigureState {
  role: Role;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  rate: number;
  facing: number;
  // walkers
  walkA: number;
  walkB: number;
  walkDir: number;
  walkProgress: number;
  // circlers (ghosts, beasts, meditators)
  circleR: number;
  circleA: number;
  glow: boolean;
}

const ROLE_COLOR: Record<Role, string> = {
  farm: '#a98a63',
  walk: '#b9a27a',
  idle: '#c4ad84',
  drill: '#8fb8a4',
  ghost: '#9a86e8',
  meditate: '#a8c4ff',
  priest: '#ffd98f',
  beast: '#5c4a3c',
  duel: '#7a6f9e',
};

// ---------------------------------------------------------------------------
// Figure geometry
// ---------------------------------------------------------------------------

function makeHumanoid(seed: number, robeHex: string, glow: boolean): THREE.BufferGeometry {
  const rng = makeRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const robeH = 1.15 + rng() * 0.25;
  const robeR = 0.34 + rng() * 0.1;

  // Robe: tapered cone with an open hem.
  const robe = new THREE.ConeGeometry(robeR, robeH, 8, 1, true);
  robe.translate(0, robeH * 0.5 + 0.12, 0);
  parts.push(prepareGeom(robe, mat4(0, 0, 0), robeHex, glow ? 0.0 : 0.08));

  // Shoulders + head.
  const chest = new THREE.CylinderGeometry(robeR * 0.62, robeR * 0.8, 0.42, 7);
  chest.translate(0, robeH + 0.16, 0);
  parts.push(prepareGeom(chest, mat4(0, 0, 0), robeHex, glow ? 0.05 : 0.12));

  const head = new THREE.SphereGeometry(0.145, 8, 7);
  head.translate(0, robeH + 0.52, 0);
  parts.push(prepareGeom(head, mat4(0, 0, 0), glow ? '#cbb8ff' : '#d9b590', 0));

  // Arms: thin slabs angled outward (read as sleeves from a distance).
  for (const side of [-1, 1]) {
    const arm = new THREE.BoxGeometry(0.09, 0.66, 0.11);
    arm.translate(0, -0.2, 0);
    const m = mat4(side * robeR * 0.9, robeH + 0.18, 0);
    m.multiply(new THREE.Matrix4().makeRotationZ(side * (0.5 + rng() * 0.3)));
    parts.push(prepareGeom(arm, m, robeHex, glow ? 0.05 : 0.1));
  }
  return mergeColored(parts) ?? new THREE.ConeGeometry(0.35, 1.2, 6);
}

function makeBeastGeo(seed: number): THREE.BufferGeometry {
  const rng = makeRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const bodyL = 1.5 + rng() * 0.5;
  const body = new THREE.CylinderGeometry(0.3, 0.26, bodyL, 7);
  body.rotateZ(Math.PI / 2);
  body.translate(0, 0.62, 0);
  parts.push(prepareGeom(body, mat4(0, 0, 0), '#54423a', 0.06));
  // Arched neck + horned head reads as a yao beast.
  const neck = new THREE.CylinderGeometry(0.13, 0.2, 0.7, 6);
  neck.translate(0, 0.35, 0);
  const neckM = mat4(bodyL * 0.42, 0.72, 0);
  neckM.multiply(new THREE.Matrix4().makeRotationZ(-0.6));
  parts.push(prepareGeom(neck, neckM, '#54423a', 0.08));
  const head = new THREE.ConeGeometry(0.2, 0.5, 6);
  head.rotateX(Math.PI / 2);
  const headM = mat4(bodyL * 0.62, 1.02, 0);
  headM.multiply(new THREE.Matrix4().makeRotationZ(-0.35));
  parts.push(prepareGeom(head, headM, '#3d2f28', 0));
  for (const side of [-1, 1]) {
    const horn = new THREE.ConeGeometry(0.045, 0.34, 5);
    const hm = mat4(bodyL * 0.6, 1.2, side * 0.09);
    hm.multiply(new THREE.Matrix4().makeRotationZ(-0.25 + side * 0.12));
    parts.push(prepareGeom(horn, hm, '#c8c2b4', 0));
    // Legs
    for (const lx of [-0.5, 0.45]) {
      const leg = new THREE.CylinderGeometry(0.055, 0.05, 0.66, 5);
      parts.push(prepareGeom(leg, mat4(lx * bodyL, 0.33, side * 0.16), '#3d3229', 0));
    }
  }
  return mergeColored(parts) ?? new THREE.CylinderGeometry(0.3, 0.3, 1.2, 6);
}

// ---------------------------------------------------------------------------
// Rig
// ---------------------------------------------------------------------------

interface RealmLayer {
  group: THREE.Group;
  solid: THREE.InstancedMesh | null;
  glow: THREE.InstancedMesh | null;
  figures: FigureState[];        // indices into solid
  glowFigures: FigureState[];    // indices into glow
}

export function createCreatures(): CreatureRig {
  const root = new THREE.Group();
  root.name = 'creatures';

  const solidMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.05,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const layers: RealmLayer[] = [];

  // ---- Placement helpers -------------------------------------------------
  function figure(
    role: Role,
    x: number,
    z: number,
    y: number,
    glow: boolean,
    rng: () => number
  ): FigureState {
    return {
      role,
      baseX: x,
      baseY: y,
      baseZ: z,
      phase: rng() * Math.PI * 2,
      rate: 0.7 + rng() * 0.9,
      facing: rng() * Math.PI * 2,
      walkA: 0,
      walkB: 0,
      walkDir: rng() > 0.5 ? 1 : -1,
      walkProgress: rng(),
      circleR: 0,
      circleA: rng() * Math.PI * 2,
      glow,
    };
  }

  function groundY(x: number, z: number): number {
    const y = groundHeightAt(x, z);
    return y < -8 ? -8 : y;
  }

  // ---- Realm 0: mortal village --------------------------------------------
  {
    const rng = makeRng(5100);
    const figs: FigureState[] = [];
    const glowFigs: FigureState[] = [];
    // Farmers in the terraced fields flanking the village (z 148-170).
    for (let i = 0; i < 9; i++) {
      const z = 148 + rng() * 22;
      const side = rng() > 0.5 ? 1 : -1;
      const x = pathCenterXAtZ(z) + side * (9 + rng() * 16);
      figs.push(figure('farm', x, z, groundY(x, z), false, rng));
    }
    // Villagers strolling the road between the hearth and the fields.
    for (let i = 0; i < 7; i++) {
      const zA = 112 + rng() * 18;
      const zB = zA + 14 + rng() * 26;
      const z = zA + (zB - zA) * rng();
      const x = pathCenterXAtZ(z) + (rng() - 0.5) * 5;
      const f = figure('walk', x, z, groundY(x, z), false, rng);
      f.walkA = zA;
      f.walkB = zB;
      figs.push(f);
    }
    // Idle villagers near the hearth shrine.
    for (let i = 0; i < 5; i++) {
      const z = 155 + rng() * 12;
      const x = pathCenterXAtZ(z) + (rng() - 0.5) * 12;
      figs.push(figure('idle', x, z, groundY(x, z), false, rng));
    }
    layers.push(buildLayer(0, figs, glowFigs, makeHumanoid(11, ROLE_COLOR.farm, false), makeHumanoid(12, ROLE_COLOR.farm, true), solidMat, glowMat));
  }

  // ---- Realm 1: sect grounds -----------------------------------------------
  {
    const rng = makeRng(5200);
    const figs: FigureState[] = [];
    // Disciples drilling in ranks near the sword-manual courtyard (z ~ 60-76).
    for (let i = 0; i < 11; i++) {
      const z = 58 + rng() * 18;
      const x = pathCenterXAtZ(z) + (rng() - 0.5) * 16;
      figs.push(figure('drill', x, z, groundY(x, z), false, rng));
    }
    // Strolling cultivators on the mountain path.
    for (let i = 0; i < 6; i++) {
      const zA = 20 + rng() * 40;
      const zB = zA + 10 + rng() * 18;
      const z = zA + (zB - zA) * rng();
      const x = pathCenterXAtZ(z) + (rng() - 0.5) * 4;
      const f = figure('walk', x, z, groundY(x, z), false, rng);
      f.walkA = zA;
      f.walkB = zB;
      figs.push(f);
    }
    layers.push(buildLayer(1, figs, [], makeHumanoid(21, ROLE_COLOR.drill, false), null, solidMat, glowMat));
  }

  // ---- Yao beasts (realm 1, separate quadruped mesh) -------------------------
  {
    const rng = makeRng(5300);
    const figs: FigureState[] = [];
    for (let i = 0; i < 6; i++) {
      const z = 14 + rng() * 62;
      const side = rng() > 0.5 ? 1 : -1;
      const cx = pathCenterXAtZ(z) + side * (26 + rng() * 16);
      const f = figure('beast', cx, z, groundY(cx, z), false, rng);
      f.circleR = 5 + rng() * 6;
      figs.push(f);
    }
    layers.push(buildLayer(1, figs, [], makeBeastGeo(31), null, solidMat, glowMat));
  }

  // ---- Realm 2: ghost wisps + duelling shades ---------------------------------
  {
    const rng = makeRng(5400);
    const glowFigs: FigureState[] = [];
    // Wisps above the ancient battlefield band and along the road.
    for (let i = 0; i < 14; i++) {
      const z = -70 - rng() * 34;
      const x = pathCenterXAtZ(z) + (rng() - 0.5) * 30;
      const f = figure('ghost', x, z, groundY(x, z), true, rng);
      f.circleR = 2.5 + rng() * 5;
      glowFigs.push(f);
    }
    // Two shades locked in eternal duel on the ridge.
    for (const side of [-1, 1]) {
      const z = -82;
      const x = pathCenterXAtZ(z) + side * 3.4;
      glowFigs.push(figure('duel', x, z, groundY(x, z), true, rng));
    }
    layers.push(buildLayer(2, [], glowFigs, null, makeHumanoid(41, ROLE_COLOR.ghost, true), solidMat, glowMat));
  }

  // ---- Realm 3: meditating immortals --------------------------------------------
  {
    const rng = makeRng(5500);
    const glowFigs: FigureState[] = [];
    for (let i = 0; i < 9; i++) {
      const z = -118 - rng() * 52;
      const x = pathCenterXAtZ(z) + (rng() - 0.5) * 26;
      const f = figure('meditate', x, z, groundY(x, z) + 1.6, true, rng);
      f.circleR = 1.2 + rng() * 2.2;
      glowFigs.push(f);
    }
    layers.push(buildLayer(3, [], glowFigs, null, makeHumanoid(51, ROLE_COLOR.meditate, true), solidMat, glowMat));
  }

  // ---- Realm 4: priests around the Apex Altar -------------------------------------
  {
    const rng = makeRng(5600);
    const glowFigs: FigureState[] = [];
    const altarX = pathCenterXAtZ(APEX_ALTAR_Z);
    const altarY = groundHeightAt(altarX, APEX_ALTAR_Z);
    const count = 12;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng() * 0.22;
      const r = 5.6 + rng() * 3.4;
      const x = altarX + Math.cos(a) * r;
      const z = APEX_ALTAR_Z + Math.sin(a) * r * 0.85;
      const f = figure('priest', x, z, groundY(x, z), true, rng);
      f.facing = Math.atan2(APEX_ALTAR_Z - z, altarX - x);
      glowFigs.push(f);
    }
    layers.push(buildLayer(4, [], glowFigs, null, makeHumanoid(61, ROLE_COLOR.priest, true), solidMat, glowMat));
  }

  for (const layer of layers) root.add(layer.group);

  // ---- CPU animation -----------------------------------------------------------
  const mTmp = new THREE.Matrix4();
  const qTmp = new THREE.Quaternion();
  const eTmp = new THREE.Euler();
  const vTmp = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);

  function writeFigure(
    mesh: THREE.InstancedMesh,
    idx: number,
    f: FigureState,
    t: number
  ): void {
    let x = f.baseX;
    let y = f.baseY;
    let z = f.baseZ;
    let ry = f.facing;
    let rx = 0;
    let bob = 0;

    switch (f.role) {
      case 'farm': {
        // Hoeing: rhythmic forward bend.
        const c = Math.sin(t * f.rate + f.phase);
        rx = 0.28 + c * 0.22;
        bob = Math.abs(c) * 0.04;
        break;
      }
      case 'idle': {
        // Gentle sway, occasionally turning.
        ry = f.facing + Math.sin(t * f.rate * 0.35 + f.phase) * 0.8;
        bob = Math.sin(t * f.rate + f.phase) * 0.02;
        break;
      }
      case 'walk': {
        const span = f.walkB - f.walkA;
        f.walkProgress += (f.walkDir * f.rate * 0.03 * (span / 20)) % 1;
        if (f.walkProgress > 1) {
          f.walkProgress -= 1;
        } else if (f.walkProgress < 0) {
          f.walkProgress += 1;
        }
        z = f.walkA + span * f.walkProgress;
        x = pathCenterXAtZ(z) + Math.sin(z * 0.5 + f.phase) * 1.6;
        y = groundY(x, z);
        ry = f.walkDir > 0 ? Math.PI : 0; // walk toward -Z when moving "up" span
        bob = Math.abs(Math.sin(t * f.rate * 6 + f.phase)) * 0.05;
        break;
      }
      case 'drill': {
        // Sword drill: lunges and recoveries.
        const c = Math.sin(t * f.rate * 1.6 + f.phase);
        rx = c * 0.12;
        ry = f.facing + Math.sin(t * f.rate * 0.8 + f.phase) * 0.2;
        bob = Math.abs(c) * 0.06;
        break;
      }
      case 'ghost': {
        f.circleA += f.rate * 0.12;
        x = f.baseX + Math.cos(f.circleA) * f.circleR;
        z = f.baseZ + Math.sin(f.circleA) * f.circleR * 0.7;
        y = f.baseY + 1.3 + Math.sin(t * f.rate * 0.8 + f.phase) * 0.55;
        ry = f.circleA + Math.PI * 0.5;
        rx = Math.sin(t * f.rate * 0.5 + f.phase) * 0.08;
        break;
      }
      case 'duel': {
        const c = Math.sin(t * 1.1 + f.phase);
        rx = c * 0.3;
        ry = f.facing + c * 0.35;
        y = f.baseY + Math.abs(c) * 0.12;
        break;
      }
      case 'meditate': {
        y = f.baseY + Math.sin(t * f.rate * 0.5 + f.phase) * 0.3;
        ry = f.facing + Math.sin(t * f.rate * 0.22 + f.phase) * 0.6;
        rx = 0.05;
        break;
      }
      case 'priest': {
        // Slow collective bow toward the altar.
        const c = (Math.sin(t * 0.5 + f.phase * 0.15) + 1) * 0.5;
        rx = 0.18 + c * 0.5;
        bob = Math.sin(t * f.rate + f.phase) * 0.015;
        break;
      }
      case 'beast': {
        f.circleA += f.rate * 0.35;
        x = f.baseX + Math.cos(f.circleA) * f.circleR;
        z = f.baseZ + Math.sin(f.circleA) * f.circleR * 0.6;
        y = groundY(x, z);
        ry = -f.circleA + Math.PI * 0.5;
        bob = Math.abs(Math.sin(t * f.rate * 5 + f.phase)) * 0.05;
        break;
      }
    }

    eTmp.set(rx, ry, 0, 'YXZ');
    qTmp.setFromEuler(eTmp);
    vTmp.set(x, y + bob, z);
    mTmp.compose(vTmp, qTmp, one);
    mesh.setMatrixAt(idx, mTmp);
  }

  function update(dt: number, elapsed: number, playerZ: number): void {
    void dt;
    const realmIdx = REALMS.findIndex((r) => playerZ >= r.zEnd && playerZ <= r.zStart);
    for (const layer of layers) {
      // Realm-group culling: only animate realms near the player.
      const near = realmIdx >= 0 && Math.abs(layer.group.userData.realmIndex - realmIdx) <= 1;
      layer.group.visible = near;
      if (!near) continue;
      if (layer.solid) {
        for (let i = 0; i < layer.figures.length; i++) {
          writeFigure(layer.solid, i, layer.figures[i], elapsed);
        }
        layer.solid.instanceMatrix.needsUpdate = true;
      }
      if (layer.glow) {
        for (let i = 0; i < layer.glowFigures.length; i++) {
          writeFigure(layer.glow, i, layer.glowFigures[i], elapsed);
        }
        layer.glow.instanceMatrix.needsUpdate = true;
      }
    }
  }

  function dispose(): void {
    for (const layer of layers) {
      layer.solid?.geometry.dispose();
      layer.glow?.geometry.dispose();
      layer.group.clear();
    }
    solidMat.dispose();
    glowMat.dispose();
    root.clear();
  }

  return { group: root, update, dispose };
}

function buildLayer(
  realmIdx: number,
  figs: FigureState[],
  glowFigs: FigureState[],
  solidGeo: THREE.BufferGeometry | null,
  glowGeo: THREE.BufferGeometry | null,
  solidMat: THREE.Material,
  glowMat: THREE.Material
): RealmLayer {
  const group = new THREE.Group();
  group.name = `creatures-r${realmIdx}`;
  group.userData.realmIndex = realmIdx;

  let solid: THREE.InstancedMesh | null = null;
  if (solidGeo && figs.length > 0) {
    solid = new THREE.InstancedMesh(solidGeo, solidMat, figs.length);
    solid.castShadow = true;
    solid.frustumCulled = false;
    group.add(solid);
  }
  let glow: THREE.InstancedMesh | null = null;
  if (glowGeo && glowFigs.length > 0) {
    glow = new THREE.InstancedMesh(glowGeo, glowMat, glowFigs.length);
    glow.frustumCulled = false;
    group.add(glow);
  }
  return { group, solid, glow, figures: figs, glowFigures: glowFigs };
}
