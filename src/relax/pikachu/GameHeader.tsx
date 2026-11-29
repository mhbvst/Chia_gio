import React from 'react';
import { Flame, Trophy } from 'lucide-react';
import { DifficultyTrackId, PikachuDifficulty, PikachuPlayContext } from '../GameStorage';
import {
  BoardShape,
  formatDurationMMSS,
  GravityMode,
  MovementMechanic,
  PIKACHU_DIFFICULTIES,
} from './GameEngine';
import {
  getBoardShapeLabel,
  getCampaignModeLabel,
  getMovementLabel,
  getMovementShortTag,
  CampaignLevelMode,
} from './LevelCatalog';
import { DIFFICULTY_TRACK_META } from './DifficultyTrackCatalog';

interface GameHeaderProps {
  playContext: PikachuPlayContext;
  trackDifficulty?: DifficultyTrackId;
  level: number;
  levelName?: string;
  chapterTitle?: string;
  campaignMode?: CampaignLevelMode;
  boardShape?: BoardShape;
  movement?: MovementMechanic;
  movementSequence?: MovementMechanic[];
  nextCycleStep?: MovementMechanic;
  survivalStreak?: number;
  shufflesLeft: number;
  score: number;
  bestScore: number;
  moves: number;
  movesLeft?: number | null;
  moveLimit?: number | null;
  matchedPairs: number;
  initialPairs: number;
  remainingSec: number | null;
  totalTimeSec: number | null;
  elapsedSec: number;
  difficulty: PikachuDifficulty;
  basicMode: boolean;
  gravityMode: GravityMode;
  combo: number;
  onOpenLeaderboard: () => void;
}

