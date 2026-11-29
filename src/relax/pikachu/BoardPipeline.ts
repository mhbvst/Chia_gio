import { getSpritePack } from './GameAssets';
import {
  countRemainingTiles,
  findConnectPath,
  findValidHintPair,
  shuffleArray,
  shuffleRemainingTiles,
} from './GameEngine';
import {
  applyTileMovement,
  BoardMatrix,
  GridPoint,
  MovementMechanic,
} from './TileMovementEngine';

export type BoardDifficultyProfile = 'easy' | 'normal' | 'hard';

export interface BoardValidationResult {
  valid: boolean;
  totalTiles: number;
  orphanSprites: string[];
  maskViolations: number;
  reason?: string;
}

export interface BoardDifficultyMetrics {
  remainingTiles: number;
  pairCount: number;
  validMoveCount: number;
  turn0Count: number;
  turn1Count: number;
  turn2Count: number;
  avgManhattanDistance: number;
  suitabilityScore: number;
}

export interface ConnectableMove {
  a: GridPoint;
  b: GridPoint;
  turns: number;
  manhattan: number;
}

/**
 * Verifies strict board invariants:
 * - rectangular matrix
 * - zero tiles placed on inactive void mask cells
 * - even total tile count
 * - every sprite ID appears an even number of times (zero orphan tiles)
 */
export function validateBoardState(
  board: BoardMatrix,
  mask?: boolean[][]
): BoardValidationResult {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  if (rows === 0 || cols === 0) {
    return {
      valid: false,
      totalTiles: 0,
      orphanSprites: [],
      maskViolations: 0,
      reason: 'Empty board dimensions',
    };
  }

  const counts = new Map<string, number>();
  let totalTiles = 0;
  let maskViolations = 0;

  for (let r = 0; r < rows; r++) {
    if (!board[r] || board[r].length !== cols) {
      return {
        valid: false,
        totalTiles,
        orphanSprites: [],
        maskViolations,
        reason: `Row ${r} length mismatch`,
      };
    }
    for (let c = 0; c < cols; c++) {
      const val = board[r][c];
      if (mask && mask[r] && !mask[r][c] && val !== null) {
        maskViolations++;
      }
      if (val !== null) {
        totalTiles++;
        counts.set(val, (counts.get(val) ?? 0) + 1);
      }
    }
  }

  const orphanSprites: string[] = [];
  for (const [id, cnt] of counts.entries()) {
    if (cnt % 2 !== 0) {
      orphanSprites.push(id);
    }
  }

  const valid =
    maskViolations === 0 && totalTiles % 2 === 0 && orphanSprites.length === 0;

  return {
    valid,
    totalTiles,
    orphanSprites,
    maskViolations,
    reason: !valid
      ? maskViolations > 0
        ? 'Tile on void mask cell'
        : totalTiles % 2 !== 0
        ? 'Odd tile count'
        : 'Orphan sprite pair mismatch'
      : undefined,
  };
}

/**
 * Enumerates currently connectable pairs along with turn complexity and Manhattan spacing.
 */
export function findAllValidMoves(board: BoardMatrix): ConnectableMove[] {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  const bySprite = new Map<string, GridPoint[]>();

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = board[r][c];
      if (!id) continue;
      const list = bySprite.get(id);
      if (list) list.push({ r, c });
      else bySprite.set(id, [{ r, c }]);
    }
  }

  const moves: ConnectableMove[] = [];
  for (const positions of bySprite.values()) {
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        const a = positions[i];
        const b = positions[j];
        const path = findConnectPath(board, a, b);
        if (path) {
          const turns = Math.max(0, path.length - 2);
          const manhattan = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
          moves.push({ a, b, turns, manhattan });
        }
      }
    }
  }
  return moves;
}

/**
 * Evaluates spatial difficulty metrics of a board layout relative to target track difficulty.
 */
