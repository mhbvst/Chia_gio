import React, { useMemo, useState } from 'react';
import { getStarPoints } from './GomokuEngine';
import type {
  GomokuBoardSize,
  GomokuBoardTheme,
  GomokuCell,
  GomokuCoord,
  GomokuMark,
  GomokuMove,
} from './GomokuTypes';

interface GomokuBoardProps {
  board: GomokuCell[][];
  boardSize: GomokuBoardSize;
  boardTheme: GomokuBoardTheme;
  currentTurn: GomokuMark;
  interactive: boolean;
  lastMove: GomokuMove | null;
  winningLine: GomokuCoord[] | null;
  onCellClick: (row: number, col: number) => void;
}

const THEME_STYLES: Record<
  GomokuBoardTheme,
  {
    frameBg: string;
    frameBorder: string;
    cellBg: string;
    cellHover: string;
    gridBorder: string;
    starDot: string;
    coordText: string;
  }
> = {
  navy: {
    frameBg: 'bg-[#08172B]',
    frameBorder: 'border-[#1E3A5F]',
    cellBg: 'bg-[#0C213D]',
    cellHover: 'hover:bg-[#14325B]',
    gridBorder: 'border-[#1B3A63]',
    starDot: 'bg-amber-400/55',
    coordText: 'text-sky-300/60',
  },
  wood: {
    frameBg: 'bg-[#2B1D12]',
    frameBorder: 'border-[#6E4B2A]',
    cellBg: 'bg-[#DEB887]',
    cellHover: 'hover:bg-[#E7C699]',
    gridBorder: 'border-[#8B5E34]/45',
    starDot: 'bg-[#4A2E14]/65',
    coordText: 'text-amber-200/75',
  },
  emerald: {
    frameBg: 'bg-[#071E18]',
    frameBorder: 'border-[#134E4A]',
    cellBg: 'bg-[#0B2C24]',
    cellHover: 'hover:bg-[#124236]',
    gridBorder: 'border-[#1B584A]',
    starDot: 'bg-emerald-300/55',
    coordText: 'text-emerald-300/60',
  },
  slate: {
    frameBg: 'bg-[#0F172A]',
    frameBorder: 'border-[#334155]',
    cellBg: 'bg-[#172136]',
    cellHover: 'hover:bg-[#22314F]',
    gridBorder: 'border-[#2D3C5A]',
    starDot: 'bg-slate-400/55',
    coordText: 'text-slate-400/75',
  },
};

