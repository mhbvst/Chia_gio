import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Footprints,
  Gamepad2,
  Grid3X3,
  Lock,
  Move,
  Play,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { PikachuCampaignProgress, PikachuRecords } from '../GameStorage';
import { formatDurationMMSS } from './GameEngine';
import {
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_LEVELS,
  CampaignChapter,
  CampaignLevelConfig,
  getBoardShapeLabel,
  getCampaignModeLabel,
  getChapterForLevel,
  getMovementLabel,
} from './LevelCatalog';

interface LevelSelectViewProps {
  campaignProgress: PikachuCampaignProgress;
  records: PikachuRecords;
  activeLevelId: number;
  onSelectLevel: (levelId: number) => void;
  onStartSurvival: () => void;
  onStartClassicFreePlay: () => void;
  onOpenLeaderboard: () => void;
}

export const LevelSelectView: React.FC<LevelSelectViewProps> = ({
  campaignProgress,
  records,
  activeLevelId,
  onSelectLevel,
  onStartSurvival,
  onStartClassicFreePlay,
  onOpenLeaderboard,
}) => {
  const initialChapter = getChapterForLevel(
    Math.min(100, Math.max(1, activeLevelId || campaignProgress.highestUnlockedLevel))
  ).id;
  const [selectedChapterId, setSelectedChapterId] = useState<number>(initialChapter);

  const selectedChapter: CampaignChapter =
    CAMPAIGN_CHAPTERS.find((c) => c.id === selectedChapterId) ?? CAMPAIGN_CHAPTERS[0];

  const chapterLevels = CAMPAIGN_LEVELS.filter(
    (lvl) => lvl.chapter === selectedChapter.id
  );

  const isChapterUnlocked = (chapter: CampaignChapter): boolean => {
    if (chapter.id === 1) return true;
    return (
      campaignProgress.highestUnlockedLevel >= chapter.levelRange[0] &&
      campaignProgress.totalStars >= chapter.requiredStars
    );
  };

  const chapterEarnedStars = (chapter: CampaignChapter): number => {
    let sum = 0;
    for (let id = chapter.levelRange[0]; id <= chapter.levelRange[1]; id++) {
      sum += campaignProgress.levels[id]?.stars ?? 0;
    }
    return sum;
  };

  const chapterCompletedCount = (chapter: CampaignChapter): number => {
    let cnt = 0;
    for (let id = chapter.levelRange[0]; id <= chapter.levelRange[1]; id++) {
      if (campaignProgress.levels[id]?.completed) cnt++;
    }
    return cnt;
  };

  const totalCompletedLevels = Object.values(campaignProgress.levels).filter(
    (r) => r.completed
  ).length;

  const continueLevelId = Math.min(100, campaignProgress.highestUnlockedLevel);

  return (
    <div className="w-full max-w-[920px] mx-auto space-y-3.5">
      {/* Top Campaign Summary & Mode Launchers */}
      <div className="rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-[#12364A]/95 via-[#0B2333]/95 to-[#071824]/95 p-4 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              <Crown className="w-3.5 h-3.5" />
              <span>Hành trình Chiến dịch 100 Màn · 7 Chương</span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold font-display text-white">
              Chọn Màn Chơi & Thử Thách
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-300">
                <Star className="w-3.5 h-3.5 fill-amber-300" />
                {campaignProgress.totalStars}/300 sao
              </span>
              <span className="text-slate-500">·</span>
              <span className="font-mono font-bold text-emerald-300">
                {totalCompletedLevels}/100 màn hoàn thành
              </span>
              <span className="text-slate-500">·</span>
              <span className="font-mono font-bold text-sky-300">
                Sinh tồn tốt nhất: {records.bestSurvivalStreak} vòng
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectLevel(continueLevelId)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-extrabold rounded-xl bg-gradient-to-b from-[#FDE047] to-[#FACC15] hover:from-[#FEF08A] hover:to-[#FDE047] text-slate-950 border border-amber-200 shadow-[0_4px_14px_rgba(250,204,21,0.3)] cursor-pointer transition-all active:translate-y-[1px]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Chơi tiếp Màn {continueLevelId}</span>
            </button>

            <button
              type="button"
              onClick={onStartSurvival}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl border border-rose-400/35 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 cursor-pointer transition-colors"
            >
              <Flame className="w-4 h-4 text-rose-300" />
              <span>Sinh tồn</span>
            </button>

            <button
              type="button"
              onClick={onStartClassicFreePlay}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer transition-colors"
            >
              <Gamepad2 className="w-4 h-4 text-sky-300" />
              <span>Chơi tự do</span>
            </button>

            <button
              type="button"
              onClick={onOpenLeaderboard}
              title="Xem bảng xếp hạng"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-bold rounded-xl border border-amber-400/25 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 cursor-pointer transition-colors"
            >
              <Trophy className="w-4 h-4 text-amber-300" />
            </button>
          </div>
        </div>
      </div>

      {/* 7-Chapter Selector Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {CAMPAIGN_CHAPTERS.map((ch) => {
          const unlocked = isChapterUnlocked(ch);
          const earned = chapterEarnedStars(ch);
          const maxStars = (ch.levelRange[1] - ch.levelRange[0] + 1) * 3;
          const active = ch.id === selectedChapter.id;

          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => setSelectedChapterId(ch.id)}
              className={`relative rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                active
                  ? 'border-amber-300 bg-[#1B4258] shadow-[0_0_16px_rgba(250,204,21,0.18)]'
                  : unlocked
                  ? 'border-white/15 bg-[#0F2A3B]/90 hover:bg-[#16384E]'
                  : 'border-white/10 bg-[#091A25]/80 opacity-75 hover:opacity-95'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-slate-300">
                  Chương {ch.id}
                </span>
                {unlocked ? (
                  <span className="inline-flex items-center gap-0.5 font-mono text-[10px] font-bold text-amber-300">
                    <Star className="w-2.5 h-2.5 fill-amber-300" />
                    {earned}/{maxStars}
                  </span>
                ) : (
                  <Lock className="w-3 h-3 text-slate-400" />
                )}
              </div>
              <div className="mt-1 text-xs font-extrabold text-white line-clamp-1">
                {ch.title.split('–')[1]?.trim() || ch.title}
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                Màn {ch.levelRange[0]}–{ch.levelRange[1]}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Chapter Intro Card */}
      <div
        className={`rounded-2xl border ${selectedChapter.cardBorderClass} bg-gradient-to-r ${selectedChapter.introGradientClass} p-4`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-extrabold ${selectedChapter.badgeBgClass}`}
              >
                {selectedChapter.tierLabel}
              </span>
              <span className="font-mono text-xs text-slate-300 font-bold">
                Màn {selectedChapter.levelRange[0]} – {selectedChapter.levelRange[1]}
              </span>
              <span className="font-mono text-xs text-emerald-300 font-bold">
                ({chapterCompletedCount(selectedChapter)}/
                {selectedChapter.levelRange[1] - selectedChapter.levelRange[0] + 1} hoàn thành)
              </span>
            </div>
            <h4 className="mt-1.5 text-base sm:text-lg font-extrabold font-display text-white">
              {selectedChapter.title}
            </h4>
            <p className="mt-0.5 text-xs text-slate-300 max-w-2xl">
              {selectedChapter.description}
            </p>
          </div>

          {!isChapterUnlocked(selectedChapter) && (
            <div className="shrink-0 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200 flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0 text-amber-300" />
              <div>
                <div className="font-extrabold">Chương đang khóa</div>
                <div className="text-[11px] text-amber-200/80">
                  Mở đến Màn {selectedChapter.levelRange[0]} & đạt {selectedChapter.requiredStars} sao
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Chapter Level Nodes / Path Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {chapterLevels.map((lvl: CampaignLevelConfig) => {
          const rec = campaignProgress.levels[lvl.levelId];
          const chapterOk = isChapterUnlocked(selectedChapter);
          const unlocked = chapterOk && lvl.levelId <= campaignProgress.highestUnlockedLevel;
          const isCurrent = unlocked && lvl.levelId === continueLevelId && !rec?.completed;
          const stars = rec?.stars ?? 0;

          return (
            <button
              key={lvl.levelId}
              type="button"
              disabled={!unlocked}
              onClick={() => onSelectLevel(lvl.levelId)}
              className={`group relative rounded-xl border p-3 text-left transition-all flex flex-col justify-between gap-2 ${
                !unlocked
                  ? 'border-white/10 bg-[#091823]/75 opacity-60 cursor-not-allowed'
                  : isCurrent
                  ? 'border-amber-300 bg-gradient-to-b from-[#1F4A60] to-[#133142] ring-2 ring-amber-300/40 shadow-[0_0_20px_rgba(250,204,21,0.18)] cursor-pointer hover:brightness-110'
                  : rec?.completed
                  ? 'border-emerald-400/30 bg-[#102B3B]/95 hover:border-emerald-300/60 hover:bg-[#16394E] cursor-pointer'
                  : 'border-cyan-300/20 bg-[#112F41]/95 hover:border-cyan-300/50 hover:bg-[#173D54] cursor-pointer'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center justify-center min-w-[28px] h-6 px-1.5 rounded-md font-mono text-xs font-extrabold ${
                        lvl.isBoss
                          ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                          : isCurrent
                          ? 'bg-amber-400 text-slate-950'
                          : rec?.completed
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      {lvl.levelId}
                    </span>
                    {lvl.isBoss && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-extrabold uppercase bg-rose-500/20 text-rose-300 border border-rose-400/35">
                        Boss
                      </span>
                    )}
                    {isCurrent && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-extrabold uppercase bg-amber-400/20 text-amber-200">
                        Hiện tại
                      </span>
                    )}
                  </div>

                  {/* Star Rating or Lock */}
                  {!unlocked ? (
                    <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <div className="flex items-center gap-0.5" aria-label={`${stars}/3 sao`}>
                      {[1, 2, 3].map((idx) => (
                        <Star
                          key={idx}
                          className={`w-3.5 h-3.5 ${
                            idx <= stars
                              ? 'text-amber-300 fill-amber-300'
                              : 'text-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-2 text-xs sm:text-sm font-extrabold text-white line-clamp-1">
                  {lvl.name}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-300/85 line-clamp-1">
                  {lvl.subtitle}
                </div>
              </div>

              <div className="space-y-1.5 pt-1 border-t border-white/10">
                <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-300">
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/5">
                    <Grid3X3 className="w-2.5 h-2.5 text-sky-300" />
                    {getBoardShapeLabel(lvl.boardType)}
                  </span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/5">
                    <Move className="w-2.5 h-2.5 text-violet-300" />
                    {getMovementLabel(lvl.movement, lvl.movementSequence)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[10.5px] font-mono">
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      lvl.mode === 'timed'
                        ? 'text-amber-300'
                        : lvl.mode === 'moveLimit'
                        ? 'text-rose-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    {lvl.mode === 'timed' ? (
                      <>
                        <Clock className="w-3 h-3" />
                        {formatDurationMMSS(lvl.timeLimit ?? 0)}
                      </>
                    ) : lvl.mode === 'moveLimit' ? (
                      <>
                        <Footprints className="w-3 h-3" />
                        {lvl.moveLimit} lượt
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3" />
                        {getCampaignModeLabel(lvl.mode)}
                      </>
                    )}
                  </span>

                  {rec?.completed ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      {rec.bestScore.toLocaleString('vi-VN')}đ
                    </span>
                  ) : (
                    <span className="text-slate-400">{lvl.pairCount} cặp</span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
