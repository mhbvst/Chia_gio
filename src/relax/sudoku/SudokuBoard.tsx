import React from 'react';
import { Play, RotateCcw, Settings, Home } from 'lucide-react';
import { getBoxIndex } from './SudokuEngine';
import { getSudokuThemeConfig } from './SudokuThemes';
import type {
  SudokuDigitSize,
  SudokuGameStatus,
  SudokuHintResult,
  SudokuThemeId,
} from './SudokuTypes';

interface SudokuBoardProps {
  puzzle: number[][];
  values: number[][];
  notes: number[][][];
  selectedCell: { row: number; col: number } | null;
  conflictKeys: Set<string>;
  showErrors: boolean;
  highlightSameDigits: boolean;
  digitSize: SudokuDigitSize;
  animationsEnabled: boolean;
  themeId: SudokuThemeId;
  status: SudokuGameStatus;
  activeHint: SudokuHintResult | null;
  onSelectCell: (row: number, col: number) => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onBackHome: () => void;
}

const DIGIT_SIZE_CLASSES: Record<SudokuDigitSize, string> = {
  sm: 'text-base sm:text-lg',
  md: 'text-lg sm:text-2xl',
  lg: 'text-xl sm:text-[26px]',
};

const NOTE_SIZE_CLASSES: Record<SudokuDigitSize, string> = {
  sm: 'text-[7.5px] sm:text-[9px]',
  md: 'text-[8.5px] sm:text-[10px]',
  lg: 'text-[9.5px] sm:text-[11px]',
};

