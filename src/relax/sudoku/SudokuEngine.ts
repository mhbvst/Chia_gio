import type {
  SudokuDifficulty,
  SudokuDifficultyAnalysis,
  SudokuDifficultyConfig,
  SudokuHintResult,
  SudokuTechnique,
} from './SudokuTypes';

export const SUDOKU_ALGO_VERSION = 'v1';

export const SUDOKU_DIFFICULTIES: Record<SudokuDifficulty, SudokuDifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy · Dễ',
    shortLabel: 'Dễ',
    targetBlanksRange: [30, 38],
    maxHints: 6,
    timedLimitSec: 1200,
    speedLimitSec: 480,
    scoreMultiplier: 1.0,
    description: '30–38 ô trống · Phù hợp khởi động, giải bằng suy luận cơ bản.',
  },
  medium: {
    id: 'medium',
    label: 'Medium · Trung bình',
    shortLabel: 'Trung bình',
    targetBlanksRange: [40, 48],
    maxHints: 5,
    timedLimitSec: 1500,
    speedLimitSec: 600,
    scoreMultiplier: 1.5,
    description: '40–48 ô trống · Kết hợp nhiều bước suy luận hàng, cột và vùng.',
  },
  hard: {
    id: 'hard',
    label: 'Hard · Khó',
    shortLabel: 'Khó',
    targetBlanksRange: [49, 54],
    maxHints: 3,
    timedLimitSec: 1800,
    speedLimitSec: 900,
    scoreMultiplier: 2.2,
    description: '49–54 ô trống · Cần kỹ thuật Pair / Pointing và loại trừ sâu.',
  },
  expert: {
    id: 'expert',
    label: 'Expert · Chuyên gia',
    shortLabel: 'Chuyên gia',
    targetBlanksRange: [55, 58],
    maxHints: 2,
    timedLimitSec: 2100,
    speedLimitSec: 1200,
    scoreMultiplier: 3.0,
    description: '55–58 ô trống · Suy luận nâng cao dành cho người chơi dày dạn.',
  },
  master: {
    id: 'master',
    label: 'Master · Bậc thầy',
    shortLabel: 'Bậc thầy',
    targetBlanksRange: [57, 61],
    maxHints: 1,
    timedLimitSec: 1500,
    speedLimitSec: 1200,
    scoreMultiplier: 4.0,
    description: 'Thử thách đỉnh cao · Số gợi ý tối thiểu, phù hợp chế độ tính giờ.',
  },
};

const ALL_DIGITS_MASK = 0b1111111110; // Bits 1..9

function digitBit(d: number): number {
  return 1 << d;
}

function popcount9(mask: number): number {
  let m = mask & ALL_DIGITS_MASK;
  let cnt = 0;
  while (m) {
    m &= m - 1;
    cnt++;
  }
  return cnt;
}

function maskToDigits(mask: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) {
    if (mask & (1 << d)) out.push(d);
  }
  return out;
}

export function getBoxIndex(row: number, col: number): number {
  return Math.floor(row / 3) * 3 + Math.floor(col / 3);
}

export function cloneValues(grid: number[][]): number[][] {
  return grid.map((r) => [...r]);
}

export function createEmptyNotesGrid(): number[][][] {
  return Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => []));
}

export function cloneNotes(notes: number[][][]): number[][][] {
  return notes.map((row) => row.map((cell) => [...cell]));
}

export function getSudokuDailyDateKey(nowMs = Date.now()): string {
  const vnDate = new Date(nowMs + 7 * 60 * 60 * 1000);
  const y = vnDate.getUTCFullYear();
  const m = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vnDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailySudokuSeed(
  dateKey: string,
  difficulty: SudokuDifficulty
): string {
  return `sudoku-daily:${SUDOKU_ALGO_VERSION}:${dateKey}:${difficulty}`;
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
  let a = hashString32(seedStr) || 987654321;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Fast bitmask + MRV solver counting solutions up to `limit`.
 */
export function countSolutions(grid: number[][], limit = 2): number {
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);
  const empties: [number, number][] = [];

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = grid[r][c];
      if (val === 0) {
        empties.push([r, c]);
      } else {
        const bit = digitBit(val);
        const b = getBoxIndex(r, c);
        if ((rowMask[r] & bit) || (colMask[c] & bit) || (boxMask[b] & bit)) {
          return 0;
        }
        rowMask[r] |= bit;
        colMask[c] |= bit;
        boxMask[b] |= bit;
      }
    }
  }

  let solutions = 0;

  const search = (remainingCount: number) => {
    if (solutions >= limit) return;
    if (remainingCount === 0) {
      solutions++;
      return;
    }

    // MRV: pick empty cell with minimum candidates
    let bestIdx = -1;
    let bestAvail = 0;
    let bestPop = 10;

    for (let i = 0; i < empties.length; i++) {
      const [r, c] = empties[i];
      if (r < 0) continue;
      const b = getBoxIndex(r, c);
      const avail = ALL_DIGITS_MASK & ~(rowMask[r] | colMask[c] | boxMask[b]);
      const p = popcount9(avail);
      if (p === 0) return;
      if (p < bestPop) {
        bestPop = p;
        bestIdx = i;
        bestAvail = avail;
        if (p === 1) break;
      }
    }

    if (bestIdx === -1) return;
    const [r, c] = empties[bestIdx];
    const b = getBoxIndex(r, c);
    empties[bestIdx] = [-1, -1];

    for (let d = 1; d <= 9; d++) {
      const bit = digitBit(d);
      if (!(bestAvail & bit)) continue;
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
      search(remainingCount - 1);
      rowMask[r] &= ~bit;
      colMask[c] &= ~bit;
      boxMask[b] &= ~bit;
      if (solutions >= limit) break;
    }

    empties[bestIdx] = [r, c];
  };

  search(empties.length);
  return solutions;
}

