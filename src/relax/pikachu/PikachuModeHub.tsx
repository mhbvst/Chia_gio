import React, { useState } from 'react';
import {
  Clock,
  Crown,
  Flame,
  Gamepad2,
  Infinity as InfinityIcon,
  Layers,
  Monitor,
  Play,
  Shield,
  Smartphone,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  AllDifficultyTracksProgress,
  DifficultyTrackId,
  PikachuCampaignProgress,
  PikachuDifficulty,
  PikachuRecords,
} from '../GameStorage';
import { DIFFICULTY_TRACK_META } from './DifficultyTrackCatalog';
import { formatDurationMMSS, PIKACHU_DIFFICULTIES } from './GameEngine';

interface PikachuModeHubProps {
  tracksProgress: AllDifficultyTracksProgress;
  campaignProgress: PikachuCampaignProgress;
  records: PikachuRecords;
  defaultClassicDifficulty: PikachuDifficulty;
  defaultClassicBasicMode: boolean;
  defaultClassicPortrait: boolean;
  onStartTrackLevel: (trackId: DifficultyTrackId, levelId: number) => void;
  onOpenTrackLevelSelect: (trackId: DifficultyTrackId) => void;
  onStartCampaignLevel: (levelId: number) => void;
  onOpenCampaignLevelSelect: () => void;
  onStartSurvival: () => void;
  onStartClassicFreePlay: (opts: {
    difficulty: PikachuDifficulty;
    basicMode: boolean;
    portraitBoard: boolean;
  }) => void;
  onOpenLeaderboard: () => void;
}

