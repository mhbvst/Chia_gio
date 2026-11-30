import React, { useMemo, useState } from 'react';
import { Home, Maximize2, Pause, Play, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  getBoardThemeConfig,
  getBoardThemeCssVariables,
} from './BoardThemeManager';
import { getStarPoints } from './GomokuEngine';
import type {
  GomokuBoardSize,
  GomokuBoardTheme,
  GomokuCell,
  GomokuCoord,
  GomokuMark,
  GomokuMove,
  GomokuPieceStyle,
} from './GomokuTypes';
import { PieceRenderer } from './PieceRenderer';

export interface BoardRendererProps {
  board: GomokuCell[][];
  boardSize: GomokuBoardSize;
  boardTheme: GomokuBoardTheme;
  pieceStyle?: GomokuPieceStyle;
  currentTurn: GomokuMark;
  interactive: boolean;
  lastMove: GomokuMove | null;
  winningLine: GomokuCoord[] | null;
  showLastMoveHighlight?: boolean;
  glowEffectsEnabled?: boolean;
  animationsEnabled?: boolean;
  paused?: boolean;
  pauseTitle?: string;
  pauseDescription?: string;
  onResume?: () => void;
  onRestart?: () => void;
  onExitToHub?: () => void;
  onCellClick: (row: number, col: number) => void;
}

