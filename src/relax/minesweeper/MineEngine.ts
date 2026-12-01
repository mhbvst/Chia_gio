import type {
  DifficultyPresetConfig,
  FirstClickPolicy,
  MasterCustomConfig,
  MinesweeperCell,
  MinesweeperDifficulty,
  MinesweeperHintResult,
} from './MinesweeperTypes';

export const MINESWEEPER_DIFFICULTIES: Record<
  Exclude<MinesweeperDifficulty, 'master' | 'daily'>,
  DifficultyPresetConfig
> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner · Dễ',
    shortLabel: 'Dễ (9×9)',
    rows: 9,
    cols: 9,
    mines: 10,
    maxHints: 5,
    description: 'Bàn 9×9 với 10 mìn · Phù hợp làm quen & luyện phản xạ nhanh.',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate · Trung bình',
    shortLabel: 'Trung bình (16×16)',
    rows: 16,
    cols: 16,
    mines: 40,
    maxHints: 4,
    description: 'Bàn 16×16 với 40 mìn · Đòi hỏi quan sát mẫu số và suy luận chặt chẽ.',
  },
  expert: {
    id: 'expert',
    label: 'Expert · Khó',
    shortLabel: 'Khó (30×16)',
    rows: 16,
    cols: 30,
    mines: 99,
    maxHints: 2,
    description: 'Bàn chuẩn 30×16 với 99 mìn · Thử thách trí tuệ thực thụ, giới hạn gợi ý.',
  },
};

export const MASTER_LIMITS = {
  minRows: 6,
  maxRows: 24,
  minCols: 6,
  maxCols: 30,
  minTimeSec: 60,
  maxTimeSec: 1800,
};

export const DEFAULT_MASTER_CONFIG: MasterCustomConfig = {
  rows: 16,
  cols: 20,
  mines: 64,
  timeLimitSec: null,
  allowHints: false,
};

const DIRS_8: readonly [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

export function getNeighbors(
  rows: number,
  cols: number,
  row: number,
  col: number
): { row: number; col: number }[] {
  const list: { row: number; col: number }[] = [];
  for (const [dr, dc] of DIRS_8) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
      list.push({ row: nr, col: nc });
    }
  }
  return list;
}

export function getMaxMinesForBoard(
  rows: number,
  cols: number,
  policy: FirstClickPolicy = 'zero'
): number {
  const total = rows * cols;
  const protectedCount = policy === 'zero' ? Math.min(total - 1, 9) : 1;
  return Math.max(1, Math.min(total - protectedCount, Math.floor(total * 0.72)));
}

export function clampMasterConfig(
  cfg: Partial<MasterCustomConfig>,
  policy: FirstClickPolicy = 'zero'
): MasterCustomConfig {
  const rows = Math.max(
    MASTER_LIMITS.minRows,
    Math.min(MASTER_LIMITS.maxRows, Math.floor(Number(cfg.rows) || DEFAULT_MASTER_CONFIG.rows))
  );
  const cols = Math.max(
    MASTER_LIMITS.minCols,
    Math.min(MASTER_LIMITS.maxCols, Math.floor(Number(cfg.cols) || DEFAULT_MASTER_CONFIG.cols))
  );
  const maxMines = getMaxMinesForBoard(rows, cols, policy);
  const mines = Math.max(
    1,
    Math.min(maxMines, Math.floor(Number(cfg.mines) || Math.round(rows * cols * 0.2)))
  );
  let timeLimitSec: number | null = null;
  if (typeof cfg.timeLimitSec === 'number' && Number.isFinite(cfg.timeLimitSec) && cfg.timeLimitSec > 0) {
    timeLimitSec = Math.max(
      MASTER_LIMITS.minTimeSec,
      Math.min(MASTER_LIMITS.maxTimeSec, Math.round(cfg.timeLimitSec))
    );
  }
  return {
    rows,
    cols,
    mines,
    timeLimitSec,
    allowHints: Boolean(cfg.allowHints),
  };
}

/**
 * Consistent timezone date key (UTC+7 Asia/Ho_Chi_Minh) so Daily Challenge
 * aligns across browsers and devices regardless of local timezone offset.
 */
