import type {
  XiangqiBoard,
  XiangqiColor,
  XiangqiCoord,
  XiangqiEndReason,
  XiangqiMove,
  XiangqiMoveRecord,
  XiangqiPiece,
  XiangqiPieceType,
  XiangqiRulePreset,
  XiangqiWinner,
} from './XiangqiTypes';

export const XIANGQI_ROWS = 10;
export const XIANGQI_COLS = 9;

export const XIANGQI_HANZI: Record<
  XiangqiColor,
  Record<XiangqiPieceType, string>
> = {
  red: {
    king: '帥',
    advisor: '仕',
    elephant: '相',
    rook: '俥',
    knight: '傌',
    cannon: '炮',
    pawn: '兵',
  },
  black: {
    king: '將',
    advisor: '士',
    elephant: '象',
    rook: '車',
    knight: '馬',
    cannon: '砲',
    pawn: '卒',
  },
};

export const XIANGQI_PIECE_NAMES_VN: Record<XiangqiPieceType, string> = {
  king: 'Tướng',
  advisor: 'Sĩ',
  elephant: 'Tượng',
  rook: 'Xe',
  knight: 'Mã',
  cannon: 'Pháo',
  pawn: 'Tốt',
};

export function oppositeXiangqiColor(color: XiangqiColor): XiangqiColor {
  return color === 'red' ? 'black' : 'red';
}

export function isWithinBoard(row: number, col: number): boolean {
  return (
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    row >= 0 &&
    row < XIANGQI_ROWS &&
    col >= 0 &&
    col < XIANGQI_COLS
  );
}

export function isInsidePalace(
  row: number,
  col: number,
  color: XiangqiColor
): boolean {
  if (col < 3 || col > 5) return false;
  return color === 'red' ? row >= 7 && row <= 9 : row >= 0 && row <= 2;
}

export function isOnHomeSide(
  row: number,
  color: XiangqiColor
): boolean {
  return color === 'red' ? row >= 5 : row <= 4;
}

export function cloneXiangqiBoard(board: XiangqiBoard): XiangqiBoard {
  return board.map((r) => r.map((cell) => (cell ? { ...cell } : null)));
}

export function createInitialXiangqiBoard(): XiangqiBoard {
  const board: XiangqiBoard = Array.from({ length: XIANGQI_ROWS }, () =>
    Array.from({ length: XIANGQI_COLS }, () => null)
  );

  let idSeq = 1;
  const put = (
    row: number,
    col: number,
    color: XiangqiColor,
    type: XiangqiPieceType
  ) => {
    board[row][col] = {
      id: `${color[0]}_${type}_${idSeq++}`,
      color,
      type,
    };
  };

  const backRank: XiangqiPieceType[] = [
    'rook',
    'knight',
    'elephant',
    'advisor',
    'king',
    'advisor',
    'elephant',
    'knight',
    'rook',
  ];

  // Black (rows 0..4)
  backRank.forEach((t, c) => put(0, c, 'black', t));
  put(2, 1, 'black', 'cannon');
  put(2, 7, 'black', 'cannon');
  [0, 2, 4, 6, 8].forEach((c) => put(3, c, 'black', 'pawn'));

  // Red (rows 5..9)
  [0, 2, 4, 6, 8].forEach((c) => put(6, c, 'red', 'pawn'));
  put(7, 1, 'red', 'cannon');
  put(7, 7, 'red', 'cannon');
  backRank.forEach((t, c) => put(9, c, 'red', t));

  return board;
}

