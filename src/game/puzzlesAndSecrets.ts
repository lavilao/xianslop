import { groundHeightAt, pathCenterXAtZ } from './worldData';

export interface PuzzleNode {
  id: string;
  x: number;
  z: number;
  yOffset: number;
  colorHex: number;
}

export interface WorldPuzzleDef {
  id: string;
  realmIndex: number;
  nodes: PuzzleNode[];
  activateRadius: number;
  /** Bonus spirit updraft spawned once the puzzle is solved */
  unlockUpdraft: {
    x: number;
    z: number;
    radius: number;
    height: number;
    liftAccel: number;
  };
}

export type EasterEggKind =
  | 'green_bottle'
  | 'weiqi_table'
  | 'broken_titan_blade'
  | 'void_bell'
  | 'nine_ring_conduit';

export interface EasterEggDef {
  id: string;
  realmIndex: number;
  kind: EasterEggKind;
  x: number;
  z: number;
  yOffset: number;
  discoverRadius: number;
}

const _mCx = pathCenterXAtZ(464);
const _sCx = pathCenterXAtZ(205);
const _iCx = pathCenterXAtZ(-446);
const _vCx = pathCenterXAtZ(-985);
const _eCx = pathCenterXAtZ(-1265);
const _oCx = pathCenterXAtZ(-1830);

export const WORLD_PUZZLES: WorldPuzzleDef[] = [
  {
    id: 'puzzle-nine-ring-seal',
    realmIndex: 0,
    activateRadius: 8.5,
    nodes: [
      { id: 'nr-1', x: _mCx - 12, z: 472, yOffset: 1.4, colorHex: 0x7ef9e0 },
      { id: 'nr-2', x: _mCx + 12, z: 472, yOffset: 1.4, colorHex: 0x7ef9e0 },
      { id: 'nr-3', x: _mCx, z: 454, yOffset: 1.4, colorHex: 0xffe08a },
    ],
    unlockUpdraft: {
      x: _mCx - 17,
      z: 464,
      radius: 4.5,
      height: 18,
      liftAccel: 26,
    },
  },
  {
    id: 'puzzle-sun-moon-mirrors',
    realmIndex: 1,
    activateRadius: 9.0,
    nodes: [
      { id: 'sm-1', x: _sCx - 19, z: 148, yOffset: 1.6, colorHex: 0x9efbe6 },
      { id: 'sm-2', x: _sCx + 19, z: 148, yOffset: 1.6, colorHex: 0xffe08a },
      { id: 'sm-3', x: _sCx, z: 132, yOffset: 1.6, colorHex: 0xc4b5fd },
    ],
    unlockUpdraft: {
      x: _sCx - 14,
      z: 142,
      radius: 5.0,
      height: 24,
      liftAccel: 28,
    },
  },
  {
    id: 'puzzle-ember-bells',
    realmIndex: 6,
    activateRadius: 9.5,
    nodes: [
      { id: 'eb-1', x: _eCx - 14, z: -1258, yOffset: 1.8, colorHex: 0xff9f43 },
      { id: 'eb-2', x: _eCx + 14, z: -1258, yOffset: 1.8, colorHex: 0xff6b6b },
      { id: 'eb-3', x: _eCx, z: -1274, yOffset: 1.8, colorHex: 0xffe08a },
    ],
    unlockUpdraft: {
      x: _eCx - 13,
      z: -1265,
      radius: 5.2,
      height: 22,
      liftAccel: 27,
    },
  },
];

export const SECRET_EASTER_EGGS: EasterEggDef[] = [
  {
    id: 'egg-green-bottle',
    realmIndex: 0,
    kind: 'green_bottle',
    x: _mCx + 24,
    z: 438,
    yOffset: 9.8,
    discoverRadius: 5.5,
  },
  {
    id: 'egg-weiqi-table',
    realmIndex: 1,
    kind: 'weiqi_table',
    x: pathCenterXAtZ(142) + 29,
    z: 142,
    yOffset: 17.6,
    discoverRadius: 5.8,
  },
  {
    id: 'egg-broken-titan-blade',
    realmIndex: 3,
    kind: 'broken_titan_blade',
    x: _iCx + 24,
    z: -446,
    yOffset: 22.8,
    discoverRadius: 7.0,
  },
  {
    id: 'egg-void-bell',
    realmIndex: 5,
    kind: 'void_bell',
    x: _vCx + 18,
    z: -985,
    yOffset: 12.6,
    discoverRadius: 6.5,
  },
  {
    id: 'egg-nine-ring-conduit',
    realmIndex: 8,
    kind: 'nine_ring_conduit',
    x: _oCx - 18,
    z: -1830,
    yOffset: 11.4,
    discoverRadius: 6.8,
  },
];

export interface PuzzlePulseResult {
  activatedNodeId: string | null;
  solvedPuzzleId: string | null;
}

/**
 * Fires a silent Spirit Pulse check against nearby puzzle nodes.
 * Mutates `activatedNodeIds` / `solvedPuzzleIds` only on genuine new activations.
 */
export function activatePuzzlePulse(
  px: number,
  pz: number,
  activatedNodeIds: string[],
  solvedPuzzleIds: string[],
  radiusScale = 1.0
): PuzzlePulseResult {
  for (let i = 0; i < WORLD_PUZZLES.length; i++) {
    const puzzle = WORLD_PUZZLES[i];
    if (solvedPuzzleIds.includes(puzzle.id)) continue;

    const r = puzzle.activateRadius * radiusScale;
    for (let j = 0; j < puzzle.nodes.length; j++) {
      const node = puzzle.nodes[j];
      if (activatedNodeIds.includes(node.id)) continue;

      const dist = Math.hypot(px - node.x, pz - node.z);
      if (dist <= r) {
        activatedNodeIds.push(node.id);
        const allLit = puzzle.nodes.every((n) => activatedNodeIds.includes(n.id));
        if (allLit) {
          solvedPuzzleIds.push(puzzle.id);
          return { activatedNodeId: node.id, solvedPuzzleId: puzzle.id };
        }
        return { activatedNodeId: node.id, solvedPuzzleId: null };
      }
    }
  }

  return { activatedNodeId: null, solvedPuzzleId: null };
}

export function getPuzzleNodeWorldY(node: PuzzleNode): number {
  return groundHeightAt(node.x, node.z) + node.yOffset;
}