export function getDailyChallengeDateKey(nowMs = Date.now()): string {
  const vnDate = new Date(nowMs + 7 * 60 * 60 * 1000);
  const y = vnDate.getUTCFullYear();
  const m = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vnDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashString32(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRng(seedStr: string): () => number {
  let a = hashString32(seedStr) || 123456789;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailyChallengeConfig(dateKey = getDailyChallengeDateKey()): {
  dateKey: string;
  label: string;
  rows: number;
  cols: number;
  mines: number;
  maxHints: number;
  seed: string;
} {
  const rng = createSeededRng(`minesweeper-daily-cfg:${dateKey}`);
  const presets = [
    { label: 'Thử thách Chiến thuật', rows: 12, cols: 12, mines: 24 },
    { label: 'Thử thách Trinh sát', rows: 14, cols: 14, mines: 35 },
    { label: 'Thử thách Trung cấp+', rows: 16, cols: 16, mines: 44 },
    { label: 'Thử thách Hành lang', rows: 14, cols: 20, mines: 52 },
    { label: 'Thử thách Siêu tốc', rows: 12, cols: 16, mines: 36 },
  ];
  const pick = presets[Math.floor(rng() * presets.length)] ?? presets[0];
  return {
    dateKey,
    label: pick.label,
    rows: pick.rows,
    cols: pick.cols,
    mines: pick.mines,
    maxHints: 3,
    seed: `minesweeper-daily-board:${dateKey}`,
  };
}

export function recomputeAdjacentCounts(board: MinesweeperCell[][]): MinesweeperCell[][] {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  return board.map((rowArr, r) =>
    rowArr.map((cell, c) => {
      if (cell.isMine) {
        return { ...cell, adjacentMines: 0 };
      }
      let count = 0;
      for (const n of getNeighbors(rows, cols, r, c)) {
        if (board[n.row][n.col].isMine) count++;
      }
      return { ...cell, adjacentMines: count };
    })
  );
}

export function createInitialBoard(
  rows: number,
  cols: number,
  mines: number,
  seed?: string
): MinesweeperCell[][] {
  const total = rows * cols;
  const safeMineCount = Math.max(1, Math.min(total - 1, mines));
  const rng = seed ? createSeededRng(seed) : Math.random;

  const indices: number[] = Array.from({ length: total }, (_, idx) => idx);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  const mineSet = new Set<number>(indices.slice(0, safeMineCount));
  const rawBoard: MinesweeperCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const rowCells: MinesweeperCell[] = [];
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      rowCells.push({
        row: r,
        col: c,
        isMine: mineSet.has(idx),
        adjacentMines: 0,
        revealed: false,
        mark: 'none',
      });
    }
    rawBoard.push(rowCells);
  }
  return recomputeAdjacentCounts(rawBoard);
}

export function applyFirstClickSafety(params: {
  board: MinesweeperCell[][];
  row: number;
  col: number;
  policy: FirstClickPolicy;
  seed?: string;
}): MinesweeperCell[][] {
  const { board, row, col, policy, seed } = params;
  const rows = board.length;
  const cols = board[0]?.length ?? 0;

  const protectedSet = new Set<string>([`${row}:${col}`]);
  if (policy === 'zero') {
    for (const n of getNeighbors(rows, cols, row, col)) {
      protectedSet.add(`${n.row}:${n.col}`);
    }
  }

  // Fallback gracefully if board is tiny and doesn't have enough space for full 3x3 zero zone
  let totalMines = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (board[r][c].isMine) totalMines++;
    }
  }
  if (rows * cols - protectedSet.size < totalMines) {
    protectedSet.clear();
    protectedSet.add(`${row}:${col}`);
  }

  const minesToRelocate: { row: number; col: number }[] = [];
  const candidateTargets: { row: number; col: number }[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const key = `${r}:${c}`;
      const isProtected = protectedSet.has(key);
      if (isProtected && board[r][c].isMine) {
        minesToRelocate.push({ row: r, col: c });
      } else if (!isProtected && !board[r][c].isMine) {
        candidateTargets.push({ row: r, col: c });
      }
    }
  }

  if (minesToRelocate.length === 0) {
    return board;
  }

  const rng = seed ? createSeededRng(`${seed}:relocate:${row}:${col}`) : Math.random;
  for (let i = candidateTargets.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidateTargets[i];
    candidateTargets[i] = candidateTargets[j];
    candidateTargets[j] = tmp;
  }

  const next = board.map((r) => r.map((c) => ({ ...c })));
  const relocateCount = Math.min(minesToRelocate.length, candidateTargets.length);
  for (let i = 0; i < relocateCount; i++) {
    const from = minesToRelocate[i];
    const to = candidateTargets[i];
    next[from.row][from.col].isMine = false;
    next[to.row][to.col].isMine = true;
  }

  return recomputeAdjacentCounts(next);
}