export const SudokuBoard: React.FC<SudokuBoardProps> = ({
  puzzle,
  values,
  notes,
  selectedCell,
  conflictKeys,
  showErrors,
  highlightSameDigits,
  digitSize,
  animationsEnabled,
  themeId,
  status,
  activeHint,
  onSelectCell,
  onResume,
  onRestart,
  onOpenSettings,
  onBackHome,
}) => {
  const theme = getSudokuThemeConfig(themeId);
  const selectedVal =
    selectedCell !== null ? values[selectedCell.row]?.[selectedCell.col] ?? 0 : 0;
  const selectedBox =
    selectedCell !== null ? getBoxIndex(selectedCell.row, selectedCell.col) : -1;

  const hintRelatedSet = new Set<string>(
    activeHint?.relatedCells?.map((c) => `${c.row}:${c.col}`) ?? []
  );

  const isPaused = status === 'PAUSED';
  const isFinished = status === 'WON' || status === 'TIME_UP';

  return (
    <div
      className={`relative w-full max-w-[460px] mx-auto rounded-2xl p-2 sm:p-3 transition-colors duration-200 ${theme.boardFrameClass}`}
    >
      <div
        role="grid"
        aria-label="Bàn cờ Sudoku 9×9"
        className={`aspect-square w-full grid grid-cols-9 grid-rows-9 rounded-xl overflow-hidden select-none ${theme.outerBorderClass}`}
      >
        {values.map((rowArr, r) =>
          rowArr.map((cellVal, c) => {
            const key = `${r}:${c}`;
            const isGiven = puzzle[r]?.[c] !== 0;
            const isSelected = selectedCell?.row === r && selectedCell?.col === c;
            const isSameRowOrCol =
              selectedCell !== null &&
              (selectedCell.row === r || selectedCell.col === c);
            const isSameBox =
              selectedCell !== null && getBoxIndex(r, c) === selectedBox;
            const isRelated = !isSelected && (isSameRowOrCol || isSameBox);
            const isSameDigit =
              !isSelected &&
              highlightSameDigits &&
              selectedVal > 0 &&
              cellVal === selectedVal;
            const isConflict = showErrors && conflictKeys.has(key);
            const isHintTarget =
              activeHint?.found && activeHint.row === r && activeHint.col === c;
            const isHintRelated = !isHintTarget && hintRelatedSet.has(key);

            let bgClass = isGiven ? theme.givenCellBgClass : theme.cellBaseBgClass;
            if (isRelated) bgClass = theme.relatedCellBgClass;
            if (isSameDigit) bgClass = theme.sameDigitBgClass;
            if (isHintRelated) bgClass = `${theme.relatedCellBgClass} ring-1 ring-inset ring-amber-400/50`;
            if (isSelected) bgClass = theme.selectedCellBgClass;
            if (isHintTarget) bgClass = theme.hintCellBgClass;
            if (isConflict) bgClass = theme.errorCellBgClass;

            const borderRightClass =
              c < 8
                ? c === 2 || c === 5
                  ? `border-r-2 ${theme.thickBorderClass}`
                  : `border-r ${theme.thinBorderClass}`
                : '';
            const borderBottomClass =
              r < 8
                ? r === 2 || r === 5
                  ? `border-b-2 ${theme.thickBorderClass}`
                  : `border-b ${theme.thinBorderClass}`
                : '';

            const textColorClass = isConflict
              ? theme.errorTextClass
              : isGiven
              ? theme.givenTextClass
              : theme.userTextClass;

            const cellNotes = cellVal === 0 ? notes[r]?.[c] ?? [] : [];

            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                aria-label={`Hàng ${r + 1}, Cột ${c + 1}${
                  cellVal > 0 ? `, số ${cellVal}` : ', ô trống'
                }`}
                aria-selected={isSelected}
                disabled={isPaused}
                onClick={() => onSelectCell(r, c)}
                className={`relative flex items-center justify-center focus:outline-none cursor-pointer ${bgClass} ${borderRightClass} ${borderBottomClass} ${
                  animationsEnabled ? 'transition-colors duration-100' : ''
                }`}
              >
                {!isPaused && cellVal > 0 ? (
                  <span
                    className={`font-mono leading-none tabular-nums ${
                      DIGIT_SIZE_CLASSES[digitSize]
                    } ${isGiven ? 'font-black' : 'font-bold'} ${textColorClass}`}
                  >
                    {cellVal}
                  </span>
                ) : !isPaused && cellNotes.length > 0 ? (
                  <div className="w-full h-full grid grid-cols-3 grid-rows-3 p-[2px] sm:p-0.5 pointer-events-none">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
                      const hasN = cellNotes.includes(n);
                      const isNoteHighlighted =
                        hasN && highlightSameDigits && selectedVal === n;
                      return (
                        <span
                          key={n}
                          className={`flex items-center justify-center font-mono leading-none font-bold ${
                            NOTE_SIZE_CLASSES[digitSize]
                          } ${
                            isNoteHighlighted
                              ? `${theme.userTextClass} font-black scale-110`
                              : hasN
                              ? theme.noteTextClass
                              : 'opacity-0'
                          }`}
                        >
                          {hasN ? n : ''}
                        </span>
                      );
                    })}
                  </div>
                ) : null}

                {isFinished && status === 'WON' && animationsEnabled && (
                  <span className="sr-only">Hoàn thành</span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Pause Curtain Overlay (hides digits cleanly) */}
      {isPaused && (
        <div className="absolute inset-2 sm:inset-3 rounded-xl bg-slate-950/92 backdrop-blur-md border border-sky-400/25 flex flex-col items-center justify-center p-6 text-center z-20">
          <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 mb-3">
            <Play className="w-6 h-6 fill-current" />
          </div>
          <h3 className="text-lg font-extrabold font-display text-white">
            Trò chơi đang tạm dừng
          </h3>
          <p className="mt-1 text-xs text-slate-300 max-w-xs">
            Bảng Sudoku đã được ẩn tạm thời để bảo toàn công bằng thời gian giải.
          </p>
          <div className="mt-5 w-full max-w-[230px] space-y-2">
            <button
              type="button"
              onClick={onResume}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Tiếp tục chơi</span>
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold border border-slate-700 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Chơi lại ván mới</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold border border-slate-700 cursor-pointer transition-colors"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Cài đặt</span>
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-transparent hover:bg-slate-800/80 text-slate-300 text-xs font-bold border border-slate-700/70 cursor-pointer transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Về Menu Sudoku</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
