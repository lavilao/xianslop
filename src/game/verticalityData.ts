import { groundHeightAt, pathCenterXAtZ } from './worldData';

export type PlatformStyle =
  | 'aqueduct'
  | 'karst_peak'
  | 'wood_rope'
  | 'jade_slab'
  | 'lotus_deck'
  | 'obsidian_slab'
  | 'cloud_stone';

export interface WalkablePlatform {
  id: string;
  realmIndex: number;
  x: number;
  z: number;
  /** Deck top elevation relative to groundHeightAt(x, z) OR absolute if `absoluteY` is true */
  yOffset: number;
  absoluteY?: boolean;
  /** Half-width along local X axis */
  halfW: number;
  /** Half-depth along local Z axis */
  halfD: number;
  /** Rotation around Y in radians */
  yaw?: number;
  /** Thickness of the deck slab for step-up / head clearance checks */
  thickness: number;
  style: PlatformStyle;
  /** Optional puzzle ID required before this platform manifests / becomes solid */
  requiresPuzzleId?: string;
  /** Optional visual hint: draw waterfall mist ribbon off the cliff/peak */
  hasWaterfall?: boolean;
  /** Optional visual hint: spawn clinging gnarled pines around edge */
  hasPines?: boolean;
  /** Optional stone stairs connecting lower ground to this platform */
  hasStairs?: boolean;
}

export interface VerticalitySupport {
  y: number;
  platformId: string | null;
}

const _mCx = pathCenterXAtZ(464);
const _sCx = pathCenterXAtZ(222);
const _xCx = pathCenterXAtZ(-125);
const _iCx = pathCenterXAtZ(-415);
const _dCx = pathCenterXAtZ(-705);
const _vCx = pathCenterXAtZ(-985);
const _eCx = pathCenterXAtZ(-1265);
const _tCx = pathCenterXAtZ(-1545);
const _oCx = pathCenterXAtZ(-1830);