export function countBoardMetrics(board: MinesweeperCell[][]): {
  rows: number;
  cols: number;
  totalCells: number;
  totalMines: number;
  flaggedCount: number;
  questionCount: number;
  revealedSafeCount: number;
  totalSafeCells: number;
  progressPct: number;
} {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  let totalMines = 0;
  let flaggedCount = 0;
  let questionCount = 0;
  let revealedSafeCount = 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = board[r][c];
      if (cell.isMine) totalMines++;
      if (cell.mark === 'flag') flaggedCount++;
      else if (cell.mark === 'question') questionCount++;
      if (cell.revealed && !cell.isMine) revealedSafeCount++;
    }
  }

  const totalCells = rows * cols;
  const totalSafeCells = Math.max(0, totalCells - totalMines);
  const progressPct =
    totalSafeCells > 0 ? Math.min(100, Math.round((revealedSafeCount / totalSafeCells) * 100)) : 0;

  return {
    rows,
    cols,
    totalCells,
    totalMines,
    flaggedCount,
    questionCount,
    revealedSafeCount,
    totalSafeCells,
    progressPct,
  };
}

export function finalizeBoardOnLoss(
  board: MinesweeperCell[][],
  triggeredCells: { row: number; col: number }[]
): MinesweeperCell[][] {
  const triggeredSet = new Set(triggeredCells.map((p) => `${p.row}:${p.col}`));
  return board.map((rArr) =>
    rArr.map((cell) => {
      const key = `${cell.row}:${cell.col}`;
      if (cell.isMine) {
        if (triggeredSet.has(key)) {
          return { ...cell, revealed: true, exploded: true, mark: 'none' };
        }
        if (cell.mark === 'flag') {
          return cell; // Keep accurate flags visible
        }
        return { ...cell, revealed: true };
      }
      if (cell.mark === 'flag') {
        return { ...cell, wrongFlag: true };
      }
      return cell;
    })
  );
}

export function finalizeBoardOnWin(board: MinesweeperCell[][]): MinesweeperCell[][] {
  return board.map((rArr) =>
    rArr.map((cell) => {
      if (cell.isMine && cell.mark !== 'flag') {
        return { ...cell, mark: 'flag' };
      }
      return cell;
    })
  );
}

/**
 * Opens a cell (with iterative BFS flood fill on empty 0-mine tiles).
 */
export function revealCell(
  board: MinesweeperCell[][],
  row: number,
  col: number
): {
  nextBoard: MinesweeperCell[][];
  newlyRevealedCount: number;
  usedFloodFill: boolean;
  hitMine: boolean;
  won: boolean;
} {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  const target = board[row]?.[col];

  if (!target || target.revealed || target.mark === 'flag') {
    return {
      nextBoard: board,
      newlyRevealedCount: 0,
      usedFloodFill: false,
      hitMine: false,
      won: false,
    };
  }

  if (target.isMine) {
    return {
      nextBoard: finalizeBoardOnLoss(board, [{ row, col }]),
      newlyRevealedCount: 0,
      usedFloodFill: false,
      hitMine: true,
      won: false,
    };
  }

  const next = board.map((r) => r.map((c) => ({ ...c })));
  const queue: { row: number; col: number }[] = [{ row, col }];
  const visited = new Set<string>([`${row}:${col}`]);
  let newlyRevealedCount = 0;

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const cell = next[cur.row][cur.col];
    if (cell.revealed || cell.isMine || cell.mark === 'flag') continue;

    cell.revealed = true;
    cell.mark = 'none';
    newlyRevealedCount++;

    if (cell.adjacentMines === 0) {
      for (const n of getNeighbors(rows, cols, cur.row, cur.col)) {
        const key = `${n.row}:${n.col}`;
        const nCell = next[n.row][n.col];
        if (!visited.has(key) && !nCell.revealed && !nCell.isMine && nCell.mark !== 'flag') {
          visited.add(key);
          queue.push(n);
        }
      }
    }
  }

  const metrics = countBoardMetrics(next);
  const won = metrics.totalSafeCells > 0 && metrics.revealedSafeCount === metrics.totalSafeCells;
  const finalBoard = won ? finalizeBoardOnWin(next) : next;

  return {
    nextBoard: finalBoard,
    newlyRevealedCount,
    usedFloodFill: newlyRevealedCount > 1,
    hitMine: false,
    won,
  };
}

