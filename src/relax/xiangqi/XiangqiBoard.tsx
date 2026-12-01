import React from 'react';
import { Play } from 'lucide-react';
import { XIANGQI_HANZI, XIANGQI_PIECE_NAMES_VN } from './XiangqiEngine';
import {
  getRiverLabels,
  getXiangqiBoardTheme,
  getXiangqiPieceStyle,
} from './XiangqiThemes';
import type {
  XiangqiBoard as XiangqiBoardMatrix,
  XiangqiBoardTheme,
  XiangqiColor,
  XiangqiCoord,
  XiangqiHintResult,
  XiangqiPieceStyle,
  XiangqiRiverLabelStyle,
} from './XiangqiTypes';

interface XiangqiBoardProps {
  board: XiangqiBoardMatrix;
  boardTheme: XiangqiBoardTheme;
  pieceStyle: XiangqiPieceStyle;
  riverLabelStyle: XiangqiRiverLabelStyle;
  showCoordinates: boolean;
  showValidMoves: boolean;
  animationsEnabled: boolean;
  flipped: boolean;
  faceToFace?: boolean;
  selectedCoord: XiangqiCoord | null;
  legalTargets: XiangqiCoord[];
  lastMove: { from: XiangqiCoord; to: XiangqiCoord } | null;
  inCheckColor: XiangqiColor | null;
  checkingCoords: XiangqiCoord[];
  hint: XiangqiHintResult | null;
  isPaused?: boolean;
  interactive?: boolean;
  onCellClick: (coord: XiangqiCoord) => void;
  onResume?: () => void;
}

const FIDUCIAL_POINTS: [number, number][] = [
  // Black cannons & pawns
  [2, 1],
  [2, 7],
  [3, 0],
  [3, 2],
  [3, 4],
  [3, 6],
  [3, 8],
  // Red cannons & pawns
  [7, 1],
  [7, 7],
  [6, 0],
  [6, 2],
  [6, 4],
  [6, 6],
  [6, 8],
];

function renderCornerMark(row: number, col: number, stroke: string) {
  const cx = col * 100 + 50;
  const cy = row * 100 + 50;
  const g = 7;
  const l = 14;
  const paths: string[] = [];

  if (col > 0) {
    // Top-left
    paths.push(`M ${cx - g - l} ${cy - g} H ${cx - g} V ${cy - g - l}`);
    // Bottom-left
    paths.push(`M ${cx - g - l} ${cy + g} H ${cx - g} V ${cy + g + l}`);
  }
  if (col < 8) {
    // Top-right
    paths.push(`M ${cx + g + l} ${cy - g} H ${cx + g} V ${cy - g - l}`);
    // Bottom-right
    paths.push(`M ${cx + g + l} ${cy + g} H ${cx + g} V ${cy + g + l}`);
  }

  return (
    <path
      key={`fid_${row}_${col}`}
      d={paths.join(' ')}
      fill="none"
      stroke={stroke}
      strokeWidth="2.2"
      strokeLinecap="square"
    />
  );
}

