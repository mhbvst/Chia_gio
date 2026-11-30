import {
  normalizeBoardThemeId,
  GOMOKU_THEMES,
} from './BoardThemeManager';
import type {
  GomokuBoardSize,
  GomokuBoardTheme,
  GomokuCell,
  GomokuCoord,
  GomokuMark,
  GomokuWinRule,
} from './GomokuTypes';

export const VALID_BOARD_SIZES: readonly GomokuBoardSize[] = [10, 13, 15, 19];
export const VALID_BOARD_THEMES: readonly GomokuBoardTheme[] = GOMOKU_THEMES.map(
  (t) => t.id
);

export function sanitizeBoardSize(val: unknown): GomokuBoardSize {
  return val === 10 || val === 13 || val === 15 || val === 19 ? val : 15;
}

export function sanitizeBoardTheme(val: unknown): GomokuBoardTheme {
  return normalizeBoardThemeId(val);
}

export function sanitizeWinRule(val: unknown): GomokuWinRule {
  return val === 'exact5' ? 'exact5' : 'standard';
}

export function createEmptyBoard(size: GomokuBoardSize): GomokuCell[][] {
  return Array.from({ length: size }, () => Array<GomokuCell>(size).fill(null));
}

export function cloneBoard(board: GomokuCell[][]): GomokuCell[][] {
  return board.map((row) => [...row]);
}

export function isValidCoord(
  board: GomokuCell[][],
  row: number,
  col: number
): boolean {
  return (
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    row >= 0 &&
    col >= 0 &&
    row < board.length &&
    col < (board[0]?.length ?? 0)
  );
}

export function oppositeMark(mark: GomokuMark): GomokuMark {
  return mark === 'X' ? 'O' : 'X';
}

const DIRECTIONS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export function checkWinnerAt(
  board: GomokuCell[][],
  row: number,
  col: number,
  winRule: GomokuWinRule = 'standard'
): { winner: GomokuMark; winningLine: GomokuCoord[] } | null {
  if (!isValidCoord(board, row, col)) return null;
  const mark = board[row][col];
  if (!mark) return null;

  const size = board.length;
  for (const [dr, dc] of DIRECTIONS) {
    const line: GomokuCoord[] = [{ row, col }];

    let r = row - dr;
    let c = col - dc;
    while (r >= 0 && c >= 0 && r < size && c < size && board[r][c] === mark) {
      line.unshift({ row: r, col: c });
      r -= dr;
      c -= dc;
    }

    r = row + dr;
    c = col + dc;
    while (r >= 0 && c >= 0 && r < size && c < size && board[r][c] === mark) {
      line.push({ row: r, col: c });
      r += dr;
      c += dc;
    }

    if (winRule === 'exact5') {
      if (line.length === 5) {
        return { winner: mark, winningLine: line };
      }
    } else if (line.length >= 5) {
      return { winner: mark, winningLine: line };
    }
  }

  return null;
}

export function isBoardFull(board: GomokuCell[][]): boolean {
  for (let r = 0; r < board.length; r++) {
    const row = board[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c] === null) return false;
    }
  }
  return true;
}

export function getStarPoints(size: GomokuBoardSize): GomokuCoord[] {
  if (size === 10) {
    return [
      { row: 2, col: 2 },
      { row: 2, col: 7 },
      { row: 7, col: 2 },
      { row: 7, col: 7 },
    ];
  }
  if (size === 13) {
    return [
      { row: 3, col: 3 },
      { row: 3, col: 9 },
      { row: 6, col: 6 },
      { row: 9, col: 3 },
      { row: 9, col: 9 },
    ];
  }
  if (size === 19) {
    return [
      { row: 3, col: 3 },
      { row: 3, col: 9 },
      { row: 3, col: 15 },
      { row: 9, col: 3 },
      { row: 9, col: 9 },
      { row: 9, col: 15 },
      { row: 15, col: 3 },
      { row: 15, col: 9 },
      { row: 15, col: 15 },
    ];
  }
  return [
    { row: 3, col: 3 },
    { row: 3, col: 11 },
    { row: 7, col: 7 },
    { row: 11, col: 3 },
    { row: 11, col: 11 },
  ];
}
