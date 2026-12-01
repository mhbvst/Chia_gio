import {
  applyMoveMutate,
  cloneXiangqiBoard,
  formatMoveNotationVN,
  generateAllLegalMoves,
  isInCheck,
  isOnHomeSide,
  oppositeXiangqiColor,
  undoMoveMutate,
  XIANGQI_PIECE_NAMES_VN,
} from './XiangqiEngine';
import type {
  XiangqiAIDifficulty,
  XiangqiBoard,
  XiangqiColor,
  XiangqiHintResult,
  XiangqiMove,
  XiangqiPieceType,
} from './XiangqiTypes';
import { computeZobristHash } from './XiangqiZobrist';

const INF = 1_000_000;
const MATE_SCORE = 900_000;

const PIECE_VALUES: Record<XiangqiPieceType, number> = {
  king: 10000,
  rook: 900,
  cannon: 450,
  knight: 400,
  advisor: 200,
  elephant: 200,
  pawn: 100,
};

// Piece-square tables from Red's perspective (row 0 = top/enemy back rank, row 9 = Red back rank)
// Black mirrors vertically (row -> 9 - row).
const PST_PAWN_RED: number[][] = [
  [9, 9, 9, 11, 13, 11, 9, 9, 9],
  [19, 24, 34, 42, 44, 42, 34, 24, 19],
  [19, 24, 32, 37, 37, 37, 32, 24, 19],
  [19, 23, 27, 29, 30, 29, 27, 23, 19],
  [14, 18, 20, 27, 29, 27, 20, 18, 14],
  [7, 0, 13, 0, 16, 0, 13, 0, 7],
  [7, 0, 7, 0, 15, 0, 7, 0, 7],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
];

const PST_ROOK_RED: number[][] = [
  [206, 208, 207, 213, 214, 213, 207, 208, 206],
  [206, 212, 209, 216, 233, 216, 209, 212, 206],
  [206, 208, 207, 214, 216, 214, 207, 208, 206],
  [206, 213, 213, 216, 216, 216, 213, 213, 206],
  [208, 211, 211, 214, 215, 214, 211, 211, 208],
  [208, 212, 212, 214, 215, 214, 212, 212, 208],
  [204, 209, 204, 212, 214, 212, 204, 209, 204],
  [198, 208, 204, 212, 212, 212, 204, 208, 198],
  [200, 208, 206, 212, 200, 212, 206, 208, 200],
  [194, 206, 204, 212, 200, 212, 204, 206, 194],
];

const PST_KNIGHT_RED: number[][] = [
  [90, 90, 90, 96, 90, 96, 90, 90, 90],
  [90, 96, 103, 97, 94, 97, 103, 96, 90],
  [92, 98, 99, 103, 99, 103, 99, 98, 92],
  [93, 108, 100, 107, 100, 107, 100, 108, 93],
  [90, 100, 99, 103, 104, 103, 99, 100, 90],
  [90, 98, 101, 102, 103, 102, 101, 98, 90],
  [92, 94, 98, 95, 98, 95, 98, 94, 92],
  [93, 92, 94, 95, 92, 95, 94, 92, 93],
  [85, 90, 92, 93, 78, 93, 92, 90, 85],
  [88, 85, 90, 88, 90, 88, 90, 85, 88],
];

const PST_CANNON_RED: number[][] = [
  [100, 100, 96, 91, 90, 91, 96, 100, 100],
  [98, 98, 96, 92, 89, 92, 96, 98, 98],
  [97, 97, 96, 91, 92, 91, 96, 97, 97],
  [96, 99, 99, 98, 100, 98, 99, 99, 96],
  [96, 96, 96, 96, 100, 96, 96, 96, 96],
  [95, 96, 99, 96, 100, 96, 99, 96, 95],
  [96, 96, 96, 96, 96, 96, 96, 96, 96],
  [97, 96, 100, 99, 101, 99, 100, 96, 97],
  [96, 97, 98, 98, 98, 98, 98, 97, 96],
  [96, 96, 97, 99, 99, 99, 97, 96, 96],
];

function getPstBonus(
  type: XiangqiPieceType,
  color: XiangqiColor,
  row: number,
  col: number
): number {
  const r = color === 'red' ? row : 9 - row;
  switch (type) {
    case 'pawn':
      return PST_PAWN_RED[r][col] * 3;
    case 'rook':
      return (PST_ROOK_RED[r][col] - 200) * 3;
    case 'knight':
      return (PST_KNIGHT_RED[r][col] - 90) * 3;
    case 'cannon':
      return (PST_CANNON_RED[r][col] - 96) * 3;
    case 'advisor':
      return r === 8 && col === 4 ? 18 : 0;
    case 'elephant':
      return r === 7 && col === 4 ? 18 : 0;
    case 'king':
      return r === 9 && col === 4 ? 14 : -4;
  }
}