export function findKingCoord(
  board: XiangqiBoard,
  color: XiangqiColor
): XiangqiCoord | null {
  const rowStart = color === 'red' ? 7 : 0;
  const rowEnd = color === 'red' ? 9 : 2;
  for (let r = rowStart; r <= rowEnd; r++) {
    for (let c = 3; c <= 5; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'king') {
        return { row: r, col: c };
      }
    }
  }
  // Fallback full scan if custom FEN placed king outside palace
  for (let r = 0; r < XIANGQI_ROWS; r++) {
    for (let c = 0; c < XIANGQI_COLS; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'king') {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

export function areGeneralsFacing(board: XiangqiBoard): boolean {
  const redKing = findKingCoord(board, 'red');
  const blackKing = findKingCoord(board, 'black');
  if (!redKing || !blackKing) return false;
  if (redKing.col !== blackKing.col) return false;

  const minR = Math.min(redKing.row, blackKing.row);
  const maxR = Math.max(redKing.row, blackKing.row);
  for (let r = minR + 1; r < maxR; r++) {
    if (board[r][redKing.col] !== null) return false;
  }
  return true;
}

/**
 * Generates pseudo-legal destination coordinates (respecting geometry,
 * river, palace, elephant eye, knight leg, cannon screen, pawn rules,
 * but BEFORE self-check / flying-general filtering).
 */
export function generatePseudoMovesForPiece(
  board: XiangqiBoard,
  row: number,
  col: number
): XiangqiCoord[] {
  if (!isWithinBoard(row, col)) return [];
  const piece = board[row][col];
  if (!piece) return [];

  const moves: XiangqiCoord[] = [];
  const { color, type } = piece;

  const canLand = (r: number, c: number) => {
    if (!isWithinBoard(r, c)) return false;
    const target = board[r][c];
    return !target || target.color !== color;
  };

  switch (type) {
    case 'king': {
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (const [dr, dc] of dirs) {
        const nr = row + dr;
        const nc = col + dc;
        if (isInsidePalace(nr, nc, color) && canLand(nr, nc)) {
          moves.push({ row: nr, col: nc });
        }
      }
      break;
    }

    case 'advisor': {
      const dirs = [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ];
      for (const [dr, dc] of dirs) {
        const nr = row + dr;
        const nc = col + dc;
        if (isInsidePalace(nr, nc, color) && canLand(nr, nc)) {
          moves.push({ row: nr, col: nc });
        }
      }
      break;
    }

    case 'elephant': {
      const dirs = [
        [-2, -2],
        [-2, 2],
        [2, -2],
        [2, 2],
      ];
      for (const [dr, dc] of dirs) {
        const nr = row + dr;
        const nc = col + dc;
        const eyeR = row + dr / 2;
        const eyeC = col + dc / 2;
        if (
          isWithinBoard(nr, nc) &&
          isOnHomeSide(nr, color) &&
          board[eyeR][eyeC] === null &&
          canLand(nr, nc)
        ) {
          moves.push({ row: nr, col: nc });
        }
      }
      break;
    }

    case 'rook': {
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (const [dr, dc] of dirs) {
        let nr = row + dr;
        let nc = col + dc;
        while (isWithinBoard(nr, nc)) {
          const target = board[nr][nc];
          if (!target) {
            moves.push({ row: nr, col: nc });
          } else {
            if (target.color !== color) {
              moves.push({ row: nr, col: nc });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case 'knight': {
      const jumps: [number, number, number, number][] = [
        [-2, -1, -1, 0],
        [-2, 1, -1, 0],
        [2, -1, 1, 0],
        [2, 1, 1, 0],
        [-1, -2, 0, -1],
        [1, -2, 0, -1],
        [-1, 2, 0, 1],
        [1, 2, 0, 1],
      ];
      for (const [dr, dc, legDr, legDc] of jumps) {
        const legR = row + legDr;
        const legC = col + legDc;
        const nr = row + dr;
        const nc = col + dc;
        if (
          isWithinBoard(nr, nc) &&
          board[legR][legC] === null &&
          canLand(nr, nc)
        ) {
          moves.push({ row: nr, col: nc });
        }
      }
      break;
    }

    case 'cannon': {
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (const [dr, dc] of dirs) {
        let nr = row + dr;
        let nc = col + dc;
        let jumped = false;
        while (isWithinBoard(nr, nc)) {
          const target = board[nr][nc];
          if (!jumped) {
            if (!target) {
              moves.push({ row: nr, col: nc });
            } else {
              jumped = true;
            }
          } else if (target) {
            if (target.color !== color) {
              moves.push({ row: nr, col: nc });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case 'pawn': {
      const forwardDr = color === 'red' ? -1 : 1;
      const fr = row + forwardDr;
      if (canLand(fr, col)) {
        moves.push({ row: fr, col });
      }
      // Crossed river: can move horizontally
      if (!isOnHomeSide(row, color)) {
        if (canLand(row, col - 1)) moves.push({ row, col: col - 1 });
        if (canLand(row, col + 1)) moves.push({ row, col: col + 1 });
      }
      break;
    }
  }

  return moves;
}

export function applyMoveMutate(
  board: XiangqiBoard,
  from: XiangqiCoord,
  to: XiangqiCoord
): XiangqiPiece | null {
  const moving = board[from.row][from.col];
  const captured = board[to.row][to.col];
  board[to.row][to.col] = moving;
  board[from.row][from.col] = null;
  return captured;
}

export function undoMoveMutate(
  board: XiangqiBoard,
  from: XiangqiCoord,
  to: XiangqiCoord,
  captured: XiangqiPiece | null
): void {
  board[from.row][from.col] = board[to.row][to.col];
  board[to.row][to.col] = captured;
}

export function applyMoveClone(
  board: XiangqiBoard,
  from: XiangqiCoord,
  to: XiangqiCoord
): { board: XiangqiBoard; captured: XiangqiPiece | null } {
  const next = cloneXiangqiBoard(board);
  const captured = applyMoveMutate(next, from, to);
  return { board: next, captured };
}

export function getCheckingPieces(
  board: XiangqiBoard,
  kingColor: XiangqiColor
): XiangqiCoord[] {
  const king = findKingCoord(board, kingColor);
  if (!king) return [];

  const enemy = oppositeXiangqiColor(kingColor);
  const attackers: XiangqiCoord[] = [];

  for (let r = 0; r < XIANGQI_ROWS; r++) {
    for (let c = 0; c < XIANGQI_COLS; c++) {
      const p = board[r][c];
      if (!p || p.color !== enemy) continue;
      if (p.type === 'king') {
        // Flying general check
        if (c === king.col) {
          const minR = Math.min(r, king.row);
          const maxR = Math.max(r, king.row);
          let blocked = false;
          for (let mid = minR + 1; mid < maxR; mid++) {
            if (board[mid][c] !== null) {
              blocked = true;
              break;
            }
          }
          if (!blocked) attackers.push({ row: r, col: c });
        }
        continue;
      }
      const pseudo = generatePseudoMovesForPiece(board, r, c);
      if (pseudo.some((m) => m.row === king.row && m.col === king.col)) {
        attackers.push({ row: r, col: c });
      }
    }
  }
  return attackers;
}

export function isInCheck(board: XiangqiBoard, color: XiangqiColor): boolean {
  const king = findKingCoord(board, color);
  if (!king) return false;
  const enemy = oppositeXiangqiColor(color);

  // 1. Flying general
  const enemyKing = findKingCoord(board, enemy);
  if (enemyKing && enemyKing.col === king.col) {
    const minR = Math.min(king.row, enemyKing.row);
    const maxR = Math.max(king.row, enemyKing.row);
    let blocked = false;
    for (let r = minR + 1; r < maxR; r++) {
      if (board[r][king.col] !== null) {
        blocked = true;
        break;
      }
    }
    if (!blocked) return true;
  }

  // 2. Orthogonal ray scan for Rook & Cannon
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of dirs) {
    let r = king.row + dr;
    let c = king.col + dc;
    let screenCount = 0;
    while (isWithinBoard(r, c)) {
      const p = board[r][c];
      if (p) {
        if (screenCount === 0) {
          if (p.color === enemy && p.type === 'rook') return true;
          screenCount = 1;
        } else {
          if (p.color === enemy && p.type === 'cannon') return true;
          break;
        }
      }
      r += dr;
      c += dc;
    }
  }

  // 3. Knight checks (reverse L-check with enemy knight's leg!)
  const knightChecks: [number, number, number, number][] = [
    [-2, -1, -1, -1],
    [-2, 1, -1, 1],
    [2, -1, 1, -1],
    [2, 1, 1, 1],
    [-1, -2, -1, -1],
    [1, -2, 1, -1],
    [-1, 2, -1, 1],
    [1, 2, 1, 1],
  ];
  for (const [kr, kc, legR, legC] of knightChecks) {
    const nr = king.row + kr;
    const nc = king.col + kc;
    if (!isWithinBoard(nr, nc)) continue;
    const p = board[nr][nc];
    if (p && p.color === enemy && p.type === 'knight') {
      if (board[king.row + legR][king.col + legC] === null) {
        return true;
      }
    }
  }

  // 4. Pawn checks (forward from enemy side, or sideways if enemy pawn crossed river)
  const enemyPawnForward = enemy === 'red' ? -1 : 1;
  // Enemy pawn below/above king moving forward onto king
  const pawnFrontR = king.row - enemyPawnForward;
  if (isWithinBoard(pawnFrontR, king.col)) {
    const p = board[pawnFrontR][king.col];
    if (p && p.color === enemy && p.type === 'pawn') return true;
  }
  for (const dc of [-1, 1]) {
    const sc = king.col + dc;
    if (!isWithinBoard(king.row, sc)) continue;
    const p = board[king.row][sc];
    if (p && p.color === enemy && p.type === 'pawn' && !isOnHomeSide(king.row, enemy)) {
      return true;
    }
  }

  return false;
}

export function generateLegalMovesForPiece(
  board: XiangqiBoard,
  row: number,
  col: number
): XiangqiCoord[] {
  const piece = board[row]?.[col];
  if (!piece) return [];

  const pseudo = generatePseudoMovesForPiece(board, row, col);
  const legal: XiangqiCoord[] = [];
  const from = { row, col };

  for (const to of pseudo) {
    const captured = applyMoveMutate(board, from, to);
    const illegal = areGeneralsFacing(board) || isInCheck(board, piece.color);
    undoMoveMutate(board, from, to, captured);
    if (!illegal) {
      legal.push(to);
    }
  }

  return legal;
}

export function generateAllLegalMoves(
  board: XiangqiBoard,
  color: XiangqiColor
): XiangqiMove[] {
  const all: XiangqiMove[] = [];
  for (let r = 0; r < XIANGQI_ROWS; r++) {
    for (let c = 0; c < XIANGQI_COLS; c++) {
      const p = board[r][c];
      if (!p || p.color !== color) continue;
      const targets = generateLegalMovesForPiece(board, r, c);
      for (const to of targets) {
        all.push({ from: { row: r, col: c }, to });
      }
    }
  }
  return all;
}

export function isLegalXiangqiMove(
  board: XiangqiBoard,
  from: XiangqiCoord,
  to: XiangqiCoord,
  expectedColor: XiangqiColor
): boolean {
  if (!isWithinBoard(from.row, from.col) || !isWithinBoard(to.row, to.col)) {
    return false;
  }
  const piece = board[from.row][from.col];
  if (!piece || piece.color !== expectedColor) return false;
  const legal = generateLegalMovesForPiece(board, from.row, from.col);
  return legal.some((m) => m.row === to.row && m.col === to.col);
}

// =========================================================================
// Position Keys, Notation (UCCI & Vietnamese/Chinese), and FEN
// =========================================================================

const FEN_MAP: Record<XiangqiPieceType, string> = {
  king: 'k',
  advisor: 'a',
  elephant: 'b',
  rook: 'r',
  knight: 'n',
  cannon: 'c',
  pawn: 'p',
};

const REV_FEN_MAP: Record<string, XiangqiPieceType> = {
  k: 'king',
  a: 'advisor',
  b: 'elephant',
  e: 'elephant',
  r: 'rook',
  n: 'knight',
  h: 'knight',
  c: 'cannon',
  p: 'pawn',
};

export function boardToFen(board: XiangqiBoard, turn: XiangqiColor): string {
  const rows: string[] = [];
  for (let r = 0; r < XIANGQI_ROWS; r++) {
    let line = '';
    let empty = 0;
    for (let c = 0; c < XIANGQI_COLS; c++) {
      const p = board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          line += String(empty);
          empty = 0;
        }
        const ch = FEN_MAP[p.type];
        line += p.color === 'red' ? ch.toUpperCase() : ch;
      }
    }
    if (empty > 0) line += String(empty);
    rows.push(line);
  }
  return `${rows.join('/')} ${turn === 'red' ? 'w' : 'b'}`;
}

export function fenToBoard(
  fen: string
): { board: XiangqiBoard; turn: XiangqiColor } | null {
  const parts = String(fen || '').trim().split(/\s+/);
  if (parts.length < 1) return null;
  const rankStrs = parts[0].split('/');
  if (rankStrs.length !== 10) return null;

  const board: XiangqiBoard = Array.from({ length: XIANGQI_ROWS }, () =>
    Array.from({ length: XIANGQI_COLS }, () => null)
  );

  let idSeq = 1;
  for (let r = 0; r < 10; r++) {
    let col = 0;
    for (const ch of rankStrs[r]) {
      if (ch >= '1' && ch <= '9') {
        col += Number(ch);
      } else {
        const lower = ch.toLowerCase();
        const type = REV_FEN_MAP[lower];
        if (!type || col >= 9) return null;
        const color: XiangqiColor = ch === ch.toUpperCase() ? 'red' : 'black';
        board[r][col] = {
          id: `${color[0]}_${type}_f${idSeq++}`,
          color,
          type,
        };
        col++;
      }
    }
    if (col !== 9) return null;
  }

  const turn: XiangqiColor = parts[1] === 'b' ? 'black' : 'red';
  return { board, turn };
}

export function moveToUcci(move: XiangqiMove): string {
  const fileChar = (c: number) => String.fromCharCode(97 + c); // a..i
  const rankChar = (r: number) => String(9 - r); // bottom row 9 -> rank 0, top row 0 -> rank 9
  return `${fileChar(move.from.col)}${rankChar(move.from.row)}${fileChar(
    move.to.col
  )}${rankChar(move.to.row)}`;
}

export function ucciToMove(ucci: string): XiangqiMove | null {
  const clean = String(ucci || '').trim().toLowerCase();
  if (!/^[a-i][0-9][a-i][0-9]$/.test(clean)) return null;
  const fromCol = clean.charCodeAt(0) - 97;
  const fromRow = 9 - Number(clean[1]);
  const toCol = clean.charCodeAt(2) - 97;
  const toRow = 9 - Number(clean[3]);
  if (!isWithinBoard(fromRow, fromCol) || !isWithinBoard(toRow, toCol)) {
    return null;
  }
  return {
    from: { row: fromRow, col: fromCol },
    to: { row: toRow, col: toCol },
  };
}

/**
 * Traditional Vietnamese Xiangqi notation (e.g. "Pháo 2 bình 5", "Mã 8 tiến 7").
 */
export function formatMoveNotationVN(
  boardBefore: XiangqiBoard,
  move: XiangqiMove
): string {
  const piece = boardBefore[move.from.row]?.[move.from.col];
  if (!piece) return moveToUcci(move);

  const name = XIANGQI_PIECE_NAMES_VN[piece.type];
  const fileNumber = (color: XiangqiColor, col: number) =>
    color === 'red' ? 9 - col : col + 1;

  const fromFile = fileNumber(piece.color, move.from.col);
  const toFile = fileNumber(piece.color, move.to.col);

  // Check if same-type friendly piece shares this file
  let sameFilePrefix = '';
  const peersOnFile: number[] = [];
  for (let r = 0; r < 10; r++) {
    const other = boardBefore[r][move.from.col];
    if (other && other.color === piece.color && other.type === piece.type) {
      peersOnFile.push(r);
    }
  }
  if (peersOnFile.length >= 2) {
    const isFront =
      piece.color === 'red'
        ? move.from.row === Math.min(...peersOnFile)
        : move.from.row === Math.max(...peersOnFile);
    sameFilePrefix = isFront ? 'Tiền ' : 'Hậu ';
  }

  const startLabel = sameFilePrefix ? `${sameFilePrefix}${name}` : `${name} ${fromFile}`;

  if (move.from.row === move.to.row) {
    return `${startLabel} bình ${toFile}`;
  }

  const forwardDir = piece.color === 'red' ? -1 : 1;
  const deltaRow = move.to.row - move.from.row;
  const isAdvance = deltaRow * forwardDir > 0;
  const action = isAdvance ? 'tiến' : 'thoái';

  const linearPieces: XiangqiPieceType[] = ['king', 'rook', 'cannon', 'pawn'];
  const destNum = linearPieces.includes(piece.type)
    ? Math.abs(deltaRow)
    : toFile;

  return `${startLabel} ${action} ${destNum}`;
}

export function getPositionKey(board: XiangqiBoard, turn: XiangqiColor): string {
  return boardToFen(board, turn);
}

// =========================================================================
// Repetition, Perpetual Check, Perpetual Chase & End-State Evaluation
// =========================================================================

function isTargetUnprotected(
  board: XiangqiBoard,
  row: number,
  col: number,
  defenderColor: XiangqiColor
): boolean {
  const piece = board[row][col];
  if (!piece || piece.color !== defenderColor || piece.type === 'king') {
    return false;
  }
  const attackerColor = oppositeXiangqiColor(defenderColor);
  // Temporarily pretend piece is enemy to see if any defender guards it
  const backup = piece;
  board[row][col] = { ...piece, color: attackerColor };
  let defended = false;
  for (let r = 0; r < 10 && !defended; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p || p.color !== defenderColor) continue;
      if (generatePseudoMovesForPiece(board, r, c).some((m) => m.row === row && m.col === col)) {
        defended = true;
        break;
      }
    }
  }
  board[row][col] = backup;
  return !defended;
}

function getChasedHighValueTargets(
  board: XiangqiBoard,
  attackerColor: XiangqiColor
): string[] {
  const defender = oppositeXiangqiColor(attackerColor);
  const targets = new Set<string>();
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p || p.color !== attackerColor) continue;
      const moves = generateLegalMovesForPiece(board, r, c);
      for (const m of moves) {
        const victim = board[m.row][m.col];
        if (
          victim &&
          victim.color === defender &&
          victim.type !== 'pawn' &&
          victim.type !== 'king' &&
          isTargetUnprotected(board, m.row, m.col, defender)
        ) {
          targets.add(victim.id);
        }
      }
    }
  }
  return Array.from(targets);
}

/**
 * Evaluates whether the game has ended after a move was just played.
 * Checks Checkmate, Stalemate, 60-move draw, 3-fold repetition,
 * perpetual check, and perpetual chase according to the active rule preset.
 */
export function evaluateGameStatus(params: {
  board: XiangqiBoard;
  nextTurn: XiangqiColor;
  positionKeys: string[];
  moveRecords: XiangqiMoveRecord[];
  noCapturePlies: number;
  rulePreset: XiangqiRulePreset;
}): {
  finished: boolean;
  winner: XiangqiWinner;
  endReason: XiangqiEndReason;
  inCheck: boolean;
  checkingCoords: XiangqiCoord[];
} {
  const { board, nextTurn, positionKeys, moveRecords, noCapturePlies, rulePreset } =
    params;
  const checkingCoords = getCheckingPieces(board, nextTurn);
  const inCheck = checkingCoords.length > 0;
  const legalMoves = generateAllLegalMoves(board, nextTurn);

  if (legalMoves.length === 0) {
    if (inCheck) {
      return {
        finished: true,
        winner: oppositeXiangqiColor(nextTurn),
        endReason: 'checkmate',
        inCheck: true,
        checkingCoords,
      };
    }
    // Stalemate ("Khốn bí"): International Xiangqi treats it as loss; casual allows draw
    return {
      finished: true,
      winner: rulePreset === 'casual' ? 'draw' : oppositeXiangqiColor(nextTurn),
      endReason: 'stalemate',
      inCheck: false,
      checkingCoords: [],
    };
  }

  // 120 plies (60 full moves) without capture -> draw
  if (noCapturePlies >= 120) {
    return {
      finished: true,
      winner: 'draw',
      endReason: 'sixty_move_draw',
      inCheck,
      checkingCoords,
    };
  }

  // Repetition analysis (only when current position appeared >= 3 times)
  const latestKey = positionKeys[positionKeys.length - 1];
  if (latestKey) {
    let repeatCount = 0;
    const repeatIndices: number[] = [];
    for (let i = 0; i < positionKeys.length; i++) {
      if (positionKeys[i] === latestKey) {
        repeatCount++;
        repeatIndices.push(i);
      }
    }

    if (repeatCount >= 3 && moveRecords.length >= 6) {
      const lastMover = oppositeXiangqiColor(nextTurn);
      const startMoveIdx = Math.max(0, moveRecords.length - 6);
      const recentMoves = moveRecords.slice(startMoveIdx);
      const moverMoves = recentMoves.filter((m) => m.color === lastMover);
      const oppMoves = recentMoves.filter((m) => m.color === nextTurn);

      const moverAllChecks =
        moverMoves.length >= 2 && moverMoves.every((m) => m.inCheckAfter);
      const oppAllChecks =
        oppMoves.length >= 2 && oppMoves.every((m) => m.inCheckAfter);

      if (moverAllChecks && !oppAllChecks) {
        // Perpetual check is forbidden in Xiangqi -> perpetual checker forfeits
        return {
          finished: true,
          winner: rulePreset === 'casual' ? 'draw' : nextTurn,
          endReason: 'perpetual_check',
          inCheck,
          checkingCoords,
        };
      }

      // Check perpetual chase (last mover repeatedly chasing same unprotected high-value target)
      const chased = getChasedHighValueTargets(cloneXiangqiBoard(board), lastMover);
      if (chased.length > 0 && moverMoves.every((m) => !m.captured)) {
        const oppChased = getChasedHighValueTargets(cloneXiangqiBoard(board), nextTurn);
        if (oppChased.length === 0 && !oppAllChecks) {
          return {
            finished: true,
            winner: rulePreset === 'casual' ? 'draw' : nextTurn,
            endReason: 'perpetual_chase',
            inCheck,
            checkingCoords,
          };
        }
      }

      // Mutual peaceful repetition -> threefold draw
      return {
        finished: true,
        winner: 'draw',
        endReason: 'threefold_repetition',
        inCheck,
        checkingCoords,
      };
    }
  }

  return {
    finished: false,
    winner: null,
    endReason: null,
    inCheck,
    checkingCoords,
  };
}