export function solveSudokuGrid(grid: number[][]): number[][] | null {
  const work = cloneValues(grid);
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);
  const empties: [number, number][] = [];

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = work[r][c];
      if (val === 0) {
        empties.push([r, c]);
      } else {
        const bit = digitBit(val);
        const b = getBoxIndex(r, c);
        if ((rowMask[r] & bit) || (colMask[c] & bit) || (boxMask[b] & bit)) {
          return null;
        }
        rowMask[r] |= bit;
        colMask[c] |= bit;
        boxMask[b] |= bit;
      }
    }
  }

  const dfs = (rem: number): boolean => {
    if (rem === 0) return true;
    let bestIdx = -1;
    let bestAvail = 0;
    let bestPop = 10;

    for (let i = 0; i < empties.length; i++) {
      const [r, c] = empties[i];
      if (r < 0) continue;
      const b = getBoxIndex(r, c);
      const avail = ALL_DIGITS_MASK & ~(rowMask[r] | colMask[c] | boxMask[b]);
      const p = popcount9(avail);
      if (p === 0) return false;
      if (p < bestPop) {
        bestPop = p;
        bestIdx = i;
        bestAvail = avail;
        if (p === 1) break;
      }
    }

    if (bestIdx === -1) return false;
    const [r, c] = empties[bestIdx];
    const b = getBoxIndex(r, c);
    empties[bestIdx] = [-1, -1];

    for (let d = 1; d <= 9; d++) {
      const bit = digitBit(d);
      if (!(bestAvail & bit)) continue;
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
      work[r][c] = d;
      if (dfs(rem - 1)) return true;
      work[r][c] = 0;
      rowMask[r] &= ~bit;
      colMask[c] &= ~bit;
      boxMask[b] &= ~bit;
    }

    empties[bestIdx] = [r, c];
    return false;
  };

  return dfs(empties.length) ? work : null;
}

/**
 * Generates a full valid 9x9 Sudoku solution grid and applies all 6 legal
 * equivalence transformations (digit swap, rows-in-band, cols-in-stack,
 * bands, stacks, transpose).
 */
export function generateFullSolutionGrid(rng: () => number = Math.random): number[][] {
  const grid: number[][] = Array.from({ length: 9 }, () => Array(9).fill(0));
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);

  const fill = (idx: number): boolean => {
    if (idx === 81) return true;
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    const b = getBoxIndex(r, c);
    const avail = ALL_DIGITS_MASK & ~(rowMask[r] | colMask[c] | boxMask[b]);
    const digits = shuffleWithRng(maskToDigits(avail), rng);

    for (const d of digits) {
      const bit = digitBit(d);
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
      grid[r][c] = d;
      if (fill(idx + 1)) return true;
      grid[r][c] = 0;
      rowMask[r] &= ~bit;
      colMask[c] &= ~bit;
      boxMask[b] &= ~bit;
    }
    return false;
  };

  fill(0);

  // Equivalence transformations
  const digitMap = shuffleWithRng([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
  const bandOrder = shuffleWithRng([0, 1, 2], rng);
  const stackOrder = shuffleWithRng([0, 1, 2], rng);
  const rowOrder: number[] = [];
  const colOrder: number[] = [];
  for (const b of bandOrder) {
    for (const r of shuffleWithRng([0, 1, 2], rng)) {
      rowOrder.push(b * 3 + r);
    }
  }
  for (const s of stackOrder) {
    for (const c of shuffleWithRng([0, 1, 2], rng)) {
      colOrder.push(s * 3 + c);
    }
  }
  const shouldTranspose = rng() < 0.5;

  const transformed: number[][] = Array.from({ length: 9 }, () => Array(9).fill(0));
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = digitMap[grid[rowOrder[r]][colOrder[c]] - 1];
      if (shouldTranspose) transformed[c][r] = val;
      else transformed[r][c] = val;
    }
  }
  return transformed;
}

// =========================================================================
// Human-Technique Logical Solver & Difficulty Analyzer + Smart Hint Engine
// =========================================================================

interface UnitDescriptor {
  kind: 'row' | 'col' | 'box';
  index: number;
  label: string;
  cells: [number, number][];
}

const ALL_UNITS: UnitDescriptor[] = (() => {
  const units: UnitDescriptor[] = [];
  for (let r = 0; r < 9; r++) {
    units.push({
      kind: 'row',
      index: r,
      label: `Hàng ${r + 1}`,
      cells: Array.from({ length: 9 }, (_, c) => [r, c]),
    });
  }
  for (let c = 0; c < 9; c++) {
    units.push({
      kind: 'col',
      index: c,
      label: `Cột ${c + 1}`,
      cells: Array.from({ length: 9 }, (_, r) => [r, c]),
    });
  }
  for (let b = 0; b < 9; b++) {
    const br = Math.floor(b / 3) * 3;
    const bc = (b % 3) * 3;
    const cells: [number, number][] = [];
    for (let dr = 0; dr < 3; dr++) {
      for (let dc = 0; dc < 3; dc++) {
        cells.push([br + dr, bc + dc]);
      }
    }
    units.push({
      kind: 'box',
      index: b,
      label: `Vùng 3×3 số ${b + 1}`,
      cells,
    });
  }
  return units;
})();

