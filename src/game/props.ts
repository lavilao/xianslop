import * as THREE from 'three';
import { groundHeightAt, pathCenterXAtZ } from './worldData';
import { makeRng, mat4, paintGeometry, prepareGeom } from './geoutils';

/**
 * Architecture & set-piece kit. Every builder emits colored geometry lists
 * that the world builder merges into one solid + one glow mesh per realm
 * (two draw calls per realm for all static architecture).
 */

export interface KitPart {
  solid: THREE.BufferGeometry[];
  glow: THREE.BufferGeometry[];
}

export function emptyPart(): KitPart {
  return { solid: [], glow: [] };
}

function push(
  part: KitPart,
  geo: THREE.BufferGeometry,
  matrix: THREE.Matrix4,
  color: number | string,
  glow = false,
  shade = 0
): void {
  const prepared = prepareGeom(geo, matrix, color, shade);
  (glow ? part.glow : part.solid).push(prepared);
}

const WOOD = '#77573b';
const WOOD_DARK = '#5a4128';
const WALL_PLASTER = '#c9b28f';
const ROOF_TILE = '#3f3931';
const ROOF_STRAW = '#b59a68';
const STONE = '#8d897c';
const STONE_DARK = '#6a675c';
const JADE = '#5f8f7c';
const JADE_DARK = '#3f6a5a';
const GOLD = '#c9a24f';
const BONE = '#d8d2c2';
const BONE_DARK = '#b0a893';
const IRON = '#565a63';
const LANTERN_WARM = '#ffb45e';
const LANTERN_COOL = '#8fd8ff';
const GHOSTFIRE = '#7ef2d0';

// ---------------------------------------------------------------------------
// Village kit
// ---------------------------------------------------------------------------

export function addHouse(
  part: KitPart,
  x: number,
  z: number,
  ry: number,
  scale = 1,
  straw = false
): void {
  const y = groundHeightAt(x, z);
  const roofColor = straw ? ROOF_STRAW : ROOF_TILE;
  const rng = makeRng(Math.floor(x * 31 + z * 7));
  const w = 4.6 * scale;
  const d = 3.6 * scale;
  const wallH = 2.3 * scale;

  // Stone foundation
  push(part, new THREE.BoxGeometry(w + 0.5, 0.5, d + 0.5), mat4(x, y + 0.25, z, ry), STONE_DARK, false, 0.05);
  // Walls
  push(part, new THREE.BoxGeometry(w, wallH, d), mat4(x, y + 0.5 + wallH / 2, z, ry), rng() > 0.5 ? WOOD : WALL_PLASTER, false, 0.04);
  // Door + windows glow
  const door = new THREE.BoxGeometry(1.05, 1.6, 0.08);
  const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
  push(part, door, mat4(x + fwd.x * (d / 2 + 0.05), y + 1.3, z + fwd.z * (d / 2 + 0.05), ry), LANTERN_WARM, true);
  const win1 = new THREE.BoxGeometry(0.8, 0.7, 0.07);
  const winOffset = w * 0.28;
  push(
    part,
    win1,
    mat4(
      x + fwd.x * (d / 2 + 0.05) - fwd.z * winOffset,
      y + 1.7,
      z + fwd.z * (d / 2 + 0.05) + fwd.x * winOffset,
      ry
    ),
    LANTERN_WARM,
    true
  );

  // Roof: two slopes with overhang + ridge
  const roofLen = d * 0.78;
  const slopeAngle = 0.62;
  const roofL = new THREE.BoxGeometry(w + 1.0, 0.16, roofLen + 0.5);
  push(part, roofL, mat4(x, y + 0.5 + wallH + 0.62, z, ry, 1, slopeAngle * Math.cos(ry), slopeAngle * Math.sin(ry)), roofColor, false, 0.03);
  const roofR = new THREE.BoxGeometry(w + 1.0, 0.16, roofLen + 0.5);
  push(part, roofR, mat4(x, y + 0.5 + wallH + 0.62, z, ry, 1, -slopeAngle * Math.cos(ry), -slopeAngle * Math.sin(ry)), roofColor, false, 0.03);
  // Ridge beam
  push(part, new THREE.BoxGeometry(w + 1.15, 0.22, 0.3), mat4(x, y + 0.5 + wallH + 1.06, z, ry), WOOD_DARK);
  // Upturned eave tips (signature xianxia silhouette)
  for (const side of [-1, 1]) {
    const tip = new THREE.BoxGeometry(0.5, 0.14, 0.9);
    const ex = x - Math.cos(ry) * side * (w / 2 + 0.45);
    const ez = z + Math.sin(ry) * side * (w / 2 + 0.45);
    push(part, tip, mat4(ex, y + 0.5 + wallH + 0.88, ez, ry, 1, 0, side * 0.35 * (Math.cos(ry))), roofColor);
  }
}

export function addLanternPole(
  part: KitPart,
  x: number,
  z: number,
  height = 4.2,
  cool = false
): void {
  const y = groundHeightAt(x, z);
  push(part, new THREE.CylinderGeometry(0.07, 0.1, height, 6), mat4(x, y + height / 2, z), WOOD_DARK);
  push(part, new THREE.BoxGeometry(1.1, 0.08, 0.08), mat4(x, y + height - 0.1, z, 0.5), WOOD_DARK);
  const lantern = new THREE.BoxGeometry(0.34, 0.46, 0.34);
  push(part, lantern, mat4(x, y + height - 0.5, z), cool ? LANTERN_COOL : LANTERN_WARM, true);
  push(part, new THREE.BoxGeometry(0.4, 0.06, 0.4), mat4(x, y + height - 0.24, z), WOOD_DARK);
  push(part, new THREE.BoxGeometry(0.4, 0.06, 0.4), mat4(x, y + height - 0.76, z), WOOD_DARK);
}

