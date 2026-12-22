import * as THREE from 'three';
import { groundHeightAt } from './worldData';

/**
 * Voxel-based static collision world for the Three.js pilgrimage world.
 *
 * World geometry (buildings, bridges, gates, walls, pavilions, tree trunks,
 * boulders, instanced rock spires, etc.) is baked into a sparse XZ grid where
 * every cell stores one or more vertical solid spans [lo, hi].
 *
 * This gives us:
 *  - Automatic coverage of every static structure built by any module.
 *  - Preserved openings (a gate arch leaves the central cells clear because the
 *    lintel span starts far above head height).
 *  - Walking under bridges and landing on top of decks / roofs / podiums.
 *  - Cheap runtime queries (only cells around the pilgrim are touched).
 */

export const PLAYER_RADIUS = 0.45;
export const PLAYER_HEIGHT = 1.72;
export const PLAYER_STEP_UP = 0.55;

const DEFAULT_CELL_SIZE = 0.5;
const MIN_FOOTPRINT = 0.3;
const MIN_HEIGHT = 0.12;
const MIN_BURIED_DEPTH = 1.5;
const MERGE_EPS = 0.03;
/** Tolerance when deciding whether a span sits at/below the pilgrim's feet. */
const STEP_EPS = 0.08;
/** Tolerance for detecting a ceiling crossing during upward movement. */
const CEIL_EPS = 0.05;

/** Spatial key for integer cell coordinates within the world bounds. */
const Z_KEY_STRIDE = 65536;
const Z_KEY_BIAS = 16384;

function cellKey(ix: number, iz: number): number {
  return ix * Z_KEY_STRIDE + (iz + Z_KEY_BIAS);
}

const TRI_AXIS_EPS = 1e-6;

/**
 * Exact 2D triangle-vs-axis-aligned-rectangle overlap via SAT.
 * Works for degenerate (zero-projected-area) triangles such as vertical walls.
 * Allocation-free: this runs millions of times during world voxelization.
 */
function triangleOverlapsRect(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  rMinX: number,
  rMaxX: number,
  rMinZ: number,
  rMaxZ: number
): boolean {
  const tMinX = Math.min(ax, bx, cx);
  const tMaxX = Math.max(ax, bx, cx);
  const tMinZ = Math.min(az, bz, cz);
  const tMaxZ = Math.max(az, bz, cz);
  if (tMaxX < rMinX || tMinX > rMaxX || tMaxZ < rMinZ || tMinZ > rMaxZ) return false;

  for (let e = 0; e < 3; e++) {
    let x0: number;
    let z0: number;
    let x1: number;
    let z1: number;
    if (e === 0) {
      x0 = ax;
      z0 = az;
      x1 = bx;
      z1 = bz;
    } else if (e === 1) {
      x0 = bx;
      z0 = bz;
      x1 = cx;
      z1 = cz;
    } else {
      x0 = cx;
      z0 = cz;
      x1 = ax;
      z1 = az;
    }
    const dx = x1 - x0;
    const dz = z1 - z0;
    if (dx * dx + dz * dz < TRI_AXIS_EPS) continue;
    // Separating axis normal to this triangle edge.
    const nx = dz;
    const nz = -dx;
    const p0 = ax * nx + az * nz;
    const p1 = bx * nx + bz * nz;
    const p2 = cx * nx + cz * nz;
    const tMin = Math.min(p0, p1, p2);
    const tMax = Math.max(p0, p1, p2);
    // Rect projection onto an arbitrary axis is just the sum of per-axis extremes.
    const rMin =
      nx * (nx >= 0 ? rMinX : rMaxX) + nz * (nz >= 0 ? rMinZ : rMaxZ);
    const rMax =
      nx * (nx >= 0 ? rMaxX : rMinX) + nz * (nz >= 0 ? rMaxZ : rMinZ);
    if (tMax < rMin - TRI_AXIS_EPS || rMax < tMin - TRI_AXIS_EPS) return false;
  }
  return true;
}

