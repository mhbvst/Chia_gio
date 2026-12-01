import type { XiangqiBoard, XiangqiColor, XiangqiPieceType } from './XiangqiTypes';

const PIECE_TYPES: XiangqiPieceType[] = [
  'king',
  'advisor',
  'elephant',
  'rook',
  'knight',
  'cannon',
  'pawn',
];

function pieceIndex(color: XiangqiColor, type: XiangqiPieceType): number {
  const base = color === 'red' ? 0 : 7;
  return base + PIECE_TYPES.indexOf(type);
}

// Deterministic 64-bit PRNG (SplitMix64) for cross-session stable Zobrist keys
function createSplitMix64(seed: bigint): () => bigint {
  let state = seed;
  return () => {
    state = (state + 0x9e3779b97f4a7c15n) & 0xffffffffffffffffn;
    let z = state;
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & 0xffffffffffffffffn;
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & 0xffffffffffffffffn;
    return (z ^ (z >> 31n)) & 0xffffffffffffffffn;
  };
}

const rand64 = createSplitMix64(0x5849414e4751495fn);

// 14 piece kinds x 90 intersections
const ZOBRIST_PIECES: bigint[][] = Array.from({ length: 14 }, () =>
  Array.from({ length: 90 }, () => rand64())
);
const ZOBRIST_BLACK_TURN: bigint = rand64();

export function computeZobristHash(board: XiangqiBoard, turn: XiangqiColor): bigint {
  let h = turn === 'black' ? ZOBRIST_BLACK_TURN : 0n;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p) continue;
      const idx = pieceIndex(p.color, p.type);
      h ^= ZOBRIST_PIECES[idx][r * 9 + c];
    }
  }
  return h;
}

export function getZobristPieceKey(
  color: XiangqiColor,
  type: XiangqiPieceType,
  row: number,
  col: number
): bigint {
  return ZOBRIST_PIECES[pieceIndex(color, type)][row * 9 + col];
}

export function getZobristTurnKey(): bigint {
  return ZOBRIST_BLACK_TURN;
}