function buildCandidateMasks(values: number[][]): number[][] | null {
  const cands: number[][] = Array.from({ length: 9 }, () => Array(9).fill(0));
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const v = values[r][c];
      if (v === 0) continue;
      const bit = digitBit(v);
      const b = getBoxIndex(r, c);
      if ((rowMask[r] & bit) || (colMask[c] & bit) || (boxMask[b] & bit)) {
        return null;
      }
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
    }
  }

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (values[r][c] !== 0) continue;
      const b = getBoxIndex(r, c);
      cands[r][c] = ALL_DIGITS_MASK & ~(rowMask[r] | colMask[c] | boxMask[b]);
    }
  }
  return cands;
}

function eliminateCandidate(
  cands: number[][],
  r: number,
  c: number,
  digit: number
): boolean {
  const bit = digitBit(digit);
  if (cands[r][c] & bit) {
    cands[r][c] &= ~bit;
    return true;
  }
  return false;
}

function placeDigitAndPropagate(
  values: number[][],
  cands: number[][],
  r: number,
  c: number,
  digit: number
): void {
  values[r][c] = digit;
  cands[r][c] = 0;
  const b = getBoxIndex(r, c);
  for (let i = 0; i < 9; i++) {
    eliminateCandidate(cands, r, i, digit);
    eliminateCandidate(cands, i, c, digit);
  }
  const br = Math.floor(b / 3) * 3;
  const bc = (b % 3) * 3;
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      eliminateCandidate(cands, br + dr, bc + dc, digit);
    }
  }
}

function findNakedSingleStep(
  values: number[][],
  cands: number[][]
): { row: number; col: number; digit: number } | null {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (values[r][c] !== 0) continue;
      if (popcount9(cands[r][c]) === 1) {
        return { row: r, col: c, digit: maskToDigits(cands[r][c])[0] };
      }
    }
  }
  return null;
}

function findHiddenSingleStep(
  values: number[][],
  cands: number[][]
): { row: number; col: number; digit: number; unit: UnitDescriptor } | null {
  for (const unit of ALL_UNITS) {
    for (let d = 1; d <= 9; d++) {
      const bit = digitBit(d);
      let count = 0;
      let target: [number, number] | null = null;
      let alreadyPlaced = false;
      for (const [r, c] of unit.cells) {
        if (values[r][c] === d) {
          alreadyPlaced = true;
          break;
        }
        if (values[r][c] === 0 && (cands[r][c] & bit)) {
          count++;
          target = [r, c];
          if (count > 1) break;
        }
      }
      if (!alreadyPlaced && count === 1 && target) {
        return { row: target[0], col: target[1], digit: d, unit };
      }
    }
  }
  return null;
}

function applyNakedPairStep(
  values: number[][],
  cands: number[][]
): { description: string; cells: { row: number; col: number }[] } | null {
  for (const unit of ALL_UNITS) {
    const pairCells: { r: number; c: number; mask: number }[] = [];
    for (const [r, c] of unit.cells) {
      if (values[r][c] === 0 && popcount9(cands[r][c]) === 2) {
        pairCells.push({ r, c, mask: cands[r][c] });
      }
    }
    for (let i = 0; i < pairCells.length; i++) {
      for (let j = i + 1; j < pairCells.length; j++) {
        if (pairCells[i].mask !== pairCells[j].mask) continue;
        const pairMask = pairCells[i].mask;
        const digits = maskToDigits(pairMask);
        let eliminated = false;
        for (const [ur, uc] of unit.cells) {
          if (
            values[ur][uc] !== 0 ||
            (ur === pairCells[i].r && uc === pairCells[i].c) ||
            (ur === pairCells[j].r && uc === pairCells[j].c)
          ) {
            continue;
          }
          if (cands[ur][uc] & pairMask) {
            cands[ur][uc] &= ~pairMask;
            eliminated = true;
          }
        }
        if (eliminated) {
          return {
            description: `Kỹ thuật Naked Pair (${digits.join(', ')}) tại ${unit.label} loại trừ ${digits.join(' và ')} khỏi các ô còn lại trong cùng nhóm.`,
            cells: [
              { row: pairCells[i].r, col: pairCells[i].c },
              { row: pairCells[j].r, col: pairCells[j].c },
            ],
          };
        }
      }
    }
  }
  return null;
}

function applyHiddenPairStep(
  values: number[][],
  cands: number[][]
): { description: string; cells: { row: number; col: number }[] } | null {
  for (const unit of ALL_UNITS) {
    const digitLocs: [number, number][][] = Array.from({ length: 10 }, () => []);
    for (const [r, c] of unit.cells) {
      if (values[r][c] !== 0) continue;
      for (let d = 1; d <= 9; d++) {
        if (cands[r][c] & digitBit(d)) {
          digitLocs[d].push([r, c]);
        }
      }
    }

    for (let d1 = 1; d1 <= 9; d1++) {
      if (digitLocs[d1].length !== 2) continue;
      for (let d2 = d1 + 1; d2 <= 9; d2++) {
        if (digitLocs[d2].length !== 2) continue;
        const [a1, b1] = digitLocs[d1];
        const [a2, b2] = digitLocs[d2];
        if (a1[0] === a2[0] && a1[1] === a2[1] && b1[0] === b2[0] && b1[1] === b2[1]) {
          const keepMask = digitBit(d1) | digitBit(d2);
          const changed1 = (cands[a1[0]][a1[1]] & ~keepMask) !== 0;
          const changed2 = (cands[b1[0]][b1[1]] & ~keepMask) !== 0;
          if (changed1 || changed2) {
            cands[a1[0]][a1[1]] &= keepMask;
            cands[b1[0]][b1[1]] &= keepMask;
            return {
              description: `Kỹ thuật Hidden Pair (${d1}, ${d2}) trong ${unit.label} giữ lại đúng 2 ứng viên {${d1}, ${d2}} ở hai ô giao nhau.`,
              cells: [
                { row: a1[0], col: a1[1] },
                { row: b1[0], col: b1[1] },
              ],
            };
          }
        }
      }
    }
  }
  return null;
}