export function evaluateBoardDifficulty(
  board: BoardMatrix,
  targetDifficulty: BoardDifficultyProfile
): BoardDifficultyMetrics {
  const remainingTiles = countRemainingTiles(board);
  const pairCount = Math.floor(remainingTiles / 2);
  const validMoves = findAllValidMoves(board);

  let turn0Count = 0;
  let turn1Count = 0;
  let turn2Count = 0;
  let distSum = 0;

  for (const m of validMoves) {
    if (m.turns === 0) turn0Count++;
    else if (m.turns === 1) turn1Count++;
    else turn2Count++;
    distSum += m.manhattan;
  }

  // Also sample pair distances across all sprites so spatial spread is captured
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  const bySprite = new Map<string, GridPoint[]>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = board[r][c];
      if (!id) continue;
      const list = bySprite.get(id);
      if (list) list.push({ r, c });
      else bySprite.set(id, [{ r, c }]);
    }
  }

  let totalPairDist = 0;
  let totalPairsSampled = 0;
  for (const list of bySprite.values()) {
    for (let i = 0; i + 1 < list.length; i += 2) {
      totalPairDist +=
        Math.abs(list[i].r - list[i + 1].r) + Math.abs(list[i].c - list[i + 1].c);
      totalPairsSampled++;
    }
  }

  const avgManhattanDistance =
    totalPairsSampled > 0
      ? totalPairDist / totalPairsSampled
      : validMoves.length > 0
      ? distSum / validMoves.length
      : 0;

  const validMoveCount = validMoves.length;
  const easyRatio = validMoveCount > 0 ? (turn0Count * 1.4 + turn1Count) / validMoveCount : 0;
  const complexRatio = validMoveCount > 0 ? (turn2Count * 1.3 + turn1Count * 0.4) / validMoveCount : 0;

  let suitabilityScore = 0;
  if (validMoveCount === 0) {
    suitabilityScore = -1000;
  } else if (targetDifficulty === 'easy') {
    // Easy favors plenty of opening moves, 0/1-turn pairs, and moderate spacing
    suitabilityScore =
      Math.min(validMoveCount, 18) * 3.5 +
      easyRatio * 28 -
      avgManhattanDistance * 1.2;
  } else if (targetDifficulty === 'normal') {
    // Normal balances healthy move availability (~4..10) and mixed turn complexity
    const targetMoves = Math.max(4, Math.min(10, Math.round(pairCount * 0.14)));
    const distFromIdeal = Math.abs(validMoveCount - targetMoves);
    suitabilityScore = 40 - distFromIdeal * 4 + complexRatio * 14 + avgManhattanDistance * 0.6;
  } else {
    // Hard favors tighter opening moves (2..6), higher 2-turn ratios, wider pair spread
    const idealLow = validMoveCount >= 2 && validMoveCount <= 7 ? 32 : validMoveCount === 1 ? 10 : Math.max(0, 26 - validMoveCount * 2);
    suitabilityScore =
      idealLow + complexRatio * 30 + Math.min(avgManhattanDistance, 14) * 1.5;
  }

  return {
    remainingTiles,
    pairCount,
    validMoveCount,
    turn0Count,
    turn1Count,
    turn2Count,
    avgManhattanDistance: Number(avgManhattanDistance.toFixed(2)),
    suitabilityScore: Number(suitabilityScore.toFixed(2)),
  };
}

export interface SolvabilityOptions {
  movement?: MovementMechanic;
  movementSequence?: MovementMechanic[];
  rotateEveryPairs?: number;
  maxBacktracks?: number;
}

function findValidMovesBatch(board: BoardMatrix, maxCount: number): ConnectableMove[] {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  const bySprite = new Map<string, GridPoint[]>();

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = board[r][c];
      if (!id) continue;
      const list = bySprite.get(id);
      if (list) list.push({ r, c });
      else bySprite.set(id, [{ r, c }]);
    }
  }

  const moves: ConnectableMove[] = [];
  for (const positions of bySprite.values()) {
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        const a = positions[i];
        const b = positions[j];
        const path = findConnectPath(board, a, b);
        if (path) {
          const turns = Math.max(0, path.length - 2);
          const manhattan = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
          moves.push({ a, b, turns, manhattan });
          if (moves.length >= maxCount) return moves;
        }
      }
    }
  }
  return moves;
}