/** Exact 2D circle-vs-rectangle overlap test. */
function circleOverlapsRect(
  x: number,
  z: number,
  radius: number,
  rMinX: number,
  rMaxX: number,
  rMinZ: number,
  rMaxZ: number
): boolean {
  const closestX = x < rMinX ? rMinX : x > rMaxX ? rMaxX : x;
  const closestZ = z < rMinZ ? rMinZ : z > rMaxZ ? rMaxZ : z;
  const dx = x - closestX;
  const dz = z - closestZ;
  return dx * dx + dz * dz <= radius * radius;
}

/** Tests whether a rotated rectangle (OBB in XZ) overlaps an axis-aligned cell rect. */
function rotatedRectOverlapsCell(
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  cosYaw: number,
  sinYaw: number,
  rMinX: number,
  rMaxX: number,
  rMinZ: number,
  rMaxZ: number
): boolean {
  // Projected extent of the rotated box on world axes.
  const extX = Math.abs(cosYaw) * halfW + Math.abs(sinYaw) * halfD;
  const extZ = Math.abs(sinYaw) * halfW + Math.abs(cosYaw) * halfD;
  if (cx + extX < rMinX || cx - extX > rMaxX || cz + extZ < rMinZ || cz - extZ > rMaxZ) {
    return false;
  }
  // The world-axis tests above already cover the cell axes; now test the two OBB axes.
  const cellCenterX = (rMinX + rMaxX) * 0.5;
  const cellCenterZ = (rMinZ + rMaxZ) * 0.5;
  const cellHalfX = (rMaxX - rMinX) * 0.5;
  const cellHalfZ = (rMaxZ - rMinZ) * 0.5;
  const dcx = cx - cellCenterX;
  const dcz = cz - cellCenterZ;

  for (let axis = 0; axis < 2; axis++) {
    const axisX = axis === 0 ? cosYaw : -sinYaw;
    const axisZ = axis === 0 ? sinYaw : cosYaw;
    const boxRadius =
      axis === 0 ? halfW : halfD;
    const cellRadius =
      Math.abs(axisX) * cellHalfX + Math.abs(axisZ) * cellHalfZ;
    const dist = Math.abs(dcx * axisX + dcz * axisZ);
    if (dist > boxRadius + cellRadius + TRI_AXIS_EPS) return false;
  }
  return true;
}

export interface MoveResolution {
  x: number;
  z: number;
  hitX: boolean;
  hitZ: boolean;
}

export interface VerticalResolution {
  y: number;
  landed: boolean;
  hitCeiling: boolean;
}

export interface VoxelizeOptions {
  cellSize?: number;
  /** Optional extra predicate: return false to skip a mesh/group subtree. */
  includeObject?: (obj: THREE.Object3D) => boolean;
}

/**
 * Optional lightweight collision proxy stored on `object.userData.collisionCylinder`.
 * When present, the object's detailed geometry is not rasterized; a vertical
 * cylinder (in local object space, scaled by the object/instance transform) is
 * baked instead. Used for high-poly tree trunks and instanced rock spires.
 */
export interface CollisionCylinderHint {
  radius: number;
  height: number;
  yOffset?: number;
}

export class CollisionWorld {
  readonly cellSize: number;
  /** Raw vertical intervals keyed by cell. */
  private raw = new Map<number, number[]>();
  /** One-entry cache so consecutive triangle vertices hitting the same cell skip Map.get. */
  private lastKey = NaN;
  private lastArr: number[] | undefined;
  /** Finalized sorted, merged spans keyed by cell. */
  private cells = new Map<number, number[]>();
  private finalized = false;

  constructor(cellSize = DEFAULT_CELL_SIZE) {
    this.cellSize = cellSize;
  }

  // -------------------------------------------------------------------------
  // Builders
  // -------------------------------------------------------------------------

