import React from 'react';
import type { GomokuThemeConfig } from './BoardThemeManager';
import type { GomokuMark, GomokuPieceStyle } from './GomokuTypes';

interface PieceRendererProps {
  mark: GomokuMark;
  theme: GomokuThemeConfig;
  pieceStyle: GomokuPieceStyle;
  isWin?: boolean;
  isLast?: boolean;
  glowEnabled?: boolean;
  animated?: boolean;
  isGhost?: boolean;
  sharedStoneGradients?: boolean;
}

const PieceRendererComponent: React.FC<PieceRendererProps> = ({
  mark,
  theme,
  pieceStyle,
  isWin = false,
  isLast = false,
  glowEnabled = true,
  animated = false,
  isGhost = false,
  sharedStoneGradients = false,
}) => {
  // Resolve color & stroke geometry based on active theme + selected pieceStyle
  let xPrimary = theme.xColor;
  let oPrimary = theme.oColor;
  let oRim = theme.oSecondaryColor;
  let xGlow = theme.pieceGlowX;
  let oGlow = theme.pieceGlowO;
  let strokeW = 5.1;

  if (pieceStyle === 'blue-yellow') {
    xPrimary = theme.isDarkSurface ? '#38BDF8' : '#0284C7';
    oPrimary = theme.isDarkSurface ? '#FACC15' : '#D97706';
    oRim = theme.isDarkSurface ? '#CA8A04' : '#B45309';
    xGlow = '0 0 7px rgba(56, 189, 248, 0.45)';
    oGlow = '0 0 7px rgba(250, 204, 21, 0.42)';
  } else if (pieceStyle === 'glow') {
    xPrimary = '#38BDF8';
    oPrimary = '#E879F9';
    oRim = '#A21CAF';
    xGlow = '0 0 8px rgba(56, 189, 248, 0.65)';
    oGlow = '0 0 8px rgba(232, 121, 249, 0.65)';
  } else if (pieceStyle === 'minimal') {
    strokeW = 3.8;
  } else if (pieceStyle === 'classic-xo') {
    strokeW = 5.4;
  }

  // Apply GPU drop-shadow filter only where visually impactful (last/win/neon) to avoid 300+ filter passes per frame
  const shouldApplyCssFilter =
    !isGhost && glowEnabled && (isLast || isWin || pieceStyle === 'glow');
  const filterShadow = shouldApplyCssFilter
    ? mark === 'X'
      ? xGlow
        ? `drop-shadow(${xGlow})`
        : `drop-shadow(${theme.stoneShadow})`
      : oGlow
      ? `drop-shadow(${oGlow})`
      : `drop-shadow(${theme.stoneShadow})`
    : undefined;

  const animClass = isGhost
    ? ''
    : isWin && animated
    ? 'gomoku-piece-win'
    : isLast && animated
    ? 'gomoku-piece-enter'
    : '';

  // Round Go/Caro Stones (Black vs White)
  if (pieceStyle === 'stone-bw') {
    const gradId = mark === 'X' ? 'gomoku-stone-black' : 'gomoku-stone-white';
    return (
      <svg
        viewBox="0 0 40 40"
        className={`w-full h-full ${animClass}`}
        style={filterShadow ? { filter: filterShadow } : undefined}
        aria-hidden="true"
      >
        {!sharedStoneGradients && (
          <defs>
            <radialGradient id="gomoku-stone-black" cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#52525B" />
              <stop offset="45%" stopColor="#18181B" />
              <stop offset="100%" stopColor="#09090B" />
            </radialGradient>
            <radialGradient id="gomoku-stone-white" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="68%" stopColor="#F1F5F9" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </radialGradient>
          </defs>
        )}
        {/* Lightweight vector under-shadow instead of expensive per-node CSS filter */}
        {!isGhost && (
          <circle cx="20.4" cy="21.4" r="14.5" fill="rgba(2, 6, 23, 0.28)" />
        )}
        <circle
          cx="20"
          cy="20"
          r="14.5"
          fill={`url(#${gradId})`}
          stroke={
            isWin
              ? theme.winLineColor
              : mark === 'X'
              ? '#3F3F46'
              : '#64748B'
          }
          strokeWidth={isWin ? '2.4' : '1.4'}
        />
        {/* Crisp tiny inner emblem so X/O remain unmistakable at small sizes */}
        {mark === 'X' ? (
          <path
            d="M15.5 15.5 L24.5 24.5 M24.5 15.5 L15.5 24.5"
            stroke="rgba(255,255,255,0.42)"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        ) : (
          <circle
            cx="20"
            cy="20"
            r="5.2"
            fill="none"
            stroke="rgba(15,23,42,0.32)"
            strokeWidth="2"
          />
        )}
      </svg>
    );
  }

  // Light O pieces on light/wood/ocean/marble boards benefit from a crisp subtle outer contrast rim
  const needsLightContrastRim =
    mark === 'O' &&
    !theme.isDarkSurface &&
    (oPrimary.toUpperCase() === '#FFFFFF' || oPrimary.toUpperCase() === '#F8FAFC');

  const activeColor = isWin
    ? mark === 'X'
      ? theme.isDarkSurface
        ? '#FDE047'
        : xPrimary
      : theme.isDarkSurface
      ? '#7DD3FC'
      : oPrimary
    : mark === 'X'
    ? xPrimary
    : oPrimary;

  return (
    <svg
      viewBox="0 0 40 40"
      className={`w-full h-full ${animClass}`}
      style={filterShadow ? { filter: filterShadow } : undefined}
      aria-hidden="true"
    >
      {mark === 'X' ? (
        <>
          <path
            d="M10.2 10.2 L29.8 29.8 M29.8 10.2 L10.2 29.8"
            stroke={theme.isDarkSurface ? 'rgba(2, 6, 23, 0.55)' : 'rgba(255, 255, 255, 0.42)'}
            strokeWidth={strokeW + 2.1}
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M10.2 10.2 L29.8 29.8 M29.8 10.2 L10.2 29.8"
            stroke={activeColor}
            strokeWidth={strokeW}
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : (
        <>
          {needsLightContrastRim ? (
            <>
              <circle
                cx="20"
                cy="20"
                r="10.6"
                stroke={oRim}
                strokeWidth={strokeW + 2.2}
                fill="none"
              />
              <circle
                cx="20"
                cy="20"
                r="10.6"
                stroke={activeColor}
                strokeWidth={strokeW - 0.3}
                fill="none"
              />
            </>
          ) : (
            <>
              <circle
                cx="20"
                cy="20"
                r="10.6"
                stroke={
                  theme.isDarkSurface
                    ? 'rgba(2, 6, 23, 0.55)'
                    : 'rgba(255, 255, 255, 0.48)'
                }
                strokeWidth={strokeW + 2.0}
                fill="none"
              />
              <circle
                cx="20"
                cy="20"
                r="10.6"
                stroke={activeColor}
                strokeWidth={strokeW}
                fill="none"
              />
            </>
          )}
        </>
      )}
    </svg>
  );
};

export const PieceRenderer = React.memo(PieceRendererComponent);