function applyPointingPairStep(
  values: number[][],
  cands: number[][]
): { description: string; cells: { row: number; col: number }[] } | null {
  for (let b = 0; b < 9; b++) {
    const br = Math.floor(b / 3) * 3;
    const bc = (b % 3) * 3;
    for (let d = 1; d <= 9; d++) {
      const bit = digitBit(d);
      const locs: [number, number][] = [];
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const r = br + dr;
          const c = bc + dc;
          if (values[r][c] === 0 && (cands[r][c] & bit)) {
            locs.push([r, c]);
          }
        }
      }
      if (locs.length < 2 || locs.length > 3) continue;

      const sameRow = locs.every(([r]) => r === locs[0][0]);
      if (sameRow) {
        const targetRow = locs[0][0];
        let eliminated = false;
        for (let c = 0; c < 9; c++) {
          if (Math.floor(c / 3) !== b % 3 && values[targetRow][c] === 0 && (cands[targetRow][c] & bit)) {
            cands[targetRow][c] &= ~bit;
            eliminated = true;
          }
        }
        if (eliminated) {
          return {
            description: `Kỹ thuật Pointing Pair: số ${d} trong Vùng ${b + 1} chỉ nằm trên Hàng ${targetRow + 1}, nên loại bỏ ${d} ở phần còn lại của Hàng ${targetRow + 1}.`,
            cells: locs.map(([row, col]) => ({ row, col })),
          };
        }
      }

      const sameCol = locs.every(([, c]) => c === locs[0][1]);
      if (sameCol) {
        const targetCol = locs[0][1];
        let eliminated = false;
        for (let r = 0; r < 9; r++) {
          if (Math.floor(r / 3) !== Math.floor(b / 3) && values[r][targetCol] === 0 && (cands[r][targetCol] & bit)) {
            cands[r][targetCol] &= ~bit;
            eliminated = true;
          }
        }
        if (eliminated) {
          return {
            description: `Kỹ thuật Pointing Pair: số ${d} trong Vùng ${b + 1} chỉ nằm trên Cột ${targetCol + 1}, nên loại bỏ ${d} ở phần còn lại của Cột ${targetCol + 1}.`,
            cells: locs.map(([row, col]) => ({ row, col })),
          };
        }
      }
    }
  }
  return null;
}

function applyBoxLineReductionStep(
  values: number[][],
  cands: number[][]
): { description: string; cells: { row: number; col: number }[] } | null {
  for (let d = 1; d <= 9; d++) {
    const bit = digitBit(d);

    // Check rows claiming a box
    for (let r = 0; r < 9; r++) {
      const colsWithD: number[] = [];
      for (let c = 0; c < 9; c++) {
        if (values[r][c] === 0 && (cands[r][c] & bit)) colsWithD.push(c);
      }
      if (colsWithD.length < 2 || colsWithD.length > 3) continue;
      const boxCol = Math.floor(colsWithD[0] / 3);
      if (colsWithD.every((c) => Math.floor(c / 3) === boxCol)) {
        const br = Math.floor(r / 3) * 3;
        const bc = boxCol * 3;
        let eliminated = false;
        for (let dr = 0; dr < 3; dr++) {
          for (let dc = 0; dc < 3; dc++) {
            const nr = br + dr;
            const nc = bc + dc;
            if (nr !== r && values[nr][nc] === 0 && (cands[nr][nc] & bit)) {
              cands[nr][nc] &= ~bit;
              eliminated = true;
            }
          }
        }
        if (eliminated) {
          return {
            description: `Kỹ thuật Box-Line Reduction: số ${d} trên Hàng ${r + 1} chỉ nằm gọn trong một vùng 3×3 nên loại bỏ ${d} ở các hàng khác trong vùng đó.`,
            cells: colsWithD.map((col) => ({ row: r, col })),
          };
        }
      }
    }

    // Check cols claiming a box
    for (let c = 0; c < 9; c++) {
      const rowsWithD: number[] = [];
      for (let r = 0; r < 9; r++) {
        if (values[r][c] === 0 && (cands[r][c] & bit)) rowsWithD.push(r);
      }
      if (rowsWithD.length < 2 || rowsWithD.length > 3) continue;
      const boxRow = Math.floor(rowsWithD[0] / 3);
      if (rowsWithD.every((r) => Math.floor(r / 3) === boxRow)) {
        const br = boxRow * 3;
        const bc = Math.floor(c / 3) * 3;
        let eliminated = false;
        for (let dr = 0; dr < 3; dr++) {
          for (let dc = 0; dc < 3; dc++) {
            const nr = br + dr;
            const nc = bc + dc;
            if (nc !== c && values[nr][nc] === 0 && (cands[nr][nc] & bit)) {
              cands[nr][nc] &= ~bit;
              eliminated = true;
            }
          }
        }
        if (eliminated) {
          return {
            description: `Kỹ thuật Box-Line Reduction: số ${d} trên Cột ${c + 1} chỉ nằm gọn trong một vùng 3×3 nên loại bỏ ${d} ở các cột khác trong vùng đó.`,
            cells: rowsWithD.map((row) => ({ row, col: c })),
          };
        }
      }
    }
  }
  return null;
}

