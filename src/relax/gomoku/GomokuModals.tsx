import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Clock,
  Gamepad2,
  History,
  Send,
  Settings,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Palette, Sparkles } from 'lucide-react';
import {
  GOMOKU_PIECE_STYLES,
  GOMOKU_THEMES,
} from './BoardThemeManager';
import type { GomokuSettings, GomokuStats } from './GomokuStorage';
import type {
  GomokuAiDifficulty,
  GomokuBoardSize,
  GomokuMachineInvite,
} from './GomokuTypes';

function formatMatchDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

/* ===== Guide Modal (Hướng dẫn) ===== */
export const GomokuGuideModal: React.FC<{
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040B16]/75 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gomoku-guide-title"
        className="w-full max-w-2xl rounded-2xl border border-[#1E3A5F] bg-[#0B1728] text-slate-100 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[#1E3A5F] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-amber-400" />
            <h3 id="gomoku-guide-title" className="text-lg font-extrabold font-display">
              Hướng dẫn chơi Cờ Caro
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-sm leading-relaxed text-slate-300">
          <div className="space-y-1.5">
            <h4 className="font-bold text-amber-300">1. Luật chơi cơ bản</h4>
            <p>
              Hai người chơi lần lượt đặt quân <strong className="text-amber-300">X</strong> (đi
              trước) và <strong className="text-sky-300">O</strong> lên các giao điểm trống trên bàn cờ
              (10×10, 13×13, 15×15 hoặc 19×19). Ai tạo được một hàng liên tiếp <strong>5 quân</strong>{' '}
              theo chiều ngang, dọc hoặc chéo trước sẽ giành chiến thắng.
            </p>
          </div>

          <div className="space-y-1.5">
            <h4 className="font-bold text-sky-300">2. Các chế độ chơi</h4>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Chơi với máy (4 mức độ):</strong> Dễ, Trung bình, Khó và Chuyên gia sử dụng
                thuật toán đánh giá thế cờ &amp; cắt tỉa Alpha-Beta.
              </li>
              <li>
                <strong>Hai người cùng thiết bị:</strong> Chơi đối kháng trực tiếp trên cùng một máy
                tính hoặc điện thoại.
              </li>
              <li>
                <strong>Chơi Online hai thiết bị:</strong> Tạo phòng lấy mã 6 ký tự hoặc gửi lời
                mời trực tiếp sang máy trạm khác (ví dụ TITAN 2000 mời DR GEM). Mọi nước đi được xác
                thực và đồng bộ tức thời qua máy chủ.
              </li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <h4 className="font-bold text-emerald-300">3. Khôi phục khi rớt mạng</h4>
            <p>
              Nếu một bên tạm mất kết nối Internet trong trận Online, bàn cờ và các nước đi vẫn được
              giữ nguyên trên máy chủ trong 120 giây để người chơi kết nối lại và tiếp tục trận đấu.
            </p>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#1E3A5F] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
};

