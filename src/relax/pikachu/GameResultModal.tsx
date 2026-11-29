import React from 'react';
import { Award, Clock, Home, Map, Play, RotateCcw, Sparkles, Star } from 'lucide-react';
import { DifficultyTrackId, PikachuPlayContext } from '../GameStorage';
import { formatDurationMMSS } from './GameEngine';
import { DIFFICULTY_TRACK_META } from './DifficultyTrackCatalog';

interface GameResultModalProps {
  status: 'VICTORY' | 'GAME_OVER';
  playContext: PikachuPlayContext;
  trackDifficulty?: DifficultyTrackId;
  level: number;
  levelName?: string;
  starsEarned?: 0 | 1 | 2 | 3;
  starThreeTargetDesc?: string;
  score: number;
  bonusPoints: number;
  elapsedSec: number;
  moves: number;
  hintsUsed: number;
  shufflesUsed: number;
  isNewBestScore: boolean;
  isNewBestTime: boolean;
  failReason?: string;
  hasNextLevel?: boolean;
  basicMode?: boolean;
  onNextLevel: () => void;
  onRestart: () => void;
  onOpenLevelSelect: () => void;
  onExitToHub: () => void;
}

const RETRO_CONFETTI = [
  { left: '8%', delay: '0ms', color: '#FACC15' },
  { left: '16%', delay: '140ms', color: '#38BDF8' },
  { left: '24%', delay: '60ms', color: '#34D399' },
  { left: '32%', delay: '220ms', color: '#F472B6' },
  { left: '41%', delay: '90ms', color: '#FACC15' },
  { left: '49%', delay: '180ms', color: '#60A5FA' },
  { left: '58%', delay: '40ms', color: '#FB923C' },
  { left: '66%', delay: '240ms', color: '#34D399' },
  { left: '75%', delay: '110ms', color: '#FACC15' },
  { left: '84%', delay: '200ms', color: '#38BDF8' },
  { left: '91%', delay: '70ms', color: '#F472B6' },
];