export function addWaterWheel(part: KitPart, x: number, z: number, radius = 3.2): void {
  const y = groundHeightAt(x, z);
  const ring = new THREE.TorusGeometry(radius, 0.16, 6, 24);
  paintGeometry(ring, WOOD_DARK);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = new THREE.BoxGeometry(0.12, radius * 2 - 0.2, 0.12);
    spoke.rotateZ(a);
    spoke.translate(x, y + radius, z);
    paintGeometry(spoke, WOOD);
    part.solid.push(spoke);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const paddle = new THREE.BoxGeometry(0.9, 0.35, 0.06);
    const px = x + Math.cos(a) * (radius - 0.15);
    const py = y + radius + Math.sin(a) * (radius - 0.15);
    const m = new THREE.Matrix4();
    m.compose(
      new THREE.Vector3(px, py, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, a)),
      new THREE.Vector3(1, 1, 1)
    );
    part.solid.push(prepareGeom(paddle, m, WOOD));
  }
  // Axle support
  push(part, new THREE.BoxGeometry(0.3, 0.3, 2.6), mat4(x, y + radius, z + 0.6), WOOD_DARK);
  // Wheel ring itself (two rims)
  const r1 = new THREE.TorusGeometry(radius, 0.14, 6, 26);
  part.solid.push(prepareGeom(r1, mat4(x, y + radius, z - 0.55), WOOD_DARK));
  const r2 = new THREE.TorusGeometry(radius, 0.14, 6, 26);
  part.solid.push(prepareGeom(r2, mat4(x, y + radius, z + 0.55), WOOD_DARK));
}

export function addShrine(part: KitPart, x: number, z: number, scale = 1): void {
  const y = groundHeightAt(x, z);
  push(part, new THREE.BoxGeometry(5.5 * scale, 0.4, 4.2 * scale), mat4(x, y + 0.2, z), STONE);
  push(part, new THREE.BoxGeometry(4.6 * scale, 0.3, 3.4 * scale), mat4(x, y + 0.5, z), STONE_DARK);
  // Back altar
  push(part, new THREE.BoxGeometry(2.4 * scale, 1.5, 0.5), mat4(x, y + 1.25, z - 1.6 * scale), WOOD);
  push(part, new THREE.BoxGeometry(1.4 * scale, 0.8, 0.6), mat4(x, y + 1.3, z - 1.55 * scale), '#b8452f', false, 0.05);
  // Incense burner
  push(part, new THREE.CylinderGeometry(0.42, 0.5, 0.7, 10), mat4(x, y + 1.15, z + 0.2), '#7a5a35');
  push(part, new THREE.CylinderGeometry(0.34, 0.34, 0.1, 10), mat4(x, y + 1.52, z + 0.2), '#ff9a3c', true);
  // Two offering lanterns
  push(part, new THREE.BoxGeometry(0.3, 0.4, 0.3), mat4(x - 1.6 * scale, y + 1.2, z - 1.2 * scale), LANTERN_WARM, true);
  push(part, new THREE.BoxGeometry(0.3, 0.4, 0.3), mat4(x + 1.6 * scale, y + 1.2, z - 1.2 * scale), LANTERN_WARM, true);
}

export function addRuinGate(part: KitPart, x: number, z: number, ry = 0): void {
  const y = groundHeightAt(x, z);
  // Broken pillars (different heights, tilted caps)
  push(part, new THREE.CylinderGeometry(0.55, 0.65, 5.4, 9), mat4(x - 2.6, y + 2.7, z, ry), STONE, false, 0.06);
  push(part, new THREE.CylinderGeometry(0.55, 0.65, 3.4, 9), mat4(x + 2.6, y + 1.7, z, ry), STONE, false, 0.06);
  push(part, new THREE.CylinderGeometry(0.62, 0.62, 0.5, 9), mat4(x - 2.6, y + 5.6, z, ry, 1, 0.16, 0.1), STONE_DARK);
  // Fallen lintel
  push(part, new THREE.BoxGeometry(6.4, 0.6, 0.7), mat4(x + 0.4, y + 0.5, z + 1.6, ry + 0.35, 1, 0.08, 0.3), STONE, false, 0.05);
  // Rubble
  const rng = makeRng(Math.floor(x * 13 + z));
  for (let i = 0; i < 7; i++) {
    const s = 0.25 + rng() * 0.5;
    push(part, new THREE.DodecahedronGeometry(s, 0), mat4(x + (rng() - 0.5) * 6, y + s * 0.4, z + (rng() - 0.5) * 4, rng() * 3), STONE_DARK, false, 0.08);
  }
}

export function addStele(part: KitPart, x: number, z: number, ry = 0, glowRune = true): void {
  const y = groundHeightAt(x, z);
  push(part, new THREE.BoxGeometry(1.3, 0.5, 0.8), mat4(x, y + 0.25, z, ry), STONE_DARK);
  push(part, new THREE.BoxGeometry(0.9, 2.4, 0.35), mat4(x, y + 1.7, z, ry, 1, -0.04), STONE, false, 0.03);
  push(part, new THREE.BoxGeometry(1.15, 0.4, 0.5), mat4(x, y + 3.0, z, ry), STONE_DARK);
  if (glowRune) {
    push(part, new THREE.BoxGeometry(0.5, 1.5, 0.08), mat4(x + Math.sin(ry) * 0.22, y + 1.8, z + Math.cos(ry) * 0.22, ry), GHOSTFIRE, true);
  }
}