/**
 * Classic Chord reveal: clicking an already revealed numbered cell whose adjacent
 * flags equal its number opens all remaining unflagged adjacent cells.
 */
export function chordRevealCell(
  board: MinesweeperCell[][],
  row: number,
  col: number
): {
  nextBoard: MinesweeperCell[][];
  newlyRevealedCount: number;
  usedFloodFill: boolean;
  hitMine: boolean;
  won: boolean;
} {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  const center = board[row]?.[col];
  if (!center || !center.revealed || center.adjacentMines <= 0) {
    return {
      nextBoard: board,
      newlyRevealedCount: 0,
      usedFloodFill: false,
      hitMine: false,
      won: false,
    };
  }

  const neighbors = getNeighbors(rows, cols, row, col);
  let flagCount = 0;
  const unflaggedUnrevealed: MinesweeperCell[] = [];
  for (const n of neighbors) {
    const nc = board[n.row][n.col];
    if (nc.mark === 'flag') flagCount++;
    else if (!nc.revealed) unflaggedUnrevealed.push(nc);
  }

  if (flagCount !== center.adjacentMines || unflaggedUnrevealed.length === 0) {
    return {
      nextBoard: board,
      newlyRevealedCount: 0,
      usedFloodFill: false,
      hitMine: false,
      won: false,
    };
  }

  const hitMines = unflaggedUnrevealed.filter((c) => c.isMine);
  if (hitMines.length > 0) {
    return {
      nextBoard: finalizeBoardOnLoss(
        board,
        hitMines.map((m) => ({ row: m.row, col: m.col }))
      ),
      newlyRevealedCount: 0,
      usedFloodFill: false,
      hitMine: true,
      won: false,
    };
  }

  let working = board;
  let totalOpened = 0;
  for (const target of unflaggedUnrevealed) {
    const res = revealCell(working, target.row, target.col);
    working = res.nextBoard;
    totalOpened += res.newlyRevealedCount;
    if (res.won) {
      return {
        nextBoard: working,
        newlyRevealedCount: totalOpened,
        usedFloodFill: totalOpened > 1,
        hitMine: false,
        won: true,
      };
    }
  }

  return {
    nextBoard: working,
    newlyRevealedCount: totalOpened,
    usedFloodFill: totalOpened > 1,
    hitMine: false,
    won: false,
  };
}

export function toggleCellMark(params: {
  board: MinesweeperCell[][];
  row: number;
  col: number;
  mode: 'cycle' | 'flagOnly' | 'questionOnly';
  enableQuestionMark: boolean;
}): {
  nextBoard: MinesweeperCell[][];
  newMark: MinesweeperCell['mark'] | null;
} {
  const { board, row, col, mode, enableQuestionMark } = params;
  const cell = board[row]?.[col];
  if (!cell || cell.revealed) {
    return { nextBoard: board, newMark: null };
  }

  let nextMark = cell.mark;
  if (mode === 'flagOnly') {
    nextMark = cell.mark === 'flag' ? 'none' : 'flag';
  } else if (mode === 'questionOnly') {
    nextMark = cell.mark === 'question' ? 'none' : 'question';
  } else {
    if (cell.mark === 'none') nextMark = 'flag';
    else if (cell.mark === 'flag') nextMark = enableQuestionMark ? 'question' : 'none';
    else nextMark = 'none';
  }

  const next = board.map((rArr, rIdx) =>
    rIdx === row
      ? rArr.map((c, cIdx) => (cIdx === col ? { ...c, mark: nextMark } : c))
      : rArr
  );
  return { nextBoard: next, newMark: nextMark };
}

/**
 * Deterministic Hint Engine — NEVER picks a random unverified tile.
 * Uses:
 * 1) Single-cell saturation/elimination constraints
 * 2) Pairwise coupled-inequality subset deduction (handles 1-2-1, overlapping frontiers, etc.)
 * 3) Global remaining-mine count check
 */