export function evaluateBoard(
  board: XiangqiBoard,
  perspectiveColor: XiangqiColor
): number {
  let redScore = 0;
  let blackScore = 0;
  let redAdvisors = 0;
  let blackAdvisors = 0;
  let redElephants = 0;
  let blackElephants = 0;

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p) continue;
      let val = PIECE_VALUES[p.type] + getPstBonus(p.type, p.color, r, c);
      if (p.type === 'pawn' && !isOnHomeSide(r, p.color)) {
        val += 70; // Crossed river pawn bonus
      }
      if (p.color === 'red') {
        redScore += val;
        if (p.type === 'advisor') redAdvisors++;
        if (p.type === 'elephant') redElephants++;
      } else {
        blackScore += val;
        if (p.type === 'advisor') blackAdvisors++;
        if (p.type === 'elephant') blackElephants++;
      }
    }
  }

  // Palace guard structure bonus (strong defense protects King)
  if (redAdvisors === 2) redScore += 28;
  if (blackAdvisors === 2) blackScore += 28;
  if (redElephants === 2) redScore += 22;
  if (blackElephants === 2) blackScore += 22;

  // Center Cannon control & Rook on half-open file bonus
  if (board[7][4]?.color === 'red' && board[7][4]?.type === 'cannon') redScore += 24;
  if (board[2][4]?.color === 'black' && board[2][4]?.type === 'cannon') blackScore += 24;

  const diff = redScore - blackScore;
  return perspectiveColor === 'red' ? diff : -diff;
}

type TTFlag = 'EXACT' | 'LOWER' | 'UPPER';

interface TTEntry {
  depth: number;
  score: number;
  flag: TTFlag;
  bestMove?: XiangqiMove;
}

export interface XiangqiSearchConfig {
  label: string;
  description: string;
  maxDepth: number;
  timeBudgetMs: number;
  randomnessJitter: number; // 0 for medium/hard/expert, small for beginner
}

export const AI_DIFFICULTY_CONFIGS: Record<XiangqiAIDifficulty, XiangqiSearchConfig> = {
  beginner: {
    label: 'Tập sự (Beginner)',
    description: 'Nhẹ nhàng làm quen luật đi quân và chiếu Tướng cơ bản.',
    maxDepth: 2,
    timeBudgetMs: 280,
    randomnessJitter: 28,
  },
  easy: {
    label: 'Dễ (Easy)',
    description: 'Phản xạ nhanh, tránh mất quân sơ đẳng.',
    maxDepth: 2,
    timeBudgetMs: 450,
    randomnessJitter: 8,
  },
  medium: {
    label: 'Trung bình (Medium)',
    description: 'Cân bằng giữa tấn công và phòng thủ với tìm kiếm 3 tầng.',
    maxDepth: 3,
    timeBudgetMs: 950,
    randomnessJitter: 0,
  },
  hard: {
    label: 'Khó (Hard)',
    description: 'Phân tích sâu 4 tầng kết hợp bắt quân tĩnh và bảng thế trận.',
    maxDepth: 4,
    timeBudgetMs: 1850,
    randomnessJitter: 0,
  },
  expert: {
    label: 'Cao thủ (Expert)',
    description: 'Tìm kiếm sâu 5 tầng Alpha-Beta Iterative Deepening tối đa sức mạnh.',
    maxDepth: 5,
    timeBudgetMs: 3200,
    randomnessJitter: 0,
  },
};

function moveKey(m: XiangqiMove): number {
  return (
    (m.from.row << 12) |
    (m.from.col << 8) |
    (m.to.row << 4) |
    m.to.col
  );
}

function sameMove(a?: XiangqiMove | null, b?: XiangqiMove | null): boolean {
  if (!a || !b) return false;
  return (
    a.from.row === b.from.row &&
    a.from.col === b.from.col &&
    a.to.row === b.to.row &&
    a.to.col === b.to.col
  );
}

