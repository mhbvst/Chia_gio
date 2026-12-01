import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Lock,
  Palette,
  RotateCcw,
  Settings,
  Trophy,
  X,
} from 'lucide-react';
import { formatSolitaireTime } from './SolitaireEngine';
import { CardBackSvg, PlayingCardSvg } from './SolitaireCards';
import { SOLITAIRE_ACHIEVEMENTS, getDefaultSolitaireSettings } from './SolitaireStorage';
import {
  SOLITAIRE_CARD_BACKS,
  SOLITAIRE_CARD_FACE_STYLES,
  SOLITAIRE_SHADOW_OPTIONS,
  SOLITAIRE_TABLE_THEMES,
  getSolitaireTableTheme,
} from './SolitaireThemes';
import type {
  SolitaireCardBack,
  SolitaireCardFaceStyle,
  SolitaireDrawMode,
  SolitaireGameMode,
  SolitaireRecycleLimit,
  SolitaireSettings,
  SolitaireShadowIntensity,
  SolitaireStats,
  SolitaireTableTheme,
} from './SolitaireTypes';

const ModalShell: React.FC<{
  title: string;
  icon: React.ReactNode;
  onClose: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ title, icon, onClose, maxWidthClass = 'max-w-2xl', children }) => (
  <div
    className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    role="dialog"
    aria-modal="true"
    onClick={onClose}
  >
    <div
      className={`w-full ${maxWidthClass} max-h-[90vh] flex flex-col rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-950/60">
        <div className="flex items-center gap-2.5 min-w-0">
          {icon}
          <h3 className="text-base sm:text-lg font-extrabold text-white truncate">
            {title}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-4 sm:p-5 overflow-y-auto space-y-4">{children}</div>
    </div>
  </div>
);

export const SolitaireStatsModal: React.FC<{
  stats: SolitaireStats;
  onClose: () => void;
}> = ({ stats, onClose }) => {
  const winRate =
    stats.totalPlayed > 0
      ? Math.round((stats.totalWins / stats.totalPlayed) * 100)
      : 0;
  const draw1Rate =
    stats.draw1Played > 0
      ? Math.round((stats.draw1Wins / stats.draw1Played) * 100)
      : 0;
  const draw3Rate =
    stats.draw3Played > 0
      ? Math.round((stats.draw3Wins / stats.draw3Played) * 100)
      : 0;

  return (
    <ModalShell
      title="Thống kê cá nhân Solitaire"
      icon={<BarChart3 className="w-5 h-5 text-amber-400" />}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
          <div className="text-[11px] font-bold text-slate-400 uppercase">Tổng số ván</div>
          <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-white">
            {stats.totalPlayed}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
          <div className="text-[11px] font-bold text-slate-400 uppercase">Số ván thắng</div>
          <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-emerald-400">
            {stats.totalWins}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
          <div className="text-[11px] font-bold text-slate-400 uppercase">Tỷ lệ thắng</div>
          <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-sky-400">
            {winRate}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
          <div className="text-[11px] font-bold text-slate-400 uppercase">Điểm cao nhất</div>
          <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-amber-300">
            {stats.bestScore.toLocaleString('vi-VN')}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3.5 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-300">Nhanh nhất</span>
          <span className="font-mono text-base font-extrabold tabular-nums text-sky-300">
            {stats.bestTimeSec !== null ? formatSolitaireTime(stats.bestTimeSec) : '--:--'}
          </span>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3.5 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-300">Ít nước nhất</span>
          <span className="font-mono text-base font-extrabold tabular-nums text-emerald-300">
            {stats.bestMoves !== null ? `${stats.bestMoves} nước` : '--'}
          </span>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3.5 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-300">Chuỗi thắng (Hiện / Cao)</span>
          <span className="font-mono text-base font-extrabold tabular-nums text-amber-300">
            {stats.currentStreak} / {stats.bestStreak}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 space-y-1.5">
          <div className="text-xs font-extrabold text-emerald-300">Chế độ Rút 1 lá (Draw 1)</div>
          <div className="text-sm font-mono tabular-nums text-slate-200">
            Thắng {stats.draw1Wins} / {stats.draw1Played} ván ({draw1Rate}%)
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 space-y-1.5">
          <div className="text-xs font-extrabold text-amber-300">Chế độ Rút 3 lá (Draw 3)</div>
          <div className="text-sm font-mono tabular-nums text-slate-200">
            Thắng {stats.draw3Wins} / {stats.draw3Played} ván ({draw3Rate}%)
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-slate-300">
          Daily Challenge đã hoàn thành: <strong className="text-white">{stats.dailyCompletedDates.length}</strong> ngày
        </span>
        <span className="font-mono font-bold tabular-nums text-slate-300">
          Tổng điểm Vegas tích lũy:{' '}
          <strong className={stats.vegasNetBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
            {stats.vegasNetBalance >= 0 ? `+$${stats.vegasNetBalance}` : `-$${Math.abs(stats.vegasNetBalance)}`}
          </strong>
        </span>
      </div>
    </ModalShell>
  );
};

export const SolitaireAchievementsModal: React.FC<{
  stats: SolitaireStats;
  onClose: () => void;
}> = ({ stats, onClose }) => {
  const unlockedSet = new Set(stats.unlockedAchievements);

  return (
    <ModalShell
      title={`Thành tựu Solitaire (${unlockedSet.size}/${SOLITAIRE_ACHIEVEMENTS.length})`}
      icon={<Award className="w-5 h-5 text-amber-400" />}
      onClose={onClose}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {SOLITAIRE_ACHIEVEMENTS.map((ach) => {
          const unlocked = unlockedSet.has(ach.id);
          return (
            <div
              key={ach.id}
              className={`rounded-xl border p-3.5 flex items-start gap-3 ${
                unlocked
                  ? 'border-amber-400/40 bg-amber-400/10'
                  : 'border-slate-800 bg-slate-950/50 opacity-75'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  unlocked
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-500'
                }`}
              >
                {unlocked ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white">{ach.title}</div>
                <div className="mt-0.5 text-xs text-slate-300 leading-relaxed">
                  {ach.description}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
};

export const SolitaireLeaderboardModal: React.FC<{
  stats: SolitaireStats;
  onClose: () => void;
}> = ({ stats, onClose }) => {
  const [filterMode, setFilterMode] = useState<'all' | SolitaireGameMode>('all');
  const [filterDraw, setFilterDraw] = useState<'all' | SolitaireDrawMode>('all');

  const modeLabel: Record<SolitaireGameMode, string> = {
    classic: 'Classic',
    timed: 'Tính giờ',
    speed: 'Tốc độ',
    vegas: 'Vegas',
    daily: 'Daily',
  };

  const rows = stats.leaderboard.filter((row) => {
    if (filterMode !== 'all' && row.gameMode !== filterMode) return false;
    if (filterDraw !== 'all' && row.drawMode !== filterDraw) return false;
    return true;
  });

  return (
    <ModalShell
      title="Bảng xếp hạng kỷ lục"
      icon={<Trophy className="w-5 h-5 text-amber-400" />}
      onClose={onClose}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'classic', 'timed', 'speed', 'vegas', 'daily'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setFilterMode(m)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                filterMode === m
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {m === 'all' ? 'Tất cả chế độ' : modeLabel[m]}
            </button>
          ))}
        </div>

        <div className="flex gap-1.5">
          {(['all', 1, 3] as const).map((d) => (
            <button
              key={String(d)}
              type="button"
              onClick={() => setFilterDraw(d)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                filterDraw === d
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {d === 'all' ? 'Mọi kiểu rút' : `Rút ${d} lá`}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-8 text-center text-sm text-slate-400">
          Chưa có kỷ lục nào khớp bộ lọc. Hãy hoàn thành ván Solitaire đầu tiên để ghi tên lên bảng!
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase font-bold">
              <tr>
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Người chơi</th>
                <th className="px-3 py-2.5">Chế độ</th>
                <th className="px-3 py-2.5">Điểm</th>
                <th className="px-3 py-2.5">Thời gian</th>
                <th className="px-3 py-2.5">Nước</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 bg-slate-900/60">
              {rows.slice(0, 20).map((entry, idx) => (
                <tr key={entry.id} className="hover:bg-slate-800/40">
                  <td className="px-3 py-2.5 font-mono font-bold text-amber-300">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2.5 font-bold text-white">
                    {entry.playerName}
                  </td>
                  <td className="px-3 py-2.5 text-slate-300">
                    {modeLabel[entry.gameMode]} · Rút {entry.drawMode}
                  </td>
                  <td className="px-3 py-2.5 font-mono font-extrabold tabular-nums text-emerald-300">
                    {entry.score.toLocaleString('vi-VN')}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-sky-300">
                    {formatSolitaireTime(entry.timeSec)}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-slate-300">
                    {entry.moves}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ModalShell>
  );
};

export interface SolitaireThemeDraft {
  tableTheme: SolitaireTableTheme;
  cardBack: SolitaireCardBack;
  cardFaceStyle: SolitaireCardFaceStyle;
  cardShadowIntensity: SolitaireShadowIntensity;
  cardEffectsEnabled: boolean;
  animationsEnabled: boolean;
}

export const SolitaireThemeCollectionModal: React.FC<{
  settings: SolitaireSettings;
  onApplyTheme: (patch: SolitaireThemeDraft) => void;
  onClose: () => void;
}> = ({ settings, onApplyTheme, onClose }) => {
  const [draft, setDraft] = useState<SolitaireThemeDraft>({
    tableTheme: settings.tableTheme,
    cardBack: settings.cardBack,
    cardFaceStyle: settings.cardFaceStyle,
    cardShadowIntensity: settings.cardShadowIntensity,
    cardEffectsEnabled: settings.cardEffectsEnabled,
    animationsEnabled: settings.animationsEnabled,
  });

  const previewTable = useMemo(
    () => getSolitaireTableTheme(draft.tableTheme),
    [draft.tableTheme]
  );

  const handleApplyAndClose = () => {
    onApplyTheme(draft);
    onClose();
  };

  return (
    <ModalShell
      title="Bộ sưu tập giao diện & Tùy biến bộ bài"
      icon={<Palette className="w-5 h-5 text-amber-400" />}
      onClose={onClose}
      maxWidthClass="max-w-4xl"
    >
      {/* LIVE PREVIEW STAGE */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
            Xem trước trực tiếp trên bàn bài
          </span>
          <span className="text-[11px] text-slate-400">
            Thay đổi giao diện không làm mất ván đang chơi
          </span>
        </div>

        <div
          className={`rounded-2xl border ${previewTable.borderClass} p-4 sm:p-5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-4 shadow-inner`}
          style={{ background: previewTable.tableGradientStyle }}
        >
          <div className="w-14 sm:w-[74px] aspect-[5/7]">
            <PlayingCardSvg
              suit="spades"
              rank={1}
              faceUp={false}
              cardBack={draft.cardBack}
              cardFaceStyle={draft.cardFaceStyle}
              shadowIntensity={draft.cardShadowIntensity}
              cardEffectsEnabled={draft.cardEffectsEnabled}
            />
          </div>
          <div className="w-14 sm:w-[74px] aspect-[5/7]">
            <PlayingCardSvg
              suit="spades"
              rank={1}
              faceUp={true}
              cardBack={draft.cardBack}
              cardFaceStyle={draft.cardFaceStyle}
              shadowIntensity={draft.cardShadowIntensity}
              cardEffectsEnabled={draft.cardEffectsEnabled}
              interactive
            />
          </div>
          <div className="w-14 sm:w-[74px] aspect-[5/7]">
            <PlayingCardSvg
              suit="hearts"
              rank={13}
              faceUp={true}
              cardBack={draft.cardBack}
              cardFaceStyle={draft.cardFaceStyle}
              shadowIntensity={draft.cardShadowIntensity}
              cardEffectsEnabled={draft.cardEffectsEnabled}
              interactive
            />
          </div>
          <div className="w-14 sm:w-[74px] aspect-[5/7]">
            <PlayingCardSvg
              suit="diamonds"
              rank={12}
              faceUp={true}
              cardBack={draft.cardBack}
              cardFaceStyle={draft.cardFaceStyle}
              shadowIntensity={draft.cardShadowIntensity}
              cardEffectsEnabled={draft.cardEffectsEnabled}
              interactive
            />
          </div>
          <div className="w-14 sm:w-[74px] aspect-[5/7]">
            <PlayingCardSvg
              suit="clubs"
              rank={11}
              faceUp={true}
              cardBack={draft.cardBack}
              cardFaceStyle={draft.cardFaceStyle}
              shadowIntensity={draft.cardShadowIntensity}
              cardEffectsEnabled={draft.cardEffectsEnabled}
              interactive
            />
          </div>
          <div className="w-14 sm:w-[74px] aspect-[5/7]">
            <PlayingCardSvg
              suit="hearts"
              rank={10}
              faceUp={true}
              cardBack={draft.cardBack}
              cardFaceStyle={draft.cardFaceStyle}
              shadowIntensity={draft.cardShadowIntensity}
              cardEffectsEnabled={draft.cardEffectsEnabled}
              selected
            />
          </div>
        </div>
      </div>

      {/* 1. CARD FACE STYLE */}
      <div className="space-y-2 pt-2 border-t border-slate-800">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
          Kiểu mặt trước quân bài (4 phong cách)
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {SOLITAIRE_CARD_FACE_STYLES.map((f) => {
            const active = draft.cardFaceStyle === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, cardFaceStyle: f.id }))}
                className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                  active
                    ? 'border-amber-400 bg-amber-400/10 ring-1 ring-amber-400'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white">{f.name}</span>
                  <span
                    className="w-4 h-4 rounded border border-slate-400 shrink-0"
                    style={{ backgroundColor: f.bgHex }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-400 leading-snug">{f.subtitle}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. CARD BACK COLLECTION (8 DESIGNS) */}
      <div className="space-y-2 pt-2 border-t border-slate-800">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
          Kiểu mặt sau quân bài (8 thiết kế cao cấp)
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {SOLITAIRE_CARD_BACKS.map((b) => {
            const active = draft.cardBack === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, cardBack: b.id }))}
                className={`rounded-xl border p-2.5 flex flex-col items-center text-center transition-all cursor-pointer ${
                  active
                    ? 'border-amber-400 bg-amber-400/10 ring-1 ring-amber-400'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                }`}
              >
                <div className="w-14 aspect-[5/7] rounded-md overflow-hidden shadow-md">
                  <CardBackSvg cardBack={b.id} className="w-full h-full" />
                </div>
                <div className="mt-2 text-xs font-extrabold text-white">{b.name}</div>
                <div className="mt-0.5 text-[10.5px] text-slate-400 leading-snug">
                  {b.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. TABLE FELT THEMES (5) */}
      <div className="space-y-2 pt-2 border-t border-slate-800">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
          Nền bàn chơi (5 chất liệu vải &amp; gỗ)
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SOLITAIRE_TABLE_THEMES.map((t) => {
            const active = draft.tableTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, tableTheme: t.id }))}
                className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                  active
                    ? 'border-amber-400 bg-amber-400/10 ring-1 ring-amber-400'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white">{t.name}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {t.swatches.map((hex, i) => (
                      <span
                        key={i}
                        className="w-3.5 h-3.5 rounded-sm border border-white/20"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
                <p className="mt-1 text-[11px] text-slate-400 leading-snug">{t.subtitle}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. SHADOW INTENSITY & ANIMATION / EFFECTS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800">
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-amber-300 uppercase">Độ đậm bóng đổ</div>
          <div className="grid grid-cols-3 gap-1.5">
            {SOLITAIRE_SHADOW_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({ ...prev, cardShadowIntensity: opt.id }))
                }
                className={`py-2 px-2 rounded-lg text-[11px] font-bold cursor-pointer ${
                  draft.cardShadowIntensity === opt.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {opt.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/50 px-3.5 py-2.5">
          <div>
            <div className="text-xs font-extrabold text-white">Hiệu ứng quân bài</div>
            <div className="text-[11px] text-slate-400">Nổi khi rê, viền chọn, lật 3D</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.cardEffectsEnabled}
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                cardEffectsEnabled: !prev.cardEffectsEnabled,
              }))
            }
            className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
              draft.cardEffectsEnabled ? 'bg-emerald-500' : 'bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                draft.cardEffectsEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/50 px-3.5 py-2.5">
          <div>
            <div className="text-xs font-extrabold text-white">Chế độ animation</div>
            <div className="text-[11px] text-slate-400">Chuyển động đặt &amp; rút bài</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.animationsEnabled}
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                animationsEnabled: !prev.animationsEnabled,
              }))
            }
            className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
              draft.animationsEnabled ? 'bg-emerald-500' : 'bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                draft.animationsEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* APPLY / CANCEL FOOTER */}
      <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
        >
          Hủy
        </button>
        <button
          type="button"
          onClick={() => onApplyTheme(draft)}
          className="px-4 py-2 rounded-xl border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-extrabold text-amber-200 cursor-pointer"
        >
          Áp dụng ngay
        </button>
        <button
          type="button"
          onClick={handleApplyAndClose}
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer shadow"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Áp dụng &amp; Đóng</span>
        </button>
      </div>
    </ModalShell>
  );
};