export function findLogicalHint(board: MinesweeperCell[][]): MinesweeperHintResult {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;

  interface FrontierConstraint {
    cell: MinesweeperCell;
    unflaggedNeighbors: MinesweeperCell[];
    unflaggedKeys: Set<string>;
    remainingMines: number;
  }

  const constraints: FrontierConstraint[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = board[r][c];
      if (!cell.revealed || cell.adjacentMines <= 0) continue;

      const neighbors = getNeighbors(rows, cols, r, c);
      let flags = 0;
      const unflagged: MinesweeperCell[] = [];
      for (const n of neighbors) {
        const nc = board[n.row][n.col];
        if (nc.mark === 'flag') flags++;
        else if (!nc.revealed) unflagged.push(nc);
      }

      if (unflagged.length === 0) continue;
      const rem = cell.adjacentMines - flags;

      // Pass 1A: All remaining unflagged neighbors around this number must be mines
      if (rem > 0 && rem === unflagged.length) {
        const target = unflagged[0];
        return {
          kind: 'mine',
          target: { row: target.row, col: target.col },
          sourceCell: { row: cell.row, col: cell.col },
          ruleName: 'Suy luận đủ mìn',
          reason: `Ô (${cell.row + 1}, ${cell.col + 1}) có số ${cell.adjacentMines}, đã cắm ${flags} cờ và chỉ còn đúng ${unflagged.length} ô chưa mở — tất cả các ô đó chắc chắn chứa mìn.`,
        };
      }

      // Pass 1B: All required mines are already flagged, so remaining neighbors are safe
      if (rem === 0) {
        const target = unflagged[0];
        return {
          kind: 'safe',
          target: { row: target.row, col: target.col },
          sourceCell: { row: cell.row, col: cell.col },
          ruleName: 'Suy luận an toàn',
          reason: `Ô (${cell.row + 1}, ${cell.col + 1}) có số ${cell.adjacentMines} và đã cắm đủ ${flags} cờ xung quanh — các ô chưa mở còn lại quanh ô này chắc chắn an toàn.`,
        };
      }

      constraints.push({
        cell,
        unflaggedNeighbors: unflagged,
        unflaggedKeys: new Set(unflagged.map((u) => `${u.row}:${u.col}`)),
        remainingMines: rem,
      });
    }
  }

  // Pass 2: Pairwise coupled-inequality frontier deduction
  for (let i = 0; i < constraints.length; i++) {
    const a = constraints[i];
    for (let j = 0; j < constraints.length; j++) {
      if (i === j) continue;
      const b = constraints[j];
      if (
        Math.abs(a.cell.row - b.cell.row) > 2 ||
        Math.abs(a.cell.col - b.cell.col) > 2
      ) {
        continue;
      }

      const bMinusA: MinesweeperCell[] = [];
      let intersectionCount = 0;
      for (const u of b.unflaggedNeighbors) {
        if (a.unflaggedKeys.has(`${u.row}:${u.col}`)) {
          intersectionCount++;
        } else {
          bMinusA.push(u);
        }
      }

      if (intersectionCount === 0 || bMinusA.length === 0) continue;

      const aMinusBCount = a.unflaggedNeighbors.length - intersectionCount;
      const minInIntersection = Math.max(0, a.remainingMines - aMinusBCount);
      const maxInIntersection = Math.min(a.remainingMines, intersectionCount);

      const maxMinesInBMinusA = b.remainingMines - minInIntersection;
      const minMinesInBMinusA = b.remainingMines - maxInIntersection;

      if (maxMinesInBMinusA === 0) {
        const target = bMinusA[0];
        return {
          kind: 'safe',
          target: { row: target.row, col: target.col },
          sourceCell: { row: b.cell.row, col: b.cell.col },
          ruleName: 'Suy luận giao tập ô',
          reason: `Kết hợp ô (${a.cell.row + 1}, ${a.cell.col + 1}) [số ${a.cell.adjacentMines}] và ô (${b.cell.row + 1}, ${b.cell.col + 1}) [số ${b.cell.adjacentMines}]: toàn bộ mìn còn lại của ô thứ hai nằm trong phần giao nhau, nên ô (${target.row + 1}, ${target.col + 1}) chắc chắn an toàn.`,
        };
      }

      if (minMinesInBMinusA === bMinusA.length) {
        const target = bMinusA[0];
        return {
          kind: 'mine',
          target: { row: target.row, col: target.col },
          sourceCell: { row: b.cell.row, col: b.cell.col },
          ruleName: 'Suy luận loại trừ mìn',
          reason: `Kết hợp ô (${a.cell.row + 1}, ${a.cell.col + 1}) [số ${a.cell.adjacentMines}] và ô (${b.cell.row + 1}, ${b.cell.col + 1}) [số ${b.cell.adjacentMines}]: phần giao chỉ chứa tối đa ${maxInIntersection} mìn, nên ô (${target.row + 1}, ${target.col + 1}) bắt buộc là mìn.`,
        };
      }
    }
  }

  // Pass 3: Global remaining mines check
  const metrics = countBoardMetrics(board);
  const remainingMinesGlobal = metrics.totalMines - metrics.flaggedCount;
  const allUnflaggedUnrevealed: MinesweeperCell[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = board[r][c];
      if (!cell.revealed && cell.mark !== 'flag') {
        allUnflaggedUnrevealed.push(cell);
      }
    }
  }

  if (allUnflaggedUnrevealed.length > 0) {
    if (remainingMinesGlobal === 0) {
      const target = allUnflaggedUnrevealed[0];
      return {
        kind: 'safe',
        target: { row: target.row, col: target.col },
        ruleName: 'Đếm tổng mìn còn lại',
        reason: `Bạn đã cắm đủ ${metrics.totalMines} cờ tương ứng toàn bộ mìn trên bàn — các ô chưa mở còn lại đều an toàn (nếu tất cả cờ đều chính xác).`,
      };
    }
    if (remainingMinesGlobal === allUnflaggedUnrevealed.length) {
      const target = allUnflaggedUnrevealed[0];
      return {
        kind: 'mine',
        target: { row: target.row, col: target.col },
        ruleName: 'Đếm tổng mìn còn lại',
        reason: `Số ô chưa mở còn lại (${allUnflaggedUnrevealed.length}) bằng đúng số mìn chưa cắm cờ (${remainingMinesGlobal}) — các ô còn lại đều là mìn.`,
      };
    }
  }

  return {
    kind: 'indeterminate',
    ruleName: 'Chưa đủ dữ kiện chắc chắn',
    reason:
      'Hiện tại chưa có nước đi nào có thể suy luận chắc chắn 100% từ các con số đang mở. Hãy thử đánh dấu nghi vấn (?) hoặc mở thêm một ô ở vùng thoáng khác.',
  };
}