export function addFence(part: KitPart, x0: number, z0: number, x1: number, z1: number): void {
  const steps = Math.max(2, Math.floor(Math.hypot(x1 - x0, z1 - z0) / 1.6));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const z = z0 + (z1 - z0) * t;
    const y = groundHeightAt(x, z);
    push(part, new THREE.BoxGeometry(0.14, 1.05, 0.14), mat4(x, y + 0.5, z, Math.atan2(x1 - x0, z1 - z0)), WOOD_DARK, false, 0.1);
  }
  const yA = groundHeightAt(x0, z0);
  const yB = groundHeightAt(x1, z1);
  const rail = new THREE.BoxGeometry(0.09, 0.09, Math.hypot(x1 - x0, z1 - z0));
  push(part, rail, mat4((x0 + x1) / 2, (yA + yB) / 2 + 0.85, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0)), WOOD);
}

export function addHaystack(part: KitPart, x: number, z: number): void {
  const y = groundHeightAt(x, z);
  const cone = new THREE.ConeGeometry(1.5, 2.2, 9);
  push(part, cone, mat4(x, y + 1.1, z, 0.3), '#c2a15c', false, 0.1);
}

// ---------------------------------------------------------------------------
// Sect kit
// ---------------------------------------------------------------------------

export function addPagoda(part: KitPart, x: number, z: number, baseY: number, tiers = 5, scale = 1): void {
  let y = baseY;
  let w = 6.2 * scale;
  push(part, new THREE.BoxGeometry(w + 1.2, 0.6, w + 1.2), mat4(x, y + 0.3, z), STONE);
  y += 0.6;
  for (let i = 0; i < tiers; i++) {
    const wallH = 1.7 * scale;
    push(part, new THREE.BoxGeometry(w, wallH, w), mat4(x, y + wallH / 2, z), JADE_DARK, false, 0.03);
    // Glowing windows on the two street faces
    push(part, new THREE.BoxGeometry(0.5, 0.6, 0.08), mat4(x, y + wallH / 2, z + w / 2 + 0.05), LANTERN_WARM, true);
    push(part, new THREE.BoxGeometry(0.5, 0.6, 0.08), mat4(x + w / 2 + 0.05, y + wallH / 2, z, 0), LANTERN_WARM, true);
    y += wallH;
    // Tier roof (dark tile, wide overhang, slight pyramid)
    const roofH = 1.1 * scale;
    const rw = w + 1.9 * scale;
    const roof = new THREE.CylinderGeometry(0.28, rw * 0.72, roofH, 4, 1);
    push(part, roof, mat4(x, y + roofH / 2, z, Math.PI / 4), ROOF_TILE, false, 0.04);
    y += roofH;
    w *= 0.82;
  }
  // Golden spire
  push(part, new THREE.ConeGeometry(0.5, 2.4, 8), mat4(x, y + 1.2, z), GOLD, false, 0.05);
  push(part, new THREE.SphereGeometry(0.32, 8, 6), mat4(x, y + 2.5, z), '#ffd97a', true);
}

export function addPaifangGate(part: KitPart, x: number, z: number, scale = 1, glowColor = LANTERN_WARM): void {
  const y = groundHeightAt(x, z);
  const cx = pathCenterXAtZ(z);
  const px = x;
  const w = 7.6 * scale;
  const pillarH = 5.6 * scale;
  for (const side of [-1, 1]) {
    push(part, new THREE.CylinderGeometry(0.34, 0.42, pillarH, 10), mat4(px + side * w * 0.42, y + pillarH / 2, z), '#8a2f24', false, 0.04);
    push(part, new THREE.BoxGeometry(0.9, 0.35, 0.9), mat4(px + side * w * 0.42, y + 0.18, z), STONE_DARK);
    push(part, new THREE.BoxGeometry(1.05, 0.3, 1.05), mat4(px + side * w * 0.42, y + pillarH, z), STONE);
  }
  // Beams
  push(part, new THREE.BoxGeometry(w, 0.5, 0.62), mat4(px, y + pillarH - 0.3, z), '#8a2f24');
  push(part, new THREE.BoxGeometry(w * 0.6, 0.4, 0.5), mat4(px, y + pillarH + 0.8, z), '#8a2f24');
  // Roof
  const roof = new THREE.BoxGeometry(w + 1.4, 0.22, 2.4);
  push(part, roof, mat4(px, y + pillarH + 1.15, z, 0, 1, 0, 0), ROOF_TILE, false, 0.04);
  const roof2 = new THREE.BoxGeometry(w * 0.62 + 0.9, 0.18, 1.7);
  push(part, roof2, mat4(px, y + pillarH + 1.75, z), ROOF_TILE);
  // Eave tips
  for (const side of [-1, 1]) {
    push(part, new THREE.BoxGeometry(0.45, 0.16, 2.2), mat4(px + side * (w / 2 + 0.55), y + pillarH + 1.32, z, 0, 1, 0, side * 0.3), ROOF_TILE);
  }
  // Plaque + hanging lanterns
  push(part, new THREE.BoxGeometry(1.3, 0.9, 0.14), mat4(px, y + pillarH - 0.3, z), '#2e3d33');
  push(part, new THREE.BoxGeometry(0.9, 0.55, 0.18), mat4(px, y + pillarH - 0.28, z), glowColor, true);
  for (const side of [-1, 1]) {
    push(part, new THREE.BoxGeometry(0.4, 0.55, 0.4), mat4(px + side * (w * 0.3), y + pillarH - 0.95, z), glowColor, true);
  }
}

export function addTrainingPlatform(part: KitPart, x: number, z: number, radius = 3.4): void {
  const y = groundHeightAt(x, z);
  push(part, new THREE.CylinderGeometry(radius, radius + 0.35, 0.55, 18), mat4(x, y + 0.27, z), STONE, false, 0.05);
  // Engraved array ring
  const ring = new THREE.TorusGeometry(radius * 0.55, 0.06, 5, 32);
  push(part, ring, mat4(x, y + 0.58, z, 0, 1, Math.PI / 2), '#63e0c0', true);
}

