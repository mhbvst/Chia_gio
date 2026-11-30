import React from 'react';
import { getBoardThemeConfig } from './BoardThemeManager';
import type { GomokuBoardTheme, GomokuMark, GomokuPieceStyle } from './GomokuTypes';
import { PieceRenderer } from './PieceRenderer';

interface ThemePreviewProps {
  themeId: GomokuBoardTheme;
  pieceStyle?: GomokuPieceStyle;
  compact?: boolean;
}

const SAMPLE_GRID: (GomokuMark | null)[][] = [
  [null, null, null, null, null, null],
  [null, 'X', 'O', null, null, null],
  [null, 'O', 'X', 'X', 'O', null],
  [null, null, 'O', 'X', null, null],
  [null, null, null, 'O', 'X', null],
  [null, null, null, null, null, null],
];

export const ThemePreview: React.FC<ThemePreviewProps> = ({
  themeId,
  pieceStyle = 'theme',
  compact = true,
}) => {
  const theme = getBoardThemeConfig(themeId);
  const n = SAMPLE_GRID.length;
  const patternClass =
    theme.boardPattern === 'wood'
      ? 'gomoku-surface-wood'
      : theme.boardPattern === 'marble'
      ? 'gomoku-surface-marble'
      : theme.boardPattern === 'forest'
      ? 'gomoku-surface-forest'
      : '';

  return (
    <div
      className="rounded-xl p-1.5 border shadow-inner select-none"
      style={{
        backgroundColor: theme.frameBg,
        borderColor: theme.frameBorder,
      }}
    >
      <div
        className={`relative aspect-square w-full rounded-lg overflow-hidden ${patternClass}`}
        style={{
          backgroundColor: theme.boardBg,
          backgroundImage: theme.boardGradient,
        }}
      >
        {/* Crisp SVG Intersection Grid */}
        <svg
          viewBox={`0 0 ${n} ${n}`}
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {Array.from({ length: n }, (_, i) => (
            <React.Fragment key={i}>
              <line
                x1={0.5}
                y1={i + 0.5}
                x2={n - 0.5}
                y2={i + 0.5}
                stroke={theme.lineColor}
                strokeWidth={0.05}
              />
              <line
                x1={i + 0.5}
                y1={0.5}
                x2={i + 0.5}
                y2={n - 0.5}
                stroke={theme.lineColor}
                strokeWidth={0.05}
              />
            </React.Fragment>
          ))}
          <rect
            x={0.5}
            y={0.5}
            width={n - 1}
            height={n - 1}
            fill="none"
            stroke={theme.outerLineColor}
            strokeWidth={0.07}
          />
          <circle cx={2.5} cy={2.5} r={0.14} fill={theme.starColor} />
        </svg>

        {/* Sample Stones */}
        <div
          className="relative z-10 grid w-full h-full"
          style={{
            gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${n}, minmax(0, 1fr))`,
          }}
        >
          {SAMPLE_GRID.map((rowArr, r) =>
            rowArr.map((cell, c) => {
              const isLast = r === 4 && c === 4;
              return (
                <div
                  key={`${r}:${c}`}
                  className="relative flex items-center justify-center"
                  style={
                    isLast
                      ? { backgroundColor: theme.lastMoveBg }
                      : undefined
                  }
                >
                  {cell && (
                    <div className={compact ? 'w-[78%] h-[78%]' : 'w-[80%] h-[80%]'}>
                      <PieceRenderer
                        mark={cell}
                        theme={theme}
                        pieceStyle={pieceStyle}
                        isLast={isLast}
                        glowEnabled={true}
                        animated={false}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