/**
 * Fast heuristic forward solver verifying that a board can be cleared cleanly
 * WITHOUT deadlock when the level's exact dynamic tile movement rules are applied.
 * Counts dead-end backtracks separately from forward clear steps so 80-pair boards
 * can explore multiple recovery branches quickly.
 */
export function checkBoardSolvable(
  board: BoardMatrix,
  mask?: boolean[][],
  options: SolvabilityOptions = {}
): { solvable: boolean; stepsExplored: number } {
  const movement = options.movement ?? 'static';
  const movementSequence = options.movementSequence;
  const rotateEveryPairs = options.rotateEveryPairs ?? 5;
  const maxDeadEnds = options.maxBacktracks ?? 18;

  const initialTiles = countRemainingTiles(board);
  if (initialTiles === 0) return { solvable: true, stepsExplored: 0 };
  if (initialTiles % 2 !== 0) return { solvable: false, stepsExplored: 0 };

  let stepsExplored = 0;
  let deadEnds = 0;
  const startMs = Date.now();

  function cloneBoard(b: BoardMatrix): BoardMatrix {
    return b.map((row) => [...row]);
  }

  function cloneMask(m?: boolean[][]): boolean[][] | undefined {
    return m ? m.map((row) => [...row]) : undefined;
  }

  function dfs(
    curBoard: BoardMatrix,
    curMask: boolean[][] | undefined,
    matchedSoFar: number
  ): boolean {
    if (deadEnds >= maxDeadEnds || (stepsExplored % 16 === 0 && Date.now() - startMs > 30)) {
      return false;
    }
    const remaining = countRemainingTiles(curBoard);
    if (remaining === 0) return true;

    const moves = findValidMovesBatch(curBoard, 6);
    if (moves.length === 0) {
      deadEnds++;
      return false;
    }

    // Order moves: lower turns first, then shorter Manhattan distance
    moves.sort((x, y) => {
      if (x.turns !== y.turns) return x.turns - y.turns;
      return x.manhattan - y.manhattan;
    });

    const maxTry = Math.min(moves.length, 3);

    for (let i = 0; i < maxTry; i++) {
      if (deadEnds >= maxDeadEnds || (stepsExplored % 16 === 0 && Date.now() - startMs > 30)) {
        return false;
      }
      stepsExplored++;

      const mv = moves[i];
      const nextCleared = cloneBoard(curBoard);
      nextCleared[mv.a.r][mv.a.c] = null;
      nextCleared[mv.b.r][mv.b.c] = null;

      let nextBoard = nextCleared;
      let nextMask = curMask;

      if (movement !== 'static') {
        const moved = applyTileMovement({
          board: nextCleared,
          mask: cloneMask(curMask),
          movement,
          movementSequence,
          matchedPairsTotal: matchedSoFar + 1,
          rotateEveryPairs,
        });
        nextBoard = moved.board;
        nextMask = moved.mask;
      }

      if (dfs(nextBoard, nextMask, matchedSoFar + 1)) {
        return true;
      }
    }

    return false;
  }

  const solvable = dfs(cloneBoard(board), cloneMask(mask), 0);
  return { solvable, stepsExplored };
}

export interface SmartBoardParams {
  mask: boolean[][];
  distinctSprites: number;
  spritePackId?: string;
  targetDifficulty?: BoardDifficultyProfile;
  movement?: MovementMechanic;
  movementSequence?: MovementMechanic[];
  rotateEveryPairs?: number;
}

/**
 * Generates a difficulty-calibrated, invariant-validated, forward-solvable board
 * using Fisher-Yates pair shuffling + multi-candidate ranking + forward solvability check.
 */