export function addHerbTerrace(part: KitPart, x: number, z: number, levels = 3): void {
  let y = groundHeightAt(x, z);
  for (let i = 0; i < levels; i++) {
    const w = 4.2 - i * 0.7;
    push(part, new THREE.BoxGeometry(w, 0.55, w), mat4(x, y + 0.27, z), WOOD_DARK, false, 0.06);
    // Glowing spirit herbs on each level
    const rng = makeRng(Math.floor(x * 7 + z * 3 + i * 11));
    const herbs = 3 + Math.floor(rng() * 3);
    for (let hI = 0; hI < herbs; hI++) {
      const hx = x + (rng() - 0.5) * (w - 1.2);
      const hz = z + (rng() - 0.5) * (w - 1.2);
      push(part, new THREE.ConeGeometry(0.16, 0.55, 5), mat4(hx, y + 0.75, hz), '#7aff9e', true);
    }
    y += 0.55;
  }
}

export function addAlchemyFurnace(part: KitPart, x: number, z: number): void {
  const y = groundHeightAt(x, z);
  push(part, new THREE.CylinderGeometry(1.15, 0.85, 1.5, 12), mat4(x, y + 0.75, z), '#6d4f35', false, 0.05);
  push(part, new THREE.CylinderGeometry(0.8, 1.15, 0.5, 12), mat4(x, y + 1.72, z), '#5a3f2a');
  // Furnace mouth glow
  push(part, new THREE.BoxGeometry(0.7, 0.5, 0.2), mat4(x, y + 0.85, z + 1.0), '#ff8636', true);
  push(part, new THREE.SphereGeometry(0.28, 8, 6), mat4(x, y + 2.05, z), '#ffb45e', true);
}

// ---------------------------------------------------------------------------
// Xuan / underworld kit
// ---------------------------------------------------------------------------

export function addNaiheBridge(part: KitPart, x: number, z: number, length = 14, ry = 0): void {
  const y = groundHeightAt(x, z);
  const steps = Math.floor(length / 1.2);
  let prevRail: Array<[number, number, number]> | null = null;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const arc = Math.sin(t * Math.PI);
    const bx = x + Math.sin(ry) * (t - 0.5) * length;
    const bz = z + Math.cos(ry) * (t - 0.5) * length;
    const by = y + arc * 2.6;
    push(part, new THREE.BoxGeometry(3.4, 0.4, 1.3), mat4(bx, by, bz, ry), STONE_DARK, false, 0.05);
    if (i % 2 === 0) {
      const railThis: Array<[number, number, number]> = [];
      for (const side of [-1, 1]) {
        const px = bx + Math.cos(ry) * side * 1.7;
        const pz = bz - Math.sin(ry) * side * 1.7;
        push(part, new THREE.BoxGeometry(0.22, 1.0 + arc * 0.6, 0.22), mat4(px, by + 0.7, pz, ry), STONE);
        push(part, new THREE.SphereGeometry(0.2, 6, 5), mat4(px, by + 1.3 + arc * 0.6, pz), GHOSTFIRE, true);
        railThis.push([px, by + 1.1 + arc * 0.6, pz]);
      }
      // Railing beams connect the posts so the deck reads as a bridge.
      if (prevRail) {
        for (let r = 0; r < 2; r++) {
          const a = prevRail[r];
          const b = railThis[r];
          const mx = (a[0] + b[0]) / 2;
          const my = (a[1] + b[1]) / 2;
          const mz = (a[2] + b[2]) / 2;
          const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
          push(
            part,
            new THREE.BoxGeometry(0.12, 0.12, Math.max(0.6, len)),
            mat4(mx, my, mz, ry + Math.PI / 2),
            STONE,
            false,
            0.02
          );
        }
      }
      prevRail = railThis;
    }
  }
}

export function addGhostShrine(part: KitPart, x: number, z: number): void {
  const y = groundHeightAt(x, z);
  push(part, new THREE.BoxGeometry(4.6, 0.4, 3.6), mat4(x, y + 0.2, z), '#3c3852');
  push(part, new THREE.BoxGeometry(3.4, 2.6, 0.5), mat4(x, y + 1.7, z - 1.4), '#2e2b44');
  // Preacher dais
  push(part, new THREE.CylinderGeometry(0.9, 1.1, 0.6, 10), mat4(x, y + 0.7, z + 0.3), '#413c5c');
  // Ghostfire braziers
  for (const side of [-1, 1]) {
    push(part, new THREE.CylinderGeometry(0.3, 0.22, 1.1, 8), mat4(x + side * 2.0, y + 1.0, z + 0.1), '#4a4568');
    push(part, new THREE.SphereGeometry(0.24, 8, 6), mat4(x + side * 2.0, y + 1.7, z + 0.1), '#66f0c8', true);
  }
}

export function addAbyssMaw(part: KitPart, x: number, z: number): void {
  const y = groundHeightAt(x, z);
  // Ring of jagged obsidian teeth around a glowing rent in the world
  const rng = makeRng(666);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 4.2 + rng() * 1.4;
    const h = 2.2 + rng() * 3.4;
    const tooth = new THREE.ConeGeometry(0.55 + rng() * 0.5, h, 5);
    push(part, tooth, mat4(x + Math.cos(a) * r, y + h * 0.4 - 1.2, z + Math.sin(a) * r, a, 1, 0.18 * Math.cos(a), 0.18 * Math.sin(a)), '#171421', false, 0.06);
  }
  // The rent itself
  push(part, new THREE.CylinderGeometry(3.4, 2.6, 0.4, 16), mat4(x, y - 0.6, z, 0, 1, 0, 0.2), '#ff3d2e', true);
  push(part, new THREE.CylinderGeometry(2.1, 1.6, 0.5, 16), mat4(x, y + 0.1, z), '#2a0810', false);
}