export const PikachuModeHub: React.FC<PikachuModeHubProps> = ({
  tracksProgress,
  campaignProgress,
  records,
  defaultClassicDifficulty,
  defaultClassicBasicMode,
  defaultClassicPortrait,
  onStartTrackLevel,
  onOpenTrackLevelSelect,
  onStartCampaignLevel,
  onOpenCampaignLevelSelect,
  onStartSurvival,
  onStartClassicFreePlay,
  onOpenLeaderboard,
}) => {
  const [freeDifficulty, setFreeDifficulty] = useState<PikachuDifficulty>(
    defaultClassicDifficulty
  );
  const [freeBasicMode, setFreeBasicMode] = useState<boolean>(defaultClassicBasicMode);
  const [freePortrait, setFreePortrait] = useState<boolean>(defaultClassicPortrait);

  const trackIds: DifficultyTrackId[] = ['easy', 'normal', 'hard'];
  const continueCampaignLevelId = Math.min(100, campaignProgress.highestUnlockedLevel);
  const completedCampaignLevels = Object.values(campaignProgress.levels).filter(
    (l) => l.completed
  ).length;

  const freeCfg = PIKACHU_DIFFICULTIES[freeDifficulty];

  return (
    <div className="w-full max-w-[920px] mx-auto space-y-4">
      {/* Intro & Personal Summary Banner */}
      <div className="rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-[#123B51]/95 via-[#0B2637]/95 to-[#071824]/95 p-5 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Pikachu Classic · Pokémon Connect</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold font-display text-white tracking-tight">
              Chọn Phương Thức Chơi &amp; Cách Chơi
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
              Lựa chọn lộ trình theo độ khó (Dễ / Trung bình / Khó), Chiến dịch 100 màn, Sinh tồn
              hoặc tùy chỉnh chế độ Chơi tự do trước khi bắt đầu.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 shrink-0">
            <div className="rounded-xl border border-white/10 bg-slate-950/45 px-3 py-2 text-center min-w-[84px]">
              <div className="text-[10px] font-bold uppercase text-slate-400">Kỷ lục</div>
              <div className="mt-0.5 font-mono text-sm sm:text-base font-extrabold tabular-nums text-amber-300">
                {records.bestScore.toLocaleString('vi-VN')}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/45 px-3 py-2 text-center min-w-[84px]">
              <div className="text-[10px] font-bold uppercase text-slate-400">Nhanh nhất</div>
              <div className="mt-0.5 font-mono text-sm sm:text-base font-extrabold tabular-nums text-sky-300">
                {records.bestTimeSec !== null ? formatDurationMMSS(records.bestTimeSec) : '--:--'}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="rounded-xl border border-amber-400/30 bg-amber-400/10 hover:bg-amber-400/20 px-3 py-2 text-center min-w-[84px] transition-colors cursor-pointer"
            >
              <div className="text-[10px] font-bold uppercase text-amber-200">Xếp hạng</div>
              <div className="mt-0.5 flex items-center justify-center">
                <Trophy className="w-4 h-4 text-amber-300" />
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Section 1: 3 Difficulty Tracks (Easy / Normal / Hard) */}
      <section aria-label="Phương thức chơi theo độ khó" className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-sky-200">
            1. Chơi theo cấp độ (30 màn mỗi cấp độ)
          </h3>
          <span className="text-[11px] font-semibold text-slate-400">
            Hướng trượt ô &amp; thử thách tăng dần
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {trackIds.map((tid) => {
            const meta = DIFFICULTY_TRACK_META[tid];
            const prog = tracksProgress[tid];
            const doneCount = Object.values(prog.levels).filter((l) => l.completed).length;
            const continueLvl = Math.min(30, prog.currentLevelId || prog.highestUnlockedLevel);
            const Icon = tid === 'easy' ? Shield : tid === 'normal' ? Zap : Swords;

            return (
              <div
                key={tid}
                className={`rounded-2xl border ${meta.cardBorderClass} bg-gradient-to-b ${meta.gradientClass} p-4 flex flex-col justify-between gap-3.5 shadow-lg`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-extrabold ${meta.badgeClass}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{meta.title}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-amber-300">
                      <Star className="w-3.5 h-3.5 fill-amber-300" />
                      {prog.totalStars}/90
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed min-h-[48px]">
                    {meta.description}
                  </p>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
                      <span>Tiến độ: {doneCount}/30 màn</span>
                      <span>Đang mở: Màn {prog.highestUnlockedLevel}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-950/65 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          tid === 'easy'
                            ? 'bg-emerald-400'
                            : tid === 'normal'
                            ? 'bg-sky-400'
                            : 'bg-rose-400'
                        }`}
                        style={{ width: `${Math.round((doneCount / 30) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onStartTrackLevel(tid, continueLvl)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Chơi Màn {continueLvl}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTrackLevelSelect(tid)}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2.5 text-xs font-bold rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 text-white transition-colors cursor-pointer"
                    title="Chọn màn trong cấp độ này"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Chọn màn</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: Special Modes & Custom Free Play */}
      <section aria-label="Phương thức chơi đặc biệt và tùy chỉnh" className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-sky-200">
            2. Phương thức chơi mở rộng &amp; Tùy chọn cách chơi
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Campaign + Survival Cards */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            {/* Campaign 100 */}
            <div className="rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#232A16]/85 via-[#0E2636] to-[#081924] p-4 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-amber-300">
                    <Crown className="w-4 h-4" />
                    <span>Chiến dịch 100 Màn</span>
                  </span>
                  <span className="font-mono text-xs font-bold text-amber-200">
                    {completedCampaignLevels}/100 · {campaignProgress.totalStars}★
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Hành trình 7 chương với bàn đặc biệt, giới hạn lượt đi và các màn Boss.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onStartCampaignLevel(continueCampaignLevelId)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Chơi tiếp Màn {continueCampaignLevelId}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenCampaignLevelSelect}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 text-white transition-colors cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>7 Chương</span>
                </button>
              </div>
            </div>

            {/* Survival */}
            <div className="rounded-2xl border border-rose-400/35 bg-gradient-to-br from-rose-950/60 via-[#0E2636] to-[#081924] p-4 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-rose-300">
                    <Flame className="w-4 h-4" />
                    <span>Chế độ Sinh tồn</span>
                  </span>
                  <span className="font-mono text-xs font-bold text-rose-200">
                    Kỷ lục: {records.bestSurvivalStreak} vòng
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Vượt qua từng vòng liên tiếp với thời gian thưởng cộng dồn không ngừng nghỉ.
                </p>
              </div>
              <button
                type="button"
                onClick={onStartSurvival}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl bg-rose-500 hover:bg-rose-400 text-white transition-colors cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Bắt đầu Sinh tồn</span>
              </button>
            </div>
          </div>

          {/* Customizable Classic Free Play */}
          <div className="lg:col-span-7 rounded-2xl border border-sky-400/35 bg-gradient-to-br from-[#103247] via-[#0B2333] to-[#081824] p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/20 border border-sky-400/35 flex items-center justify-center text-sky-300">
                    <Gamepad2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-extrabold text-white">
                      Chơi Tự Do (Tùy chọn cách chơi)
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Chọn độ khó, chế độ tính giờ &amp; hướng bàn cờ theo sở thích
                    </p>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg border border-sky-400/30 bg-sky-500/10 text-sky-200">
                  {(freePortrait ? freeCfg.mobileRows : freeCfg.desktopRows)}×
                  {(freePortrait ? freeCfg.mobileCols : freeCfg.desktopCols)} ·{' '}
                  {freeCfg.distinctSprites} loài
                </span>
              </div>

              {/* Difficulty */}
              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">1. Độ khó bàn chơi</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(['easy', 'normal', 'hard', 'challenge'] as PikachuDifficulty[]).map((d) => {
                    const cfg = PIKACHU_DIFFICULTIES[d];
                    const selected = freeDifficulty === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setFreeDifficulty(d)}
                        className={`px-2.5 py-2 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${
                          selected
                            ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                            : 'border-white/15 bg-slate-950/45 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {cfg.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Play Style (Basic Relax vs Timed Arcade) */}
              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">2. Cách chơi</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFreeBasicMode(true)}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      freeBasicMode
                        ? 'border-emerald-400 bg-emerald-500/15 text-emerald-100'
                        : 'border-white/15 bg-slate-950/45 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <InfinityIcon className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-extrabold">Cơ bản · Thư giãn</div>
                      <div className="text-[10.5px] text-slate-400 mt-0.5">
                        Không giới hạn giờ, bàn tĩnh, 8 gợi ý &amp; 12 đổi vị trí
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFreeBasicMode(false)}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      !freeBasicMode
                        ? 'border-sky-400 bg-sky-500/15 text-sky-100'
                        : 'border-white/15 bg-slate-950/45 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Clock className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-extrabold">Cổ điển · Tính giờ &amp; Trọng lực</div>
                      <div className="text-[10.5px] text-slate-400 mt-0.5">
                        {freeCfg.timeLimitSec !== null
                          ? `Đếm ngược ${formatDurationMMSS(freeCfg.timeLimitSec)} và hiệu ứng trượt ô`
                          : 'Bàn chơi có hiệu ứng trượt ô'}
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Orientation */}
              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">3. Bố cục màn hình</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFreePortrait(false)}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      !freePortrait
                        ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                        : 'border-white/15 bg-slate-950/45 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Bảng ngang (PC / Tablet)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFreePortrait(true)}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      freePortrait
                        ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                        : 'border-white/15 bg-slate-950/45 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Bảng dọc (Điện thoại)</span>
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onStartClassicFreePlay({
                  difficulty: freeDifficulty,
                  basicMode: freeBasicMode,
                  portraitBoard: freePortrait,
                })
              }
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-extrabold rounded-xl bg-gradient-to-b from-[#FDE047] to-[#FACC15] hover:from-[#FEF08A] hover:to-[#FDE047] text-slate-950 border border-amber-200 shadow-md cursor-pointer transition-all"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Bắt đầu Chơi Tự Do</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
