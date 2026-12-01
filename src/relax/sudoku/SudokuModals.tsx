import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Palette,
  Play,
  RotateCcw,
  Settings,
  Trophy,
  X,
} from 'lucide-react';
import {
  formatSudokuTime,
  getSudokuDailyDateKey,
  SUDOKU_DIFFICULTIES,
} from './SudokuEngine';
import { SudokuAchievementIcon } from './SudokuIcons';
import { SUDOKU_ACHIEVEMENTS, getDefaultSudokuSettings } from './SudokuStorage';
import { SUDOKU_THEMES } from './SudokuThemes';
import type {
  SudokuDifficulty,
  SudokuDigitSize,
  SudokuSettings,
  SudokuStats,
} from './SudokuTypes';

const MODAL_BACKDROP =
  'fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4';
const MODAL_CARD =
  'w-full max-w-2xl max-h-[88vh] overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0B1C2E] text-slate-100 shadow-2xl flex flex-col';

const DIFF_ORDER: SudokuDifficulty[] = ['easy', 'medium', 'hard', 'expert', 'master'];

export const SudokuGuideModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className={MODAL_BACKDROP} role="dialog" aria-modal="true" aria-label="Hướng dẫn chơi Sudoku">
    <div className={MODAL_CARD}>
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-5 h-5 text-sky-400" />
          <h3 className="text-base font-extrabold font-display text-white">
            Hướng dẫn chơi Sudoku Cổ Điển
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-5 overflow-y-auto space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2">
          <h4 className="font-extrabold text-sky-300">1. Luật chơi cơ bản</h4>
          <ul className="list-disc pl-5 space-y-1">
            <li>Điền các chữ số từ <strong>1 đến 9</strong> vào bảng lưới 9×9 ô.</li>
            <li>Mỗi <strong>hàng ngang</strong> phải có đủ các số 1–9, không trùng lặp.</li>
            <li>Mỗi <strong>cột dọc</strong> phải có đủ các số 1–9, không trùng lặp.</li>
            <li>Mỗi <strong>vùng 3×3</strong> (được viền đậm) phải có đủ các số 1–9, không trùng lặp.</li>
          </ul>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2">
          <h4 className="font-extrabold text-amber-300">2. Ghi chú (Notes) & Gợi ý logic</h4>
          <ul className="list-disc pl-5 space-y-1">
            <li>Bật <strong>Ghi chú (Notes)</strong> để điền nháp các ứng viên có thể vào một ô trống.</li>
            <li>Khi bạn điền số chính thức, các ghi chú trùng trong cùng hàng, cột và vùng 3×3 sẽ tự động được dọn sạch (có thể tắt trong Cài đặt).</li>
            <li>Nút <strong>Gợi ý (Hint)</strong> sẽ phân tích bước suy luận chuẩn (Naked Single, Hidden Single, Pair, Pointing, X-Wing...) và giải thích lý do để bạn tự điền thay vì giải hộ máy móc.</li>
          </ul>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2">
          <h4 className="font-extrabold text-emerald-300">3. Điều khiển bàn phím & Chế độ kiểm lỗi</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-slate-950/60 p-2.5 border border-slate-800">
              <strong className="text-white">Phím 1–9:</strong> Điền số / bật-tắt ghi chú
            </div>
            <div className="rounded-lg bg-slate-950/60 p-2.5 border border-slate-800">
              <strong className="text-white">Mũi tên:</strong> Di chuyển ô đang chọn
            </div>
            <div className="rounded-lg bg-slate-950/60 p-2.5 border border-slate-800">
              <strong className="text-white">Backspace / Delete:</strong> Xóa số / ghi chú ô
            </div>
            <div className="rounded-lg bg-slate-950/60 p-2.5 border border-slate-800">
              <strong className="text-white">Phím N:</strong> Bật / Tắt chế độ Ghi chú
            </div>
            <div className="rounded-lg bg-slate-950/60 p-2.5 border border-slate-800">
              <strong className="text-white">Z / Ctrl+Z & Y / Ctrl+Y:</strong> Hoàn tác / Làm lại
            </div>
            <div className="rounded-lg bg-slate-950/60 p-2.5 border border-slate-800">
              <strong className="text-white">H / P:</strong> Gợi ý / Tạm dừng ván
            </div>
          </div>
          <p className="text-xs text-slate-400 pt-1">
            Mẹo: Trong Cài đặt, bạn có thể chọn giữa Kiểm lỗi theo luật Sudoku (chỉ báo trùng hàng/cột/vùng), tắt kiểm lỗi (Chế độ Normal thuần túy), hoặc Kiểm tra đối chiếu đáp án nghiêm ngặt.
          </p>
        </section>
      </div>
    </div>
  </div>
);