export function findBestXiangqiMove(
  inputBoard: XiangqiBoard,
  aiColor: XiangqiColor,
  difficulty: XiangqiAIDifficulty
): {
  move: XiangqiMove | null;
  score: number;
  depthReached: number;
  nodes: number;
  explanation: string;
} {
  const board = cloneXiangqiBoard(inputBoard);
  const cfg = AI_DIFFICULTY_CONFIGS[difficulty];
  const rootMoves = generateAllLegalMoves(board, aiColor);

  if (rootMoves.length === 0) {
    return {
      move: null,
      score: -MATE_SCORE,
      depthReached: 0,
      nodes: 1,
      explanation: 'Không còn nước đi hợp lệ.',
    };
  }

  if (rootMoves.length === 1) {
    const onlyMove = rootMoves[0];
    return {
      move: onlyMove,
      score: evaluateBoard(board, aiColor),
      depthReached: 1,
      nodes: 1,
      explanation: `${formatMoveNotationVN(inputBoard, onlyMove)} là nước đi bắt buộc duy nhất.`,
    };
  }

  const tt = new Map<bigint, TTEntry>();
  const killerMoves: (XiangqiMove | null)[][] = Array.from({ length: 16 }, () => [
    null,
    null,
  ]);
  const historyTable = new Int32Array(90 * 90);
  const startMs = Date.now();
  let timedOut = false;
  let nodes = 0;

  const orderMoves = (
    moves: XiangqiMove[],
    ply: number,
    ttBest?: XiangqiMove
  ): XiangqiMove[] => {
    const scored = moves.map((m) => {
      let priority = 0;
      if (ttBest && sameMove(m, ttBest)) {
        priority += 1_000_000;
      }
      const victim = board[m.to.row][m.to.col];
      const attacker = board[m.from.row][m.from.col];
      if (victim && attacker) {
        // MVV-LVA capture ordering
        priority +=
          100_000 + PIECE_VALUES[victim.type] * 10 - PIECE_VALUES[attacker.type];
      } else {
        if (sameMove(m, killerMoves[ply]?.[0])) priority += 50_000;
        else if (sameMove(m, killerMoves[ply]?.[1])) priority += 40_000;
        const fromIdx = m.from.row * 9 + m.from.col;
        const toIdx = m.to.row * 9 + m.to.col;
        priority += historyTable[fromIdx * 90 + toIdx];
      }
      return { m, priority };
    });
    scored.sort((a, b) => b.priority - a.priority);
    return scored.map((s) => s.m);
  };

  const quiescence = (
    color: XiangqiColor,
    alpha: number,
    beta: number,
    qPly: number
  ): number => {
    nodes++;
    if ((nodes & 1023) === 0 && Date.now() - startMs >= cfg.timeBudgetMs) {
      timedOut = true;
      return evaluateBoard(board, color);
    }

    const standPat = evaluateBoard(board, color);
    if (qPly >= 3) return standPat;
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;

    const allMoves = generateAllLegalMoves(board, color);
    const captures = allMoves.filter((m) => board[m.to.row][m.to.col] !== null);
    const ordered = orderMoves(captures, 15);
    const enemy = oppositeXiangqiColor(color);

    for (const move of ordered) {
      const captured = applyMoveMutate(board, move.from, move.to);
      const score = -quiescence(enemy, -beta, -alpha, qPly + 1);
      undoMoveMutate(board, move.from, move.to, captured);
      if (timedOut) return alpha;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  };

  const negamax = (
    color: XiangqiColor,
    depth: number,
    ply: number,
    alpha: number,
    beta: number
  ): number => {
    nodes++;
    if ((nodes & 1023) === 0 && Date.now() - startMs >= cfg.timeBudgetMs) {
      timedOut = true;
      return evaluateBoard(board, color);
    }

    const hash = computeZobristHash(board, color);
    const ttEntry = tt.get(hash);
    if (ttEntry && ttEntry.depth >= depth) {
      if (ttEntry.flag === 'EXACT') return ttEntry.score;
      if (ttEntry.flag === 'LOWER' && ttEntry.score >= beta) return ttEntry.score;
      if (ttEntry.flag === 'UPPER' && ttEntry.score <= alpha) return ttEntry.score;
    }

    const inCheck = isInCheck(board, color);
    if (depth <= 0) {
      return inCheck ? negamax(color, 1, ply, alpha, beta) : quiescence(color, alpha, beta, 0);
    }

    const legalMoves = generateAllLegalMoves(board, color);
    if (legalMoves.length === 0) {
      // Both checkmate and stalemate are terminal losses in standard Xiangqi
      return -MATE_SCORE + ply * 10;
    }

    const ordered = orderMoves(legalMoves, Math.min(ply, 14), ttEntry?.bestMove);
    const origAlpha = alpha;
    let bestMove: XiangqiMove | undefined;
    let bestScore = -INF;
    const enemy = oppositeXiangqiColor(color);

    for (const move of ordered) {
      const captured = applyMoveMutate(board, move.from, move.to);
      const score = -negamax(enemy, depth - 1, ply + 1, -beta, -alpha);
      undoMoveMutate(board, move.from, move.to, captured);

      if (timedOut) return bestScore > -INF ? bestScore : alpha;

      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
      if (score > alpha) {
        alpha = score;
      }
      if (alpha >= beta) {
        if (!board[move.to.row][move.to.col] && ply < 15) {
          killerMoves[ply][1] = killerMoves[ply][0];
          killerMoves[ply][0] = move;
          const idx = (move.from.row * 9 + move.from.col) * 90 + (move.to.row * 9 + move.to.col);
          historyTable[idx] += depth * depth;
        }
        break;
      }
    }

    if (tt.size > 80_000) tt.clear();
    const flag: TTFlag =
      bestScore <= origAlpha ? 'UPPER' : bestScore >= beta ? 'LOWER' : 'EXACT';
    tt.set(hash, { depth, score: bestScore, flag, bestMove });
    return bestScore;
  };

  let globalBestMove: XiangqiMove = rootMoves[0];
  let globalBestScore = -INF;
  let depthReached = 0;

  // Iterative Deepening
  for (let depth = 1; depth <= cfg.maxDepth; depth++) {
    let iterBestMove: XiangqiMove = globalBestMove;
    let iterBestScore = -INF;
    const orderedRoot = orderMoves(rootMoves, 0, globalBestMove);
    let alpha = -INF;
    const beta = INF;
    const enemy = oppositeXiangqiColor(aiColor);

    for (const move of orderedRoot) {
      const captured = applyMoveMutate(board, move.from, move.to);
      let score = -negamax(enemy, depth - 1, 1, -beta, -alpha);
      undoMoveMutate(board, move.from, move.to, captured);

      if (timedOut) break;

      if (cfg.randomnessJitter > 0 && depth === cfg.maxDepth) {
        score += (Math.random() - 0.5) * cfg.randomnessJitter;
      }

      if (score > iterBestScore) {
        iterBestScore = score;
        iterBestMove = move;
      }
      if (score > alpha) {
        alpha = score;
      }
    }

    if (timedOut) break;
    globalBestMove = iterBestMove;
    globalBestScore = iterBestScore;
    depthReached = depth;

    if (globalBestScore >= MATE_SCORE - 500) break;
  }

  // Generate clean tactical rationale
  const movingPiece = inputBoard[globalBestMove.from.row][globalBestMove.from.col];
  const capturedPiece = inputBoard[globalBestMove.to.row][globalBestMove.to.col];
  const notation = formatMoveNotationVN(inputBoard, globalBestMove);

  const afterBoard = cloneXiangqiBoard(inputBoard);
  applyMoveMutate(afterBoard, globalBestMove.from, globalBestMove.to);
  const givesCheck = isInCheck(afterBoard, oppositeXiangqiColor(aiColor));

  let explanation = `Đề xuất ${notation}: `;
  if (globalBestScore >= MATE_SCORE - 500) {
    explanation += 'tạo thế sát cục chiếu bí đối phương.';
  } else if (givesCheck) {
    explanation += 'chiếu Tướng ép đối phương phải chống đỡ.';
  } else if (capturedPiece) {
    explanation += `ăn quân ${XIANGQI_PIECE_NAMES_VN[capturedPiece.type]} để gia tăng ưu thế lực lượng.`;
  } else if (movingPiece?.type === 'cannon' && globalBestMove.to.col === 4) {
    explanation += 'đưa Pháo vào trung lộ (Pháo đầu) kiểm soát trục giữa.';
  } else if (movingPiece?.type === 'rook') {
    explanation += 'xuất Xe chiếm lộ thông thoáng và mở rộng tầm tấn công.';
  } else if (movingPiece?.type === 'knight') {
    explanation += 'phát triển Mã lên vị trí linh hoạt bảo vệ trung tâm.';
  } else {
    explanation += 'củng cố thế trận phòng thủ và tạo áp lực chiến thuật.';
  }

  // Keep moveKey referenced cleanly if needed
  void moveKey(globalBestMove);

  return {
    move: globalBestMove,
    score: Math.round(globalBestScore),
    depthReached,
    nodes,
    explanation,
  };
}

export function getSmartXiangqiHint(
  board: XiangqiBoard,
  color: XiangqiColor
): XiangqiHintResult {
  const res = findBestXiangqiMove(board, color, 'medium');
  return {
    move: res.move,
    score: res.score,
    reason: res.explanation,
  };
}
