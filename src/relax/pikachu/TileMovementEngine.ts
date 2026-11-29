export interface GridPoint {
  r: number; // 0..rows-1 inside board, -1 or rows on outer border
  c: number; // 0..cols-1 inside board, -1 or cols on outer border
}

export type BoardMatrix = (string | null)[][];

export type MovementMechanic =
  | 'static'
  | 'fall'
  | 'rise'
  | 'shiftLeft'
  | 'shiftRight'
  | 'centerCollapseH'
  | 'centerCollapseV'
  | 'centerCollapse4'
  | 'outwardH'
  | 'outwardV'
  | 'outward'
  | 'rowAlternate'
  | 'colAlternate'
  | 'rowColDynamic'
  | 'rotate90'
  | 'multi'
  | 'cycle';

export interface TileMovementDelta {
  dr: number; // destination r - source r (positive means moved down)
  dc: number; // destination c - source c (positive means moved right)
  dist: number; // |dr| + |dc|
}

export interface MovementStepResult {
  board: BoardMatrix;
  mask?: boolean[][];
  appliedMovement: MovementMechanic;
  nextMovement?: MovementMechanic;
  rotated: boolean;
  /** Map keyed by `${destR}:${destC}` for every tile that changed grid position */
  moveDeltas: Record<string, TileMovementDelta>;
  maxMoveDist: number;
}

interface TrackedCell {
  id: string;
  origR: number;
  origC: number;
}

type TrackedMatrix = (TrackedCell | null)[][];

function toTrackedMatrix(board: BoardMatrix): TrackedMatrix {
  return board.map((row, r) =>
    row.map((id, c) => (id !== null ? { id, origR: r, origC: c } : null))
  );
}

function toBoardMatrix(tracked: TrackedMatrix): BoardMatrix {
  return tracked.map((row) => row.map((cell) => (cell ? cell.id : null)));
}

function compactTrackedSegment(
  items: (TrackedCell | null)[],
  towardEnd: boolean
): (TrackedCell | null)[] {
  const nonNull = items.filter((v): v is TrackedCell => v !== null);
  const padCount = items.length - nonNull.length;
  const nulls: (TrackedCell | null)[] = Array.from({ length: padCount }, () => null);
  return towardEnd ? [...nulls, ...nonNull] : [...nonNull, ...nulls];
}

function applyTrackedHorizontal(
  tracked: TrackedMatrix,
  mask: boolean[][] | undefined,
  mode: 'left' | 'right' | 'centerIn' | 'outward' | 'rowAlternate'
): TrackedMatrix {
  const rows = tracked.length;
  const cols = tracked[0]?.length ?? 0;
  const next: TrackedMatrix = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => null)
  );
  const mid = Math.floor(cols / 2);

  for (let r = 0; r < rows; r++) {
    const processRange = (startC: number, endC: number, towardRight: boolean) => {
      let c = startC;
      while (c < endC) {
        if (mask && !mask[r][c]) {
          c++;
          continue;
        }
        const runStart = c;
        const segment: (TrackedCell | null)[] = [];
        while (c < endC && (!mask || mask[r][c])) {
          segment.push(tracked[r][c]);
          c++;
        }
        const compacted = compactTrackedSegment(segment, towardRight);
        for (let i = 0; i < compacted.length; i++) {
          next[r][runStart + i] = compacted[i];
        }
      }
    };

    if (mode === 'left') {
      processRange(0, cols, false);
    } else if (mode === 'right') {
      processRange(0, cols, true);
    } else if (mode === 'rowAlternate') {
      processRange(0, cols, r % 2 === 1);
    } else if (mode === 'centerIn') {
      processRange(0, mid, true);
      processRange(mid, cols, false);
    } else {
      // outward
      processRange(0, mid, false);
      processRange(mid, cols, true);
    }
  }

  return next;
}

function applyTrackedVertical(
  tracked: TrackedMatrix,
  mask: boolean[][] | undefined,
  mode: 'up' | 'down' | 'centerIn' | 'outward' | 'colAlternate'
): TrackedMatrix {
  const rows = tracked.length;
  const cols = tracked[0]?.length ?? 0;
  const next: TrackedMatrix = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => null)
  );
  const mid = Math.floor(rows / 2);

  for (let c = 0; c < cols; c++) {
    const processRange = (startR: number, endR: number, towardBottom: boolean) => {
      let r = startR;
      while (r < endR) {
        if (mask && !mask[r][c]) {
          r++;
          continue;
        }
        const runStart = r;
        const segment: (TrackedCell | null)[] = [];
        while (r < endR && (!mask || mask[r][c])) {
          segment.push(tracked[r][c]);
          r++;
        }
        const compacted = compactTrackedSegment(segment, towardBottom);
        for (let i = 0; i < compacted.length; i++) {
          next[runStart + i][c] = compacted[i];
        }
      }
    };

    if (mode === 'up') {
      processRange(0, rows, false);
    } else if (mode === 'down') {
      processRange(0, rows, true);
    } else if (mode === 'colAlternate') {
      processRange(0, rows, c % 2 === 0);
    } else if (mode === 'centerIn') {
      processRange(0, mid, true);
      processRange(mid, rows, false);
    } else {
      // outward
      processRange(0, mid, false);
      processRange(mid, rows, true);
    }
  }

  return next;
}