/* ===== History Modal (Lịch sử) ===== */
export const GomokuHistoryModal: React.FC<{
  open: boolean;
  stats: GomokuStats;
  onClose: () => void;
  onClearHistory: () => void;
}> = ({ open, stats, onClose, onClearHistory }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const modeLabel = (m: 'ai' | 'local' | 'online') =>
    m === 'online' ? 'Online' : m === 'ai' ? 'Đấu máy' : '2 người';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040B16]/75 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gomoku-history-title"
        className="w-full max-w-2xl rounded-2xl border border-[#1E3A5F] bg-[#0B1728] text-slate-100 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[#1E3A5F] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-amber-400" />
            <h3 id="gomoku-history-title" className="text-lg font-extrabold font-display">
              Lịch sử trận đấu Cờ Caro
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng lịch sử"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Summary Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-[#1E3A5F] bg-[#0F2038] p-3 text-center">
              <div className="text-[11px] font-bold text-slate-400">Tổng số trận</div>
              <div className="mt-0.5 font-mono text-xl font-extrabold tabular-nums text-white">
                {stats.totalPlayed}
              </div>
            </div>
            <div className="rounded-xl border border-[#1E3A5F] bg-[#0F2038] p-3 text-center">
              <div className="text-[11px] font-bold text-slate-400">Chiến thắng</div>
              <div className="mt-0.5 font-mono text-xl font-extrabold tabular-nums text-emerald-400">
                {stats.wins}
              </div>
            </div>
            <div className="rounded-xl border border-[#1E3A5F] bg-[#0F2038] p-3 text-center">
              <div className="text-[11px] font-bold text-slate-400">Thắng Online</div>
              <div className="mt-0.5 font-mono text-xl font-extrabold tabular-nums text-amber-300">
                {stats.onlineWins}
              </div>
            </div>
            <div className="rounded-xl border border-[#1E3A5F] bg-[#0F2038] p-3 text-center">
              <div className="text-[11px] font-bold text-slate-400">Hòa / Thua</div>
              <div className="mt-0.5 font-mono text-xl font-extrabold tabular-nums text-sky-300">
                {stats.draws} / {stats.losses}
              </div>
            </div>
          </div>

          {stats.history.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              Chưa có trận đấu nào được ghi nhận. Hãy chơi một ván để lưu lịch sử!
            </div>
          ) : (
            <div className="space-y-2">
              {stats.history.map((item) => {
                const isDraw = item.winner === 'DRAW';
                const resultText = isDraw
                  ? 'Hòa cờ'
                  : item.mode === 'local'
                  ? `${item.winner} thắng`
                  : item.myMark && item.winner === item.myMark
                  ? `Bạn thắng (${item.winner})`
                  : `${item.winner} thắng`;

                const resultColor = isDraw
                  ? 'text-sky-300'
                  : item.mode === 'local'
                  ? 'text-amber-300'
                  : item.myMark && item.winner === item.myMark
                  ? 'text-emerald-400'
                  : 'text-rose-400';

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#1E3A5F] bg-[#0F2038]/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {item.playerXName} (X) vs {item.playerOName} (O)
                      </div>
                      <div className="text-xs text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span>{modeLabel(item.mode)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          {item.boardSize}×{item.boardSize}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{item.movesCount} nước</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatMatchDuration(item.durationSec)}
                        </span>
                        {item.roomId && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-sky-300">#{item.roomId}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className={`text-xs font-extrabold ${resultColor}`}>{resultText}</div>
                      <div className="text-[11px] text-slate-400">
                        {new Date(item.playedAt).toLocaleString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          day: '2-digit',
                          month: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[#1E3A5F] flex items-center justify-between gap-3">
          {stats.history.length > 0 ? (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-rose-500/40 bg-rose-950/30 text-rose-300 hover:bg-rose-950/60 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa lịch sử</span>
            </button>
          ) : (
            <div />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

/* ===== Settings Modal (Cài đặt) ===== */
export const GomokuSettingsModal: React.FC<{
  open: boolean;
  settings: GomokuSettings;
  onClose: () => void;
  onSave: (next: GomokuSettings) => void;
  onOpenBoardAppearance?: () => void;
}> = ({ open, settings, onClose, onSave, onOpenBoardAppearance }) => {
  const [draft, setDraft] = useState<GomokuSettings>(settings);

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

  const sizes: { val: GomokuBoardSize; label: string }[] = [
    { val: 10, label: '10×10 (Gọn)' },
    { val: 13, label: '13×13 (Nhanh)' },
    { val: 15, label: '15×15 (Chuẩn)' },
    { val: 19, label: '19×19 (Rộng)' },
  ];

  const diffs: { val: GomokuAiDifficulty; label: string }[] = [
    { val: 'easy', label: 'Dễ' },
    { val: 'normal', label: 'Trung bình' },
    { val: 'hard', label: 'Khó' },
    { val: 'expert', label: 'Chuyên gia' },
  ];

  const timers: { val: number | null; label: string }[] = [
    { val: null, label: 'Không giới hạn' },
    { val: 20, label: '20s / lượt' },
    { val: 30, label: '30s / lượt' },
    { val: 45, label: '45s / lượt' },
    { val: 60, label: '60s / lượt' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040B16]/75 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gomoku-settings-title"
        className="w-full max-w-2xl rounded-2xl border border-[#1E3A5F] bg-[#0B1728] text-slate-100 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[#1E3A5F] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-amber-400" />
            <h3 id="gomoku-settings-title" className="text-lg font-extrabold font-display">
              Cài đặt Cờ Caro
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto dual-scroll text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              Tên người chơi hiển thị
            </label>
            <input
              type="text"
              maxLength={32}
              value={draft.playerName}
              onChange={(e) => setDraft((p) => ({ ...p, playerName: e.target.value }))}
              placeholder="Nhập tên của bạn..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#24436D] bg-[#071220] text-white text-sm font-semibold focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <div className="text-xs font-bold text-slate-300 mb-1.5">Kích thước bàn cờ</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {sizes.map((s) => (
                <button
                  key={s.val}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, boardSize: s.val }))}
                  className={`py-2 px-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    draft.boardSize === s.val
                      ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                      : 'border-[#1E3A5F] bg-[#0F2038] text-slate-300 hover:border-sky-500/60'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="text-xs font-bold text-slate-300">
                Giao diện bàn cờ (8 phong cách)
              </div>
              {onOpenBoardAppearance && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBoardAppearance();
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>Xem mẫu &amp; Tùy chỉnh chi tiết</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {GOMOKU_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, boardTheme: t.id }))}
                  className={`py-2 px-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-2 ${
                    draft.boardTheme === t.id
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-[#1E3A5F] bg-[#0F2038] text-slate-300 hover:border-sky-500/60'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-sm border shrink-0"
                    style={{
                      backgroundColor: t.boardBg,
                      borderColor: t.lineColor,
                    }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-bold truncate">{t.subtitle}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-slate-300 mb-1.5">Kiểu quân cờ</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {GOMOKU_PIECE_STYLES.map((ps) => (
                <button
                  key={ps.id}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, pieceStyle: ps.id }))}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer truncate ${
                    draft.pieceStyle === ps.id
                      ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                      : 'border-[#1E3A5F] bg-[#0F2038] text-slate-300 hover:border-sky-500/60'
                  }`}
                >
                  {ps.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-slate-300 mb-1.5">Độ khó mặc định (Đấu máy)</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {diffs.map((d) => (
                <button
                  key={d.val}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, aiDifficulty: d.val }))}
                  className={`py-2 px-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    draft.aiDifficulty === d.val
                      ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                      : 'border-[#1E3A5F] bg-[#0F2038] text-slate-300 hover:border-sky-500/60'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-slate-300 mb-1.5">
              Thời gian mỗi lượt (Mặc định)
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {timers.map((tm) => (
                <button
                  key={String(tm.val)}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, turnTimeLimitSec: tm.val }))}
                  className={`py-2 px-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    draft.turnTimeLimitSec === tm.val
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-[#1E3A5F] bg-[#0F2038] text-slate-300 hover:border-sky-500/60'
                  }`}
                >
                  {tm.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() =>
                setDraft((p) => ({
                  ...p,
                  showLastMoveHighlight: !p.showLastMoveHighlight,
                }))
              }
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#1E3A5F] bg-[#0F2038] text-left cursor-pointer"
            >
              <div>
                <div className="text-xs font-bold text-white">Highlight nước cuối</div>
                <div className="text-[11px] text-slate-400">
                  {draft.showLastMoveHighlight ? 'Đang bật' : 'Đang tắt'}
                </div>
              </div>
              <Sparkles
                className={`w-4 h-4 shrink-0 ${
                  draft.showLastMoveHighlight ? 'text-sky-400' : 'text-slate-500'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() =>
                setDraft((p) => ({
                  ...p,
                  glowEffectsEnabled: !p.glowEffectsEnabled,
                }))
              }
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#1E3A5F] bg-[#0F2038] text-left cursor-pointer"
            >
              <div>
                <div className="text-xs font-bold text-white">Hiệu ứng phát sáng</div>
                <div className="text-[11px] text-slate-400">
                  {draft.glowEffectsEnabled ? 'Đang bật' : 'Đang tắt'}
                </div>
              </div>
              <Sparkles
                className={`w-4 h-4 shrink-0 ${
                  draft.glowEffectsEnabled ? 'text-amber-400' : 'text-slate-500'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() =>
                setDraft((p) => ({
                  ...p,
                  animationsEnabled: !p.animationsEnabled,
                }))
              }
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#1E3A5F] bg-[#0F2038] text-left cursor-pointer"
            >
              <div>
                <div className="text-xs font-bold text-white">Hiệu ứng chuyển động</div>
                <div className="text-[11px] text-slate-400">
                  {draft.animationsEnabled ? 'Đang bật' : 'Đang tắt'}
                </div>
              </div>
              <Sparkles
                className={`w-4 h-4 shrink-0 ${
                  draft.animationsEnabled ? 'text-emerald-400' : 'text-slate-500'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, soundEnabled: !p.soundEnabled }))}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#1E3A5F] bg-[#0F2038] text-left cursor-pointer"
            >
              <div>
                <div className="text-xs font-bold text-white">Âm thanh hiệu ứng</div>
                <div className="text-[11px] text-slate-400">
                  {draft.soundEnabled ? 'Đang bật' : 'Đang tắt'}
                </div>
              </div>
              {draft.soundEnabled ? (
                <Volume2 className="w-4 h-4 text-sky-400 shrink-0" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500 shrink-0" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setDraft((p) => ({
                ...p,
                winRule: p.winRule === 'standard' ? 'exact5' : 'standard',
              }))
            }
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#1E3A5F] bg-[#0F2038] text-left cursor-pointer"
          >
            <div>
              <div className="text-xs font-bold text-white">Luật thắng</div>
              <div className="text-[11px] text-slate-400">
                {draft.winRule === 'standard'
                  ? 'Đủ 5 quân liên tiếp trở lên'
                  : 'Đúng chính xác 5 quân liên tiếp'}
              </div>
            </div>
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
          </button>
        </div>

        <div className="px-5 py-3.5 border-t border-[#1E3A5F] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#0F2038] text-slate-300 hover:bg-slate-800 cursor-pointer"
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
            className="px-5 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
          >
            Lưu cài đặt
          </button>
        </div>
      </div>
    </div>
  );
};

/* ===== Machine Invite Send Confirmation Modal ===== */
export const GomokuSendInviteConfirmModal: React.FC<{
  open: boolean;
  fromMachineName: string;
  targetMachineName: string;
  targetMachineOnline?: boolean;
  boardSize: GomokuBoardSize;
  turnTimeLimitSec: number | null;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  open,
  fromMachineName,
  targetMachineName,
  targetMachineOnline,
  boardSize,
  turnTimeLimitSec,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040B16]/75 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-[#1E3A5F] bg-[#0B1728] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#1E3A5F] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <Send className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-extrabold font-display">
              Xác nhận gửi lời mời thi đấu
            </h3>
          </div>
          {typeof targetMachineOnline === 'boolean' && (
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                targetMachineOnline
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-slate-800 text-slate-300 border border-slate-700'
              }`}
            >
              {targetMachineOnline ? 'Đang online' : 'Chưa trực tuyến'}
            </span>
          )}
        </div>
        <div className="p-5 space-y-3 text-sm text-slate-200 leading-relaxed">
          <p>
            Bạn đang phụ trách <strong className="text-sky-300">{fromMachineName}</strong>. Hệ
            thống sẽ tạo phòng và gửi thông báo mời thi đấu Cờ Caro trực tiếp đến máy tính đang mở
            ứng dụng và khóa cố định với máy{' '}
            <strong className="text-amber-300">{targetMachineName}</strong>.
          </p>
          {targetMachineOnline === false && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/30 p-3 text-xs text-amber-200 leading-relaxed">
              Máy <strong>{targetMachineName}</strong> hiện chưa trực tuyến trong ứng dụng. Bạn
              vẫn có thể tạo phòng ngay, sau đó gửi <strong>mã phòng</strong> hoặc{' '}
              <strong>link mời</strong> qua Zalo/Tin nhắn để bạn bè tham gia từ bất kỳ mạng
              Internet nào.
            </div>
          )}
          <div className="rounded-xl border border-[#1E3A5F] bg-[#0F2038] p-3 text-xs text-slate-300 flex items-center justify-between">
            <span>
              Bàn cờ:{' '}
              <strong className="font-mono text-white">
                {boardSize}×{boardSize}
              </strong>
            </span>
            <span>
              Thời gian:{' '}
              <strong className="font-mono text-white">
                {turnTimeLimitSec ? `${turnTimeLimitSec}s/lượt` : 'Không giới hạn'}
              </strong>
            </span>
          </div>
        </div>
        <div className="px-5 py-3.5 border-t border-[#1E3A5F] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#0F2038] text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            Quay lại
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Xác nhận gửi lời mời &amp; Tạo phòng</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ===== Global Incoming Machine Invite Modal (Shown anywhere in Hospital Pro) ===== */
export const GomokuIncomingInviteModal: React.FC<{
  invite: GomokuMachineInvite | null;
  onAccept: (invite: GomokuMachineInvite) => void;
  onDecline: (invite: GomokuMachineInvite) => void;
}> = ({ invite, onAccept, onDecline }) => {
  if (!invite) return null;

  return (
    <div className="no-print fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#040B16]/70 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gomoku-incoming-invite-title"
        className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-[#0B1728] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#1E3A5F] bg-gradient-to-r from-[#0D2340] to-[#0B1728] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="gomoku-incoming-invite-title"
                className="text-base font-extrabold font-display text-white"
              >
                Lời mời chơi Cờ Caro Online
              </h3>
              <p className="text-xs text-sky-300">
                Gửi tới máy trạm {invite.targetMachineName}
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-3 text-sm leading-relaxed text-slate-200">
          <p>
            Người phụ trách máy{' '}
            <strong className="text-amber-300">{invite.fromMachineName}</strong> (
            <strong>{invite.fromPlayerName}</strong>) đang mời bạn tham gia trận đấu{' '}
            <strong>Gomoku Classic</strong>.
          </p>

          <div className="rounded-xl border border-[#1E3A5F] bg-[#0F2038] p-3.5 grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <div className="text-slate-400">Mã phòng</div>
              <div className="font-mono font-extrabold text-amber-300 mt-0.5">
                {invite.roomId}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Bàn cờ</div>
              <div className="font-mono font-bold text-white mt-0.5">
                {invite.boardSize}×{invite.boardSize}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Thời gian</div>
              <div className="font-mono font-bold text-sky-300 mt-0.5 flex items-center justify-center gap-1">
                <Clock className="w-3 h-3" />
                {invite.turnTimeLimitSec ? `${invite.turnTimeLimitSec}s` : 'Tự do'}
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#1E3A5F] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => onDecline(invite)}
            className="px-4 py-2 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#0F2038] text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            Từ chối
          </button>
          <button
            type="button"
            onClick={() => onAccept(invite)}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Đồng ý vào phòng</span>
          </button>
        </div>
      </div>
    </div>
  );
};
