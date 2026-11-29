import {
  checkWinnerAt,
  cloneBoard,
  isValidCoord,
  oppositeMark,
} from './GomokuEngine';
import type {
  GomokuAiDifficulty,
  GomokuCell,
  GomokuCoord,
  GomokuMark,
  GomokuWinRule,
} from './GomokuTypes';

const DIRS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

function evaluatePatternScore(count: number, openEnds: number): number {
  if (count >= 5) return 1_000_000;
  if (count === 4) {
    if (openEnds === 2) return 150_000;
    if (openEnds === 1) return 18_000;
    return 0;
  }
  if (count === 3) {
    if (openEnds === 2) return 12_000;
    if (openEnds === 1) return 900;
    return 0;
  }
  if (count === 2) {
    if (openEnds === 2) return 600;
    if (openEnds === 1) return 90;
    return 0;
  }
  if (count === 1 && openEnds === 2) return 24;
  return 0;
}

/**
 * Computes offensive + defensive tactical value of placing `mark` at `(r, c)`.
 * Also considers 1-step gapped lines (e.g. XX_X or XXX_X).
 */
function scoreCellForMark(
  board: GomokuCell[][],
  r: number,
  c: number,
  mark: GomokuMark,
  winRule: GomokuWinRule
): number {
  const size = board.length;
  let total = 0;
  let openThrees = 0;
  let openOrClosedFours = 0;

  for (const [dr, dc] of DIRS) {
    // Immediate contiguous segment if placed at (r, c)
    let posCount = 0;
    let negCount = 0;
    let posOpen = false;
    let negOpen = false;

    let rr = r + dr;
    let cc = c + dc;
    while (rr >= 0 && cc >= 0 && rr < size && cc < size && board[rr][cc] === mark) {
      posCount++;
      rr += dr;
      cc += dc;
    }
    if (rr >= 0 && cc >= 0 && rr < size && cc < size && board[rr][cc] === null) {
      posOpen = true;
    }

    rr = r - dr;
    cc = c - dc;
    while (rr >= 0 && cc >= 0 && rr < size && cc < size && board[rr][cc] === mark) {
      negCount++;
      rr -= dr;
      cc -= dc;
    }
    if (rr >= 0 && cc >= 0 && rr < size && cc < size && board[rr][cc] === null) {
      negOpen = true;
    }

    const totalCount = 1 + posCount + negCount;
    const openEnds = (posOpen ? 1 : 0) + (negOpen ? 1 : 0);

    if (winRule === 'exact5' && totalCount > 5) {
      total += 10;
      continue;
    }

    total += evaluatePatternScore(totalCount, openEnds);
    if (totalCount === 3 && openEnds === 2) openThrees++;
    if (totalCount === 4 && openEnds >= 1) openOrClosedFours++;

    // Detect 1-cell jump threat like X _ XXX or XX _ XX
    if (posOpen) {
      let jumpPos = 0;
      let jR = r + (posCount + 2) * dr;
      let jC = c + (posCount + 2) * dc;
      while (jR >= 0 && jC >= 0 && jR < size && jC < size && board[jR][jC] === mark) {
        jumpPos++;
        jR += dr;
        jC += dc;
      }
      if (jumpPos > 0) {
        const jumpTotal = 1 + posCount + jumpPos;
        if (jumpTotal >= 4) total += 4_500;
        else if (jumpTotal === 3) total += 550;
      }
    }

    if (negOpen) {
      let jumpNeg = 0;
      let jR = r - (negCount + 2) * dr;
      let jC = c - (negCount + 2) * dc;
      while (jR >= 0 && jC >= 0 && jR < size && jC < size && board[jR][jC] === mark) {
        jumpNeg++;
        jR -= dr;
        jC -= dc;
      }
      if (jumpNeg > 0) {
        const jumpTotal = 1 + negCount + jumpNeg;
        if (jumpTotal >= 4) total += 4_500;
        else if (jumpTotal === 3) total += 550;
      }
    }
  }

  // Double-threat bonuses (fork: 4+3 or 3+3)
  if (openOrClosedFours >= 2) total += 120_000;
  else if (openOrClosedFours >= 1 && openThrees >= 1) total += 90_000;
  else if (openThrees >= 2) total += 36_000;

  return total;
}