function rotateTrackedAndMask90(
  tracked: TrackedMatrix,
  mask?: boolean[][]
): { tracked: TrackedMatrix; mask: boolean[][] | undefined } {
  const rows = tracked.length;
  const cols = tracked[0]?.length ?? 0;
  if (rows === 0 || cols === 0) return { tracked, mask };

  const nextTracked: TrackedMatrix = Array.from({ length: cols }, () =>
    Array.from({ length: rows }, () => null)
  );
  const nextMask: boolean[][] | undefined = mask
    ? Array.from({ length: cols }, () => Array.from({ length: rows }, () => false))
    : undefined;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nr = c;
      const nc = rows - 1 - r;
      nextTracked[nr][nc] = tracked[r][c];
      if (nextMask && mask) {
        nextMask[nr][nc] = mask[r][c];
      }
    }
  }
  return { tracked: nextTracked, mask: nextMask };
}

function executeSingleTrackedStep(params: {
  tracked: TrackedMatrix;
  mask?: boolean[][];
  step: MovementMechanic;
  matchedPairsTotal: number;
  rotateEveryPairs: number;
}): {
  tracked: TrackedMatrix;
  mask?: boolean[][];
  applied: MovementMechanic;
  rotated: boolean;
} {
  const { tracked, mask, step, matchedPairsTotal, rotateEveryPairs } = params;

  switch (step) {
    case 'static':
      return { tracked, mask, applied: 'static', rotated: false };
    case 'fall':
      return {
        tracked: applyTrackedVertical(tracked, mask, 'down'),
        mask,
        applied: 'fall',
        rotated: false,
      };
    case 'rise':
      return {
        tracked: applyTrackedVertical(tracked, mask, 'up'),
        mask,
        applied: 'rise',
        rotated: false,
      };
    case 'shiftLeft':
      return {
        tracked: applyTrackedHorizontal(tracked, mask, 'left'),
        mask,
        applied: 'shiftLeft',
        rotated: false,
      };
    case 'shiftRight':
      return {
        tracked: applyTrackedHorizontal(tracked, mask, 'right'),
        mask,
        applied: 'shiftRight',
        rotated: false,
      };
    case 'centerCollapseH':
      return {
        tracked: applyTrackedHorizontal(tracked, mask, 'centerIn'),
        mask,
        applied: 'centerCollapseH',
        rotated: false,
      };
    case 'centerCollapseV':
      return {
        tracked: applyTrackedVertical(tracked, mask, 'centerIn'),
        mask,
        applied: 'centerCollapseV',
        rotated: false,
      };
    case 'centerCollapse4': {
      const s1 = applyTrackedHorizontal(tracked, mask, 'centerIn');
      const s2 = applyTrackedVertical(s1, mask, 'centerIn');
      return { tracked: s2, mask, applied: 'centerCollapse4', rotated: false };
    }
    case 'outwardH':
      return {
        tracked: applyTrackedHorizontal(tracked, mask, 'outward'),
        mask,
        applied: 'outwardH',
        rotated: false,
      };
    case 'outwardV':
      return {
        tracked: applyTrackedVertical(tracked, mask, 'outward'),
        mask,
        applied: 'outwardV',
        rotated: false,
      };
    case 'outward': {
      const s1 = applyTrackedHorizontal(tracked, mask, 'outward');
      const s2 = applyTrackedVertical(s1, mask, 'outward');
      return { tracked: s2, mask, applied: 'outward', rotated: false };
    }
    case 'rowAlternate':
      return {
        tracked: applyTrackedHorizontal(tracked, mask, 'rowAlternate'),
        mask,
        applied: 'rowAlternate',
        rotated: false,
      };
    case 'colAlternate':
      return {
        tracked: applyTrackedVertical(tracked, mask, 'colAlternate'),
        mask,
        applied: 'colAlternate',
        rotated: false,
      };
    case 'rowColDynamic': {
      const s1 = applyTrackedHorizontal(tracked, mask, 'rowAlternate');
      const s2 = applyTrackedVertical(s1, mask, 'colAlternate');
      return { tracked: s2, mask, applied: 'rowColDynamic', rotated: false };
    }
    case 'rotate90': {
      if (matchedPairsTotal > 0 && matchedPairsTotal % Math.max(2, rotateEveryPairs) === 0) {
        const rot = rotateTrackedAndMask90(tracked, mask);
        return {
          tracked: rot.tracked,
          mask: rot.mask,
          applied: 'rotate90',
          rotated: true,
        };
      }
      return { tracked, mask, applied: 'static', rotated: false };
    }
    default:
      return { tracked, mask, applied: 'static', rotated: false };
  }
}

