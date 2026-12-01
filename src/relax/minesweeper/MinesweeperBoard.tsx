import React, { useMemo, useRef } from 'react';
import {
  Flag,
  HelpCircle,
  LogOut,
  MousePointerClick,
  Pause,
  Play,
  RotateCcw,
  Settings,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FlagSvg, MineSvg, QuestionSvg, WrongFlagSvg } from './MinesweeperIcons';
import { getMinesweeperThemeConfig } from './MinesweeperThemes';
import type {
  MinesweeperCell,
  MinesweeperGameStatus,
  MinesweeperHintResult,
  MinesweeperThemeId,
  TouchActionTool,
} from './MinesweeperTypes';

interface MinesweeperBoardProps {
  board: MinesweeperCell[][];
  themeId: MinesweeperThemeId;
  status: MinesweeperGameStatus;
  animationsEnabled: boolean;
  enableQuestionMark: boolean;
  touchTool: TouchActionTool;
  zoomPct: number;
  activeHint: MinesweeperHintResult | null;
  onChangeTouchTool: (tool: TouchActionTool) => void;
  onChangeZoomPct: (next: number) => void;
  onCellPrimaryAction: (row: number, col: number) => void;
  onCellSecondaryAction: (row: number, col: number) => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onExitToMenu: () => void;
}