export const GameResultModal: React.FC<GameResultModalProps> = ({
  status,
  playContext,
  trackDifficulty = 'normal',
  level,
  levelName,
  starsEarned = 0,
  starThreeTargetDesc,
  score,
  bonusPoints,
  elapsedSec,
  moves,
  hintsUsed,
  shufflesUsed,
  isNewBestScore,
  isNewBestTime,
  failReason,
  hasNextLevel = true,
  basicMode = false,
  onNextLevel,
  onRestart,
  onOpenLevelSelect,
  onExitToHub,
}) => {
  const isWin = status === 'VICTORY';
  const isStagedLevel = playContext === 'campaign' || playContext === 'track';
  const trackLabel = DIFFICULTY_TRACK_META[trackDifficulty].shortLabel;

  const headline = isWin
    ? playContext === 'track'
      ? `Hoàn thành ${trackLabel} · Màn ${level}${levelName ? `: ${levelName}` : ''}`
      : playContext === 'campaign'
      ? `Hoàn thành Màn ${level}${levelName ? `: ${levelName}` : ''}`
      : playContext === 'survival'
      ? `Vượt qua Vòng Sinh tồn ${level}`
      : `Hoàn thành Bàn ${level}`
    : playContext === 'track'
    ? `Chưa hoàn thành ${trackLabel} · Màn ${level}`
    : playContext === 'campaign'
    ? `Chưa hoàn thành Màn ${level}`
    : playContext === 'survival'
    ? `Kết thúc Sinh tồn ở Vòng ${level}`
    : `Hết thời gian ở Bàn ${level}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isWin ? 'Hoàn thành bàn chơi' : 'Chưa hoàn thành bàn chơi'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-cyan-400/25 bg-[#0D2130] text-slate-100 shadow-2xl overflow-hidden">
        <div className="relative overflow-hidden px-6 pt-6 pb-4 text-center border-b border-white/10 bg-[#0A1A26]">
          {isWin && !basicMode && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              {RETRO_CONFETTI.map((bit, idx) => (
                <span
                  key={idx}
                  className="absolute top-0 w-1.5 h-1.5 rounded-[1px] pikachu-confetti-bit"
                  style={{
                    left: bit.left,
                    backgroundColor: bit.color,
                    animationDelay: bit.delay,
                  }}
                />
              ))}
            </div>
          )}

          <div
            className={`relative mx-auto w-14 h-14 rounded-2xl flex items-center justify-center mb-3 ${
              isWin
                ? 'bg-amber-400/20 text-amber-300 border border-amber-400/45 shadow-[0_0_24px_rgba(250,204,21,0.3)]'
                : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
            }`}
          >
            {isWin ? <Award className="w-7 h-7" /> : <Clock className="w-7 h-7" />}
          </div>

          {/* 3-Star Campaign / Track Rating */}
          {isWin && isStagedLevel && starsEarned > 0 && (
            <div className="relative flex items-center justify-center gap-2 mb-2.5">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`w-7 h-7 transition-transform ${
                    idx <= starsEarned
                      ? 'text-amber-300 fill-amber-300 drop-shadow-[0_0_8px_rgba(250,204,21,0.55)] scale-105'
                      : 'text-slate-600'
                  }`}
                />
              ))}
            </div>
          )}

          <h2 className="relative text-lg sm:text-xl font-extrabold font-display text-white">
            {headline}
          </h2>
          <p className="relative mt-1 text-xs font-medium text-slate-300">
            {isWin
              ? 'Toàn bộ các cặp hình trên bàn đã được ghép chính xác.'
              : failReason || 'Thời gian quy định đã kết thúc. Bạn có thể thử lại ngay.'}
          </p>

          {isWin && isStagedLevel && starThreeTargetDesc && starsEarned < 3 && (
            <div className="relative mt-2 text-[11px] font-semibold text-sky-300/90">
              Mục tiêu 3★: {starThreeTargetDesc}
            </div>
          )}

          {(isNewBestScore || isNewBestTime) && isWin && (
            <div className="relative mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-xs font-extrabold text-emerald-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {isNewBestScore ? 'Kỷ lục điểm số mới!' : 'Kỷ lục thời gian hoàn thành mới!'}
              </span>
            </div>
          )}
        </div>

        <div className="p-5 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-white/10 bg-[#132E41] p-3">
              <div className="text-[11px] font-bold uppercase text-slate-400">Tổng điểm</div>
              <div className="mt-0.5 font-mono text-2xl font-extrabold tabular-nums text-amber-300">
                {score.toLocaleString('vi-VN')}
              </div>
              {isWin && bonusPoints > 0 && (
                <div className="text-[11px] font-mono text-emerald-300">
                  Bao gồm +{bonusPoints.toLocaleString('vi-VN')} thưởng
                </div>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#132E41] p-3">
              <div className="text-[11px] font-bold uppercase text-slate-400">Thời gian</div>
              <div className="mt-0.5 font-mono text-2xl font-extrabold tabular-nums text-sky-300">
                {formatDurationMMSS(elapsedSec)}
              </div>
              <div className="text-[11px] text-slate-400">
                {isWin ? 'Hoàn thành' : 'Đã chơi'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-white/10 bg-[#132E41] p-2.5">
              <div className="text-[10.5px] font-bold uppercase text-slate-400">Lượt đi</div>
              <div className="font-mono text-lg font-extrabold tabular-nums text-white mt-0.5">
                {moves}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#132E41] p-2.5">
              <div className="text-[10.5px] font-bold uppercase text-slate-400">Gợi ý đã dùng</div>
              <div className="font-mono text-lg font-extrabold tabular-nums text-white mt-0.5">
                {hintsUsed}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#132E41] p-2.5">
              <div className="text-[10.5px] font-bold uppercase text-slate-400">Đổi vị trí</div>
              <div className="font-mono text-lg font-extrabold tabular-nums text-white mt-0.5">
                {shufflesUsed}
              </div>
            </div>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <div className="flex flex-col sm:flex-row gap-2">
              {isWin && hasNextLevel && (
                <button
                  type="button"
                  onClick={onNextLevel}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {isStagedLevel
                      ? `Màn ${level + 1}`
                      : playContext === 'survival'
                      ? `Vòng ${level + 1}`
                      : `Chơi Bàn ${level + 1}`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={onRestart}
                className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold rounded-xl transition-colors cursor-pointer ${
                  isWin && hasNextLevel
                    ? 'border border-white/15 bg-white/10 hover:bg-white/15 text-white'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
                <span>Chơi lại</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenLevelSelect}
                className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs sm:text-sm font-bold rounded-xl border border-cyan-400/25 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 transition-colors cursor-pointer"
              >
                <Map className="w-4 h-4" />
                <span>Chọn màn</span>
              </button>
              <button
                type="button"
                onClick={onExitToHub}
                className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs sm:text-sm font-bold rounded-xl border border-white/15 bg-slate-900/70 hover:bg-slate-800 text-slate-200 transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Menu thư giãn</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