function buildMoveDeltas(tracked: TrackedMatrix, rotated: boolean): {
  moveDeltas: Record<string, TileMovementDelta>;
  maxMoveDist: number;
} {
  const moveDeltas: Record<string, TileMovementDelta> = {};
  let maxMoveDist = 0;

  if (rotated) {
    // Board-level 90deg rotation already animates the grid transform cleanly
    return { moveDeltas, maxMoveDist: 0 };
  }

  for (let r = 0; r < tracked.length; r++) {
    const row = tracked[r];
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      if (!cell) continue;
      const dr = r - cell.origR;
      const dc = c - cell.origC;
      if (dr !== 0 || dc !== 0) {
        const dist = Math.abs(dr) + Math.abs(dc);
        moveDeltas[`${r}:${c}`] = { dr, dc, dist };
        if (dist > maxMoveDist) maxMoveDist = dist;
      }
    }
  }

  return { moveDeltas, maxMoveDist };
}

/**
 * Predicts which cyclic movement step will execute on the upcoming match
 * when `movement === 'cycle'`.
 */
export function getNextCycleStep(
  movement: MovementMechanic,
  movementSequence: MovementMechanic[] | undefined,
  matchedPairsSoFar: number
): MovementMechanic | undefined {
  if (movement !== 'cycle') return undefined;
  const seq =
    movementSequence && movementSequence.length > 0
      ? movementSequence
      : (['fall', 'shiftLeft'] as MovementMechanic[]);
  return seq[matchedPairsSoFar % seq.length];
}

/**
 * Unified tile movement engine supporting single-direction, inward/outward,
 * alternating row/column, multi-step sequential, and deterministic per-match cyclic movements,
 * returning exact per-tile origin->destination displacement vectors for smooth UI animation.
 */
export function applyTileMovement(params: {
  board: BoardMatrix;
  mask?: boolean[][];
  movement: MovementMechanic;
  movementSequence?: MovementMechanic[];
  matchedPairsTotal?: number;
  rotateEveryPairs?: number;
}): MovementStepResult {
  const {
    board,
    mask,
    movement,
    movementSequence,
    matchedPairsTotal = 1,
    rotateEveryPairs = 5,
  } = params;

  if (movement === 'static') {
    return {
      board: board.map((r) => [...r]),
      mask,
      appliedMovement: 'static',
      rotated: false,
      moveDeltas: {},
      maxMoveDist: 0,
    };
  }

  let curTracked = toTrackedMatrix(board);
  let curMask = mask;

  if (movement === 'cycle') {
    const seq: MovementMechanic[] =
      movementSequence && movementSequence.length > 0
        ? movementSequence
        : ['fall', 'shiftLeft'];
    const stepIdx = Math.max(0, matchedPairsTotal - 1) % seq.length;
    const activeStep = seq[stepIdx];
    const nextStep = seq[matchedPairsTotal % seq.length];

    const res = executeSingleTrackedStep({
      tracked: curTracked,
      mask: curMask,
      step: activeStep,
      matchedPairsTotal,
      rotateEveryPairs,
    });

    const { moveDeltas, maxMoveDist } = buildMoveDeltas(res.tracked, res.rotated);
    return {
      board: toBoardMatrix(res.tracked),
      mask: res.mask,
      appliedMovement: res.applied,
      nextMovement: nextStep,
      rotated: res.rotated,
      moveDeltas,
      maxMoveDist,
    };
  }

  if (movement === 'multi') {
    const seq: MovementMechanic[] =
      movementSequence && movementSequence.length > 0
        ? movementSequence
        : ['fall', 'shiftLeft'];
    let lastApplied: MovementMechanic = 'fall';
    let rotated = false;

    for (const step of seq) {
      if (step === 'multi' || step === 'cycle') continue;
      const res = executeSingleTrackedStep({
        tracked: curTracked,
        mask: curMask,
        step,
        matchedPairsTotal,
        rotateEveryPairs,
      });
      curTracked = res.tracked;
      curMask = res.mask;
      if (res.applied !== 'static') {
        lastApplied = res.applied;
      }
      if (res.rotated) rotated = true;
    }

    const { moveDeltas, maxMoveDist } = buildMoveDeltas(curTracked, rotated);
    return {
      board: toBoardMatrix(curTracked),
      mask: curMask,
      appliedMovement: lastApplied,
      rotated,
      moveDeltas,
      maxMoveDist,
    };
  }

  const singleRes = executeSingleTrackedStep({
    tracked: curTracked,
    mask: curMask,
    step: movement,
    matchedPairsTotal,
    rotateEveryPairs,
  });

  const { moveDeltas, maxMoveDist } = buildMoveDeltas(singleRes.tracked, singleRes.rotated);
  return {
    board: toBoardMatrix(singleRes.tracked),
    mask: singleRes.mask,
    appliedMovement: singleRes.applied,
    rotated: singleRes.rotated,
    moveDeltas,
    maxMoveDist,
  };
}