export const BoardRenderer: React.FC<BoardRendererProps> = ({
  board,
  boardSize,
  boardTheme,
  pieceStyle = 'theme',
  currentTurn,
  interactive,
  lastMove,
  winningLine,
  showLastMoveHighlight = true,
  glowEffectsEnabled = true,
  animationsEnabled = true,
  paused = false,
  pauseTitle,
  pauseDescription,
  onResume,
  onRestart,
  onExitToHub,
  onCellClick,
}) => {
  const [hovered, setHovered] = useState<GomokuCoord | null>(null);
  const [zoomScale, setZoomScale] = useState<number>(1);

  const theme = useMemo(() => getBoardThemeConfig(boardTheme), [boardTheme]);
  const cssVars = useMemo(() => getBoardThemeCssVariables(theme), [theme]);

  const starPoints = useMemo(() => getStarPoints(boardSize), [boardSize]);

  const winSet = useMemo(() => {
    const s = new Set<string>();
    if (winningLine) {
      for (const pt of winningLine) {
        s.add(`${pt.row}:${pt.col}`);
      }
    }
    return s;
  }, [winningLine]);

  const colLabels = useMemo(
    () =>
      Array.from({ length: boardSize }, (_, i) =>
        String.fromCharCode(65 + (i >= 8 ? i + 1 : i))
      ),
    [boardSize]
  );

  // Base readable board size in pixels; scales proportionally while preserving strict 1:1 aspect ratio
  const baseBoardMaxPx =
    boardSize === 19
      ? 620
      : boardSize === 15
      ? 560
      : boardSize === 13
      ? 520
      : 470;

  const baseMinGridPx =
    boardSize === 19
      ? 456
      : boardSize === 15
      ? 360
      : boardSize === 13
      ? 320
      : 280;

  const zoomedMinPx = Math.round(baseMinGridPx * zoomScale);
  const zoomedMaxPx = Math.round(baseBoardMaxPx * zoomScale);

  const patternClass =
    theme.boardPattern === 'wood'
      ? 'gomoku-surface-wood'
      : theme.boardPattern === 'marble'
      ? 'gomoku-surface-marble'
      : theme.boardPattern === 'forest'
      ? 'gomoku-surface-forest'
      : '';

  const lineStrokeWidth = boardSize >= 19 ? 0.042 : boardSize >= 15 ? 0.038 : 0.035;
  const outerStrokeWidth = boardSize >= 19 ? 0.068 : 0.062;
  const starRadius = boardSize >= 19 ? 0.13 : 0.12;

  const winStart =
    winningLine && winningLine.length >= 2 ? winningLine[0] : null;
  const winEnd =
    winningLine && winningLine.length >= 2
      ? winningLine[winningLine.length - 1]
      : null;

  return (
    <div
      style={{
        ...(cssVars as React.CSSProperties),
        backgroundColor: theme.frameBg,
        borderColor: theme.frameBorder,
      }}
      className="relative rounded-2xl border p-2.5 sm:p-3.5 shadow-2xl select-none transition-colors duration-200"
    >
      {/* Compact Board Top Strip: Size & Mobile-Friendly Zoom Controls */}
      <div className="flex items-center justify-between gap-2 mb-2 px-1">
        <div
          className="text-[11px] font-bold flex items-center gap-2"
          style={{ color: theme.coordColor }}
        >
          <span className="font-mono">
            {boardSize}×{boardSize}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{theme.subtitle}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() =>
              setZoomScale((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))
            }
            disabled={zoomScale <= 0.76}
            title="Thu nhỏ bàn cờ"
            aria-label="Thu nhỏ bàn cờ"
            className="w-7 h-7 rounded-lg flex items-center justify-center border border-white/15 bg-black/20 hover:bg-black/35 text-white disabled:opacity-40 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setZoomScale(1)}
            title="Khớp màn hình (100%)"
            aria-label="Khớp kích thước mặc định"
            className="h-7 px-2 rounded-lg flex items-center gap-1 border border-white/15 bg-black/20 hover:bg-black/35 text-[11px] font-mono font-bold text-white cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
            <span>{Math.round(zoomScale * 100)}%</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setZoomScale((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))))
            }
            disabled={zoomScale >= 1.74}
            title="Phóng to bàn cờ"
            aria-label="Phóng to bàn cờ"
            className="w-7 h-7 rounded-lg flex items-center justify-center border border-white/15 bg-black/20 hover:bg-black/35 text-white disabled:opacity-40 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Container for Larger / Zoomed Boards */}
      <div className="overflow-auto dual-scroll pb-1 max-h-[76vh]">
        <div
          className="mx-auto w-full"
          style={{
            minWidth: `${zoomedMinPx}px`,
            maxWidth: `${zoomedMaxPx}px`,
          }}
        >
          {/* Top Column Coordinates */}
          <div
            className="grid gap-0 mb-1 pl-5 sm:pl-6 text-[10px] font-mono font-bold"
            style={{
              gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))`,
              color: theme.coordColor,
            }}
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
              className="w-5 sm:w-6 shrink-0 grid gap-0 pr-1 text-[10px] font-mono font-bold"
              style={{
                gridTemplateRows: `repeat(${boardSize}, minmax(0, 1fr))`,
                color: theme.coordColor,
              }}
              aria-hidden="true"
            >
              {Array.from({ length: boardSize }, (_, r) => (
                <div key={r} className="flex items-center justify-end leading-none">
                  {r + 1}
                </div>
              ))}
            </div>

            {/* Aspect-Locked Square Intersection Board */}
            <div
              role="grid"
              aria-label={`Bàn cờ Caro ${boardSize}×${boardSize}`}
              className={`relative flex-1 aspect-square rounded-lg overflow-hidden shadow-inner ${patternClass}`}
              style={{
                backgroundColor: theme.boardBg,
                backgroundImage: theme.boardGradient,
              }}
              onMouseLeave={() => setHovered(null)}
            >
              {/* Layer 1: Geometrically Exact SVG Grid Lines, Star Points & Winning Line */}
              <svg
                viewBox={`0 0 ${boardSize} ${boardSize}`}
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                {Array.from({ length: boardSize }, (_, i) => (
                  <React.Fragment key={i}>
                    <line
                      x1={0.5}
                      y1={i + 0.5}
                      x2={boardSize - 0.5}
                      y2={i + 0.5}
                      stroke={theme.lineColor}
                      strokeWidth={lineStrokeWidth}
                    />
                    <line
                      x1={i + 0.5}
                      y1={0.5}
                      x2={i + 0.5}
                      y2={boardSize - 0.5}
                      stroke={theme.lineColor}
                      strokeWidth={lineStrokeWidth}
                    />
                  </React.Fragment>
                ))}

                {/* Crisp Perimeter Grid Frame */}
                <rect
                  x={0.5}
                  y={0.5}
                  width={boardSize - 1}
                  height={boardSize - 1}
                  fill="none"
                  stroke={theme.outerLineColor}
                  strokeWidth={outerStrokeWidth}
                />

                {/* Traditional Star Points (Hoshi) */}
                {starPoints.map((pt) => (
                  <circle
                    key={`star-${pt.row}-${pt.col}`}
                    cx={pt.col + 0.5}
                    cy={pt.row + 0.5}
                    r={starRadius}
                    fill={theme.starColor}
                  />
                ))}

                {/* Winning 5-in-a-row Connecting Line */}
                {winStart && winEnd && (
                  <line
                    x1={winStart.col + 0.5}
                    y1={winStart.row + 0.5}
                    x2={winEnd.col + 0.5}
                    y2={winEnd.row + 0.5}
                    stroke={theme.winLineColor}
                    strokeWidth={0.18}
                    strokeLinecap="round"
                    strokeOpacity={0.78}
                  />
                )}
              </svg>

              {/* Layer 2: Interactive Intersection Cell Targets */}
              <div
                className="relative z-10 grid w-full h-full"
                style={{
                  gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${boardSize}, minmax(0, 1fr))`,
                }}
              >
                {board.map((rowArr, r) =>
                  rowArr.map((cell, c) => {
                    const key = `${r}:${c}`;
                    const isLast =
                      showLastMoveHighlight &&
                      lastMove !== null &&
                      lastMove.row === r &&
                      lastMove.col === c;
                    const isWinCell = winSet.has(key);
                    const isInteractive = interactive && !paused;
                    const isHovered =
                      isInteractive &&
                      cell === null &&
                      hovered?.row === r &&
                      hovered?.col === c;
                    const canPlace = isInteractive && cell === null;

                    let cellOverlayStyle: React.CSSProperties | undefined;
                    if (isWinCell) {
                      cellOverlayStyle = {
                        backgroundColor: theme.winCellBg,
                        boxShadow: `inset 0 0 0 1.5px ${theme.winLineColor}`,
                      };
                    } else if (isLast) {
                      cellOverlayStyle = {
                        backgroundColor: theme.lastMoveBg,
                      };
                    } else if (isHovered) {
                      cellOverlayStyle = {
                        backgroundColor: theme.hoverCellBg,
                      };
                    }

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
                        style={cellOverlayStyle}
                        className={`relative flex items-center justify-center rounded-sm transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          canPlace ? 'cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        {/* Hover Ghost Piece Preview */}
                        {isHovered && (
                          <span
                            className="w-[74%] h-[74%] opacity-40 pointer-events-none flex items-center justify-center"
                            aria-hidden="true"
                          >
                            <PieceRenderer
                              mark={currentTurn}
                              theme={theme}
                              pieceStyle={pieceStyle}
                              glowEnabled={false}
                              animated={false}
                              isGhost={true}
                            />
                          </span>
                        )}

                        {/* Placed Piece */}
                        {cell && (
                          <span className="w-[78%] h-[78%] flex items-center justify-center pointer-events-none">
                            <PieceRenderer
                              mark={cell}
                              theme={theme}
                              pieceStyle={pieceStyle}
                              isWin={isWinCell}
                              isLast={isLast}
                              glowEnabled={glowEffectsEnabled}
                              animated={animationsEnabled}
                            />
                          </span>
                        )}

                        {/* Last-move Corner Marker Dot & Subtle Frame Ring */}
                        {isLast && !isWinCell && (
                          <>
                            <span
                              className={`absolute inset-[6%] rounded-md border pointer-events-none ${
                                animationsEnabled ? 'gomoku-last-ring' : ''
                              }`}
                              style={{ borderColor: theme.lastMoveRing }}
                              aria-hidden="true"
                            />
                            <span
                              className="absolute top-[5%] right-[5%] w-1.5 h-1.5 rounded-full pointer-events-none"
                              style={{ backgroundColor: theme.lastMoveRing }}
                              aria-hidden="true"
                            />
                          </>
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

      {/* Pause Screen Overlay (hides board cleanly while paused) */}
      {paused && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Trò chơi đang tạm dừng"
          className="absolute inset-0 z-30 rounded-2xl bg-[#071521]/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center border border-sky-400/25"
        >
          <div className="w-12 h-12 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300 mb-3">
            <Pause className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-extrabold font-display text-white">
            {pauseTitle || 'Đang tạm dừng'}
          </h3>
          <p className="mt-1.5 text-sm text-slate-300 max-w-sm">
            {pauseDescription ||
              'Bộ đếm thời gian đã được dừng lại. Nhấn Tiếp tục để quay lại ván chơi hiện tại.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {onResume && (
              <button
                type="button"
                onClick={onResume}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Tiếp tục</span>
              </button>
            )}
            {onRestart && (
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Chơi lại</span>
              </button>
            )}
            {onExitToHub && (
              <button
                type="button"
                onClick={onExitToHub}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-xl border border-white/15 bg-slate-900/80 hover:bg-slate-800 text-slate-200 transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Về Menu Thư giãn</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