  private pushInterval(key: number, lo: number, hi: number): void {
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return;
    const a = lo <= hi ? lo : hi;
    const b = lo <= hi ? hi : lo;
    let arr = key === this.lastKey ? this.lastArr : this.raw.get(key);
    if (!arr) {
      arr = [];
      this.raw.set(key, arr);
    }
    this.lastKey = key;
    this.lastArr = arr;
    arr.push(a, b);
  }

  /** Adds an axis-aligned or yaw-rotated solid box (min/max world Y). */
  addBox(
    x: number,
    z: number,
    halfW: number,
    halfD: number,
    minY: number,
    maxY: number,
    yaw = 0
  ): void {
    const cs = this.cellSize;
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const extX = Math.abs(cosYaw) * halfW + Math.abs(sinYaw) * halfD;
    const extZ = Math.abs(sinYaw) * halfW + Math.abs(cosYaw) * halfD;
    const ix0 = Math.floor((x - extX) / cs);
    const ix1 = Math.floor((x + extX) / cs);
    const iz0 = Math.floor((z - extZ) / cs);
    const iz1 = Math.floor((z + extZ) / cs);
    for (let ix = ix0; ix <= ix1; ix++) {
      const rMinX = ix * cs;
      const rMaxX = rMinX + cs;
      for (let iz = iz0; iz <= iz1; iz++) {
        const rMinZ = iz * cs;
        const rMaxZ = rMinZ + cs;
        if (
          rotatedRectOverlapsCell(
            x,
            z,
            halfW,
            halfD,
            cosYaw,
            sinYaw,
            rMinX,
            rMaxX,
            rMinZ,
            rMaxZ
          )
        ) {
          this.pushInterval(cellKey(ix, iz), minY, maxY);
        }
      }
    }
  }

  /** Adds a vertical solid cylinder. */
  addCylinder(x: number, z: number, radius: number, minY: number, maxY: number): void {
    const cs = this.cellSize;
    const ix0 = Math.floor((x - radius) / cs);
    const ix1 = Math.floor((x + radius) / cs);
    const iz0 = Math.floor((z - radius) / cs);
    const iz1 = Math.floor((z + radius) / cs);
    for (let ix = ix0; ix <= ix1; ix++) {
      const rMinX = ix * cs;
      const rMaxX = rMinX + cs;
      for (let iz = iz0; iz <= iz1; iz++) {
        const rMinZ = iz * cs;
        const rMaxZ = rMinZ + cs;
        if (circleOverlapsRect(x, z, radius, rMinX, rMaxX, rMinZ, rMaxZ)) {
          this.pushInterval(cellKey(ix, iz), minY, maxY);
        }
      }
    }
  }

  /**
   * Rasterizes one world-space triangle into every XZ cell its projection
   * overlaps, storing the triangle's vertical range in that cell.
   */
  addWorldTriangle(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number
  ): void {
    const cs = this.cellSize;
    const minX = Math.min(ax, bx, cx);
    const maxX = Math.max(ax, bx, cx);
    const minZ = Math.min(az, bz, cz);
    const maxZ = Math.max(az, bz, cz);
    const minY = Math.min(ay, by, cy);
    const maxY = Math.max(ay, by, cy);
    const ix0 = Math.floor(minX / cs);
    const ix1 = Math.floor(maxX / cs);
    const iz0 = Math.floor(minZ / cs);
    const iz1 = Math.floor(maxZ / cs);
    for (let ix = ix0; ix <= ix1; ix++) {
      const rMinX = ix * cs;
      const rMaxX = rMinX + cs;
      for (let iz = iz0; iz <= iz1; iz++) {
        const rMinZ = iz * cs;
        const rMaxZ = rMinZ + cs;
        if (triangleOverlapsRect(ax, az, bx, bz, cx, cz, rMinX, rMaxX, rMinZ, rMaxZ)) {
          this.pushInterval(cellKey(ix, iz), minY, maxY);
        }
      }
    }
  }