export function addBonePile(part: KitPart, x: number, z: number, count = 5): void {
  const y = groundHeightAt(x, z);
  const rng = makeRng(Math.floor(x * 17 + z * 5));
  for (let i = 0; i < count; i++) {
    const bone = new THREE.CylinderGeometry(0.09, 0.13, 0.9 + rng() * 0.8, 5);
    push(part, bone, mat4(x + (rng() - 0.5) * 2.4, y + 0.18, z + (rng() - 0.5) * 2.0, rng() * 3, 1, Math.PI / 2 + (rng() - 0.5) * 0.6, 0), BONE, false, 0.05);
  }
  push(part, new THREE.SphereGeometry(0.42, 8, 6), mat4(x + (rng() - 0.5), y + 0.3, z + (rng() - 0.5), 0), BONE_DARK, false, 0.08);
}

export function addWeaponRack(part: KitPart, x: number, z: number, ry = 0): void {
  const y = groundHeightAt(x, z);
  push(part, new THREE.BoxGeometry(2.2, 0.12, 0.7), mat4(x, y + 1.2, z, ry), WOOD_DARK);
  push(part, new THREE.BoxGeometry(0.14, 1.3, 0.14), mat4(x - 1.0, y + 0.65, z, ry), WOOD_DARK);
  push(part, new THREE.BoxGeometry(0.14, 1.3, 0.14), mat4(x + 1.0, y + 0.65, z, ry), WOOD_DARK);
  const rng = makeRng(Math.floor(x * 3 + z));
  for (let i = 0; i < 3; i++) {
    const wx = x + (rng() - 0.5) * 1.6;
    push(part, new THREE.BoxGeometry(0.09, 1.7, 0.09), mat4(wx, y + 1.0, z, ry + (rng() - 0.5) * 0.2), IRON, false, 0.06);
  }
}

// ---------------------------------------------------------------------------
// Immortal void kit
// ---------------------------------------------------------------------------

export function addHeavenGateRuin(part: KitPart, x: number, z: number): void {
  const y = groundHeightAt(x, z);
  // Two colossal tilted gold pillars
  for (const side of [-1, 1]) {
    const pillar = new THREE.CylinderGeometry(1.6, 2.0, 26, 10);
    push(part, pillar, mat4(x + side * 8.5, y + 10.5, z, 0, 1, side * 0.12, 0), GOLD, false, 0.05);
    // Rune strips glowing up the pillars
    for (let r = 0; r < 5; r++) {
      push(part, new THREE.BoxGeometry(0.5, 2.2, 0.5), mat4(x + side * 8.5 - side * 1.9, y + 3.5 + r * 4.6, z), '#ffe9a0', true);
    }
    push(part, new THREE.BoxGeometry(4.6, 1.4, 4.6), mat4(x + side * 8.5, y + 0.7, z), '#8a6f2f');
  }
  // Fallen lintel across the path approach
  push(part, new THREE.BoxGeometry(19, 2.2, 2.6), mat4(x - 2, y + 1.4, z + 7, 0.22, 1, 0.05, 0.34), GOLD, false, 0.06);
  // A torn-off door slab half buried
  push(part, new THREE.BoxGeometry(5.5, 12, 1.1), mat4(x + 14, y + 3.6, z - 4, -0.5, 1, 0, 0.5), '#b8933f', false, 0.05);
  push(part, new THREE.BoxGeometry(0.4, 10, 0.4), mat4(x + 14 - 2.6, y + 5.0, z - 4 + 0.6, -0.5), '#ffe9a0', true);
}

/** Roadside rest pavilion: stone plinth, four posts, upturned hip roof. */
export function addPavilion(part: KitPart, x: number, z: number, scale = 1, ry = 0): void {
  const y = groundHeightAt(x, z);
  const s = scale;
  // Stone plinth
  push(part, new THREE.BoxGeometry(5.2 * s, 0.5, 4.4 * s), mat4(x, y + 0.25, z, ry), STONE_DARK, false, 0.05);
  push(part, new THREE.BoxGeometry(4.4 * s, 0.35, 3.6 * s), mat4(x, y + 0.65, z, ry), STONE, false, 0.03);
  // Four posts
  for (const dx of [-1.7, 1.7]) {
    for (const dz of [-1.3, 1.3]) {
      push(
        part,
        new THREE.CylinderGeometry(0.13 * s, 0.16 * s, 3.1 * s, 7),
        mat4(x + Math.cos(ry) * dx * s - Math.sin(ry) * dz * s, y + 0.8 + 1.55 * s, z - Math.sin(ry) * dx * s + Math.cos(ry) * dz * s, ry),
        JADE_DARK,
        false,
        0.05
      );
    }
  }
  // Pyramidal hip roof with ridge
  const roof = new THREE.CylinderGeometry(0.25, 3.9 * s, 1.9 * s, 4, 1);
  push(part, roof, mat4(x, y + 0.8 + 3.1 * s + 0.95 * s, z, ry + Math.PI / 4), ROOF_TILE, false, 0.04);
  push(part, new THREE.BoxGeometry(0.35, 0.4, 0.35), mat4(x, y + 0.8 + 3.1 * s + 1.95 * s, z, ry), GOLD, false, 0.05);
  // Upturned eave tips + hanging lanterns
  for (const dx of [-2.0, 2.0]) {
    for (const dz of [-1.6, 1.6]) {
      push(
        part,
        new THREE.BoxGeometry(0.5, 0.12, 0.5),
        mat4(x + Math.cos(ry) * dx * s - Math.sin(ry) * dz * s, y + 0.8 + 3.1 * s + 0.85 * s, z - Math.sin(ry) * dx * s + Math.cos(ry) * dz * s, ry, 1, 0, (dx / 2) * 0.4 + (dz / 2) * 0.4),
        ROOF_TILE
      );
    }
  }
  push(part, new THREE.SphereGeometry(0.22 * s, 6, 5), mat4(x + 1.8 * s, y + 0.8 + 2.4 * s, z, ry), LANTERN_WARM, true);
  push(part, new THREE.SphereGeometry(0.22 * s, 6, 5), mat4(x - 1.8 * s, y + 0.8 + 2.4 * s, z, ry), LANTERN_WARM, true);
}

