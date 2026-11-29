import React, { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, Home } from 'lucide-react';
import { PikachuSpriteDef } from './GameAssets';
import { BoardMatrix, GridPoint, MovementMechanic, TileMovementDelta } from './GameEngine';
import { PikachuTile } from './PikachuTile';

export interface FloatingScoreItem {
  id: number;
  r: number;
  c: number;
  points: number;
  combo: number;
}

export interface BoardMovementCue {
  key: number;
  mechanic: MovementMechanic;
  rotated: boolean;
  moveDeltas?: Record<string, TileMovementDelta>;
  durationMs?: number;
}

interface PikachuBoardProps {
  board: BoardMatrix;
  mask?: boolean[][];
  spriteMap: Record<string, PikachuSpriteDef>;
  selected: GridPoint | null;
  hintPair: { a: GridPoint; b: GridPoint } | null;
  hintPath?: GridPoint[] | null;
  activePath: GridPoint[] | null;
  matchedFlashKeys: Set<string>;
  mismatchKeys: Set<string>;
  floatingScores?: FloatingScoreItem[];
  shuffleAnimKey?: number;
  movementCue?: BoardMovementCue | null;
  basicMode: boolean;
  paused: boolean;
  onTileSelect: (pt: GridPoint) => void;
  onResume: () => void;
  onRestart: () => void;
  onExitToHub: () => void;
}

function pointKey(r: number, c: number): string {
  return `${r}:${c}`;
}

function toSvgCoord(pt: GridPoint, rows: number, cols: number): { x: number; y: number } {
  const x = pt.c < 0 ? -0.3 : pt.c >= cols ? cols + 0.3 : pt.c + 0.5;
  const y = pt.r < 0 ? -0.3 : pt.r >= rows ? rows + 0.3 : pt.r + 0.5;
  return { x, y };
}

function getMovementTileClass(mechanic: MovementMechanic | undefined): string {
  switch (mechanic) {
    case 'fall':
      return 'pikachu-move-fall';
    case 'rise':
      return 'pikachu-move-rise';
    case 'shiftLeft':
      return 'pikachu-move-left';
    case 'shiftRight':
      return 'pikachu-move-right';
    case 'centerCollapseH':
    case 'centerCollapseV':
    case 'centerCollapse4':
      return 'pikachu-move-collapse';
    case 'outward':
      return 'pikachu-move-outward';
    default:
      return '';
  }
}