export const SudokuStatsModal: React.FC<{
  stats: SudokuStats;
  onClose: () => void;
}> = ({ stats, onClose }) => {
  const winRate =
    stats.totalPlayed > 0
      ? Math.round((stats.totalCompleted / stats.totalPlayed) * 100)
      : 0;
  const avgTime =
    stats.totalCompleted > 0
      ? Math.round(stats.totalTimeSec / stats.totalCompleted)
      : null;
  const avgMistakes =
    stats.totalPlayed > 0
      ? (stats.totalMistakes / stats.totalPlayed).toFixed(1)
      : '0.0';
  const dailyList = Object.values(stats.dailyHistory).sort((a, b) =>
    b.dateKey.localeCompare(a.dateKey)
  );

  return (
    <div className={MODAL_BACKDROP} role="dialog" aria-modal="true" aria-label="Thống kê Sudoku">
      <div className={MODAL_CARD}>
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-sky-400" />
            <h3 className="text-base font-extrabold font-display text-white">
              Thống kê Sudoku Cổ Điển
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: 'Số ván đã chơi', val: String(stats.totalPlayed), color: 'text-white' },
              { label: 'Đã hoàn thành', val: String(stats.totalCompleted), color: 'text-emerald-300' },
              { label: 'Tỷ lệ thắng', val: `${winRate}%`, color: 'text-sky-300' },
              {
                label: 'Thời gian TB',
                val: avgTime !== null ? formatSudokuTime(avgTime) : '--:--',
                color: 'text-amber-300',
              },
              {
                label: 'Nhanh nhất',
                val: stats.bestTimeSec !== null ? formatSudokuTime(stats.bestTimeSec) : '--:--',
                color: 'text-cyan-300',
              },
              {
                label: 'Lỗi TB / Gợi ý',
                val: `${avgMistakes} · ${stats.totalHintsUsed}`,
                color: 'text-rose-300',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-center"
              >
                <div className="text-[11px] font-bold text-slate-400 uppercase">{item.label}</div>
                <div className={`mt-1 font-mono text-lg font-extrabold tabular-nums ${item.color}`}>
                  {item.val}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-800 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-900/90 text-xs font-extrabold text-slate-300 border-b border-slate-800">
              Chi tiết theo cấp độ
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-900/50 text-slate-400">
                  <tr>
                    <th className="px-3 py-2 font-bold">Cấp độ</th>
                    <th className="px-3 py-2 font-bold text-right">Thắng/Chơi</th>
                    <th className="px-3 py-2 font-bold text-right">Nhanh nhất</th>
                    <th className="px-3 py-2 font-bold text-right">Điểm cao</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {DIFF_ORDER.map((diff) => {
                    const row = stats.byDifficulty[diff];
                    return (
                      <tr key={diff} className="hover:bg-slate-900/40">
                        <td className="px-3 py-2.5 font-bold text-white">
                          {SUDOKU_DIFFICULTIES[diff].label}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-300">
                          {row.completed}/{row.played}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-sky-300">
                          {row.bestTimeSec !== null ? formatSudokuTime(row.bestTimeSec) : '--:--'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-300">
                          {row.bestScore > 0 ? row.bestScore.toLocaleString('vi-VN') : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 p-4 bg-slate-900/50">
            <div className="text-xs font-extrabold text-slate-300 mb-2">
              Lịch sử Thử thách hằng ngày ({dailyList.length})
            </div>
            {dailyList.length === 0 ? (
              <p className="text-xs text-slate-400">Chưa có lượt chơi Thử thách hằng ngày nào.</p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {dailyList.slice(0, 14).map((rec) => (
                  <div
                    key={rec.dateKey}
                    className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-950/60 border border-slate-800"
                  >
                    <span className="font-mono font-bold text-white">{rec.dateKey}</span>
                    <span className="text-slate-400">{SUDOKU_DIFFICULTIES[rec.difficulty].shortLabel}</span>
                    <span className={rec.completed ? 'text-emerald-300 font-bold' : 'text-amber-300'}>
                      {rec.completed && rec.bestTimeSec !== null
                        ? `Hoàn thành · ${formatSudokuTime(rec.bestTimeSec)}`
                        : `${rec.attempts} lần thử`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const SudokuAchievementsModal: React.FC<{
  stats: SudokuStats;
  onClose: () => void;
}> = ({ stats, onClose }) => {
  const unlockedCount = SUDOKU_ACHIEVEMENTS.filter((a) => Boolean(stats.achievements[a.id])).length;

  return (
    <div className={MODAL_BACKDROP} role="dialog" aria-modal="true" aria-label="Thành tựu Sudoku">
      <div className={MODAL_CARD}>
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-amber-300" />
            <h3 className="text-base font-extrabold font-display text-white">
              Thành tựu ({unlockedCount}/{SUDOKU_ACHIEVEMENTS.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SUDOKU_ACHIEVEMENTS.map((ach) => {
            const unlocked = stats.achievements[ach.id];
            return (
              <div
                key={ach.id}
                className={`rounded-xl border p-3.5 flex items-start gap-3 ${
                  unlocked
                    ? 'border-amber-400/50 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-900/50 opacity-75'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    unlocked
                      ? 'bg-amber-400/20 border border-amber-300/40'
                      : 'bg-slate-800 border border-slate-700'
                  }`}
                >
                  <SudokuAchievementIcon id={ach.id} unlocked={Boolean(unlocked)} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-extrabold text-white truncate">{ach.title}</h4>
                    {unlocked && (
                      <span className="text-[10px] font-bold text-emerald-300 shrink-0">Đã mở</span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">
                    {ach.description}
                  </p>
                  {unlocked && (
                    <div className="mt-1.5 text-[10px] text-amber-200/80 font-mono">
                      Đạt ngày: {new Date(unlocked.unlockedAt).toLocaleDateString('vi-VN')}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const SudokuLeaderboardModal: React.FC<{
  stats: SudokuStats;
  onClose: () => void;
}> = ({ stats, onClose }) => {
  type TabId = SudokuDifficulty | 'daily';
  const [tab, setTab] = useState<TabId>('easy');

  const entries = stats.leaderboard
    .filter((e) => (tab === 'daily' ? e.isDaily : !e.isDaily && e.difficulty === tab))
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.timeSec - b.timeSec));

  return (
    <div className={MODAL_BACKDROP} role="dialog" aria-modal="true" aria-label="Bảng xếp hạng Sudoku">
      <div className={MODAL_CARD}>
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-300" />
            <h3 className="text-base font-extrabold font-display text-white">
              Bảng xếp hạng Sudoku
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-3 flex flex-wrap gap-1.5 border-b border-slate-800 pb-3">
          {[...DIFF_ORDER, 'daily' as const].map((t) => {
            const label = t === 'daily' ? 'Daily Challenge' : SUDOKU_DIFFICULTIES[t].shortLabel;
            const active = tab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  active
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="p-5 overflow-y-auto space-y-2">
          {entries.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-400">
              Chưa có kỷ lục nào ở mục này. Hoàn thành một ván để ghi danh!
            </div>
          ) : (
            entries.map((entry, idx) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-slate-800 bg-slate-900/70"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-black ${
                      idx === 0
                        ? 'bg-amber-400 text-slate-950'
                        : idx === 1
                        ? 'bg-slate-300 text-slate-950'
                        : idx === 2
                        ? 'bg-amber-700 text-white'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white truncate">
                      {entry.playerName}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {entry.isDaily && entry.dateKey ? `Daily ${entry.dateKey} · ` : ''}
                      {entry.mistakes} lỗi · {entry.hintsUsed} gợi ý
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-sm font-black text-amber-300 tabular-nums">
                    {entry.score.toLocaleString('vi-VN')} đ
                  </div>
                  <div className="font-mono text-[11px] text-sky-300 tabular-nums flex items-center justify-end gap-1">
                    <Clock className="w-3 h-3" />
                    {formatSudokuTime(entry.timeSec)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const SudokuSettingsModal: React.FC<{
  settings: SudokuSettings;
  onUpdate: (next: SudokuSettings) => void;
  onClose: () => void;
}> = ({ settings, onUpdate, onClose }) => {
  const patch = (partial: Partial<SudokuSettings>) => {
    onUpdate({ ...settings, ...partial });
  };

  return (
    <div className={MODAL_BACKDROP} role="dialog" aria-modal="true" aria-label="Cài đặt Sudoku">
      <div className={MODAL_CARD}>
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-sky-400" />
            <h3 className="text-base font-extrabold font-display text-white">
              Cài đặt & Giao diện Sudoku
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* 6 Themes */}
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold text-sky-300 uppercase mb-2.5">
              <Palette className="w-4 h-4" />
              <span>Giao diện bàn cờ (6 phong cách)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SUDOKU_THEMES.map((theme) => {
                const selected = settings.theme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => patch({ theme: theme.id })}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      selected
                        ? 'border-sky-400 bg-sky-500/15 ring-1 ring-sky-400/50'
                        : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                        <span>{theme.name}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-sky-300" />}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {theme.subtitle}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {theme.previewSwatches.map((hex) => (
                        <span
                          key={hex}
                          className="w-4 h-4 rounded-full border border-white/25"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-sky-300 uppercase">
              Trải nghiệm & Hỗ trợ suy luận
            </div>
            {[
              {
                key: 'soundEnabled' as const,
                label: 'Âm thanh hiệu ứng',
                desc: 'Phát âm thanh khi chọn ô, điền số, hoàn tác và chiến thắng.',
              },
              {
                key: 'animationsEnabled' as const,
                label: 'Hiệu ứng chuyển động mượt',
                desc: 'Chuyển màu ô mượt mà khi di chuyển hoặc highlight.',
              },
              {
                key: 'errorCheckingEnabled' as const,
                label: 'Tự động báo lỗi trùng luật Sudoku',
                desc: 'Đánh dấu đỏ khi hai số giống nhau trùng hàng, cột hoặc vùng 3×3 (tắt = Normal mode).',
              },
              {
                key: 'strictSolutionCheck' as const,
                label: 'Kiểm lỗi đối chiếu đáp án nghiêm ngặt',
                desc: 'Báo lỗi ngay cả khi số điền khác đáp án duy nhất dù chưa trùng hàng/cột/vùng.',
              },
              {
                key: 'highlightSameDigits' as const,
                label: 'Làm nổi bật các số giống nhau',
                desc: 'Tô sáng tất cả ô và ghi chú chứa chữ số đang chọn.',
              },
              {
                key: 'autoRemoveNotes' as const,
                label: 'Tự động xóa ghi chú liên quan',
                desc: 'Tự động loại bỏ số vừa điền khỏi ghi chú của cùng hàng, cột và vùng 3×3.',
              },
            ].map((item) => {
              const checked = settings[item.key];
              return (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-800 bg-slate-900/60 cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-bold text-white">{item.label}</div>
                    <div className="text-[11px] text-slate-400">{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => patch({ [item.key]: e.target.checked })}
                    className="w-4 h-4 accent-sky-400 cursor-pointer shrink-0"
                  />
                </label>
              );
            })}
          </div>

          {/* Digit Size & Player Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <div className="text-xs font-bold text-white mb-2">Kích thước chữ số</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['sm', 'md', 'lg'] as SudokuDigitSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => patch({ digitSize: sz })}
                    className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      settings.digitSize === sz
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {sz === 'sm' ? 'Nhỏ' : sz === 'md' ? 'Vừa' : 'Lớn'}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <label className="block text-xs font-bold text-white mb-2">
                Tên người chơi (Bảng xếp hạng)
              </label>
              <input
                type="text"
                maxLength={32}
                value={settings.playerName}
                onChange={(e) => patch({ playerName: e.target.value })}
                placeholder="Kỹ thuật viên"
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => onUpdate(getDefaultSudokuSettings())}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Khôi phục mặc định</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              Xong
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SudokuDailyModal: React.FC<{
  stats: SudokuStats;
  initialDifficulty: SudokuDifficulty;
  onStartDaily: (difficulty: SudokuDifficulty) => void;
  onClose: () => void;
}> = ({ stats, initialDifficulty, onStartDaily, onClose }) => {
  const [selectedDiff, setSelectedDiff] = useState<SudokuDifficulty>(initialDifficulty);
  const todayKey = getSudokuDailyDateKey();
  const todayRecord = stats.dailyHistory[todayKey];

  return (
    <div className={MODAL_BACKDROP} role="dialog" aria-modal="true" aria-label="Thử thách hằng ngày Sudoku">
      <div className={MODAL_CARD}>
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-amber-300" />
            <h3 className="text-base font-extrabold font-display text-white">
              Thử thách hằng ngày · {todayKey}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-4">
            <div className="text-xs font-extrabold text-amber-300">
              Bảng Sudoku cố định theo ngày (Múi giờ UTC+7)
            </div>
            <p className="mt-1 text-xs text-slate-200 leading-relaxed">
              Mỗi ngày hệ thống tạo một đề bài đồng nhất theo ngày và cấp độ bạn chọn, bảo đảm nghiệm duy nhất và cộng +350 điểm thưởng khi hoàn thành.
            </p>
            {todayRecord && (
              <div className="mt-2.5 text-xs font-bold text-emerald-300">
                Hôm nay: {todayRecord.completed ? 'Đã hoàn thành' : `Đang thử (${todayRecord.attempts} lượt)`}
                {todayRecord.bestTimeSec !== null
                  ? ` · Nhanh nhất ${formatSudokuTime(todayRecord.bestTimeSec)}`
                  : ''}
              </div>
            )}
          </div>

          <div>
            <div className="text-xs font-extrabold text-slate-300 mb-2">
              Chọn độ khó cho thử thách hôm nay
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DIFF_ORDER.map((diff) => {
                const cfg = SUDOKU_DIFFICULTIES[diff];
                const active = selectedDiff === diff;
                return (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setSelectedDiff(diff)}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-400/15'
                        : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-white">{cfg.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{cfg.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartDaily(selectedDiff);
              }}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Bắt đầu thử thách</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