/** Colossal fallen demon-god: ribcage the path walks beneath + skull + spine. */
export function addDemonGodCorpse(part: KitPart, zStart: number, zEnd: number, xCenter: number): void {
  const ribCount = 13;
  const BONE_SCALE = 1.6;
  for (let i = 0; i < ribCount; i++) {
    const t = i / (ribCount - 1);
    const z = zStart + (zEnd - zStart) * t;
    const groundY = groundHeightAt(xCenter, z);
    const ribW = (15 - Math.abs(t - 0.45) * 9) * BONE_SCALE; // widest mid-body
    const ribH = (10 + Math.sin(t * Math.PI) * 5) * BONE_SCALE;
    for (const side of [-1, 1]) {
      const arc = new THREE.TorusGeometry(ribW * 0.5, (0.9 + Math.sin(t * 6) * 0.25) * BONE_SCALE, 7, 22, Math.PI * 0.92);
      const m = new THREE.Matrix4();
      const euler = new THREE.Euler(0, 0, side > 0 ? 0 : Math.PI);
      const scale = new THREE.Vector3(1, ribH / (ribW * 0.5), 1);
      m.compose(
        new THREE.Vector3(xCenter + side * ribW * 0.42, groundY - 1.0, z),
        new THREE.Quaternion().setFromEuler(euler),
        scale
      );
      part.solid.push(prepareGeom(arc, m, i % 2 === 0 ? BONE : BONE_DARK, 0.05));
    }
    // Spine vertebra
    push(part, new THREE.SphereGeometry((1.8 - t * 0.5) * BONE_SCALE, 10, 8), mat4(xCenter, groundY + 0.6, z, 0, 1), BONE_DARK, false, 0.04);
    // Ember-red heartfire bleeds between the ribs (realm accent).
    if (i % 3 === 1) {
      push(part, new THREE.SphereGeometry(1.35, 8, 6), mat4(xCenter, groundY + 2.6, z), '#ff5a3c', true);
      push(part, new THREE.SphereGeometry(0.6, 6, 5), mat4(xCenter + Math.sin(t * 9) * 3.5, groundY + 1.4, z), '#ff8a5c', true);
    }
  }
  // The heart: one dominant ember visible from across the void, the
  // last coal of a dead god.
  const heartZ = zStart + (zEnd - zStart) * 0.5;
  const heartY = groundHeightAt(xCenter, heartZ);
  push(part, new THREE.SphereGeometry(2.9, 12, 10), mat4(xCenter, heartY + 5.2, heartZ), '#ff6a3c', true);
  push(part, new THREE.SphereGeometry(5.0, 12, 10), mat4(xCenter, heartY + 5.2, heartZ), '#c8341a', true);
  // Skull, half sunk, horns crown the far end
  const sz = zEnd - 5;
  const sy = groundHeightAt(xCenter + 9, sz);
  push(part, new THREE.BoxGeometry(11 * BONE_SCALE, 9 * BONE_SCALE, 10 * BONE_SCALE), mat4(xCenter + 9, sy + 3.6, sz, 0.3, 1, 0.06, 0.1), BONE, false, 0.04);
  push(part, new THREE.BoxGeometry(6 * BONE_SCALE, 4 * BONE_SCALE, 5 * BONE_SCALE), mat4(xCenter + 9, sy + 1.2, sz + 8.5, 0.3), BONE_DARK, false, 0.05);
  // Empty eye sockets - cold void glow deep inside
  push(part, new THREE.BoxGeometry(2.0 * BONE_SCALE, 2.0 * BONE_SCALE, 1.0), mat4(xCenter + 4.6, sy + 4.6, sz + 6.8, 0.3), '#16203c', false);
  push(part, new THREE.BoxGeometry(2.0 * BONE_SCALE, 2.0 * BONE_SCALE, 1.0), mat4(xCenter + 13.4, sy + 4.6, sz + 5.6, 0.3), '#16203c', false);
  push(part, new THREE.SphereGeometry(0.95, 8, 6), mat4(xCenter + 4.6, sy + 4.6, sz + 7.5, 0.3), '#9fd8ff', true);
  push(part, new THREE.SphereGeometry(0.95, 8, 6), mat4(xCenter + 13.4, sy + 4.6, sz + 6.4, 0.3), '#9fd8ff', true);
  // Horns: stacked curved segments
  for (const side of [-1, 1]) {
    let hx = xCenter + 9 + side * 4.6;
    let hy = sy + 9.8;
    let hz = sz - 2.2;
    let angle = side * 0.7;
    for (let seg = 0; seg < 5; seg++) {
      const len = (3.4 - seg * 0.5) * BONE_SCALE * 0.8;
      const horn = new THREE.CylinderGeometry(0.16 * BONE_SCALE, 0.5 * BONE_SCALE, len, 6);
      push(part, horn, mat4(hx, hy + len * 0.4, hz, 0, 1, 0, angle), BONE_DARK);
      hy += len * 0.82;
      hx += side * 0.8;
      hz -= 0.5;
      angle += side * 0.24;
    }
  }
  // Scattered colossal bone shards
  const rng = makeRng(9182);
  for (let i = 0; i < 16; i++) {
    const z = zStart + (zEnd - zStart) * rng();
    const side = rng() > 0.5 ? 1 : -1;
    const x = xCenter + side * (14 + rng() * 22);
    const y = groundHeightAt(x, z);
    const s = (1.2 + rng() * 2.6) * BONE_SCALE;
    push(part, new THREE.CylinderGeometry(0.2 * s, 0.42 * s, 4.5 * s, 5), mat4(x, y + s, z, rng() * 3, 1, 0.9 + rng() * 0.4, 0), BONE_DARK, false, 0.06);
  }
}

