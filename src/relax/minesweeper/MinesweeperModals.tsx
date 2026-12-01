import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Palette,
  RotateCcw,
  Sliders,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  clampMasterConfig,
  formatTimeMMSS,
  getMaxMinesForBoard,
  MASTER_LIMITS,
} from './MineEngine';
import { AchievementBadgeIcon } from './MinesweeperIcons';
import { ACHIEVEMENT_CATALOG, getDefaultMinesweeperSettings } from './MinesweeperStorage';
import { MINESWEEPER_THEMES } from './MinesweeperThemes';
import type {
  MasterCustomConfig,
  MinesweeperDifficulty,
  MinesweeperSettings,
  MinesweeperStats,
} from './MinesweeperTypes';

const DIFF_LABELS: Record<MinesweeperDifficulty, string> = {
  beginner: 'Beginner · Dễ',
  intermediate: 'Intermediate · Trung bình',
  expert: 'Expert · Khó',
  master: 'Master · Chuyên gia',
  daily: 'Daily Challenge',
};

export const MinesweeperGuideModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hướng dẫn chơi Minesweeper"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border border-sky-400/25 bg-[#0B1D30] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#081523]">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-sky-400" />
            <h2 className="text-base font-extrabold font-display text-white">
              Hướng dẫn Dò Mìn (Minesweeper Classic)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75dvh] overflow-y-auto text-xs sm:text-sm text-slate-300 leading-relaxed">
          <div className="space-y-1.5">
            <h3 className="text-sm font-extrabold text-white">1. Mục tiêu trò chơi</h3>
            <p>
              Mở toàn bộ các ô an toàn trên bàn cờ mà không chạm phải ô chứa mìn. Mỗi con số từ{' '}
              <span className="font-mono font-bold text-sky-300">1–8</span> cho biết có chính xác bao nhiêu quả mìn nằm trong tối đa 8 ô liền kề xung quanh nó.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-extrabold text-white">2. Bảo vệ lượt đầu (First Click Safety)</h3>
            <p>
              Lượt mở đầu tiên không bao giờ trúng mìn. Với chế độ mặc định{' '}
              <span className="font-bold text-amber-300">First Click Zero</span>, ô đầu tiên và vùng lân cận sẽ trống để mở rộng vùng khởi đầu thuận lợi.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-extrabold text-white">3. Thao tác trên Máy tính &amp; Điện thoại</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong className="text-white">Máy tính:</strong> Chuột trái mở ô · Chuột phải cắm cờ đỏ hoặc đánh dấu nghi vấn (?) · Nhấn trực tiếp vào ô số đã cắm đủ cờ xung quanh để mở nhanh toàn bộ ô còn lại.
              </li>
              <li>
                <strong className="text-white">Điện thoại / Tablet:</strong> Chuyển công cụ{' '}
                <span className="font-semibold text-sky-300">Mở ô / Cắm cờ / Nghi vấn</span> phía trên bàn cờ, hoặc chạm giữ nhẹ một ô khoảng 0.4 giây để cắm cờ nhanh.
              </li>
              <li>
                <strong className="text-white">Phím tắt:</strong> <span className="font-mono">Esc / P</span> Tạm dừng ·{' '}
                <span className="font-mono">H</span> Gợi ý · <span className="font-mono">F</span> Đổi công cụ cắm cờ ·{' '}
                <span className="font-mono">R</span> Tạo bàn mới.
              </li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-extrabold text-white">4. Gợi ý thông minh</h3>
            <p>
              Hệ thống gợi ý phân tích trực tiếp ràng buộc số liệu đang mở để chỉ ra ô{' '}
              <span className="text-emerald-300 font-semibold">chắc chắn an toàn</span> hoặc{' '}
              <span className="text-amber-300 font-semibold">chắc chắn là mìn</span> kèm lời giải thích logic, không bao giờ đoán ngẫu nhiên.
            </p>
          </div>
        </div>

        <div className="flex justify-end px-5 py-3.5 border-t border-white/10 bg-[#081523]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
};