export const GameHeader: React.FC<GameHeaderProps> = ({
  playContext,
  trackDifficulty = 'normal',
  level,
  levelName,
  chapterTitle,
  campaignMode,
  boardShape,
  movement,
  movementSequence,
  nextCycleStep,
  survivalStreak = 1,
  shufflesLeft,
  score,
  bestScore,
  moves,
  movesLeft = null,
  moveLimit = null,
  matchedPairs,
  initialPairs,
  remainingSec,
  totalTimeSec,
  elapsedSec,
  difficulty,
  basicMode,
  gravityMode,
  combo,
  onOpenLeaderboard,
}) => {
  const isLevelContext = playContext === 'campaign' || playContext === 'track';
  const isMoveChallenge = isLevelContext && campaignMode === 'moveLimit' && movesLeft !== null;

  const progressRatio = isMoveChallenge && moveLimit && moveLimit > 0
    ? Math.max(0, Math.min(100, (movesLeft / moveLimit) * 100))
    : remainingSec !== null && totalTimeSec && totalTimeSec > 0
    ? Math.max(0, Math.min(100, (remainingSec / totalTimeSec) * 100))
    : initialPairs > 0
    ? Math.max(0, Math.min(100, (matchedPairs / initialPairs) * 100))
    : 0;

  const isTimeLow =
    (remainingSec !== null && remainingSec <= 30) ||
    (isMoveChallenge && movesLeft !== null && movesLeft <= 4);
  const isTimeWarn =
    !isTimeLow &&
    ((remainingSec !== null && remainingSec > 30 && remainingSec <= 60) ||
      (isMoveChallenge && movesLeft !== null && movesLeft <= 10));

  const trackMeta = DIFFICULTY_TRACK_META[trackDifficulty];

  const modeSummaryLabel =
    playContext === 'track'
      ? `${trackMeta.shortLabel}${campaignMode ? ` · ${getCampaignModeLabel(campaignMode)}` : ''}`
      : playContext === 'campaign' && campaignMode
      ? getCampaignModeLabel(campaignMode)
      : playContext === 'survival'
      ? `Sinh tồn · Vòng ${survivalStreak}`
      : basicMode
      ? 'Cơ bản (Không giới hạn giờ)'
      : `Tự do · ${PIKACHU_DIFFICULTIES[difficulty].label}`;

  const movementDisplay =
    playContext === 'classic'
      ? gravityMode !== 'none'
        ? gravityMode === 'down'
          ? 'Rơi xuống'
          : gravityMode === 'up'
          ? 'Đẩy lên'
          : gravityMode === 'left'
          ? 'Dồn trái'
          : 'Dồn phải'
        : null
      : movement && movement !== 'static'
      ? getMovementLabel(movement, movementSequence)
      : null;

  return (
    <div className="w-full max-w-[876px] mx-auto space-y-2">
      {/* Optional concise Track / Campaign / Survival Title Banner */}
      {(isLevelContext || playContext === 'survival') && (
        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-center text-xs">
          {playContext === 'track' && (
            <>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded border text-[10.5px] font-extrabold ${trackMeta.badgeClass}`}
              >
                {trackMeta.title}
              </span>
              {levelName && (
                <span className="font-extrabold text-amber-200">
                  Màn {level}/30: {levelName}
                </span>
              )}
            </>
          )}
          {playContext === 'campaign' && levelName && (
            <>
              {chapterTitle && (
                <span className="text-sky-300/90 font-semibold">{chapterTitle}</span>
              )}
              <span className="text-slate-500">·</span>
              <span className="font-extrabold text-amber-200">
                Màn {level}: {levelName}
              </span>
            </>
          )}
          {playContext === 'survival' && (
            <span className="inline-flex items-center gap-1.5 font-extrabold text-rose-300">
              <Flame className="w-3.5 h-3.5" />
              Chế độ Sinh Tồn · Vòng {survivalStreak}
            </span>
          )}
        </div>
      )}

      {/* Top 5 Retro Metric Cards centered cleanly like the reference arcade HUD */}
      <div className="max-w-[560px] mx-auto grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-2.5">
        <div className="rounded-xl border border-cyan-200/15 bg-gradient-to-b from-[#1E4356]/95 to-[#153141]/95 px-2.5 py-1.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_10px_rgba(3,12,22,0.3)]">
          <div className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
            {playContext === 'survival' ? 'Vòng' : 'Bàn'}
          </div>
          <div className="mt-0.5 font-mono text-xl sm:text-2xl font-extrabold tabular-nums text-sky-400 leading-tight">
            {playContext === 'survival' ? survivalStreak : level}
          </div>
        </div>

        <div className="rounded-xl border border-cyan-200/15 bg-gradient-to-b from-[#1E4356]/95 to-[#153141]/95 px-2.5 py-1.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_10px_rgba(3,12,22,0.3)]">
          <div className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
            {isMoveChallenge ? 'Lượt còn' : 'Lượt đổi'}
          </div>
          <div
            className={`mt-0.5 font-mono text-xl sm:text-2xl font-extrabold tabular-nums leading-tight ${
              isMoveChallenge
                ? isTimeLow
                  ? 'text-rose-400'
                  : 'text-emerald-300'
                : 'text-violet-300'
            }`}
          >
            {isMoveChallenge ? movesLeft : shufflesLeft}
          </div>
        </div>

        <div className="rounded-xl border border-cyan-200/15 bg-gradient-to-b from-[#1E4356]/95 to-[#153141]/95 px-2.5 py-1.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_10px_rgba(3,12,22,0.3)]">
          <div className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
            Điểm
          </div>
          <div
            key={!basicMode && score > 0 ? score : 'static-score'}
            className={`mt-0.5 font-mono text-xl sm:text-2xl font-extrabold tabular-nums text-amber-300 leading-tight ${
              !basicMode && score > 0 ? 'pikachu-score-bump' : ''
            }`}
          >
            {score.toLocaleString('vi-VN')}
          </div>
        </div>

        <div className="rounded-xl border border-cyan-200/15 bg-gradient-to-b from-[#1E4356]/95 to-[#153141]/95 px-2.5 py-1.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_10px_rgba(3,12,22,0.3)] col-span-2 sm:col-span-1">
          <div className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
            Kỷ lục
          </div>
          <div className="mt-0.5 font-mono text-xl sm:text-2xl font-extrabold tabular-nums text-emerald-400 leading-tight">
            {bestScore.toLocaleString('vi-VN')}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenLeaderboard}
          title="Xem bảng xếp hạng & kỷ lục cá nhân"
          className="rounded-xl border border-amber-300/25 bg-gradient-to-b from-[#214A5E]/95 to-[#173546]/95 hover:from-[#285870] hover:to-[#1D4257] px-2.5 py-1.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_4px_10px_rgba(3,12,22,0.3)] transition-all active:translate-y-[1px] cursor-pointer flex flex-col items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <div className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
            Xếp hạng
          </div>
          <Trophy
            className="w-5 h-5 sm:w-6 sm:h-6 text-amber-300 mt-0.5 drop-shadow-[0_1px_4px_rgba(251,191,36,0.35)]"
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Live Telemetry Line + Glowing Progress / Timer Bar */}
      <div className="space-y-1 px-0.5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-300">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sky-200">{modeSummaryLabel}</span>
            {boardShape && boardShape !== 'rectangle' && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-cyan-300">{getBoardShapeLabel(boardShape)}</span>
              </>
            )}
            {movementDisplay && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-amber-200">{movementDisplay}</span>
              </>
            )}
            {nextCycleStep && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-violet-500/20 border border-violet-400/35 text-[10px] font-extrabold text-violet-200">
                  Tiếp: {getMovementShortTag(nextCycleStep)}
                </span>
              </>
            )}
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="font-mono tabular-nums">
              Lượt đi: <strong className="text-white">{moves}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="font-mono tabular-nums">
              Đã ghép: <strong className="text-emerald-300">{matchedPairs}/{initialPairs}</strong>
            </span>
            {combo >= 2 && !basicMode && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="font-mono font-extrabold text-amber-300">
                  Chuỗi ×{combo}
                </span>
              </>
            )}
          </div>

          <div
            className={`font-mono font-bold tabular-nums ${
              isTimeLow ? 'text-rose-300' : isTimeWarn ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            {isMoveChallenge
              ? `Còn ${movesLeft}/${moveLimit} lượt`
              : remainingSec !== null
              ? `Còn ${formatDurationMMSS(remainingSec)}`
              : `Thời gian: ${formatDurationMMSS(elapsedSec)}`}
          </div>
        </div>

        <div
          className="w-full h-2.5 rounded-full bg-[#081A27] border border-white/10 shadow-[inset_0_1px_3px_rgba(0,0,0,0.6)] overflow-hidden"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressRatio)}
          aria-label={
            isMoveChallenge
              ? 'Số lượt còn lại'
              : remainingSec !== null
              ? 'Thời gian còn lại'
              : 'Tiến độ hoàn thành'
          }
        >
          <div
            className={`h-full rounded-full transition-[width] duration-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] ${
              isTimeLow
                ? 'bg-gradient-to-r from-amber-500 to-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.5)]'
                : isTimeWarn
                ? 'bg-gradient-to-r from-amber-400 to-yellow-300 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                : 'bg-gradient-to-r from-emerald-500 to-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.45)]'
            }`}
            style={{ width: `${progressRatio}%` }}
          />
        </div>
      </div>
    </div>
  );
};