export const GomokuBoard: React.FC<GomokuBoardProps> = ({
  board,
  boardSize,
  boardTheme,
  currentTurn,
  interactive,
  lastMove,
  winningLine,
  onCellClick,
}) => {
  const [hovered, setHovered] = useState<GomokuCoord | null>(null);
  const styles = THEME_STYLES[boardTheme] || THEME_STYLES.navy;

  const starSet = useMemo(() => {
    const s = new Set<string>();
    for (const pt of getStarPoints(boardSize)) {
      s.add(`${pt.row}:${pt.col}`);
    }
    return s;
  }, [boardSize]);

  const winSet = useMemo(() => {
    const s = new Set<string>();
    if (winningLine) {
      for (const pt of winningLine) {
        s.add(`${pt.row}:${pt.col}`);
      }
    }
    return s;
  }, [winningLine]);

  const isWood = boardTheme === 'wood';
  const colLabels = useMemo(
    () =>
      Array.from({ length: boardSize }, (_, i) =>
        String.fromCharCode(65 + (i >= 8 ? i + 1 : i))
      ),
    [boardSize]
  );

  // Adaptive min width on small mobile screens for 19x19 so touch cells remain >= 26-34px & scrollable
  const minGridPx = boardSize === 19 ? 532 : boardSize === 15 ? 435 : 390;

  return (
    <div
      className={`rounded-2xl border ${styles.frameBg} ${styles.frameBorder} p-2 sm:p-3.5 shadow-xl select-none`}
    >
      <div className="overflow-x-auto pb-1">
        <div
          className="mx-auto w-full"
          style={{ minWidth: `${minGridPx}px`, maxWidth: boardSize === 19 ? '660px' : '580px' }}
        >
          {/* Top Column Coordinates */}
          <div
            className={`grid gap-0 mb-1 pl-5 sm:pl-6 text-[10px] font-mono font-bold ${styles.coordText}`}
            style={{ gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))` }}
            aria-hidden="true"
          >
            {colLabels.map((lbl) => (
              <div key={lbl} className="text-center leading-none">
                {lbl}
              </div>
            ))}
          </div>

          <div className="flex items-stretch">
            {/* Left Row Coordinates */}
            <div
              className={`w-5 sm:w-6 shrink-0 grid gap-0 pr-1 text-[10px] font-mono font-bold ${styles.coordText}`}
              style={{ gridTemplateRows: `repeat(${boardSize}, minmax(0, 1fr))` }}
              aria-hidden="true"
            >
              {Array.from({ length: boardSize }, (_, r) => (
                <div key={r} className="flex items-center justify-end leading-none">
                  {r + 1}
                </div>
              ))}
            </div>

            {/* Grid Surface */}
            <div
              role="grid"
              aria-label={`Bàn cờ Caro ${boardSize}×${boardSize}`}
              className={`flex-1 grid border ${styles.gridBorder} rounded-lg overflow-hidden`}
              style={{
                gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))`,
              }}
              onMouseLeave={() => setHovered(null)}
            >
              {board.map((rowArr, r) =>
                rowArr.map((cell, c) => {
                  const key = `${r}:${c}`;
                  const isLast =
                    lastMove !== null && lastMove.row === r && lastMove.col === c;
                  const isWinCell = winSet.has(key);
                  const isStar = starSet.has(key);
                  const isHovered =
                    interactive &&
                    cell === null &&
                    hovered?.row === r &&
                    hovered?.col === c;
                  const canPlace = interactive && cell === null;

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!canPlace && cell === null && !interactive}
                      onMouseEnter={() => {
                        if (canPlace) setHovered({ row: r, col: c });
                      }}
                      onClick={() => {
                        if (canPlace) onCellClick(r, c);
                      }}
                      aria-label={`Hàng ${r + 1} cột ${colLabels[c]}${
                        cell ? `, quân ${cell}` : ', trống'
                      }`}
                      className={`relative aspect-square flex items-center justify-center border-r border-b ${
                        styles.gridBorder
                      } ${
                        isWinCell
                          ? isWood
                            ? 'bg-amber-300/75 ring-2 ring-inset ring-amber-600'
                            : 'bg-amber-400/25 ring-2 ring-inset ring-amber-400'
                          : isLast
                          ? isWood
                            ? 'bg-amber-200/80'
                            : 'bg-sky-500/20'
                          : styles.cellBg
                      } ${
                        canPlace
                          ? `${styles.cellHover} cursor-pointer`
                          : 'cursor-default'
                      } transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
                    >
                      {/* Star Point */}
                      {isStar && !cell && !isHovered && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${styles.starDot} pointer-events-none`}
                          aria-hidden="true"
                        />
                      )}

                      {/* Hover Ghost Preview */}
                      {isHovered && (
                        <span
                          className="w-[68%] h-[68%] opacity-35 pointer-events-none flex items-center justify-center"
                          aria-hidden="true"
                        >
                          {currentTurn === 'X' ? (
                            <MarkXSvg isWood={isWood} />
                          ) : (
                            <MarkOSvg isWood={isWood} />
                          )}
                        </span>
                      )}

                      {/* Placed Stone */}
                      {cell && (
                        <span
                          className={`w-[74%] h-[74%] flex items-center justify-center transition-transform duration-150 ${
                            isLast || isWinCell ? 'scale-105' : 'scale-100'
                          }`}
                        >
                          {cell === 'X' ? (
                            <MarkXSvg isWood={isWood} highlighted={isWinCell} />
                          ) : (
                            <MarkOSvg isWood={isWood} highlighted={isWinCell} />
                          )}
                        </span>
                      )}

                      {/* Last-move indicator dot */}
                      {isLast && !isWinCell && (
                        <span
                          className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400 pointer-events-none"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const MarkXSvg: React.FC<{ isWood?: boolean; highlighted?: boolean }> = ({
  isWood,
  highlighted,
}) => (
  <svg viewBox="0 0 36 36" className="w-full h-full drop-shadow-xs" aria-hidden="true">
    <path
      d="M8 8 L28 28 M28 8 L8 28"
      stroke={highlighted ? '#FDE047' : isWood ? '#B91C1C' : '#FBBF24'}
      strokeWidth="4.6"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);

const MarkOSvg: React.FC<{ isWood?: boolean; highlighted?: boolean }> = ({
  isWood,
  highlighted,
}) => (
  <svg viewBox="0 0 36 36" className="w-full h-full drop-shadow-xs" aria-hidden="true">
    <circle
      cx="18"
      cy="18"
      r="10.5"
      stroke={highlighted ? '#7DD3FC' : isWood ? '#0369A1' : '#38BDF8'}
      strokeWidth="4.4"
      fill="none"
    />
  </svg>
);