  /** Sorts and merges overlapping intervals per cell. */
  finalize(): void {
    if (this.finalized) return;
    const cells = new Map<number, number[]>();
    this.raw.forEach((arr, key) => {
      const count = arr.length >> 1;
      if (count === 0) return;
      if (count === 1) {
        cells.set(key, arr);
        return;
      }

      if (count <= 12) {
        // Insertion-sort pairs in place; typical cells only hold 1-3 spans.
        for (let i = 2; i < arr.length; i += 2) {
          const lo = arr[i];
          const hi = arr[i + 1];
          let j = i - 2;
          while (j >= 0 && arr[j] > lo) {
            arr[j + 2] = arr[j];
            arr[j + 3] = arr[j + 1];
            j -= 2;
          }
          arr[j + 2] = lo;
          arr[j + 3] = hi;
        }
      } else {
        const order: number[] = new Array(count);
        for (let i = 0; i < count; i++) order[i] = i;
        order.sort((a, b) => arr[a * 2] - arr[b * 2]);
        const sorted: number[] = new Array(count * 2);
        for (let k = 0; k < count; k++) {
          const idx = order[k] * 2;
          sorted[k * 2] = arr[idx];
          sorted[k * 2 + 1] = arr[idx + 1];
        }
        arr.length = 0;
        for (let i = 0; i < sorted.length; i++) arr.push(sorted[i]);
      }

      // Merge overlapping spans in place.
      let curLo = arr[0];
      let curHi = arr[1];
      let w = 0;
      for (let i = 2; i < arr.length; i += 2) {
        const lo = arr[i];
        const hi = arr[i + 1];
        if (lo <= curHi + MERGE_EPS) {
          if (hi > curHi) curHi = hi;
        } else {
          arr[w++] = curLo;
          arr[w++] = curHi;
          curLo = lo;
          curHi = hi;
        }
      }
      arr[w++] = curLo;
      arr[w++] = curHi;
      arr.length = w;
      cells.set(key, arr);
    });
    this.cells = cells;
    this.raw = new Map();
    this.lastKey = NaN;
    this.lastArr = undefined;
    this.finalized = true;
  }

  get cellCount(): number {
    this.finalize();
    return this.cells.size;
  }

  get spanCount(): number {
    this.finalize();
    let total = 0;
    this.cells.forEach((arr) => {
      total += arr.length / 2;
    });
    return total;
  }

  // -------------------------------------------------------------------------
  // Queries
  // -------------------------------------------------------------------------

  private forEachOverlappingCell(
    x: number,
    z: number,
    radius: number,
    fn: (spans: number[]) => boolean
  ): boolean {
    this.finalize();
    const cs = this.cellSize;
    const ix0 = Math.floor((x - radius) / cs);
    const ix1 = Math.floor((x + radius) / cs);
    const iz0 = Math.floor((z - radius) / cs);
    const iz1 = Math.floor((z + radius) / cs);
    for (let ix = ix0; ix <= ix1; ix++) {
      const rMinX = ix * cs;
      const rMaxX = rMinX + cs;
      for (let iz = iz0; iz <= iz1; iz++) {
        const rMinZ = iz * cs;
        const rMaxZ = rMinZ + cs;
        if (!circleOverlapsRect(x, z, radius, rMinX, rMaxX, rMinZ, rMaxZ)) continue;
        const spans = this.cells.get(cellKey(ix, iz));
        if (!spans) continue;
        if (fn(spans)) return true;
      }
    }
    return false;
  }

  /**
   * True when a vertical capsule (feet at `feetY`) overlaps any solid span.
   * Spans whose top is within `stepUp` of the feet are treated as walkable
   * steps and do not block horizontal movement.
   */
  isBlocked(
    x: number,
    z: number,
    feetY: number,
    radius = PLAYER_RADIUS,
    stepUp = PLAYER_STEP_UP,
    height = PLAYER_HEIGHT
  ): boolean {
    const bodyTop = feetY + height;
    const stepTop = feetY + stepUp;
    return this.forEachOverlappingCell(x, z, radius, (spans) => {
      for (let i = 0; i < spans.length; i += 2) {
        const lo = spans[i];
        const hi = spans[i + 1];
        if (lo < bodyTop && hi > stepTop) return true;
      }
      return false;
    });
  }