export const PikachuBoard: React.FC<PikachuBoardProps> = ({
  board,
  mask,
  spriteMap,
  selected,
  hintPair,
  hintPath,
  activePath,
  matchedFlashKeys,
  mismatchKeys,
  floatingScores = [],
  shuffleAnimKey = 0,
  movementCue,
  basicMode,
  paused,
  onTileSelect,
  onResume,
  onRestart,
  onExitToHub,
}) => {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;

  const [shufflePulse, setShufflePulse] = useState(false);
  const [activeMoveCue, setActiveMoveCue] = useState<BoardMovementCue | null>(null);

  useEffect(() => {
    if (!shuffleAnimKey || basicMode) {
      setShufflePulse(false);
      return;
    }
    setShufflePulse(true);
    const id = window.setTimeout(() => setShufflePulse(false), 210);
    return () => window.clearTimeout(id);
  }, [shuffleAnimKey, basicMode]);

  useEffect(() => {
    if (!movementCue || movementCue.mechanic === 'static' || basicMode) {
      setActiveMoveCue(null);
      return;
    }
    setActiveMoveCue(movementCue);
    const timeoutMs = movementCue.durationMs ?? (movementCue.rotated ? 260 : 250);
    const id = window.setTimeout(() => setActiveMoveCue(null), timeoutMs);
    return () => window.clearTimeout(id);
  }, [movementCue, basicMode]);

  // Calibrate board width cleanly across 4..16 columns
  const maxBoardWidthPx =
    cols >= 16
      ? 860
      : cols >= 14
      ? 770
      : cols >= 12
      ? 680
      : cols >= 10
      ? 560
      : cols >= 8
      ? 460
      : 360;

  const polylinePoints =
    activePath && activePath.length >= 2
      ? activePath
          .map((pt) => {
            const { x, y } = toSvgCoord(pt, rows, cols);
            return `${x},${y}`;
          })
          .join(' ')
      : null;

  const activeStart =
    activePath && activePath.length >= 2 ? toSvgCoord(activePath[0], rows, cols) : null;
  const activeEnd =
    activePath && activePath.length >= 2
      ? toSvgCoord(activePath[activePath.length - 1], rows, cols)
      : null;

  const hintPolylinePoints =
    !activePath && hintPath && hintPath.length >= 2 && !basicMode
      ? hintPath
          .map((pt) => {
            const { x, y } = toSvgCoord(pt, rows, cols);
            return `${x},${y}`;
          })
          .join(' ')
      : null;

  const tileMoveClass = activeMoveCue ? getMovementTileClass(activeMoveCue.mechanic) : '';
  const rotateBoardClass =
    activeMoveCue && activeMoveCue.rotated ? 'pikachu-board-rotate' : '';

  return (
    <div className="w-full flex justify-center">
      <div
        className="relative w-full rounded-2xl bg-[#071B29]/70 border border-cyan-300/15 shadow-[inset_0_2px_12px_rgba(0,0,0,0.42),0_12px_28px_rgba(2,10,18,0.45)] p-1.5 sm:p-2 select-none"
        style={{ maxWidth: `${maxBoardWidthPx + 16}px` }}
      >
        <div
          className={`relative w-full grid gap-[2.5px] ${shufflePulse ? 'pikachu-board-shuffle' : ''} ${rotateBoardClass}`}
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          }}
        >
          {board.map((rowArr, r) =>
            rowArr.map((spriteId, c) => {
              const key = pointKey(r, c);
              const isVoidCell = mask ? !mask[r]?.[c] : false;
              const isSelected = Boolean(selected && selected.r === r && selected.c === c);
              const isHinted = Boolean(
                hintPair &&
                  ((hintPair.a.r === r && hintPair.a.c === c) ||
                    (hintPair.b.r === r && hintPair.b.c === c))
              );
              const isMatchedFlash = matchedFlashKeys.has(key);
              const isMismatchShake = mismatchKeys.has(key);

              const moveDelta = activeMoveCue?.moveDeltas?.[key];
              const fallbackTileMoveClass =
                spriteId && activeMoveCue && !activeMoveCue.moveDeltas ? tileMoveClass : '';

              return (
                <PikachuTile
                  key={key}
                  sprite={spriteId ? spriteMap[spriteId] : undefined}
                  isVoidCell={isVoidCell}
                  isSelected={isSelected}
                  isHinted={isHinted}
                  isMatchedFlash={isMatchedFlash}
                  isMismatchShake={isMismatchShake}
                  moveAnimClass={fallbackTileMoveClass}
                  moveDelta={spriteId ? moveDelta : undefined}
                  moveSeqParity={activeMoveCue ? activeMoveCue.key % 2 : 0}
                  basicMode={basicMode}
                  disabled={paused || !spriteId}
                  onSelect={() => onTileSelect({ r, c })}
                />
              );
            })
          )}

          {/* Subtle dashed Hint path preview when Hint is active */}
          {hintPolylinePoints && (
            <svg
              viewBox={`0 0 ${cols} ${rows}`}
              className="pointer-events-none absolute inset-0 w-full h-full overflow-visible z-15"
              aria-hidden="true"
            >
              <polyline
                points={hintPolylinePoints}
                fill="none"
                stroke="#38BDF8"
                strokeOpacity="0.6"
                strokeWidth="2.5"
                strokeDasharray="6 5"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}

          {/* SVG Path Overlay: aligns 1:1 with grid cells & extends smoothly into outer ring */}
          {polylinePoints && (
            <svg
              viewBox={`0 0 ${cols} ${rows}`}
              className="pointer-events-none absolute inset-0 w-full h-full overflow-visible z-20"
              aria-hidden="true"
            >
              {!basicMode && (
                <polyline
                  points={polylinePoints}
                  pathLength={100}
                  fill="none"
                  stroke="#FACC15"
                  strokeOpacity="0.5"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  className="pikachu-path-draw"
                />
              )}
              <polyline
                points={polylinePoints}
                pathLength={100}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                className={basicMode ? '' : 'pikachu-path-draw'}
              />
              {!basicMode && activeStart && activeEnd && (
                <>
                  <circle
                    cx={activeStart.x}
                    cy={activeStart.y}
                    r="0.14"
                    fill="#FEF08A"
                    stroke="#38BDF8"
                    strokeWidth="0.06"
                  />
                  <circle
                    cx={activeEnd.x}
                    cy={activeEnd.y}
                    r="0.14"
                    fill="#FEF08A"
                    stroke="#38BDF8"
                    strokeWidth="0.06"
                  />
                </>
              )}
            </svg>
          )}

          {/* Lightweight Floating Score Popups on valid matches */}
          {!basicMode &&
            cols > 0 &&
            rows > 0 &&
            floatingScores.map((item) => (
              <div
                key={item.id}
                aria-hidden="true"
                className="pointer-events-none absolute z-30 pikachu-float-score"
                style={{
                  left: `${((item.c + 0.5) / cols) * 100}%`,
                  top: `${((item.r + 0.5) / rows) * 100}%`,
                }}
              >
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0A2536]/95 border border-amber-300/60 shadow-[0_4px_12px_rgba(0,0,0,0.45)] font-mono text-xs sm:text-sm font-extrabold text-amber-300 whitespace-nowrap">
                  <span>+{item.points}</span>
                  {item.combo >= 2 && (
                    <span className="text-[10px] font-extrabold text-sky-300">
                      ×{item.combo}
                    </span>
                  )}
                </div>
              </div>
            ))}
        </div>

        {/* Pause Screen Overlay (hides tiles cleanly while paused) */}
        {paused && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Trò chơi đang tạm dừng"
            className="absolute inset-0 z-30 rounded-2xl bg-[#071521]/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center border border-cyan-400/20"
          >
            <div className="w-12 h-12 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300 mb-3">
              <Pause className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-extrabold font-display text-white">
              Đang tạm dừng
            </h3>
            <p className="mt-1.5 text-sm text-slate-300 max-w-sm">
              Bộ đếm thời gian đã được dừng lại. Nhấn Tiếp tục để quay lại ván chơi hiện tại.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onResume}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Tiếp tục</span>
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Chơi lại</span>
              </button>
              <button
                type="button"
                onClick={onExitToHub}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-xl border border-white/15 bg-slate-900/80 hover:bg-slate-800 text-slate-200 transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Về Menu Thư giãn</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