/** Sect training dummy: wooden post, crossbar, straw body. */
export function addTrainingDummy(part: KitPart, x: number, z: number, ry = 0): void {
  const y = groundHeightAt(x, z);
  push(part, new THREE.CylinderGeometry(0.14, 0.2, 2.3, 7), mat4(x, y + 1.15, z, ry), WOOD, false, 0.04);
  push(part, new THREE.BoxGeometry(1.7, 0.12, 0.12), mat4(x, y + 1.7, z, ry), WOOD_DARK);
  push(part, new THREE.IcosahedronGeometry(0.42, 1), mat4(x, y + 1.45, z, ry + 0.4), ROOF_STRAW, false, 0.06);
  push(part, new THREE.SphereGeometry(0.2, 7, 6), mat4(x, y + 2.0, z, ry), ROOF_STRAW, false, 0.08);
  // Straw arms
  for (const side of [-1, 1]) {
    push(part, new THREE.CylinderGeometry(0.07, 0.05, 0.85, 5), mat4(x + Math.cos(ry) * side * 0.8, y + 1.62, z - Math.sin(ry) * side * 0.8, ry, 1, 0, side * 1.35), ROOF_STRAW, false, 0.1);
  }
  // Strike runes scarred into the post
  push(part, new THREE.BoxGeometry(0.05, 0.5, 0.24), mat4(x + Math.sin(ry) * 0.15, y + 1.2, z + Math.cos(ry) * 0.15, ry), '#8fd8ff', true);
}

/** Bronze bell on a timber frame - sect timekeeping. */
export function addBellFrame(part: KitPart, x: number, z: number, ry = 0): void {
  const y = groundHeightAt(x, z);
  const spread = 1.9;
  for (const side of [-1, 1]) {
    push(part, new THREE.BoxGeometry(0.34, 4.6, 0.34), mat4(x + Math.cos(ry) * side * spread, y + 2.3, z - Math.sin(ry) * side * spread, ry), WOOD_DARK, false, 0.05);
  }
  push(part, new THREE.BoxGeometry(4.9, 0.4, 0.4), mat4(x, y + 4.6, z, ry), WOOD_DARK, false, 0.04);
  // Bell body + rim
  push(part, new THREE.CylinderGeometry(0.85, 1.25, 1.6, 12), mat4(x, y + 3.7, z, ry), '#8f7440', false, 0.05);
  push(part, new THREE.CylinderGeometry(1.32, 1.32, 0.18, 12), mat4(x, y + 2.95, z, ry), '#7a6234', false, 0.06);
  push(part, new THREE.SphereGeometry(0.3, 8, 6), mat4(x, y + 4.6, z, ry), '#7a6234');
}

export function addFloatingPalaceChunk(part: KitPart, x: number, y: number, z: number, seed: number, sizeScale = 1): void {
  const rng = makeRng(seed);
  const scale = (0.8 + rng() * 0.7) * sizeScale;
  // Jade platform with trailing roots
  push(part, new THREE.BoxGeometry(10 * scale, 1.4, 8 * scale), mat4(x, y, z, rng() * 3), JADE_DARK, false, 0.05);
  push(part, new THREE.ConeGeometry(3.4 * scale, 5.5 * scale, 5), mat4(x, y - 3.4, z, 0, 1, Math.PI, 0), '#2c4a52', false, 0.08);
  // Half-collapsed pagoda tiers
  let ty = y + 0.7;
  const tiers = 2 + Math.floor(rng() * 2);
  let tw = 5.4 * scale;
  for (let i = 0; i < tiers; i++) {
    push(part, new THREE.BoxGeometry(tw, 1.5, tw), mat4(x, ty + 0.75, z, rng() * 0.2), '#3f6a5a', false, 0.05);
    push(part, new THREE.BoxGeometry(0.6, 0.8, 0.1), mat4(x, ty + 0.75, z + tw / 2 + 0.05), '#ffd97a', true);
    const roof = new THREE.CylinderGeometry(0.3, tw * 0.78, 1.0, 4, 1);
    push(part, roof, mat4(x, ty + 2.0, z, Math.PI / 4 + rng() * 0.1), ROOF_TILE, false, 0.05);
    ty += 2.6;
    tw *= 0.85;
  }
  // Broken pillars drifting at the edges
  for (let i = 0; i < 3; i++) {
    const px = x + (rng() - 0.5) * 12 * scale;
    const pz = z + (rng() - 0.5) * 10 * scale;
    const py = y + 1.2 + rng() * 3.5;
    push(part, new THREE.CylinderGeometry(0.4, 0.48, 3.2, 8), mat4(px, py, pz, 0, 1, (rng() - 0.5) * 1.1, (rng() - 0.5) * 0.6), STONE, false, 0.06);
  }
}