  /**
   * Returns the highest solid top under the player's footprint that is at or
   * below `feetY + stepUp`, never lower than `baseFloorY`.
   *
   * Only spans whose bottom is at or below the feet count as support. Without
   * that check a thin overhead deck whose top happens to sit within `stepUp`
   * of the feet would teleport the pilgrim up through the slab.
   */
  sampleSupportHeight(
    x: number,
    z: number,
    feetY: number,
    baseFloorY: number,
    radius = PLAYER_RADIUS,
    stepUp = PLAYER_STEP_UP
  ): number {
    let best = baseFloorY;
    const maxTop = feetY + stepUp;
    this.forEachOverlappingCell(x, z, radius, (spans) => {
      for (let i = 0; i < spans.length; i += 2) {
        const lo = spans[i];
        const hi = spans[i + 1];
        if (lo > feetY + STEP_EPS) continue;
        if (hi <= maxTop && hi > best) best = hi;
      }
      return false;
    });
    return best;
  }

  /**
   * Resolves a vertical move from `fromY` to `toY` (feet heights) at a fixed
   * XZ position.
   *
   * - Falling: stops on the highest span top crossed between the two heights.
   * - Rising: clamps the head against the lowest span bottom crossed.
   *
   * This prevents fast falls from skipping through thin decks and prevents
   * jumps from passing up through bridges / roofs.
   */
  resolveVertical(
    x: number,
    z: number,
    fromY: number,
    toY: number,
    radius = PLAYER_RADIUS,
    height = PLAYER_HEIGHT
  ): VerticalResolution {
    if (toY < fromY) {
      let bestTop = -Infinity;
      const maxTop = fromY + STEP_EPS;
      this.forEachOverlappingCell(x, z, radius, (spans) => {
        for (let i = 0; i < spans.length; i += 2) {
          const hi = spans[i + 1];
          if (hi <= maxTop && hi >= toY && hi > bestTop) bestTop = hi;
        }
        return false;
      });
      if (bestTop > -Infinity) {
        return { y: bestTop, landed: true, hitCeiling: false };
      }
      return { y: toY, landed: false, hitCeiling: false };
    }

    if (toY > fromY) {
      const fromHead = fromY + height;
      const toHead = toY + height;
      let lowestCeiling = Infinity;
      this.forEachOverlappingCell(x, z, radius, (spans) => {
        for (let i = 0; i < spans.length; i += 2) {
          const lo = spans[i];
          if (lo >= fromHead - CEIL_EPS && lo < toHead && lo < lowestCeiling) {
            lowestCeiling = lo;
          }
        }
        return false;
      });
      if (lowestCeiling < Infinity) {
        return {
          y: Math.max(fromY, lowestCeiling - height),
          landed: false,
          hitCeiling: true,
        };
      }
      return { y: toY, landed: false, hitCeiling: false };
    }

    return { y: toY, landed: false, hitCeiling: false };
  }

  /**
   * Resolves horizontal movement from (fromX, fromZ) to (toX, toZ) using
   * axis-separated sliding: full move if clear, otherwise X-only then Z-only.
   *
   * The displacement is split into short substeps (at most half the pilgrim's
   * radius each) so high-speed dashes and fold boosts cannot tunnel through
   * thin walls or pillars.
   */
  resolveMove(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    feetY: number,
    radius = PLAYER_RADIUS,
    stepUp = PLAYER_STEP_UP,
    height = PLAYER_HEIGHT
  ): MoveResolution {
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    if (dx === 0 && dz === 0) {
      return { x: fromX, z: fromZ, hitX: false, hitZ: false };
    }
    const distance = Math.hypot(dx, dz);
    const maxSubstep = Math.max(0.08, radius * 0.5);
    const steps = Math.max(1, Math.ceil(distance / maxSubstep));
    let curX = fromX;
    let curZ = fromZ;
    let hitX = false;
    let hitZ = false;

    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const targetX = fromX + dx * t;
      const targetZ = fromZ + dz * t;
      if (!this.isBlocked(targetX, targetZ, feetY, radius, stepUp, height)) {
        curX = targetX;
        curZ = targetZ;
        continue;
      }
      let moved = false;
      if (targetX !== curX) {
        if (!this.isBlocked(targetX, curZ, feetY, radius, stepUp, height)) {
          curX = targetX;
          moved = true;
        } else {
          hitX = true;
        }
      }
      if (targetZ !== curZ) {
        if (!this.isBlocked(curX, targetZ, feetY, radius, stepUp, height)) {
          curZ = targetZ;
          moved = true;
        } else {
          hitZ = true;
        }
      }
      if (!moved) break;
    }