function applyXWingStep(
  values: number[][],
  cands: number[][]
): { description: string; cells: { row: number; col: number }[] } | null {
  for (let d = 1; d <= 9; d++) {
    const bit = digitBit(d);

    // Row-based X-Wing
    const rowPairs: { r: number; c1: number; c2: number }[] = [];
    for (let r = 0; r < 9; r++) {
      const cols: number[] = [];
      for (let c = 0; c < 9; c++) {
        if (values[r][c] === 0 && (cands[r][c] & bit)) cols.push(c);
      }
      if (cols.length === 2) rowPairs.push({ r, c1: cols[0], c2: cols[1] });
    }
    for (let i = 0; i < rowPairs.length; i++) {
      for (let j = i + 1; j < rowPairs.length; j++) {
        const a = rowPairs[i];
        const b = rowPairs[j];
        if (a.c1 !== b.c1 || a.c2 !== b.c2) continue;
        let eliminated = false;
        for (let r = 0; r < 9; r++) {
          if (r === a.r || r === b.r) continue;
          if (values[r][a.c1] === 0 && (cands[r][a.c1] & bit)) {
            cands[r][a.c1] &= ~bit;
            eliminated = true;
          }
          if (values[r][a.c2] === 0 && (cands[r][a.c2] & bit)) {
            cands[r][a.c2] &= ~bit;
            eliminated = true;
          }
        }
        if (eliminated) {
          return {
            description: `Kỹ thuật X-Wing cho số ${d} trên Hàng ${a.r + 1} & ${b.r + 1} tại Cột ${a.c1 + 1} & ${a.c2 + 1} loại bỏ ${d} ở các hàng khác trên hai cột này.`,
            cells: [
              { row: a.r, col: a.c1 },
              { row: a.r, col: a.c2 },
              { row: b.r, col: b.c1 },
              { row: b.r, col: b.c2 },
            ],
          };
        }
      }
    }

    // Col-based X-Wing
    const colPairs: { c: number; r1: number; r2: number }[] = [];
    for (let c = 0; c < 9; c++) {
      const rows: number[] = [];
      for (let r = 0; r < 9; r++) {
        if (values[r][c] === 0 && (cands[r][c] & bit)) rows.push(r);
      }
      if (rows.length === 2) colPairs.push({ c, r1: rows[0], r2: rows[1] });
    }
    for (let i = 0; i < colPairs.length; i++) {
      for (let j = i + 1; j < colPairs.length; j++) {
        const a = colPairs[i];
        const b = colPairs[j];
        if (a.r1 !== b.r1 || a.r2 !== b.r2) continue;
        let eliminated = false;
        for (let c = 0; c < 9; c++) {
          if (c === a.c || c === b.c) continue;
          if (values[a.r1][c] === 0 && (cands[a.r1][c] & bit)) {
            cands[a.r1][c] &= ~bit;
            eliminated = true;
          }
          if (values[a.r2][c] === 0 && (cands[a.r2][c] & bit)) {
            cands[a.r2][c] &= ~bit;
            eliminated = true;
          }
        }
        if (eliminated) {
          return {
            description: `Kỹ thuật X-Wing cho số ${d} trên Cột ${a.c + 1} & ${b.c + 1} tại Hàng ${a.r1 + 1} & ${a.r2 + 1} loại bỏ ${d} ở các cột khác trên hai hàng này.`,
            cells: [
              { row: a.r1, col: a.c },
              { row: a.r2, col: a.c },
              { row: b.r1, col: b.c },
              { row: b.r2, col: b.c },
            ],
          };
        }
      }
    }
  }
  return null;
}

function applySwordfishStep(
  values: number[][],
  cands: number[][]
): { description: string; cells: { row: number; col: number }[] } | null {
  for (let d = 1; d <= 9; d++) {
    const bit = digitBit(d);
    const rowSets: { r: number; cols: number[] }[] = [];
    for (let r = 0; r < 9; r++) {
      const cols: number[] = [];
      for (let c = 0; c < 9; c++) {
        if (values[r][c] === 0 && (cands[r][c] & bit)) cols.push(c);
      }
      if (cols.length >= 2 && cols.length <= 3) rowSets.push({ r, cols });
    }
    for (let i = 0; i < rowSets.length; i++) {
      for (let j = i + 1; j < rowSets.length; j++) {
        for (let k = j + 1; k < rowSets.length; k++) {
          const colUnion = new Set([
            ...rowSets[i].cols,
            ...rowSets[j].cols,
            ...rowSets[k].cols,
          ]);
          if (colUnion.size !== 3) continue;
          const rSet = new Set([rowSets[i].r, rowSets[j].r, rowSets[k].r]);
          let eliminated = false;
          for (const col of colUnion) {
            for (let r = 0; r < 9; r++) {
              if (!rSet.has(r) && values[r][col] === 0 && (cands[r][col] & bit)) {
                cands[r][col] &= ~bit;
                eliminated = true;
              }
            }
          }
          if (eliminated) {
            const cells: { row: number; col: number }[] = [];
            for (const rs of [rowSets[i], rowSets[j], rowSets[k]]) {
              for (const col of rs.cols) cells.push({ row: rs.r, col });
            }
            return {
              description: `Kỹ thuật Swordfish cho số ${d} trên 3 hàng tạo vùng khóa 3 cột, giúp loại bỏ ứng viên ${d} ở các hàng còn lại.`,
              cells,
            };
          }
        }
      }
    }
  }
  return null;
}