export const MinesweeperBoard: React.FC<MinesweeperBoardProps> = ({
  board,
  themeId,
  status,
  animationsEnabled,
  enableQuestionMark,
  touchTool,
  zoomPct,
  activeHint,
  onChangeTouchTool,
  onChangeZoomPct,
  onCellPrimaryAction,
  onCellSecondaryAction,
  onResume,
  onRestart,
  onOpenSettings,
  onExitToMenu,
}) => {
  const theme = useMemo(() => getMinesweeperThemeConfig(themeId), [themeId]);
  const rows = board.length;
  const cols = board[0]?.length ?? 0;

  // Touch long-press tracking with move cancellation to prevent accidental triggers while scrolling
  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  };

  // Base cell size scaled thoughtfully by column count + user zoom
  const baseCellPx = useMemo(() => {
    if (cols <= 9) return 40;
    if (cols <= 14) return 35;
    if (cols <= 18) return 31;
    if (cols <= 24) return 28;
    return 26;
  }, [cols]);

  const cellSizePx = Math.max(22, Math.min(54, Math.round((baseCellPx * zoomPct) / 100)));
  const iconSizePx = Math.max(13, Math.round(cellSizePx * 0.56));
  const numberFontPx = Math.max(12, Math.round(cellSizePx * 0.52));

  const isBoardInteractive = status === 'READY' || status === 'PLAYING';

  const handleTouchStart = (
    e: React.TouchEvent<HTMLButtonElement>,
    row: number,
    col: number
  ) => {
    if (!isBoardInteractive) return;
    if (e.touches.length !== 1) {
      clearLongPress();
      return;
    }
    const t = e.touches[0];
    longPressOriginRef.current = { x: t.clientX, y: t.clientY };
    suppressNextClickRef.current = false;

    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = window.setTimeout(() => {
      suppressNextClickRef.current = true;
      onCellSecondaryAction(row, col);
      longPressTimerRef.current = null;
    }, 420);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLButtonElement>) => {
    if (!longPressOriginRef.current || e.touches.length !== 1) {
      clearLongPress();
      return;
    }
    const t = e.touches[0];
    const dx = Math.abs(t.clientX - longPressOriginRef.current.x);
    const dy = Math.abs(t.clientY - longPressOriginRef.current.y);
    if (dx > 8 || dy > 8) {
      clearLongPress();
    }
  };

  const handleCellClick = (
    e: React.MouseEvent<HTMLButtonElement>,
    row: number,
    col: number
  ) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      e.preventDefault();
      return;
    }
    if (!isBoardInteractive) return;
    if (touchTool === 'reveal') {
      onCellPrimaryAction(row, col);
    } else {
      onCellSecondaryAction(row, col);
    }
  };

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    row: number,
    col: number
  ) => {
    if (!isBoardInteractive) return;
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      onCellSecondaryAction(row, col);
    }
  };

  return (
    <div className="w-full flex flex-col items-center gap-3">
      {/* Touch Action Tool + Zoom Bar */}
      <div className="w-full max-w-[960px] flex flex-wrap items-center justify-between gap-2 px-1">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#091829] border border-white/15"
          role="group"
          aria-label="Chế độ thao tác ô"
        >
          <button
            type="button"
            onClick={() => onChangeTouchTool('reveal')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              touchTool === 'reveal'
                ? 'bg-sky-500 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <MousePointerClick className="w-3.5 h-3.5" />
            <span>Mở ô</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTouchTool('flag')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              touchTool === 'flag'
                ? 'bg-rose-500 text-white shadow-sm'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Cắm cờ</span>
          </button>
          {enableQuestionMark && (
            <button
              type="button"
              onClick={() => onChangeTouchTool('question')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                touchTool === 'question'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Nghi vấn (?)</span>
            </button>
          )}
        </div>

        <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-[#091829] border border-white/15">
          <button
            type="button"
            onClick={() => onChangeZoomPct(Math.max(70, zoomPct - 15))}
            disabled={zoomPct <= 70}
            aria-label="Thu nhỏ bàn chơi"
            className="p-1.5 rounded-lg text-slate-200 hover:bg-white/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangeZoomPct(100)}
            title="Đặt lại kích thước chuẩn"
            className="px-2 py-1 font-mono text-[11px] font-bold tabular-nums text-sky-200 hover:bg-white/10 rounded-md cursor-pointer"
          >
            {zoomPct}%
          </button>
          <button
            type="button"
            onClick={() => onChangeZoomPct(Math.min(150, zoomPct + 15))}
            disabled={zoomPct >= 150}
            aria-label="Phóng to bàn chơi"
            className="p-1.5 rounded-lg text-slate-200 hover:bg-white/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scroll-safe Responsive Grid Frame */}
      <div className="relative w-full flex justify-center">
        <div
          className={`relative max-w-full overflow-x-auto overflow-y-hidden rounded-2xl p-2.5 sm:p-3.5 ${theme.boardFrameClass}`}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div
            className={`inline-grid gap-[2px] p-[3px] rounded-lg select-none ${theme.gridBgClass}`}
            style={{
              gridTemplateColumns: `repeat(${cols}, ${cellSizePx}px)`,
              gridTemplateRows: `repeat(${rows}, ${cellSizePx}px)`,
              touchAction: 'manipulation',
            }}
            role="grid"
            aria-label={`Bàn Dò Mìn ${cols} nhân ${rows}`}
          >
            {board.map((rowArr) =>
              rowArr.map((cell) => {
                const isHintTarget =
                  activeHint?.target?.row === cell.row &&
                  activeHint?.target?.col === cell.col;
                const isHintSource =
                  activeHint?.sourceCell?.row === cell.row &&
                  activeHint?.sourceCell?.col === cell.col;

                let cellClass = '';
                if (cell.exploded) {
                  cellClass = theme.explodedCellClass;
                } else if (cell.wrongFlag) {
                  cellClass = theme.wrongFlagCellClass;
                } else if (cell.revealed) {
                  cellClass = theme.revealedCellClass;
                } else {
                  cellClass = `${theme.unrevealedCellClass} ${
                    isBoardInteractive ? theme.unrevealedHoverClass : ''
                  }`;
                }

                const hintClass = isHintTarget
                  ? activeHint?.kind === 'mine'
                    ? `${theme.hintMineRingClass} z-10`
                    : `${theme.hintSafeRingClass} z-10`
                  : isHintSource
                  ? `${theme.hintSourceRingClass} z-10`
                  : '';

                const animClass = animationsEnabled
                  ? 'transition-[transform,opacity,background-color] duration-150 active:scale-[0.94]'
                  : '';

                const numColor =
                  cell.revealed && !cell.isMine && cell.adjacentMines > 0
                    ? theme.numberColors[cell.adjacentMines] ?? 'text-slate-200'
                    : '';

                let ariaLabel = `Hàng ${cell.row + 1} Cột ${cell.col + 1}: `;
                if (cell.wrongFlag) ariaLabel += 'Cắm cờ sai';
                else if (cell.exploded) ariaLabel += 'Mìn vừa nổ';
                else if (cell.revealed && cell.isMine) ariaLabel += 'Ô có mìn';
                else if (cell.revealed && cell.adjacentMines > 0)
                  ariaLabel += `Số ${cell.adjacentMines}`;
                else if (cell.revealed) ariaLabel += 'Ô trống đã mở';
                else if (cell.mark === 'flag') ariaLabel += 'Đã cắm cờ';
                else if (cell.mark === 'question') ariaLabel += 'Đánh dấu nghi vấn';
                else ariaLabel += 'Chưa mở';

                return (
                  <button
                    key={`${cell.row}-${cell.col}`}
                    type="button"
                    aria-label={ariaLabel}
                    onClick={(e) => handleCellClick(e, cell.row, cell.col)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      if (isBoardInteractive) {
                        onCellSecondaryAction(cell.row, cell.col);
                      }
                    }}
                    onTouchStart={(e) => handleTouchStart(e, cell.row, cell.col)}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={clearLongPress}
                    onTouchCancel={clearLongPress}
                    onKeyDown={(e) => handleCellKeyDown(e, cell.row, cell.col)}
                    style={{
                      width: `${cellSizePx}px`,
                      height: `${cellSizePx}px`,
                      fontSize: `${numberFontPx}px`,
                    }}
                    className={`relative flex items-center justify-center font-mono font-extrabold leading-none select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${theme.cellBorderRadiusClass} ${cellClass} ${hintClass} ${animClass} ${numColor}`}
                  >
                    {cell.wrongFlag ? (
                      <span
                        style={{ width: iconSizePx, height: iconSizePx }}
                        className="inline-flex items-center justify-center"
                      >
                        <WrongFlagSvg className="w-full h-full" />
                      </span>
                    ) : cell.revealed && cell.isMine ? (
                      <span
                        style={{ width: iconSizePx, height: iconSizePx }}
                        className="inline-flex items-center justify-center"
                      >
                        <MineSvg
                          className="w-full h-full"
                          exploded={Boolean(cell.exploded)}
                        />
                      </span>
                    ) : cell.revealed && cell.adjacentMines > 0 ? (
                      <span className="tabular-nums">{cell.adjacentMines}</span>
                    ) : !cell.revealed && cell.mark === 'flag' ? (
                      <span
                        style={{ width: iconSizePx, height: iconSizePx }}
                        className="inline-flex items-center justify-center"
                      >
                        <FlagSvg className="w-full h-full" />
                      </span>
                    ) : !cell.revealed && cell.mark === 'question' ? (
                      <span
                        style={{ width: iconSizePx, height: iconSizePx }}
                        className="inline-flex items-center justify-center"
                      >
                        <QuestionSvg className="w-full h-full" />
                      </span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          {/* Pause Curtain Overlay (hides board completely to prevent answer peeking) */}
          {status === 'PAUSED' && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Trò chơi đang tạm dừng"
              className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 p-5 bg-[#06111E]/95 backdrop-blur-md text-center"
            >
              <div className="w-12 h-12 rounded-2xl border border-sky-400/35 bg-sky-500/15 flex items-center justify-center text-sky-300">
                <Pause className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-xs">
                <h3 className="text-lg font-extrabold font-display text-white">
                  Đang tạm dừng
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Đồng hồ và bàn chơi đã được khóa tạm thời. Nhấn Tiếp tục để khôi phục đúng trạng thái trước đó.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onResume}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Tiếp tục</span>
                </button>
                <button
                  type="button"
                  onClick={onRestart}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 text-white cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Chơi lại</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 text-white cursor-pointer transition-colors"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Cài đặt</span>
                </button>
                <button
                  type="button"
                  onClick={onExitToMenu}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Về menu</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Subtle hint about desktop vs mobile controls */}
      <div className="text-[11px] text-slate-400 text-center px-2">
        Máy tính: Chuột trái mở ô · Nhấn số đã đủ cờ để mở nhanh xung quanh · Chuột phải cắm cờ / nghi vấn. Điện thoại: Dùng công cụ phía trên hoặc giữ nhẹ ô để cắm cờ.
      </div>
    </div>
  );
};