function gatherCandidateMoves(
  board: GomokuCell[][],
  radius = 2
): GomokuCoord[] {
  const size = board.length;
  const seen = new Uint8Array(size * size);
  const candidates: GomokuCoord[] = [];
  let hasStone = false;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] !== null) {
        hasStone = true;
        const rMin = Math.max(0, r - radius);
        const rMax = Math.min(size - 1, r + radius);
        const cMin = Math.max(0, c - radius);
        const cMax = Math.min(size - 1, c + radius);
        for (let rr = rMin; rr <= rMax; rr++) {
          for (let cc = cMin; cc <= cMax; cc++) {
            const idx = rr * size + cc;
            if (!seen[idx] && board[rr][cc] === null) {
              seen[idx] = 1;
              candidates.push({ row: rr, col: cc });
            }
          }
        }
      }
    }
  }

  if (!hasStone) {
    const mid = Math.floor(size / 2);
    return [{ row: mid, col: mid }];
  }

  return candidates;
}

interface ScoredCandidate {
  row: number;
  col: number;
  attack: number;
  defense: number;
  combined: number;
}

function rankCandidates(
  board: GomokuCell[][],
  aiMark: GomokuMark,
  winRule: GomokuWinRule,
  attackWeight: number,
  defenseWeight: number
): ScoredCandidate[] {
  const oppMark = oppositeMark(aiMark);
  const size = board.length;
  const center = (size - 1) / 2;
  const raw = gatherCandidateMoves(board, 2);

  const scored: ScoredCandidate[] = raw.map(({ row, col }) => {
    const attack = scoreCellForMark(board, row, col, aiMark, winRule);
    const defense = scoreCellForMark(board, row, col, oppMark, winRule);
    const centerBias =
      18 - (Math.abs(row - center) + Math.abs(col - center)) * 1.1;
    const combined =
      attack * attackWeight + defense * defenseWeight + Math.max(0, centerBias);
    return { row, col, attack, defense, combined };
  });

  scored.sort((a, b) => b.combined - a.combined);
  return scored;
}

/**
 * Evaluates full board static score from `aiMark`'s perspective.
 * Used at leaf nodes of Alpha-Beta search.
 */
function evaluateBoardStatic(
  board: GomokuCell[][],
  aiMark: GomokuMark,
  winRule: GomokuWinRule
): number {
  const oppMark = oppositeMark(aiMark);
  const candidates = gatherCandidateMoves(board, 1);
  let bestAi = 0;
  let bestOpp = 0;
  let sumAi = 0;
  let sumOpp = 0;

  for (const { row, col } of candidates) {
    const a = scoreCellForMark(board, row, col, aiMark, winRule);
    const o = scoreCellForMark(board, row, col, oppMark, winRule);
    if (a > bestAi) bestAi = a;
    if (o > bestOpp) bestOpp = o;
    sumAi += a;
    sumOpp += o;
  }

  return bestAi * 1.35 + sumAi * 0.15 - (bestOpp * 1.45 + sumOpp * 0.16);
}

function alphaBeta(
  board: GomokuCell[][],
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  aiMark: GomokuMark,
  winRule: GomokuWinRule,
  deadlineMs: number,
  candidateCap: number
): { score: number; timedOut: boolean } {
  if (Date.now() >= deadlineMs) {
    return { score: evaluateBoardStatic(board, aiMark, winRule), timedOut: true };
  }
  if (depth <= 0) {
    return { score: evaluateBoardStatic(board, aiMark, winRule), timedOut: false };
  }

  const currentMark = maximizing ? aiMark : oppositeMark(aiMark);
  const ranked = rankCandidates(
    board,
    currentMark,
    winRule,
    1.12,
    1.04
  ).slice(0, candidateCap);

  if (ranked.length === 0) {
    return { score: 0, timedOut: false };
  }

  // Immediate win check in ranked moves
  if (ranked[0].attack >= 1_000_000) {
    return {
      score: maximizing ? 1_000_000 + depth * 1000 : -1_000_000 - depth * 1000,
      timedOut: false,
    };
  }

  let bestScore = maximizing ? -Infinity : Infinity;
  let a = alpha;
  let b = beta;

  for (const move of ranked) {
    board[move.row][move.col] = currentMark;
    const win = checkWinnerAt(board, move.row, move.col, winRule);
    let childScore: number;
    let timedOut = false;

    if (win) {
      childScore =
        win.winner === aiMark
          ? 1_000_000 + depth * 1000
          : -1_000_000 - depth * 1000;
    } else {
      const res = alphaBeta(
        board,
        depth - 1,
        a,
        b,
        !maximizing,
        aiMark,
        winRule,
        deadlineMs,
        candidateCap
      );
      childScore = res.score;
      timedOut = res.timedOut;
    }

    board[move.row][move.col] = null;

    if (maximizing) {
      if (childScore > bestScore) bestScore = childScore;
      if (bestScore > a) a = bestScore;
    } else {
      if (childScore < bestScore) bestScore = childScore;
      if (bestScore < b) b = bestScore;
    }

    if (b <= a || timedOut) {
      return { score: bestScore, timedOut };
    }
  }

  return { score: bestScore, timedOut: false };
}