export const WALKABLE_PLATFORMS: WalkablePlatform[] = [
  // === REALM 0: MORTAL VALLEY (z: 560..280) — High Aqueduct Overlook, Cliff Stair & Waterfall Ledge ===
  {
    id: 'mortal-aqueduct-span',
    realmIndex: 0,
    x: _mCx,
    z: 464,
    yOffset: 10.5,
    halfW: 20,
    halfD: 3.1,
    thickness: 1.4,
    style: 'aqueduct',
  },
  {
    id: 'mortal-cliff-landing',
    realmIndex: 0,
    x: _mCx - 22,
    z: 464,
    yOffset: 10.5,
    halfW: 5.5,
    halfD: 5.5,
    thickness: 1.6,
    style: 'cloud_stone',
    hasStairs: true,
    hasPines: true,
  },
  {
    id: 'mortal-observatory-deck',
    realmIndex: 0,
    x: _mCx - 34,
    z: 388,
    yOffset: 12.0,
    halfW: 6.5,
    halfD: 6.5,
    thickness: 1.8,
    style: 'karst_peak',
    hasPines: true,
  },
  {
    id: 'mortal-bottle-ledge',
    realmIndex: 0,
    x: _mCx + 24,
    z: 438,
    yOffset: 8.5,
    halfW: 5.2,
    halfD: 4.8,
    thickness: 1.6,
    style: 'karst_peak',
    hasWaterfall: true,
    hasPines: true,
  },

  // === REALM 1: SPIRITUAL MOUNTAIN (z: 280..0) — Floating Karst Peaks & Catenary Suspension Sky-Bridge ===
  {
    id: 'spirit-west-peak',
    realmIndex: 1,
    x: _sCx - 21,
    z: 205,
    yOffset: 12.5,
    halfW: 7.5,
    halfD: 7.5,
    thickness: 2.2,
    style: 'karst_peak',
    hasWaterfall: true,
    hasPines: true,
  },
  {
    id: 'spirit-east-peak',
    realmIndex: 1,
    x: _sCx + 21,
    z: 205,
    yOffset: 12.5,
    halfW: 7.5,
    halfD: 7.5,
    thickness: 2.2,
    style: 'karst_peak',
    hasWaterfall: true,
    hasPines: true,
  },
  {
    id: 'spirit-sky-bridge',
    realmIndex: 1,
    x: _sCx,
    z: 205,
    yOffset: 12.5,
    halfW: 15.0,
    halfD: 2.5,
    thickness: 0.9,
    style: 'wood_rope',
  },
  {
    id: 'spirit-weiqi-spire',
    realmIndex: 1,
    x: _sCx + 29,
    z: 142,
    yOffset: 17.0,
    halfW: 6.2,
    halfD: 6.2,
    thickness: 2.2,
    style: 'karst_peak',
    hasPines: true,
  },
  {
    id: 'spirit-sunmoon-bridge',
    realmIndex: 1,
    x: _sCx,
    z: 142,
    yOffset: 17.0,
    halfW: 23.0,
    halfD: 2.4,
    thickness: 0.85,
    style: 'jade_slab',
    requiresPuzzleId: 'puzzle-sun-moon-mirrors',
  },

  // === REALM 2: XUAN HEAVENS (z: 0..-280) — High Catwalks & Bell Overlook ===
  {
    id: 'xuan-west-catwalk',
    realmIndex: 2,
    x: _xCx - 17,
    z: -125,
    yOffset: 14.0,
    halfW: 6.0,
    halfD: 12.0,
    thickness: 1.4,
    style: 'cloud_stone',
    hasPines: true,
  },
  {
    id: 'xuan-suspension-bridge',
    realmIndex: 2,
    x: _xCx,
    z: -125,
    yOffset: 14.0,
    halfW: 12.5,
    halfD: 2.4,
    thickness: 0.85,
    style: 'wood_rope',
  },
  {
    id: 'xuan-east-overlook',
    realmIndex: 2,
    x: _xCx + 17,
    z: -125,
    yOffset: 14.0,
    halfW: 6.0,
    halfD: 8.5,
    thickness: 1.8,
    style: 'karst_peak',
    hasWaterfall: true,
  },

  // === REALM 3: SHATTERED IMMORTAL COSMOS (z: -280..-560) — Spiral Floating Archipelago Ascent ===
  {
    id: 'immortal-spiral-1',
    realmIndex: 3,
    x: _iCx - 16,
    z: -395,
    yOffset: 7.5,
    halfW: 6.0,
    halfD: 6.0,
    thickness: 1.8,
    style: 'jade_slab',
  },
  {
    id: 'immortal-spiral-2',
    realmIndex: 3,
    x: _iCx + 14,
    z: -415,
    yOffset: 13.5,
    halfW: 6.0,
    halfD: 6.0,
    thickness: 1.8,
    style: 'jade_slab',
  },
  {
    id: 'immortal-spiral-3',
    realmIndex: 3,
    x: _iCx - 10,
    z: -435,
    yOffset: 19.5,
    halfW: 6.5,
    halfD: 6.5,
    thickness: 1.9,
    style: 'jade_slab',
  },
  {
    id: 'immortal-titan-blade-isle',
    realmIndex: 3,
    x: _iCx + 24,
    z: -446,
    yOffset: 22.0,
    halfW: 7.2,
    halfD: 7.2,
    thickness: 2.2,
    style: 'karst_peak',
  },

  // === REALM 4: DIVINE REALM (z: -560..-860) — High Celestial Arch ===
  {
    id: 'divine-high-arch',
    realmIndex: 4,
    x: _dCx,
    z: -705,
    yOffset: 15.0,
    halfW: 16.0,
    halfD: 3.4,
    thickness: 1.3,
    style: 'jade_slab',
  },
  {
    id: 'divine-west-belvedere',
    realmIndex: 4,
    x: _dCx - 21,
    z: -705,
    yOffset: 15.0,
    halfW: 6.2,
    halfD: 6.2,
    thickness: 1.8,
    style: 'lotus_deck',
  },

  // === REALM 5: VOID SEA (z: -860..-1140) — Starlit Deck ===
  {
    id: 'void-star-deck',
    realmIndex: 5,
    x: _vCx + 18,
    z: -985,
    yOffset: 11.5,
    halfW: 7.5,
    halfD: 7.5,
    thickness: 1.5,
    style: 'obsidian_slab',
  },
  {
    id: 'void-star-bridge',
    realmIndex: 5,
    x: _vCx,
    z: -985,
    yOffset: 11.5,
    halfW: 13.0,
    halfD: 2.3,
    thickness: 0.9,
    style: 'wood_rope',
  },

  // === REALM 6: EMBER WASTES (z: -1140..-1420) — Phoenix Lookout & Puzzle Bell Slabs ===
  {
    id: 'ember-phoenix-lookout',
    realmIndex: 6,
    x: _eCx - 20,
    z: -1265,
    yOffset: 14.0,
    halfW: 7.2,
    halfD: 7.2,
    thickness: 2.0,
    style: 'obsidian_slab',
  },
  {
    id: 'ember-bell-bridge',
    realmIndex: 6,
    x: _eCx,
    z: -1265,
    yOffset: 14.0,
    halfW: 15.5,
    halfD: 2.6,
    thickness: 0.9,
    style: 'jade_slab',
    requiresPuzzleId: 'puzzle-ember-bells',
  },

  // === REALM 7: TRIBULATION PEAKS (z: -1420..-1700) — Cliff Tiers ===
  {
    id: 'trib-tier-west',
    realmIndex: 7,
    x: _tCx - 16,
    z: -1545,
    yOffset: 12.0,
    halfW: 6.5,
    halfD: 6.5,
    thickness: 1.9,
    style: 'obsidian_slab',
  },
  {
    id: 'trib-tier-east',
    realmIndex: 7,
    x: _tCx + 16,
    z: -1565,
    yOffset: 18.0,
    halfW: 6.5,
    halfD: 6.5,
    thickness: 1.9,
    style: 'obsidian_slab',
  },

  // === REALM 8: ORIGIN SANCTUM (z: -1700..-1980) — Lotus Cloud Ring ===
  {
    id: 'origin-lotus-ring-w',
    realmIndex: 8,
    x: _oCx - 18,
    z: -1830,
    yOffset: 10.5,
    halfW: 6.8,
    halfD: 6.8,
    thickness: 1.3,
    style: 'lotus_deck',
  },
  {
    id: 'origin-lotus-ring-e',
    realmIndex: 8,
    x: _oCx + 18,
    z: -1830,
    yOffset: 10.5,
    halfW: 6.8,
    halfD: 6.8,
    thickness: 1.3,
    style: 'lotus_deck',
  },
];