/** Empty armor of a fallen immortal, drifting frozen mid-battle. */
export function addDriftingArmor(part: KitPart, x: number, y: number, z: number, ry: number, seed: number): void {
  const rng = makeRng(seed);
  const lean = (rng() - 0.5) * 0.6;
  push(part, new THREE.BoxGeometry(1.05, 1.5, 0.65), mat4(x, y, z, ry, 1, lean, 0), '#4a4f66', false, 0.05);
  push(part, new THREE.SphereGeometry(0.42, 8, 6), mat4(x, y + 1.05, z, ry, 1, lean, 0), '#3c4058');
  push(part, new THREE.BoxGeometry(0.55, 0.12, 0.5), mat4(x, y + 1.08, z, ry, 1, lean, 0), '#ffe9a0', true);
  for (const side of [-1, 1]) {
    push(part, new THREE.SphereGeometry(0.3, 6, 5), mat4(x + Math.cos(ry) * side * 0.75, y + 0.55, z - Math.sin(ry) * side * 0.75, ry, 1, lean, 0), '#565c78');
  }
  // Sword locked forward
  push(part, new THREE.BoxGeometry(0.1, 0.1, 2.4), mat4(x + Math.sin(ry) * 1.6, y + 0.2, z + Math.cos(ry) * 1.6, ry, 1, 0.2, lean), '#9fb2c8', false, 0.04);
}

// ---------------------------------------------------------------------------
// Divine kit
// ---------------------------------------------------------------------------

export function addColumn(part: KitPart, x: number, z: number, height = 9.5): void {
  const y = groundHeightAt(x, z);
  push(part, new THREE.CylinderGeometry(0.75, 0.9, height, 12), mat4(x, y + height / 2, z), '#e8ddc4', false, 0.04);
  push(part, new THREE.BoxGeometry(2.2, 0.55, 2.2), mat4(x, y + 0.3, z), '#cfc3a6');
  push(part, new THREE.BoxGeometry(2.0, 0.5, 2.0), mat4(x, y + height, z), '#cfc3a6');
  push(part, new THREE.TorusGeometry(0.78, 0.07, 5, 22), mat4(x, y + height * 0.62, z, 0, 1, Math.PI / 2), '#ffd97a', true);
}

export function addApexAltar(part: KitPart, x: number, z: number): void {
  const y = groundHeightAt(x, z);
  push(part, new THREE.CylinderGeometry(7.2, 8.0, 0.8, 24), mat4(x, y + 0.4, z), '#e8ddc4', false, 0.03);
  push(part, new THREE.CylinderGeometry(5.2, 5.8, 0.7, 24), mat4(x, y + 1.1, z), '#d8cdb0', false, 0.03);
  push(part, new THREE.CylinderGeometry(3.4, 3.9, 0.7, 24), mat4(x, y + 1.8, z), '#cfc3a6', false, 0.03);
  // Trigram stones around the top tier
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    push(part, new THREE.BoxGeometry(0.6, 1.1, 0.6), mat4(x + Math.cos(a) * 4.6, y + 1.7, z + Math.sin(a) * 4.6, a), '#b8ad92');
    push(part, new THREE.BoxGeometry(0.2, 0.7, 0.2), mat4(x + Math.cos(a) * 4.6, y + 2.4, z + Math.sin(a) * 4.6, a), '#ffe9a0', true);
  }
  // Beacon column of light
  push(part, new THREE.CylinderGeometry(2.0, 2.6, 44, 14, 1, true), mat4(x, y + 23, z), '#fff2c0', true);
}

export function addStairSteps(part: KitPart, x: number, zStart: number, zEnd: number, steps: number): void {
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const z = zStart + (zEnd - zStart) * t;
    const y = groundHeightAt(x, z) + 0.5 + t * 6.5;
    const w = 5.4 - t * 1.6;
    push(part, new THREE.BoxGeometry(w, 0.55, 2.0), mat4(x + Math.sin(t * Math.PI * 2) * 1.2, y, z), '#d8cdb0', false, 0.04);
    if (i % 3 === 0) {
      push(part, new THREE.BoxGeometry(0.2, 0.25, 1.4), mat4(x + Math.sin(t * Math.PI * 2) * 1.2 + w * 0.36, y + 0.32, z), '#ffe9a0', true);
      push(part, new THREE.BoxGeometry(0.2, 0.25, 1.4), mat4(x + Math.sin(t * Math.PI * 2) * 1.2 - w * 0.36, y + 0.32, z), '#ffe9a0', true);
    }
  }
}

// ---------------------------------------------------------------------------
// Banners (cloth shader handled by world builder)
// ---------------------------------------------------------------------------

export interface BannerSpec {
  x: number;
  y: number;
  z: number;
  ry: number;
  width: number;
  height: number;
  colorA: string;
  colorB: string;
  torn: boolean;
}

// ---------------------------------------------------------------------------
// God rays: additive gradient cones for gate/shrine light shafts
// ---------------------------------------------------------------------------

export function makeGodRay(
  x: number,
  y: number,
  z: number,
  radiusBottom: number,
  height: number,
  color: string,
  opacity = 0.16
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radiusBottom * 0.18, radiusBottom, height, 14, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        float vertical = pow(1.0 - vUv.y, 1.6);
        float edge = 1.0 - abs(dot(normalize(vNormalView), vec3(0.0, 0.0, 1.0)));
        float flicker = 0.86 + 0.14 * sin(uTime * 0.7 + vUv.x * 9.0);
        float a = uOpacity * vertical * (0.35 + edge * 0.65) * flicker;
        gl_FragColor = vec4(uColor * 1.6, a);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y + height / 2, z);
  mesh.renderOrder = 5;
  return mesh;
}