export function chooseGomokuAiMove(
  boardInput: GomokuCell[][],
  aiMark: GomokuMark,
  difficulty: GomokuAiDifficulty,
  winRule: GomokuWinRule = 'standard'
): GomokuCoord | null {
  const board = cloneBoard(boardInput);
  const oppMark = oppositeMark(aiMark);
  const ranked = rankCandidates(
    board,
    aiMark,
    winRule,
    difficulty === 'easy' ? 1.0 : 1.12,
    difficulty === 'easy' ? 0.85 : 1.05
  );

  if (ranked.length === 0) return null;

  // 1. Immediate 5-in-a-row win for AI (all levels except Easy occasionally missing? Actually all should take immediate 5!)
  for (const c of ranked) {
    board[c.row][c.col] = aiMark;
    const win = checkWinnerAt(board, c.row, c.col, winRule);
    board[c.row][c.col] = null;
    if (win?.winner === aiMark) {
      return { row: c.row, col: c.col };
    }
  }

  // 2. Immediate opponent 5-in-a-row block
  const urgentBlocks: ScoredCandidate[] = [];
  for (const c of ranked) {
    board[c.row][c.col] = oppMark;
    const oppWin = checkWinnerAt(board, c.row, c.col, winRule);
    board[c.row][c.col] = null;
    if (oppWin?.winner === oppMark) {
      urgentBlocks.push(c);
    }
  }
  if (urgentBlocks.length > 0) {
    if (difficulty === 'easy' && Math.random() < 0.25 && ranked.length > 1) {
      return { row: ranked[1].row, col: ranked[1].col };
    }
    return { row: urgentBlocks[0].row, col: urgentBlocks[0].col };
  }

  // Easy: picks among top 4 heuristic candidates with slight noise
  if (difficulty === 'easy') {
    const pool = ranked.slice(0, Math.min(4, ranked.length));
    const idx =
      Math.random() < 0.62
        ? 0
        : Math.floor(Math.random() * pool.length);
    const chosen = pool[idx];
    return isValidCoord(board, chosen.row, chosen.col)
      ? { row: chosen.row, col: chosen.col }
      : null;
  }

  // Normal: blocks open-4 / open-3 & plays strongest tactical heuristic
  if (difficulty === 'normal') {
    const bestAttack = ranked[0];
    if (bestAttack.attack >= 150_000) {
      return { row: bestAttack.row, col: bestAttack.col };
    }
    const danger = [...ranked].sort((a, b) => b.defense - a.defense)[0];
    if (danger && danger.defense >= 150_000) {
      return { row: danger.row, col: danger.col };
    }
    if (ranked.length >= 2 && Math.random() < 0.14) {
      return { row: ranked[1].row, col: ranked[1].col };
    }
    return { row: bestAttack.row, col: bestAttack.col };
  }

  // Hard & Expert: forced open-4 check + Alpha-Beta Minimax search
  for (const c of ranked) {
    if (c.attack >= 150_000) {
      return { row: c.row, col: c.col };
    }
  }
  const topDefense = [...ranked].sort((a, b) => b.defense - a.defense)[0];
  if (topDefense && topDefense.defense >= 150_000) {
    return { row: topDefense.row, col: topDefense.col };
  }

  const maxDepth = difficulty === 'expert' ? 3 : 2;
  const candidateCap = difficulty === 'expert' ? 12 : 10;
  const budgetMs = difficulty === 'expert' ? 420 : 180;
  const deadlineMs = Date.now() + budgetMs;

  const topMoves = ranked.slice(0, candidateCap);
  let bestMove = topMoves[0];
  let bestVal = -Infinity;

  for (const move of topMoves) {
    board[move.row][move.col] = aiMark;
    const res = alphaBeta(
      board,
      maxDepth - 1,
      -Infinity,
      Infinity,
      false,
      aiMark,
      winRule,
      deadlineMs,
      difficulty === 'expert' ? 9 : 7
    );
    board[move.row][move.col] = null;

    // Combine search score with tactical heuristic tiebreaker
    const totalScore = res.score + move.combined * 0.02;
    if (totalScore > bestVal) {
      bestVal = totalScore;
      bestMove = move;
    }
    if (res.timedOut) break;
  }

  return { row: bestMove.row, col: bestMove.col };
}