export function analyzePuzzleDifficulty(puzzle: number[][]): SudokuDifficultyAnalysis {
  const work = cloneValues(puzzle);
  const cands = buildCandidateMasks(work);
  let blanksCount = 0;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (work[r][c] === 0) blanksCount++;
    }
  }

  if (!cands) {
    return {
      solvedLogically: false,
      blanksCount,
      highestTier: 4,
      techniquesUsed: {},
      logicSteps: 0,
      estimatedDifficulty: 'master',
    };
  }

  const techniquesUsed: Partial<Record<SudokuTechnique, number>> = {};
  const bump = (t: SudokuTechnique) => {
    techniquesUsed[t] = (techniquesUsed[t] ?? 0) + 1;
  };
  let highestTier: 1 | 2 | 3 | 4 = 1;
  let logicSteps = 0;

  while (true) {
    const ns = findNakedSingleStep(work, cands);
    if (ns) {
      placeDigitAndPropagate(work, cands, ns.row, ns.col, ns.digit);
      bump('naked_single');
      logicSteps++;
      continue;
    }

    const hs = findHiddenSingleStep(work, cands);
    if (hs) {
      placeDigitAndPropagate(work, cands, hs.row, hs.col, hs.digit);
      bump('hidden_single');
      logicSteps++;
      continue;
    }

    const np = applyNakedPairStep(work, cands);
    if (np) {
      bump('naked_pair');
      highestTier = Math.max(highestTier, 2) as 1 | 2 | 3 | 4;
      logicSteps++;
      continue;
    }

    const pp = applyPointingPairStep(work, cands);
    if (pp) {
      bump('pointing_pair');
      highestTier = Math.max(highestTier, 2) as 1 | 2 | 3 | 4;
      logicSteps++;
      continue;
    }

    const bl = applyBoxLineReductionStep(work, cands);
    if (bl) {
      bump('box_line');
      highestTier = Math.max(highestTier, 2) as 1 | 2 | 3 | 4;
      logicSteps++;
      continue;
    }

    const hp = applyHiddenPairStep(work, cands);
    if (hp) {
      bump('hidden_pair');
      highestTier = Math.max(highestTier, 2) as 1 | 2 | 3 | 4;
      logicSteps++;
      continue;
    }

    const xw = applyXWingStep(work, cands);
    if (xw) {
      bump('x_wing');
      highestTier = Math.max(highestTier, 3) as 1 | 2 | 3 | 4;
      logicSteps++;
      continue;
    }

    const sf = applySwordfishStep(work, cands);
    if (sf) {
      bump('swordfish');
      highestTier = Math.max(highestTier, 3) as 1 | 2 | 3 | 4;
      logicSteps++;
      continue;
    }

    break;
  }

  let remBlanks = 0;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (work[r][c] === 0) remBlanks++;
    }
  }
  const solvedLogically = remBlanks === 0;
  if (!solvedLogically) highestTier = 4;

  const hsCount = techniquesUsed.hidden_single ?? 0;
  let estimatedDifficulty: SudokuDifficulty = 'easy';
  if (!solvedLogically || highestTier >= 3) {
    estimatedDifficulty = blanksCount >= 57 ? 'master' : 'expert';
  } else if (highestTier === 2) {
    estimatedDifficulty = blanksCount >= 49 ? 'hard' : 'medium';
  } else if (blanksCount >= 49) {
    estimatedDifficulty = 'hard';
  } else if (blanksCount >= 40 || hsCount >= 12) {
    estimatedDifficulty = 'medium';
  } else {
    estimatedDifficulty = 'easy';
  }

  return {
    solvedLogically,
    blanksCount,
    highestTier,
    techniquesUsed,
    logicSteps,
    estimatedDifficulty,
  };
}

function carveUniquePuzzle(
  solution: number[][],
  targetBlanks: number,
  rng: () => number,
  onlyTier1 = false
): number[][] {
  const puzzle = cloneValues(solution);
  const positions = shuffleWithRng(
    Array.from({ length: 81 }, (_, i) => [Math.floor(i / 9), i % 9] as [number, number]),
    rng
  );

  let removed = 0;
  for (const [r, c] of positions) {
    if (removed >= targetBlanks) break;
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;

    if (countSolutions(puzzle, 2) !== 1) {
      puzzle[r][c] = backup;
      continue;
    }

    if (onlyTier1 && removed >= 28) {
      const check = analyzePuzzleDifficulty(puzzle);
      if (!check.solvedLogically || check.highestTier > 1) {
        puzzle[r][c] = backup;
        continue;
      }
    }

    removed++;
  }

  return puzzle;
}

/**
 * Generates a fresh Sudoku puzzle with strictly 1 valid unique solution,
 * evaluated by logical solving techniques matching the requested difficulty.
 */