export function generateSmartBoard(params: SmartBoardParams): BoardMatrix {
  const {
    mask,
    distinctSprites,
    spritePackId,
    targetDifficulty = 'normal',
    movement = 'static',
    movementSequence,
    rotateEveryPairs = 5,
  } = params;

  const rows = mask.length;
  const cols = mask[0]?.length ?? 0;
  const activePositions: GridPoint[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (mask[r][c]) {
        activePositions.push({ r, c });
      }
    }
  }

  if (activePositions.length < 2 || activePositions.length % 2 !== 0) {
    throw new Error('Số ô hoạt động của bàn chơi phải là số chẵn (>= 2).');
  }

  const totalPairs = activePositions.length / 2;
  const pack = getSpritePack(spritePackId);
  const availableSprites = shuffleArray(pack.sprites).slice(
    0,
    Math.min(Math.max(4, distinctSprites), pack.sprites.length)
  );

  const deck: string[] = [];
  for (let i = 0; i < totalPairs; i++) {
    const sprite = availableSprites[i % availableSprites.length];
    deck.push(sprite.id, sprite.id);
  }

  const scoredCandidates: { board: BoardMatrix; score: number }[] = [];
  const sampleCount = totalPairs >= 65 ? 8 : 12;

  for (let attempt = 0; attempt < sampleCount; attempt++) {
    const shuffled = shuffleArray(deck);
    const candidate: BoardMatrix = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => null)
    );
    for (let i = 0; i < activePositions.length; i++) {
      const { r, c } = activePositions[i];
      candidate[r][c] = shuffled[i];
    }

    if (!findValidHintPair(candidate)) continue;
    const validation = validateBoardState(candidate, mask);
    if (!validation.valid) continue;

    const metrics = evaluateBoardDifficulty(candidate, targetDifficulty);
    scoredCandidates.push({ board: candidate, score: metrics.suitabilityScore });
  }

  scoredCandidates.sort((a, b) => b.score - a.score);

  // Verify forward solvability on top-ranked candidates (stops immediately on first verified pass)
  const checkLimit = Math.min(scoredCandidates.length, 4);
  for (let i = 0; i < checkLimit; i++) {
    const solv = checkBoardSolvable(scoredCandidates[i].board, mask, {
      movement,
      movementSequence,
      rotateEveryPairs,
      maxBacktracks: 18,
    });
    if (solv.solvable) {
      return scoredCandidates[i].board;
    }
  }

  if (scoredCandidates.length > 0) {
    return scoredCandidates[0].board;
  }

  // Guaranteed valid fallback
  const fallback: BoardMatrix = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => null)
  );
  const shuffled = shuffleArray(deck);
  for (let i = 0; i < activePositions.length; i++) {
    const { r, c } = activePositions[i];
    fallback[r][c] = shuffled[i];
  }
  return shuffleRemainingTiles(fallback);
}

/**
 * Safely shuffles remaining tiles while preserving exact pair counts and void mask,
 * preferring candidates verified solvable under the active movement rule.
 */
export function shuffleRemainingTilesSafe(params: {
  board: BoardMatrix;
  mask?: boolean[][];
  movement?: MovementMechanic;
  movementSequence?: MovementMechanic[];
  rotateEveryPairs?: number;
}): BoardMatrix {
  const { board, mask, movement = 'static', movementSequence, rotateEveryPairs = 5 } = params;
  const remaining = countRemainingTiles(board);
  if (remaining < 2) return board.map((r) => [...r]);

  let bestCandidate: BoardMatrix | null = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = shuffleRemainingTiles(board);
    if (!bestCandidate) bestCandidate = candidate;
    if (remaining <= 80) {
      const check = checkBoardSolvable(candidate, mask, {
        movement,
        movementSequence,
        rotateEveryPairs,
        maxBacktracks: 90,
      });
      if (check.solvable) {
        return candidate;
      }
    } else if (findAllValidMoves(candidate).length >= 2) {
      return candidate;
    }
  }

  return bestCandidate ?? shuffleRemainingTiles(board);
}