export const XiangqiBoard: React.FC<XiangqiBoardProps> = ({
  board,
  boardTheme,
  pieceStyle,
  riverLabelStyle,
  showCoordinates,
  showValidMoves,
  animationsEnabled,
  flipped,
  faceToFace = false,
  selectedCoord,
  legalTargets,
  lastMove,
  inCheckColor,
  checkingCoords,
  hint,
  isPaused = false,
  interactive = true,
  onCellClick,
  onResume,
}) => {
  const theme = getXiangqiBoardTheme(boardTheme);
  const pStyle = getXiangqiPieceStyle(pieceStyle);
  const [riverLeft, riverRight] = getRiverLabels(riverLabelStyle);

  const legalSet = new Set(legalTargets.map((c) => `${c.row}:${c.col}`));
  const checkerSet = new Set(checkingCoords.map((c) => `${c.row}:${c.col}`));

  const toDisplay = (row: number, col: number) => ({
    dRow: flipped ? 9 - row : row,
    dCol: flipped ? 8 - col : col,
  });

  const fileLabelsTop = flipped
    ? ['9', '8', '7', '6', '5', '4', '3', '2', '1']
    : ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const fileLabelsBottom = flipped
    ? ['1', '2', '3', '4', '5', '6', '7', '8', '9']
    : ['九', '八', '七', '六', '五', '四', '三', '二', '一'];

  return (
    <div
      className={`relative w-full max-w-[520px] mx-auto rounded-2xl border-2 p-2 sm:p-3.5 shadow-2xl select-none ${theme.frameBgClass}`}
    >
      {/* Top coordinates */}
      {showCoordinates && (
        <div className={`grid grid-cols-9 text-center text-[10px] font-mono font-bold pb-1 ${theme.coordTextClass}`}>
          {fileLabelsTop.map((lbl, idx) => (
            <span key={`t_${idx}`}>{lbl}</span>
          ))}
        </div>
      )}

      {/* Exact 9:10 Aspect Coordinate Arena */}
      <div
        className="relative w-full aspect-[9/10] rounded-xl overflow-hidden shadow-inner"
        style={{ backgroundColor: theme.boardBgHex }}
      >
        {/* Crisp Vector Xiangqi Board Lines (9 vertical x 10 horizontal) */}
        <svg
          viewBox="0 0 900 1000"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {/* Inner playing surface */}
          <rect
            x="40"
            y="40"
            width="820"
            height="920"
            fill={theme.boardInnerHex}
            stroke={theme.outerBorderHex}
            strokeWidth="4"
          />

          {/* 10 horizontal lines */}
          {Array.from({ length: 10 }, (_, r) => (
            <line
              key={`h_${r}`}
              x1="50"
              y1={r * 100 + 50}
              x2="850"
              y2={r * 100 + 50}
              stroke={theme.gridLineHex}
              strokeWidth={r === 0 || r === 9 ? '3' : '2.2'}
            />
          ))}

          {/* Outer vertical lines (continuous) */}
          <line x1="50" y1="50" x2="50" y2="950" stroke={theme.gridLineHex} strokeWidth="3" />
          <line x1="850" y1="50" x2="850" y2="950" stroke={theme.gridLineHex} strokeWidth="3" />

          {/* Inner vertical lines (broken across river rows 4..5) */}
          {Array.from({ length: 7 }, (_, i) => {
            const x = (i + 1) * 100 + 50;
            return (
              <React.Fragment key={`v_${i + 1}`}>
                <line x1={x} y1="50" x2={x} y2="450" stroke={theme.gridLineHex} strokeWidth="2.2" />
                <line x1={x} y1="550" x2={x} y2="950" stroke={theme.gridLineHex} strokeWidth="2.2" />
              </React.Fragment>
            );
          })}

          {/* Top Palace Diagonals */}
          <line x1="350" y1="50" x2="550" y2="250" stroke={theme.gridLineHex} strokeWidth="2.2" />
          <line x1="550" y1="50" x2="350" y2="250" stroke={theme.gridLineHex} strokeWidth="2.2" />

          {/* Bottom Palace Diagonals */}
          <line x1="350" y1="750" x2="550" y2="950" stroke={theme.gridLineHex} strokeWidth="2.2" />
          <line x1="550" y1="750" x2="350" y2="950" stroke={theme.gridLineHex} strokeWidth="2.2" />

          {/* Standard Cannon & Pawn Fiducial Markers */}
          {FIDUCIAL_POINTS.map(([r, c]) => renderCornerMark(r, c, theme.gridLineHex))}

          {/* River Labels */}
          <text
            x="245"
            y="514"
            textAnchor="middle"
            fill={theme.riverTextHex}
            fontSize={riverLabelStyle === 'chu-han-gioi' ? '34' : '40'}
            fontWeight="800"
            letterSpacing="4"
            opacity="0.88"
          >
            {riverLeft}
          </text>
          <text
            x="655"
            y="514"
            textAnchor="middle"
            fill={theme.riverTextHex}
            fontSize={riverLabelStyle === 'chu-han-gioi' ? '26' : '40'}
            fontWeight="800"
            letterSpacing={riverLabelStyle === 'chu-han-gioi' ? '2' : '4'}
            opacity="0.88"
          >
            {riverRight}
          </text>
        </svg>

        {/* Interactive 90 Intersections & Pieces */}
        {!isPaused &&
          board.map((rowArr, r) =>
            rowArr.map((piece, c) => {
              const { dRow, dCol } = toDisplay(r, c);
              const key = `${r}:${c}`;
              const isSelected = selectedCoord?.row === r && selectedCoord?.col === c;
              const isLegalTarget = showValidMoves && legalSet.has(key);
              const isLastFrom = lastMove?.from.row === r && lastMove?.from.col === c;
              const isLastTo = lastMove?.to.row === r && lastMove?.to.col === c;
              const isKingInCheck =
                piece?.type === 'king' && inCheckColor === piece.color;
              const isCheckingPiece = checkerSet.has(key);
              const isHintFrom = hint?.move?.from.row === r && hint.move.from.col === c;
              const isHintTo = hint?.move?.to.row === r && hint.move.to.col === c;

              const leftPct = ((dCol + 0.5) / 9) * 100;
              const topPct = ((dRow + 0.5) / 10) * 100;

              const pieceLabel = piece
                ? `${piece.color === 'red' ? 'Đỏ' : 'Đen'} ${
                    XIANGQI_PIECE_NAMES_VN[piece.type]
                  }`
                : 'Ô trống';

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!interactive}
                  onClick={() => onCellClick({ row: r, col: c })}
                  aria-label={`Hàng ${r + 1}, Cột ${c + 1}: ${pieceLabel}`}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: '10.6%',
                    height: '9.5%',
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`absolute flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                    interactive ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  {/* Last move origin ring */}
                  {isLastFrom && !piece && (
                    <span className="w-4 h-4 rounded-full border-2 border-dashed border-amber-500/80 bg-amber-300/20 pointer-events-none" />
                  )}

                  {/* Hint destination indicator on empty cell */}
                  {isHintTo && !piece && (
                    <span className="w-5 h-5 rounded-full border-2 border-emerald-400 bg-emerald-400/30 animate-pulse pointer-events-none" />
                  )}

                  {/* Valid move indicator on empty cell */}
                  {isLegalTarget && !piece && (
                    <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-emerald-500/85 ring-2 ring-white/75 shadow-sm pointer-events-none" />
                  )}

                  {/* Chess Piece Disc */}
                  {piece && (
                    <div
                      style={{
                        background:
                          piece.color === 'red' ? pStyle.redBg : pStyle.blackBg,
                        borderColor:
                          piece.color === 'red' ? pStyle.redBorder : pStyle.blackBorder,
                        color: piece.color === 'red' ? pStyle.redText : pStyle.blackText,
                      }}
                      className={`relative w-[92%] aspect-square rounded-full border-2 flex items-center justify-center shadow-[0_4px_8px_rgba(0,0,0,0.45)] ${
                        animationsEnabled ? 'transition-transform duration-150' : ''
                      } ${isSelected ? 'scale-110 ring-3 ring-amber-300 z-20' : 'z-10'} ${
                        isLastTo && !isSelected ? 'ring-2 ring-sky-400' : ''
                      } ${isKingInCheck ? 'ring-3 ring-red-500 animate-pulse' : ''} ${
                        isCheckingPiece && !isSelected ? 'ring-2 ring-rose-400' : ''
                      } ${isHintFrom || isHintTo ? 'ring-3 ring-emerald-400' : ''} ${
                        isLegalTarget ? 'ring-3 ring-rose-500' : ''
                      } ${faceToFace && piece.color === 'black' ? 'rotate-180' : ''}`}
                    >
                      {/* Engraved Inner Ring */}
                      <span
                        style={{
                          borderColor:
                            piece.color === 'red'
                              ? pStyle.redInnerRing
                              : pStyle.blackInnerRing,
                        }}
                        className="w-[82%] h-[82%] rounded-full border flex items-center justify-center pointer-events-none"
                      >
                        <span className="font-serif font-black text-[clamp(15px,3.8vw,25px)] leading-none drop-shadow-[0_1px_0_rgba(255,255,255,0.2)]">
                          {XIANGQI_HANZI[piece.color][piece.type]}
                        </span>
                      </span>
                    </div>
                  )}
                </button>
              );
            })
          )}

        {/* Pause Curtain */}
        {isPaused && (
          <div className="absolute inset-0 z-30 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300 mb-3">
              <Play className="w-6 h-6 fill-current" />
            </div>
            <h3 className="text-lg font-extrabold font-display text-white">
              Ván cờ đang tạm dừng
            </h3>
            <p className="mt-1 text-xs text-slate-300 max-w-xs">
              Đồng hồ đang dừng. Nhấn Tiếp tục để quay lại bàn cờ.
            </p>
            {onResume && (
              <button
                type="button"
                onClick={onResume}
                className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Tiếp tục ván cờ</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom coordinates */}
      {showCoordinates && (
        <div className={`grid grid-cols-9 text-center text-[10px] font-bold pt-1 ${theme.coordTextClass}`}>
          {fileLabelsBottom.map((lbl, idx) => (
            <span key={`b_${idx}`}>{lbl}</span>
          ))}
        </div>
      )}
    </div>
  );
};