export function getPlatformWorldY(p: WalkablePlatform): number {
  return p.absoluteY ? p.yOffset : groundHeightAt(p.x, p.z) + p.yOffset;
}

/**
 * Returns the highest walkable floor directly beneath the player (terrain OR an active elevated platform
 * whose deck top is below `currentY + stepUpAllowance`). This lets players walk freely *underneath*
 * aqueducts & sky-bridges while landing solidly *on top* of them when descending from above.
 */
export function sampleWalkableHeight(
  x: number,
  z: number,
  currentY: number,
  baseGroundY: number,
  solvedPuzzleIds: ReadonlyArray<string>,
  stepUpAllowance = 1.65
): number {
  let bestY = baseGroundY;

  for (let i = 0; i < WALKABLE_PLATFORMS.length; i++) {
    const p = WALKABLE_PLATFORMS[i];
    if (p.requiresPuzzleId && !solvedPuzzleIds.includes(p.requiresPuzzleId)) {
      continue;
    }

    let dx = x - p.x;
    let dz = z - p.z;
    if (p.yaw) {
      const c = Math.cos(-p.yaw);
      const s = Math.sin(-p.yaw);
      const rx = dx * c - dz * s;
      const rz = dx * s + dz * c;
      dx = rx;
      dz = rz;
    }

    if (Math.abs(dx) <= p.halfW && Math.abs(dz) <= p.halfD) {
      const topY = getPlatformWorldY(p);
      if (currentY >= topY - stepUpAllowance && topY > bestY) {
        bestY = topY;
      }
    }
  }

  return bestY;
}