    return { x: curX, z: curZ, hitX, hitZ };
  }

  /**
   * Searches outward for the nearest unblocked spot. Used as a rescue when
   * loading a saved position that now lies inside a collider.
   */
  findFreeSpot(
    x: number,
    z: number,
    feetY: number,
    radius = PLAYER_RADIUS,
    stepUp = PLAYER_STEP_UP,
    height = PLAYER_HEIGHT,
    maxRadius = 6,
    floorAt?: (x: number, z: number) => number
  ): { x: number; z: number } | null {
    const blockedAt = (px: number, pz: number): boolean =>
      this.isBlocked(
        px,
        pz,
        floorAt ? floorAt(px, pz) : feetY,
        radius,
        stepUp,
        height
      );
    if (!blockedAt(x, z)) return { x, z };
    const dirs = 16;
    for (let r = 0.5; r <= maxRadius; r += 0.5) {
      for (let d = 0; d < dirs; d++) {
        const ang = (d / dirs) * Math.PI * 2;
        const nx = x + Math.cos(ang) * r;
        const nz = z + Math.sin(ang) * r;
        if (!blockedAt(nx, nz)) {
          return { x: nx, z: nz };
        }
      }
    }
    return null;
  }

  // -------------------------------------------------------------------------
  // Scene-graph voxelization
  // -------------------------------------------------------------------------

  /**
   * Bakes a THREE.Object3D hierarchy into static collision spans.
   * Subtrees flagged `userData.noCollide = true` (dynamic NPCs, creatures,
   * rotating orreries, hidden groups) and non-solid materials are skipped.
   */
  static fromSceneGraph(root: THREE.Object3D, options: VoxelizeOptions = {}): CollisionWorld {
    const cw = new CollisionWorld(options.cellSize ?? DEFAULT_CELL_SIZE);
    const geoBoxCache = new WeakMap<THREE.BufferGeometry, THREE.Box3>();
    const localBox = new THREE.Box3();
    const worldBox = new THREE.Box3();
    const instanceMatrix = new THREE.Matrix4();
    const combinedMatrix = new THREE.Matrix4();
    const corner = new THREE.Vector3();
    const va = new THREE.Vector3();
    const vb = new THREE.Vector3();
    const vc = new THREE.Vector3();
    const cache = geoBoxCache;

    const getGeoBox = (geo: THREE.BufferGeometry): THREE.Box3 => {
      let box = cache.get(geo);
      if (!box) {
        if (!geo.boundingBox) geo.computeBoundingBox();
        box = geo.boundingBox ? geo.boundingBox.clone() : new THREE.Box3();
        cache.set(geo, box);
      }
      localBox.copy(box);
      return localBox;
    };

    const expandWorldBoxByMatrix = (matrix: THREE.Matrix4): void => {
      worldBox.makeEmpty();
      for (let i = 0; i < 8; i++) {
        corner.set(
          i & 1 ? localBox.max.x : localBox.min.x,
          i & 2 ? localBox.max.y : localBox.min.y,
          i & 4 ? localBox.max.z : localBox.min.z
        ).applyMatrix4(matrix);
        worldBox.expandByPoint(corner);
      }
    };

    const isSolidMaterial = (mat: THREE.Material | THREE.Material[]): boolean => {
      const list = Array.isArray(mat) ? mat : [mat];
      for (let i = 0; i < list.length; i++) {
        const m = list[i];
        if (!m) return false;
        if (m.visible === false) return false;
        if ((m as THREE.ShaderMaterial).isShaderMaterial) return false;
        if (m.transparent) return false;
        if (m.blending !== THREE.NormalBlending) return false;
        if (m.depthWrite === false) return false;
        if (m.userData && m.userData.noCollide) return false;
      }
      return true;
    };

    const rasterizeGeometry = (geo: THREE.BufferGeometry, matrix: THREE.Matrix4): void => {
      const posAttr = geo.attributes.position as THREE.BufferAttribute | undefined;
      if (!posAttr) return;
      const index = geo.index;
      const triCount = index ? Math.floor(index.count / 3) : Math.floor(posAttr.count / 3);
      for (let t = 0; t < triCount; t++) {
        let i0: number;
        let i1: number;
        let i2: number;
        if (index) {
          i0 = index.getX(t * 3);
          i1 = index.getX(t * 3 + 1);
          i2 = index.getX(t * 3 + 2);
        } else {
          i0 = t * 3;
          i1 = t * 3 + 1;
          i2 = t * 3 + 2;
        }
        va.fromBufferAttribute(posAttr, i0).applyMatrix4(matrix);
        vb.fromBufferAttribute(posAttr, i1).applyMatrix4(matrix);
        vc.fromBufferAttribute(posAttr, i2).applyMatrix4(matrix);
        cw.addWorldTriangle(
          va.x,
          va.y,
          va.z,
          vb.x,
          vb.y,
          vb.z,
          vc.x,
          vc.y,
          vc.z
        );
      }
    };

    const shouldSkipByBounds = (): boolean => {
      const sizeX = worldBox.max.x - worldBox.min.x;
      const sizeY = worldBox.max.y - worldBox.min.y;
      const sizeZ = worldBox.max.z - worldBox.min.z;
      if (Math.max(sizeX, sizeZ) < MIN_FOOTPRINT) return true;
      if (sizeY < MIN_HEIGHT) return true;
      const cx = (worldBox.min.x + worldBox.max.x) * 0.5;
      const cz = (worldBox.min.z + worldBox.max.z) * 0.5;
      // Fully buried underground geometry cannot affect the pilgrim.
      if (worldBox.max.y < groundHeightAt(cx, cz) - MIN_BURIED_DEPTH) return true;
      return false;
    };

    const addCylinderProxy = (hint: CollisionCylinderHint, matrix: THREE.Matrix4): void => {
      const e = matrix.elements;
      const sx = Math.hypot(e[0], e[1], e[2]);
      const sy = Math.hypot(e[4], e[5], e[6]);
      const sz = Math.hypot(e[8], e[9], e[10]);
      if (sx < 0.05 || sy < 0.05 || sz < 0.05) return;
      const wx = e[12];
      const wz = e[14];
      const y0 = hint.yOffset ?? 0;
      const y1 = y0 + hint.height;
      // Upright proxies: local Y maps to world Y through the matrix's Y column.
      const wy0 = e[5] * y0 + e[13];
      const wy1 = e[5] * y1 + e[13];
      const minY = Math.min(wy0, wy1);
      const maxY = Math.max(wy0, wy1);
      if (maxY < groundHeightAt(wx, wz) - MIN_BURIED_DEPTH) return;
      const radius = hint.radius * (sx + sz) * 0.5;
      cw.addCylinder(wx, wz, radius, minY, maxY);
    };

    const visit = (obj: THREE.Object3D): void => {
      if (obj.userData && obj.userData.noCollide) return;
      if (!obj.visible) return;
      if (options.includeObject && !options.includeObject(obj)) return;

      const isInstanced = Boolean((obj as THREE.InstancedMesh).isInstancedMesh);
      const cylinderHint = obj.userData
        ? (obj.userData.collisionCylinder as CollisionCylinderHint | undefined)
        : undefined;
      const meshForBounds = (obj as THREE.Mesh).isMesh ? (obj as THREE.Mesh) : null;
      const boxHint = meshForBounds
        ? obj.userData?.collisionBox ?? meshForBounds.geometry?.userData?.collisionBox
        : undefined;
      let proxyHandled = false;

      if (cylinderHint && Number.isFinite(cylinderHint.radius) && Number.isFinite(cylinderHint.height)) {
        if (isInstanced) {
          const inst = obj as THREE.InstancedMesh;
          for (let i = 0; i < inst.count; i++) {
            inst.getMatrixAt(i, instanceMatrix);
            combinedMatrix.multiplyMatrices(inst.matrixWorld, instanceMatrix);
            addCylinderProxy(cylinderHint, combinedMatrix);
          }
        } else {
          addCylinderProxy(cylinderHint, obj.matrixWorld);
        }
        proxyHandled = true;
      } else if (boxHint === 'bounds' && meshForBounds) {
        const geo = meshForBounds.geometry;
        if (geo && !(meshForBounds as unknown as THREE.SkinnedMesh).isSkinnedMesh) {
          getGeoBox(geo);
          const addBoundsBox = (matrix: THREE.Matrix4): void => {
            expandWorldBoxByMatrix(matrix);
            const sx = worldBox.max.x - worldBox.min.x;
            const sy = worldBox.max.y - worldBox.min.y;
            const sz = worldBox.max.z - worldBox.min.z;
            if (Math.max(sx, sz) < MIN_FOOTPRINT || sy < MIN_HEIGHT) return;
            const cx = (worldBox.min.x + worldBox.max.x) * 0.5;
            const cz = (worldBox.min.z + worldBox.max.z) * 0.5;
            if (worldBox.max.y < groundHeightAt(cx, cz) - MIN_BURIED_DEPTH) return;
            cw.addBox(cx, cz, sx * 0.5, sz * 0.5, worldBox.min.y, worldBox.max.y, 0);
          };
          if (isInstanced) {
            const inst = obj as THREE.InstancedMesh;
            for (let i = 0; i < inst.count; i++) {
              inst.getMatrixAt(i, instanceMatrix);
              combinedMatrix.multiplyMatrices(inst.matrixWorld, instanceMatrix);
              addBoundsBox(combinedMatrix);
            }
          } else {
            addBoundsBox(obj.matrixWorld);
          }
          proxyHandled = true;
        }
      }

      if (isInstanced && !proxyHandled) {
        const inst = obj as THREE.InstancedMesh;
        const mat = inst.material;
        if (mat && isSolidMaterial(mat)) {
          const geo = inst.geometry;
          if (geo && !(inst as unknown as THREE.SkinnedMesh).isSkinnedMesh) {
            const local = getGeoBox(geo).clone();
            localBox.copy(local);
            for (let i = 0; i < inst.count; i++) {
              inst.getMatrixAt(i, instanceMatrix);
              combinedMatrix.multiplyMatrices(inst.matrixWorld, instanceMatrix);
              expandWorldBoxByMatrix(combinedMatrix);
              if (shouldSkipByBounds()) continue;
              rasterizeGeometry(geo, combinedMatrix);
            }
          }
        }
      } else if (!isInstanced && !proxyHandled && (obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const mat = mesh.material;
        if (mat && isSolidMaterial(mat)) {
          const geo = mesh.geometry;
          if (geo && !(mesh as unknown as THREE.SkinnedMesh).isSkinnedMesh) {
            getGeoBox(geo);
            expandWorldBoxByMatrix(mesh.matrixWorld);
            if (!shouldSkipByBounds()) {
              rasterizeGeometry(geo, mesh.matrixWorld);
            }
          }
        }
      }

      for (let i = 0; i < obj.children.length; i++) {
        visit(obj.children[i]);
      }
    };

    root.updateMatrixWorld(true);
    visit(root);
    cw.finalize();
    return cw;
  }
}