export function generateSudokuPuzzle(
  difficulty: SudokuDifficulty,
  seed?: string
): {
  puzzle: number[][];
  solution: number[][];
  analysis: SudokuDifficultyAnalysis;
} {
  const rng = seed ? createSeededRng(seed) : Math.random;
  const cfg = SUDOKU_DIFFICULTIES[difficulty];
  const [minB, maxB] = cfg.targetBlanksRange;
  const maxAttempts = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 6 : 10;

  let bestCandidate: {
    puzzle: number[][];
    solution: number[][];
    analysis: SudokuDifficultyAnalysis;
    fitScore: number;
  } | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const solution = generateFullSolutionGrid(rng);
    const targetBlanks = minB + Math.floor(rng() * (maxB - minB + 1));
    const puzzle = carveUniquePuzzle(
      solution,
      targetBlanks,
      rng,
      difficulty === 'easy'
    );
    const analysis = analyzePuzzleDifficulty(puzzle);

    let fitScore = 0;
    if (analysis.estimatedDifficulty === difficulty) fitScore += 100;
    if (difficulty === 'easy' && analysis.highestTier === 1 && analysis.solvedLogically) {
      fitScore += 50;
    }
    if (difficulty === 'medium' && analysis.highestTier >= 1 && analysis.highestTier <= 2 && analysis.blanksCount >= 40) {
      fitScore += 45 + (analysis.highestTier === 2 ? 20 : 0);
    }
    if (difficulty === 'hard' && analysis.highestTier >= 2 && analysis.blanksCount >= 48) {
      fitScore += 50 + (analysis.highestTier === 2 ? 15 : 10);
    }
    if (difficulty === 'expert' && analysis.highestTier >= 3 && analysis.blanksCount >= 54) {
      fitScore += 60;
    }
    if (difficulty === 'master' && analysis.highestTier >= 3 && analysis.blanksCount >= 56) {
      fitScore += 65 + (analysis.highestTier === 4 ? 15 : 0);
    }
    fitScore += Math.min(30, analysis.blanksCount - minB + 10);

    if (!bestCandidate || fitScore > bestCandidate.fitScore) {
      bestCandidate = { puzzle, solution, analysis, fitScore };
    }

    if (fitScore >= 145) break;
  }

  return {
    puzzle: bestCandidate!.puzzle,
    solution: bestCandidate!.solution,
    analysis: bestCandidate!.analysis,
  };
}

// =========================================================================
// Validation, Notes & Smart Hint Engine
// =========================================================================

export function validateSudokuGrid(
  values: number[][],
  opts?: { strictSolution?: number[][] }
): {
  conflictKeys: Set<string>;
  filledCount: number;
  hasRuleConflict: boolean;
  matchesSolution: boolean;
} {
  const conflictKeys = new Set<string>();
  let filledCount = 0;

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (values[r][c] >= 1 && values[r][c] <= 9) filledCount++;
    }
  }

  for (const unit of ALL_UNITS) {
    const seen = new Map<number, [number, number][]>();
    for (const [r, c] of unit.cells) {
      const v = values[r][c];
      if (v >= 1 && v <= 9) {
        const list = seen.get(v) ?? [];
        list.push([r, c]);
        seen.set(v, list);
      }
    }
    for (const locs of seen.values()) {
      if (locs.length > 1) {
        for (const [r, c] of locs) {
          conflictKeys.add(`${r}:${c}`);
        }
      }
    }
  }

  if (opts?.strictSolution) {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const v = values[r][c];
        if (v !== 0 && v !== opts.strictSolution[r][c]) {
          conflictKeys.add(`${r}:${c}`);
        }
      }
    }
  }

  const matchesSolution = opts?.strictSolution
    ? values.every((row, r) => row.every((v, c) => v === opts.strictSolution![r][c]))
    : filledCount === 81 && conflictKeys.size === 0;

  return {
    conflictKeys,
    filledCount,
    hasRuleConflict: conflictKeys.size > 0,
    matchesSolution,
  };
}

export function toggleNoteDigit(
  notes: number[][][],
  row: number,
  col: number,
  digit: number
): number[][][] {
  const next = cloneNotes(notes);
  const cellNotes = next[row][col];
  const idx = cellNotes.indexOf(digit);
  if (idx >= 0) {
    cellNotes.splice(idx, 1);
  } else {
    cellNotes.push(digit);
    cellNotes.sort((a, b) => a - b);
  }
  return next;
}

export function removeDigitFromRelatedNotes(
  notes: number[][][],
  row: number,
  col: number,
  digit: number
): number[][][] {
  const next = cloneNotes(notes);
  next[row][col] = [];
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;

  for (let i = 0; i < 9; i++) {
    next[row][i] = next[row][i].filter((d) => d !== digit);
    next[i][col] = next[i][col].filter((d) => d !== digit);
  }
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      const nr = br + dr;
      const nc = bc + dc;
      next[nr][nc] = next[nr][nc].filter((d) => d !== digit);
    }
  }
  return next;
}

export function computeAutoCandidateNotes(values: number[][]): number[][][] {
  const cands = buildCandidateMasks(values);
  const out = createEmptyNotesGrid();
  if (!cands) return out;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (values[r][c] === 0) {
        out[r][c] = maskToDigits(cands[r][c]);
      }
    }
  }
  return out;
}

/**
 * Deterministic Hint Engine — explains logical deduction without auto-filling.
 */