export const MinesweeperStatsModal: React.FC<{
  open: boolean;
  stats: MinesweeperStats;
  onClose: () => void;
}> = ({ open, stats, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const winRate =
    stats.totalPlayed > 0
      ? Math.round((stats.totalWins / stats.totalPlayed) * 100)
      : 0;
  const unlockedCount = Object.keys(stats.achievements).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Thống kê và Thành tựu Minesweeper"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-sky-400/25 bg-[#0B1D30] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#081523]">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-extrabold font-display text-white">
                Thống kê &amp; Thành tựu cá nhân
              </h2>
              <p className="text-xs text-slate-400">
                Ghi nhận thực tế từ các ván đã hoàn thành
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thống kê"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[76dvh] overflow-y-auto">
          {/* Overall Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="rounded-xl border border-white/10 bg-[#091727] p-3 text-center">
              <div className="text-[11px] font-bold text-slate-400">Tổng ván</div>
              <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-white">
                {stats.totalPlayed}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#091727] p-3 text-center">
              <div className="text-[11px] font-bold text-slate-400">Thắng / Thua</div>
              <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-emerald-300">
                {stats.totalWins}/{stats.totalLosses}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#091727] p-3 text-center">
              <div className="text-[11px] font-bold text-slate-400">Tỷ lệ thắng</div>
              <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-sky-300">
                {winRate}%
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#091727] p-3 text-center">
              <div className="text-[11px] font-bold text-slate-400">Điểm cao nhất</div>
              <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-amber-300">
                {stats.bestScore.toLocaleString('vi-VN')}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#091727] p-3 text-center col-span-2 sm:col-span-1">
              <div className="text-[11px] font-bold text-slate-400">Lượt gợi ý</div>
              <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-slate-200">
                {stats.totalHintsUsed}
              </div>
            </div>
          </div>

          {/* Per-difficulty Breakdown */}
          <div className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-200">
              Thành tích theo cấp độ
            </h3>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#091727]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">Chế độ</th>
                    <th className="py-2.5 px-3 font-bold text-right">Đã chơi</th>
                    <th className="py-2.5 px-3 font-bold text-right">Thắng</th>
                    <th className="py-2.5 px-3 font-bold text-right">Nhanh nhất</th>
                    <th className="py-2.5 px-3 font-bold text-right">Điểm cao</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                  {(['beginner', 'intermediate', 'expert', 'master', 'daily'] as MinesweeperDifficulty[]).map(
                    (d) => {
                      const rec = stats.byDifficulty[d];
                      return (
                        <tr key={d} className="hover:bg-white/5">
                          <td className="py-2.5 px-3 font-sans font-bold text-white">
                            {DIFF_LABELS[d]}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-300">{rec.played}</td>
                          <td className="py-2.5 px-3 text-right text-emerald-300 font-bold">
                            {rec.wins}
                          </td>
                          <td className="py-2.5 px-3 text-right text-sky-300">
                            {rec.bestTimeSec !== null ? formatTimeMMSS(rec.bestTimeSec) : '--:--'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-amber-300">
                            {rec.bestScore > 0 ? rec.bestScore.toLocaleString('vi-VN') : '0'}
                          </td>
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Achievements */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-200">
                Thành tựu ({unlockedCount}/{ACHIEVEMENT_CATALOG.length})
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ACHIEVEMENT_CATALOG.map((ach) => {
                const unlocked = Boolean(stats.achievements[ach.id]);
                return (
                  <div
                    key={ach.id}
                    className={`rounded-xl border p-3 flex items-start gap-3 ${
                      unlocked
                        ? 'border-amber-400/40 bg-amber-400/10'
                        : 'border-white/10 bg-[#091727] opacity-70'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                        unlocked
                          ? 'border-amber-300/40 bg-amber-400/15'
                          : 'border-white/10 bg-slate-900'
                      }`}
                    >
                      <AchievementBadgeIcon id={ach.id} unlocked={unlocked} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-white">
                          {ach.title}
                        </span>
                        {unlocked && (
                          <span className="text-[10px] font-bold text-amber-300">
                            Đã đạt
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-300 leading-snug">
                        {ach.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const MinesweeperLeaderboardModal: React.FC<{
  open: boolean;
  stats: MinesweeperStats;
  initialTab?: MinesweeperDifficulty;
  onClose: () => void;
}> = ({ open, stats, initialTab = 'beginner', onClose }) => {
  const [tab, setTab] = useState<MinesweeperDifficulty>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const entries = stats.leaderboard
    .filter((e) => e.difficulty === tab)
    .sort((a, b) => (a.timeSec !== b.timeSec ? a.timeSec - b.timeSec : b.score - a.score));

  const tabs: { id: MinesweeperDifficulty; label: string }[] = [
    { id: 'beginner', label: 'Beginner' },
    { id: 'intermediate', label: 'Intermediate' },
    { id: 'expert', label: 'Expert' },
    { id: 'master', label: 'Master' },
    { id: 'daily', label: 'Daily' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bảng xếp hạng Minesweeper"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border border-amber-400/25 bg-[#0B1D30] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#081523]">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="text-base font-extrabold font-display text-white">
              Bảng xếp hạng Minesweeper
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng xếp hạng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#081523] border border-white/10">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex-1 min-w-[78px] py-1.5 px-2.5 text-xs font-extrabold rounded-lg transition-colors cursor-pointer ${
                  tab === t.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="max-h-[55dvh] overflow-y-auto rounded-xl border border-white/10 bg-[#091727]">
            {entries.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-400">
                Chưa có thành tích chiến thắng nào ở chế độ này. Hãy hoàn thành một ván để ghi danh!
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">#</th>
                    <th className="py-2.5 px-3 font-bold">Người chơi</th>
                    <th className="py-2.5 px-3 font-bold text-right">Bàn</th>
                    <th className="py-2.5 px-3 font-bold text-right">Thời gian</th>
                    <th className="py-2.5 px-3 font-bold text-right">Điểm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                  {entries.map((entry, idx) => (
                    <tr key={entry.id} className="hover:bg-white/5">
                      <td className="py-2.5 px-3 font-bold text-amber-300">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-sans font-semibold text-white">
                        {entry.playerName}
                        {entry.dateKey && (
                          <span className="ml-2 font-mono text-[10px] text-slate-400">
                            {entry.dateKey}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-300">
                        {entry.cols}×{entry.rows}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-sky-300">
                        {formatTimeMMSS(entry.timeSec)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-emerald-300">
                        {entry.score.toLocaleString('vi-VN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const MinesweeperSettingsModal: React.FC<{
  open: boolean;
  settings: MinesweeperSettings;
  onClose: () => void;
  onSave: (next: MinesweeperSettings) => void;
}> = ({ open, settings, onClose, onSave }) => {
  const [draft, setDraft] = useState<MinesweeperSettings>(settings);

  useEffect(() => {
    if (open) setDraft(settings);
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt Minesweeper"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-sky-400/25 bg-[#0B1D30] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#081523]">
          <div className="flex items-center gap-2.5">
            <Palette className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="text-base font-extrabold font-display text-white">
                Giao diện &amp; Cài đặt trò chơi
              </h2>
              <p className="text-xs text-slate-400">
                Thay đổi giao diện bàn chơi ngay lập tức mà không làm mất ván đang chơi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[74dvh] overflow-y-auto">
          {/* 6 Themes Selector with Visual Preview */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-sky-200">
              Chọn phong cách bàn chơi (6 Themes)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {MINESWEEPER_THEMES.map((t) => {
                const selected = draft.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, theme: t.id }))}
                    className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-amber-400 bg-amber-400/15 ring-1 ring-amber-400/40'
                        : 'border-white/10 bg-[#091727] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-white">{t.name}</span>
                      <div className="flex items-center gap-1">
                        {t.previewSwatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-3 h-3 rounded-sm border border-white/25"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-300 line-clamp-1">
                      {t.subtitle}
                    </div>
                    {/* Mini live grid swatch preview */}
                    <div
                      className={`mt-2.5 inline-grid grid-cols-4 gap-[2px] p-1 rounded-md ${t.gridBgClass}`}
                    >
                      <span
                        className={`w-5 h-5 flex items-center justify-center text-[10px] font-mono font-extrabold ${t.cellBorderRadiusClass} ${t.revealedCellClass} ${t.numberColors[1]}`}
                      >
                        1
                      </span>
                      <span
                        className={`w-5 h-5 flex items-center justify-center text-[10px] font-mono font-extrabold ${t.cellBorderRadiusClass} ${t.revealedCellClass} ${t.numberColors[2]}`}
                      >
                        2
                      </span>
                      <span
                        className={`w-5 h-5 flex items-center justify-center text-[10px] font-mono font-extrabold ${t.cellBorderRadiusClass} ${t.revealedCellClass} ${t.numberColors[3]}`}
                      >
                        3
                      </span>
                      <span
                        className={`w-5 h-5 ${t.cellBorderRadiusClass} ${t.unrevealedCellClass}`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gameplay & Audio Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
              }
              className="flex items-center justify-between gap-3 p-3 rounded-xl border border-white/10 bg-[#091727] hover:border-white/25 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                {draft.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-sky-400" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
                <span>Âm thanh hiệu ứng</span>
              </div>
              <span className="font-mono text-xs font-bold text-sky-300">
                {draft.soundEnabled ? 'Bật' : 'Tắt'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  animationsEnabled: !prev.animationsEnabled,
                }))
              }
              className="flex items-center justify-between gap-3 p-3 rounded-xl border border-white/10 bg-[#091727] hover:border-white/25 text-left cursor-pointer"
            >
              <div className="text-xs font-bold text-white">Hiệu ứng chuyển động ô</div>
              <span className="font-mono text-xs font-bold text-sky-300">
                {draft.animationsEnabled ? 'Bật' : 'Tắt'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  enableQuestionMark: !prev.enableQuestionMark,
                }))
              }
              className="flex items-center justify-between gap-3 p-3 rounded-xl border border-white/10 bg-[#091727] hover:border-white/25 text-left cursor-pointer"
            >
              <div className="text-xs font-bold text-white">Cho phép dấu nghi vấn (?)</div>
              <span className="font-mono text-xs font-bold text-sky-300">
                {draft.enableQuestionMark ? 'Bật' : 'Tắt'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  firstClickPolicy: prev.firstClickPolicy === 'zero' ? 'safe' : 'zero',
                }))
              }
              className="flex items-center justify-between gap-3 p-3 rounded-xl border border-white/10 bg-[#091727] hover:border-white/25 text-left cursor-pointer"
            >
              <div>
                <div className="text-xs font-bold text-white">Bảo vệ lượt đầu</div>
                <div className="text-[10.5px] text-slate-400">
                  {draft.firstClickPolicy === 'zero'
                    ? 'First Click Zero (mở rộng vùng trống)'
                    : 'First Click Safe (ô đầu an toàn)'}
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
                {draft.firstClickPolicy === 'zero' ? 'Zero' : 'Safe'}
              </span>
            </button>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#091727] p-3">
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              Tên người chơi lưu bảng xếp hạng
            </label>
            <input
              type="text"
              maxLength={28}
              value={draft.playerName}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, playerName: e.target.value }))
              }
              placeholder="Nhập tên của bạn..."
              className="w-full px-3 py-2 text-xs font-semibold rounded-lg bg-[#050E18] border border-white/15 text-white focus:outline-none focus:border-sky-400"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-white/10 bg-[#081523]">
          <button
            type="button"
            onClick={() => setDraft(getDefaultMinesweeperSettings())}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Khôi phục mặc định</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => {
                onSave({
                  ...draft,
                  playerName: draft.playerName.trim() || 'Kỹ thuật viên',
                });
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Áp dụng</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const MinesweeperMasterModal: React.FC<{
  open: boolean;
  initialConfig: MasterCustomConfig;
  firstClickPolicy: 'zero' | 'safe';
  onClose: () => void;
  onStart: (cfg: MasterCustomConfig) => void;
}> = ({ open, initialConfig, firstClickPolicy, onClose, onStart }) => {
  const [rows, setRows] = useState<number>(initialConfig.rows);
  const [cols, setCols] = useState<number>(initialConfig.cols);
  const [mines, setMines] = useState<number>(initialConfig.mines);
  const [timeLimitSec, setTimeLimitSec] = useState<number | null>(
    initialConfig.timeLimitSec
  );
  const [allowHints, setAllowHints] = useState<boolean>(initialConfig.allowHints);

  useEffect(() => {
    if (open) {
      setRows(initialConfig.rows);
      setCols(initialConfig.cols);
      setMines(initialConfig.mines);
      setTimeLimitSec(initialConfig.timeLimitSec);
      setAllowHints(initialConfig.allowHints);
    }
  }, [open, initialConfig]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const safeRows = Math.max(MASTER_LIMITS.minRows, Math.min(MASTER_LIMITS.maxRows, rows));
  const safeCols = Math.max(MASTER_LIMITS.minCols, Math.min(MASTER_LIMITS.maxCols, cols));
  const maxMines = getMaxMinesForBoard(safeRows, safeCols, firstClickPolicy);
  const safeMines = Math.max(1, Math.min(maxMines, mines));
  const densityPct = Math.round((safeMines / (safeRows * safeCols)) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cấu hình chế độ Master"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-sky-400/25 bg-[#0B1D30] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#081523]">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-extrabold font-display text-white">
                Master · Tùy chỉnh nâng cao
              </h2>
              <p className="text-xs text-slate-400">
                Thiết lập kích thước, số lượng mìn và thử thách
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Số hàng ({MASTER_LIMITS.minRows}–{MASTER_LIMITS.maxRows})
              </label>
              <input
                type="number"
                min={MASTER_LIMITS.minRows}
                max={MASTER_LIMITS.maxRows}
                value={rows}
                onChange={(e) => setRows(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono font-bold rounded-xl bg-[#071320] border border-white/15 text-white focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Số cột ({MASTER_LIMITS.minCols}–{MASTER_LIMITS.maxCols})
              </label>
              <input
                type="number"
                min={MASTER_LIMITS.minCols}
                max={MASTER_LIMITS.maxCols}
                value={cols}
                onChange={(e) => setCols(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono font-bold rounded-xl bg-[#071320] border border-white/15 text-white focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-1">
              <span>Số lượng mìn (1–{maxMines})</span>
              <span className="font-mono text-amber-300">Mật độ: {densityPct}%</span>
            </div>
            <input
              type="number"
              min={1}
              max={maxMines}
              value={mines}
              onChange={(e) => setMines(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono font-bold rounded-xl bg-[#071320] border border-white/15 text-white focus:outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <div className="text-xs font-bold text-slate-300 mb-1.5">
              Giới hạn thời gian
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: 'Không giới hạn', val: null },
                { label: '3 phút', val: 180 },
                { label: '5 phút', val: 300 },
                { label: '10 phút', val: 600 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setTimeLimitSec(opt.val)}
                  className={`py-2 px-2 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                    timeLimitSec === opt.val
                      ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                      : 'border-white/15 bg-[#071320] text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAllowHints((v) => !v)}
            className="w-full flex items-center justify-between p-3 rounded-xl border border-white/15 bg-[#071320] hover:border-white/25 text-left cursor-pointer"
          >
            <div>
              <div className="text-xs font-bold text-white">Cho phép dùng Gợi ý</div>
              <div className="text-[11px] text-slate-400">
                Tắt gợi ý để tăng tính thử thách thuần túy
              </div>
            </div>
            <span className="font-mono text-xs font-bold text-sky-300">
              {allowHints ? 'Có (3 lượt)' : 'Không'}
            </span>
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-white/10 bg-[#081523]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => {
              const clamped = clampMasterConfig(
                {
                  rows: safeRows,
                  cols: safeCols,
                  mines: safeMines,
                  timeLimitSec,
                  allowHints,
                },
                firstClickPolicy
              );
              onStart(clamped);
            }}
            className="px-4 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
          >
            Bắt đầu ván Master
          </button>
        </div>
      </div>
    </div>
  );
};