export function calculateMinesweeperScore(params: {
  difficulty: MinesweeperDifficulty;
  rows: number;
  cols: number;
  mines: number;
  elapsedSec: number;
  hintsUsed: number;
  revealedSafeCount: number;
  won: boolean;
}): number {
  const { difficulty, rows, cols, mines, elapsedSec, hintsUsed, revealedSafeCount, won } =
    params;

  const multMap: Record<MinesweeperDifficulty, number> = {
    beginner: 1.0,
    intermediate: 1.6,
    expert: 2.5,
    master: Math.max(1.2, Math.min(3.2, 1 + (mines / Math.max(1, rows * cols)) * 5)),
    daily: 2.1,
  };
  const mult = multMap[difficulty];

  const tilePoints = Math.round(revealedSafeCount * 8 * mult);
  const winBonus = won ? Math.round((300 + mines * 12) * mult) : 0;
  const parTimeSec = Math.max(30, Math.round(mines * 3.8));
  const speedBonus = won
    ? Math.max(0, Math.round((parTimeSec - elapsedSec) * 4 * mult))
    : 0;
  const noHintBonus = won && hintsUsed === 0 ? Math.round(250 * mult) : 0;
  const hintPenalty = hintsUsed * 140;

  return Math.max(0, tilePoints + winBonus + speedBonus + noHintBonus - hintPenalty);
}

export function formatTimeMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function validateBoardInvariants(
  board: MinesweeperCell[][],
  expectedMines: number
): boolean {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  if (rows === 0 || cols === 0) return false;
  let mines = 0;
  for (let r = 0; r < rows; r++) {
    if (board[r].length !== cols) return false;
    for (let c = 0; c < cols; c++) {
      const cell = board[r][c];
      if (cell.isMine) {
        mines++;
      } else {
        let actualAdj = 0;
        for (const n of getNeighbors(rows, cols, r, c)) {
          if (board[n.row][n.col].isMine) actualAdj++;
        }
        if (actualAdj !== cell.adjacentMines) return false;
      }
    }
  }
  return mines === expectedMines;
}