export function findSmartSudokuHint(values: number[][]): SudokuHintResult {
  const validation = validateSudokuGrid(values);
  if (validation.hasRuleConflict) {
    return {
      found: false,
      techniqueLabel: 'Phát hiện xung đột luật Sudoku',
      explanation:
        'Trên bảng đang có chữ số trùng nhau trong cùng hàng, cột hoặc vùng 3×3. Hãy sửa các ô xung đột trước khi nhận gợi ý.',
    };
  }

  const work = cloneValues(values);
  const cands = buildCandidateMasks(work);
  if (!cands) {
    return {
      found: false,
      techniqueLabel: 'Bảng không hợp lệ',
      explanation: 'Không thể khởi tạo tập ứng viên do có xung đột luật.',
    };
  }

  // Verify board is still solvable from current player state
  if (countSolutions(work, 1) === 0) {
    return {
      found: false,
      techniqueLabel: 'Bảng hiện tại không còn nghiệm',
      explanation:
        'Một số nước đi trước đó tuy chưa trùng hàng/cột/vùng nhưng đã dẫn tới ngõ cụt. Hãy dùng Hoàn tác (Undo) để quay lại bước hợp lệ.',
    };
  }

  let precursorReason: string | null = null;
  let precursorCells: { row: number; col: number }[] = [];
  let precursorTech: SudokuHintResult['technique'] | undefined;

  for (let step = 0; step < 12; step++) {
    const ns = findNakedSingleStep(work, cands);
    if (ns) {
      const present = new Set<number>();
      for (let i = 0; i < 9; i++) {
        if (work[ns.row][i] !== 0) present.add(work[ns.row][i]);
        if (work[i][ns.col] !== 0) present.add(work[i][ns.col]);
      }
      const br = Math.floor(ns.row / 3) * 3;
      const bc = Math.floor(ns.col / 3) * 3;
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          if (work[br + dr][bc + dc] !== 0) present.add(work[br + dr][bc + dc]);
        }
      }
      const blockers = Array.from(present).sort((a, b) => a - b).join(', ');
      const baseText = `Ô (Hàng ${ns.row + 1}, Cột ${ns.col + 1}) chỉ có thể điền số ${ns.digit} vì các số ${blockers} đã xuất hiện trong cùng hàng, cột hoặc vùng 3×3.`;
      return {
        found: true,
        row: ns.row,
        col: ns.col,
        value: ns.digit,
        technique: precursorTech ?? 'naked_single',
        techniqueLabel: precursorTech
          ? `${precursorTech.replace('_', ' ').toUpperCase()} → Naked Single`
          : 'Naked Single (Ứng viên duy nhất)',
        explanation: precursorReason ? `${precursorReason} Sau đó, ${baseText}` : baseText,
        relatedCells: precursorCells,
      };
    }

    const hs = findHiddenSingleStep(work, cands);
    if (hs) {
      const baseText = `Trong ${hs.unit.label}, số ${hs.digit} chỉ còn duy nhất một ô có thể đặt là (Hàng ${hs.row + 1}, Cột ${hs.col + 1}).`;
      return {
        found: true,
        row: hs.row,
        col: hs.col,
        value: hs.digit,
        technique: precursorTech ?? 'hidden_single',
        techniqueLabel: precursorTech
          ? `${precursorTech.replace('_', ' ').toUpperCase()} → Hidden Single`
          : 'Hidden Single (Vị trí duy nhất)',
        explanation: precursorReason ? `${precursorReason} Sau đó, ${baseText}` : baseText,
        relatedCells:
          precursorCells.length > 0
            ? precursorCells
            : hs.unit.cells.map(([row, col]) => ({ row, col })),
      };
    }

    const np = applyNakedPairStep(work, cands);
    if (np) {
      if (!precursorReason) {
        precursorReason = np.description;
        precursorCells = np.cells;
        precursorTech = 'naked_pair';
      }
      continue;
    }

    const pp = applyPointingPairStep(work, cands);
    if (pp) {
      if (!precursorReason) {
        precursorReason = pp.description;
        precursorCells = pp.cells;
        precursorTech = 'pointing_pair';
      }
      continue;
    }

    const bl = applyBoxLineReductionStep(work, cands);
    if (bl) {
      if (!precursorReason) {
        precursorReason = bl.description;
        precursorCells = bl.cells;
        precursorTech = 'box_line';
      }
      continue;
    }

    const hp = applyHiddenPairStep(work, cands);
    if (hp) {
      if (!precursorReason) {
        precursorReason = hp.description;
        precursorCells = hp.cells;
        precursorTech = 'hidden_pair';
      }
      continue;
    }

    const xw = applyXWingStep(work, cands);
    if (xw) {
      if (!precursorReason) {
        precursorReason = xw.description;
        precursorCells = xw.cells;
        precursorTech = 'x_wing';
      }
      continue;
    }

    const sf = applySwordfishStep(work, cands);
    if (sf) {
      if (!precursorReason) {
        precursorReason = sf.description;
        precursorCells = sf.cells;
        precursorTech = 'swordfish';
      }
      continue;
    }

    break;
  }

  return {
    found: false,
    techniqueLabel: 'Cần phân tích chuỗi nâng cao',
    explanation:
      'Với trạng thái hiện tại, bộ suy luận chuẩn chưa tìm ra một ô khẳng định trực tiếp chỉ trong vài bước. Bạn có thể bật Ghi chú (Notes) để khoanh vùng ứng viên ở các vùng 3×3 ít ô trống nhất.',
  };
}

export function calculateSudokuScore(params: {
  difficulty: SudokuDifficulty;
  elapsedSec: number;
  mistakes: number;
  hintsUsed: number;
  undoCount: number;
  isDaily: boolean;
  completed: boolean;
}): number {
  const cfg = SUDOKU_DIFFICULTIES[params.difficulty];
  const baseCompletion = params.completed ? Math.round(1000 * cfg.scoreMultiplier) : 0;
  const parTime = cfg.speedLimitSec;
  const speedBonus = params.completed
    ? Math.max(0, Math.round((parTime - params.elapsedSec) * 2.2 * cfg.scoreMultiplier))
    : 0;
  const dailyBonus = params.completed && params.isDaily ? 350 : 0;
  const perfectBonus =
    params.completed && params.mistakes === 0 && params.hintsUsed === 0
      ? Math.round(300 * cfg.scoreMultiplier)
      : 0;

  const penalties =
    params.mistakes * 110 +
    params.hintsUsed * 180 +
    Math.max(0, params.undoCount - 3) * 25;

  return Math.max(0, baseCompletion + speedBonus + dailyBonus + perfectBonus - penalties);
}

export function formatSudokuTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