export const SolitaireSettingsModal: React.FC<{
  settings: SolitaireSettings;
  onUpdate: (next: SolitaireSettings) => void;
  onClose: () => void;
}> = ({ settings, onUpdate, onClose }) => {
  const toggleField = (
    key:
      | 'soundEnabled'
      | 'animationsEnabled'
      | 'cardEffectsEnabled'
      | 'doubleClickAutoMove'
      | 'highlightValidTargets'
      | 'showTimerAndScore'
  ) => {
    onUpdate({ ...settings, [key]: !settings[key] });
  };

  return (
    <ModalShell
      title="Cài đặt Solitaire"
      icon={<Settings className="w-5 h-5 text-amber-400" />}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="sol-player-name"
            className="block text-xs font-bold text-slate-300"
          >
            Tên người chơi (hiển thị trên bảng xếp hạng)
          </label>
          <input
            id="sol-player-name"
            type="text"
            maxLength={32}
            value={settings.playerName}
            onChange={(e) =>
              onUpdate({ ...settings, playerName: e.target.value })
            }
            className="w-full px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-300">Kiểu rút bài mặc định</div>
            <div className="grid grid-cols-2 gap-2">
              {([1, 3] as SolitaireDrawMode[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onUpdate({ ...settings, drawMode: d })}
                  className={`py-2 px-3 rounded-lg text-xs font-extrabold cursor-pointer ${
                    settings.drawMode === d
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Rút {d} lá
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-300">Giới hạn lật lại Stock</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'unlimited', label: 'Vô hạn' },
                  { id: 'three_passes', label: '3 vòng' },
                  { id: 'single_pass', label: '1 vòng' },
                ] as { id: SolitaireRecycleLimit; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdate({ ...settings, recycleLimit: opt.id })}
                  className={`py-2 px-2 rounded-lg text-xs font-bold cursor-pointer ${
                    settings.recycleLimit === opt.id
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Card Back Quick Selector inside Settings (syncs all face-down cards immediately) */}
        <div className="space-y-2 pt-2 border-t border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-300 uppercase">
              Mặt sau quân bài (cập nhật đồng bộ mọi lá úp)
            </span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {SOLITAIRE_CARD_BACKS.map((b) => {
              const active = settings.cardBack === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  title={b.name}
                  onClick={() => onUpdate({ ...settings, cardBack: b.id })}
                  className={`rounded-lg border p-1 flex flex-col items-center cursor-pointer transition-all ${
                    active
                      ? 'border-amber-400 bg-amber-400/15 ring-1 ring-amber-400'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                  }`}
                >
                  <div className="w-full aspect-[5/7] rounded overflow-hidden">
                    <CardBackSvg cardBack={b.id} className="w-full h-full" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-800">
          {(
            [
              {
                key: 'soundEnabled',
                label: 'Âm thanh chia bài & hiệu ứng',
                desc: 'Đồng bộ với cài đặt âm thanh toàn Góc thư giãn',
              },
              {
                key: 'cardEffectsEnabled',
                label: 'Hiệu ứng 3D lật bài, nổi hover & chọn bài',
                desc: 'Hiệu ứng thị giác cao cấp khi tương tác lá bài',
              },
              {
                key: 'animationsEnabled',
                label: 'Hiệu ứng chuyển động mượt',
                desc: 'Chuyển động rút bài và đặt bài vào cột',
              },
              {
                key: 'doubleClickAutoMove',
                label: 'Nhấp đúp tự đưa lên Foundation',
                desc: 'Nhấp đúp lá bài hợp lệ để chuyển nhanh lên cột A → K',
              },
              {
                key: 'highlightValidTargets',
                label: 'Gợi ý ô đích hợp lệ khi chọn/kéo',
                desc: 'Tô viền xanh nhẹ các cột có thể đặt lá bài đang giữ',
              },
              {
                key: 'showTimerAndScore',
                label: 'Hiển thị đồng hồ & điểm số trên bàn',
                desc: 'Ẩn bớt chỉ số nếu muốn chơi thư thái hoàn toàn',
              },
            ] as const
          ).map((item) => {
            const active = settings[item.key];
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/50 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white">{item.label}</div>
                  <div className="text-[11px] text-slate-400">{item.desc}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={active}
                  onClick={() => toggleField(item.key)}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                    active ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                      active ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={() => onUpdate(getDefaultSolitaireSettings())}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Khôi phục mặc định</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const SolitaireGuideModal: React.FC<{ onClose: () => void }> = ({
  onClose,
}) => (
  <ModalShell
    title="Hướng dẫn chơi Klondike Solitaire"
    icon={<BookOpen className="w-5 h-5 text-amber-400" />}
    onClose={onClose}
  >
    <div className="space-y-4 text-xs sm:text-sm text-slate-200 leading-relaxed">
      <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 space-y-1.5">
        <h4 className="font-extrabold text-amber-300">1. Mục tiêu trò chơi</h4>
        <p>
          Sắp xếp toàn bộ <strong>52 lá bài</strong> vào <strong>4 ô Foundation</strong> ở góc trên bên phải theo từng chất (Cơ ♥, Rô ♦, Chuồn ♣, Bích ♠) theo thứ tự tăng dần từ <strong>Át (A) → 2 → 3 → ... → Q → K</strong>.
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 space-y-1.5">
        <h4 className="font-extrabold text-emerald-300">2. Luật xếp 7 cột Tableau</h4>
        <ul className="list-disc pl-5 space-y-1">
          <li>Các lá bài trên Tableau phải xếp theo thứ tự <strong>giảm dần (K → Q → J → 10 → ... → 2 → A)</strong> và <strong>xen kẽ màu Đỏ – Đen</strong>.</li>
          <li><strong>Cột trống</strong> trên Tableau chỉ có thể đặt lá <strong>K (hoặc chuỗi bắt đầu bằng K)</strong>.</li>
          <li>Khi di chuyển hết các lá ngửa phía trên một lá úp, lá úp bên dưới sẽ tự động được lật mở.</li>
        </ul>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 space-y-1.5">
        <h4 className="font-extrabold text-sky-300">3. Chồng bài rút (Stock &amp; Waste) &amp; Chế độ</h4>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Rút 1 lá (Draw 1):</strong> Mỗi lần nhấn Stock rút 1 lá, dễ xoay bài và tỷ lệ thắng cao.</li>
          <li><strong>Rút 3 lá (Draw 3):</strong> Mỗi lần nhấn Stock rút 3 lá và chỉ lá trên cùng được sử dụng — thử thách chiến thuật cao hơn.</li>
          <li><strong>Chế độ Vegas:</strong> Bắt đầu với mức cược mô phỏng -$52 và nhận +$5 cho mỗi lá đưa lên Foundation (chỉ dùng điểm mô phỏng giải trí).</li>
          <li><strong>Auto Complete:</strong> Khi Stock &amp; Waste trống và mọi lá trên bàn đã lật ngửa, nút <em>Tự động hoàn thành</em> sẽ xuất hiện để đưa nhanh bài về đích.</li>
        </ul>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 space-y-1.5">
        <h4 className="font-extrabold text-amber-300">4. Thao tác &amp; Phím tắt</h4>
        <p>
          Hỗ trợ kéo thả mượt bằng chuột hoặc ngón tay, chạm chọn rồi chạm đích, hoặc <strong>nhấp đúp</strong> vào lá bài để đưa nhanh lên Foundation. Phím tắt: <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono">Ctrl+Z</kbd> Hoàn tác, <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono">Ctrl+Y</kbd> Làm lại, <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono">H</kbd> Gợi ý, <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono">Space</kbd> Rút bài, <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono">P</kbd> Tạm dừng.
        </p>
      </div>
    </div>
  </ModalShell>
);
