import React, { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  History,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Send,
  Settings,
  SkipBack,
  SkipForward,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { XiangqiBoard } from './XiangqiBoard';
import {
  applyMoveMutate,
  cloneXiangqiBoard,
  createInitialXiangqiBoard,
  fenToBoard,
  isInCheck,
  oppositeXiangqiColor,
} from './XiangqiEngine';
import {
  clearXiangqiMatchHistory,
  formatXiangqiOutcomeLabel,
  getDefaultXiangqiSettings,
} from './XiangqiStorage';
import { XIANGQI_BOARD_THEMES, XIANGQI_PIECE_STYLES } from './XiangqiThemes';
import type {
  XiangqiLeaderboardEntry,
  XiangqiMachineInvite,
  XiangqiMatchRecord,
  XiangqiRulePreset,
  XiangqiSettings,
  XiangqiStats,
  XiangqiTimeConfig,
  XiangqiTimePreset,
} from './XiangqiTypes';
import { fetchXiangqiOnlineLeaderboard } from './xiangqiWsClient';

const MODAL_BACKDROP =
  'fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4';
const MODAL_CARD =
  'w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-2xl border border-amber-500/30 bg-[#1A100C] text-amber-50 shadow-2xl flex flex-col';

export function formatClockMs(ms: number | null): string {
  if (ms === null) return '∞';
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const XiangqiTimeConfigPicker: React.FC<{
  value: XiangqiTimeConfig;
  onChange: (next: XiangqiTimeConfig) => void;
}> = ({ value, onChange }) => {
  const presets: { id: XiangqiTimePreset; label: string; sec: number | null }[] = [
    { id: 'unlimited', label: 'Không giới hạn', sec: null },
    { id: '5m', label: '5 phút', sec: 300 },
    { id: '10m', label: '10 phút', sec: 600 },
    { id: '15m', label: '15 phút', sec: 900 },
    { id: '30m', label: '30 phút', sec: 1800 },
    { id: 'custom', label: 'Tùy chỉnh', sec: value.baseTimeSec ?? 600 },
  ];

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() =>
              onChange({
                ...value,
                preset: p.id,
                baseTimeSec: p.sec,
              })
            }
            className={`px-2 py-2 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
              value.preset === p.id
                ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                : 'border-amber-900/50 bg-[#261611] text-amber-100/75 hover:border-amber-700'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {value.preset === 'custom' && (
        <div className="flex items-center gap-3 text-xs">
          <label className="text-amber-200/80 font-bold">Số phút mỗi bên:</label>
          <input
            type="number"
            min={1}
            max={120}
            value={Math.round((value.baseTimeSec ?? 600) / 60)}
            onChange={(e) => {
              const mins = Math.max(1, Math.min(120, Number(e.target.value) || 10));
              onChange({ ...value, baseTimeSec: mins * 60 });
            }}
            className="w-20 px-2.5 py-1.5 rounded-lg bg-[#120A07] border border-amber-800 text-white font-mono"
          />
        </div>
      )}

      {value.baseTimeSec !== null && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-900/50 bg-[#140B08] px-3 py-2">
            <span className="text-amber-200/80 font-bold">Cộng giờ (Fischer):</span>
            <select
              value={value.incrementMode}
              onChange={(e) =>
                onChange({
                  ...value,
                  incrementMode: e.target.value as XiangqiTimeConfig['incrementMode'],
                  incrementSec: e.target.value === 'none' ? 0 : value.incrementSec || 5,
                })
              }
              className="bg-[#261611] border border-amber-800 rounded-lg px-2 py-1 text-white text-xs"
            >
              <option value="none">Không cộng</option>
              <option value="increment">Cộng mỗi nước</option>
              <option value="fischer">Fischer Clock</option>
            </select>
          </div>
          {value.incrementMode !== 'none' && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-900/50 bg-[#140B08] px-3 py-2">
              <span className="text-amber-200/80 font-bold">Số giây cộng:</span>
              <input
                type="number"
                min={1}
                max={60}
                value={value.incrementSec}
                onChange={(e) =>
                  onChange({
                    ...value,
                    incrementSec: Math.max(1, Math.min(60, Number(e.target.value) || 5)),
                  })
                }
                className="w-16 bg-[#261611] border border-amber-800 rounded-lg px-2 py-1 text-white font-mono text-center"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const XiangqiGuideModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className={MODAL_BACKDROP} role="dialog" aria-modal="true" aria-label="Hướng dẫn luật Cờ Tướng">
    <div className={MODAL_CARD}>
      <div className="px-5 py-4 border-b border-amber-900/60 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-5 h-5 text-amber-400" />
          <h3 className="text-base font-extrabold font-display text-white">
            Hướng dẫn Luật Cờ Tướng (Xiangqi)
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-amber-200/70 hover:text-white hover:bg-amber-900/40 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-5 overflow-y-auto space-y-3.5 text-xs sm:text-sm text-amber-100/85 leading-relaxed">
        <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-4 space-y-2">
          <h4 className="font-extrabold text-amber-300">Cách di chuyển 7 loại quân</h4>
          <ul className="space-y-1.5 list-disc pl-5">
            <li><strong>Tướng (帥/將):</strong> Đi từng ô ngang/dọc trong cung 3×3. Hai Tướng không được đối mặt trực tiếp trên cùng cột dọc nếu không có quân cản.</li>
            <li><strong>Sĩ (仕/士):</strong> Đi chéo 1 ô, luôn ở trong cung 3×3.</li>
            <li><strong>Tượng (相/象):</strong> Đi chéo đúng 2 ô (hình chữ Điền), không được qua sông và bị chặn nếu có quân ở điểm giữa (mắt Tượng).</li>
            <li><strong>Xe (俥/車):</strong> Đi ngang hoặc dọc tự do không bị giới hạn ô, không nhảy qua quân khác.</li>
            <li><strong>Mã (傌/馬):</strong> Đi chữ L (ngang 2 dọc 1 hoặc dọc 2 ngang 1). Bị cản nếu có quân nằm ngay sát cạnh theo hướng tiến đầu tiên (cản chân Mã).</li>
            <li><strong>Pháo (炮/砲):</strong> Di chuyển giống Xe khi không ăn quân; khi ăn quân bắt buộc nhảy qua đúng 1 quân làm ngòi ở giữa.</li>
            <li><strong>Tốt (兵/卒):</strong> Trước khi qua sông chỉ đi thẳng 1 ô; sau khi qua sông được đi thẳng hoặc sang ngang 1 ô (không đi lùi).</li>
          </ul>
        </div>

        <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-4 space-y-1.5">
          <h4 className="font-extrabold text-amber-300">Chiếu Tướng, Chiếu bí & Quy tắc lặp nước</h4>
          <p>Bên Đỏ đi trước. Chiếu bí (đối thủ bị chiếu và không còn nước giải) hoặc khiến đối thủ hết nước đi hợp lệ (trong luật chuẩn Quốc tế) sẽ giành chiến thắng.</p>
          <p>Cấm chiếu liên tục (chiếu dai) hoặc đuổi quân không bảo vệ liên tục lặp lại 3 lần. Các ván đấu lặp vị trí hòa bình 3 lần hoặc 60 nước không ăn quân sẽ tính hòa.</p>
        </div>
      </div>
    </div>
  </div>
);

export const XiangqiSettingsModal: React.FC<{
  settings: XiangqiSettings;
  onUpdate: (next: XiangqiSettings) => void;
  onClose: () => void;
}> = ({ settings, onUpdate, onClose }) => {
  const patch = (p: Partial<XiangqiSettings>) => onUpdate({ ...settings, ...p });

  return (
    <div className={MODAL_BACKDROP} role="dialog" aria-modal="true" aria-label="Cài đặt Cờ Tướng">
      <div className={MODAL_CARD}>
        <div className="px-5 py-4 border-b border-amber-900/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-extrabold font-display text-white">
              Cài đặt Bàn cờ, Quân cờ & Luật chơi
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-amber-200/70 hover:text-white hover:bg-amber-900/40 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* 6 Themes */}
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-300 uppercase mb-2">
              <Palette className="w-4 h-4" />
              <span>6 Giao diện bàn cờ (Áp dụng ngay không reset ván)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {XIANGQI_BOARD_THEMES.map((t) => {
                const active = settings.boardTheme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => patch({ boardTheme: t.id })}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-400/15'
                        : 'border-amber-900/50 bg-[#241510] hover:border-amber-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                        <span>{t.name}</span>
                        {active && <Check className="w-3.5 h-3.5 text-amber-300" />}
                      </div>
                      <div className="text-[11px] text-amber-100/70 truncate">{t.subtitle}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {t.previewSwatches.map((hex) => (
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

          {/* 4 Piece Styles */}
          <div>
            <div className="text-xs font-extrabold text-amber-300 uppercase mb-2">
              4 Kiểu quân cờ
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {XIANGQI_PIECE_STYLES.map((ps) => {
                const active = settings.pieceStyle === ps.id;
                return (
                  <button
                    key={ps.id}
                    type="button"
                    onClick={() => patch({ pieceStyle: ps.id })}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-400/15'
                        : 'border-amber-900/50 bg-[#241510] hover:border-amber-700'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">{ps.name}</div>
                      <div className="text-[11px] text-amber-100/70">{ps.subtitle}</div>
                    </div>
                    <span
                      style={{
                        background: ps.redBg,
                        borderColor: ps.redBorder,
                        color: ps.redText,
                      }}
                      className="w-8 h-8 rounded-full border-2 flex items-center justify-center font-serif font-black text-sm shrink-0"
                    >
                      帥
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* River label & rule preset & player name */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-3">
              <div className="text-xs font-bold text-amber-200 mb-1.5">Chữ giữa sông</div>
              <select
                value={settings.riverLabelStyle}
                onChange={(e) =>
                  patch({
                    riverLabelStyle: e.target.value as XiangqiSettings['riverLabelStyle'],
                  })
                }
                className="w-full bg-[#120A07] border border-amber-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value="so-ha-han-gioi">Sở Hà · Hán Giới (楚河 漢界)</option>
                <option value="chu-han-gioi">Chu Hàn Giới (楚漢界)</option>
              </select>
            </div>

            <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-3">
              <div className="text-xs font-bold text-amber-200 mb-1.5">Bộ luật lặp & Khốn bí</div>
              <select
                value={settings.rulePreset}
                onChange={(e) =>
                  patch({ rulePreset: e.target.value as XiangqiRulePreset })
                }
                className="w-full bg-[#120A07] border border-amber-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value="international">Chuẩn Quốc tế (Hết nước = Thua)</option>
                <option value="casual">Giao hữu (Hết nước = Hòa)</option>
              </select>
            </div>

            <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-3">
              <label className="block text-xs font-bold text-amber-200 mb-1.5">
                Tên kỳ thủ
              </label>
              <input
                type="text"
                maxLength={32}
                value={settings.playerName}
                onChange={(e) => patch({ playerName: e.target.value })}
                className="w-full bg-[#120A07] border border-amber-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              { key: 'soundEnabled' as const, label: 'Âm thanh đánh cờ' },
              { key: 'animationsEnabled' as const, label: 'Hiệu ứng chuyển quân' },
              { key: 'showValidMoves' as const, label: 'Gợi ý ô đi hợp lệ' },
              { key: 'showCoordinates' as const, label: 'Hiển thị tọa độ cột' },
              { key: 'allowLocalUndo' as const, label: 'Cho phép hoàn tác 2 người' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between p-3 rounded-xl border border-amber-900/50 bg-[#241510] cursor-pointer"
              >
                <span className="text-xs font-bold text-white">{item.label}</span>
                <input
                  type="checkbox"
                  checked={settings[item.key]}
                  onChange={(e) => patch({ [item.key]: e.target.checked })}
                  className="w-4 h-4 accent-amber-400 cursor-pointer"
                />
              </label>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-amber-900/60">
            <button
              type="button"
              onClick={() => onUpdate(getDefaultXiangqiSettings())}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-800 text-xs font-bold text-amber-200 hover:bg-amber-900/40 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Khôi phục mặc định</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const XiangqiStatsModal: React.FC<{
  stats: XiangqiStats;
  onClose: () => void;
}> = ({ stats, onClose }) => {
  const winRate =
    stats.totalPlayed > 0 ? Math.round((stats.wins / stats.totalPlayed) * 100) : 0;
  const avgSec =
    stats.totalPlayed > 0 ? Math.round(stats.totalDurationSec / stats.totalPlayed) : 0;

  return (
    <div className={MODAL_BACKDROP} role="dialog" aria-modal="true" aria-label="Thống kê Cờ Tướng">
      <div className={MODAL_CARD}>
        <div className="px-5 py-4 border-b border-amber-900/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-extrabold font-display text-white">
              Thống kê & Xếp hạng ELO
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-amber-200/70 hover:text-white hover:bg-amber-900/40 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase text-amber-300">
                Hạng hiện tại (Chỉ tính từ trận Online hợp lệ)
              </div>
              <div className="text-xl font-black text-white mt-0.5">
                {stats.tier} · <span className="font-mono text-amber-300">{stats.elo} ELO</span>
              </div>
            </div>
            <Award className="w-9 h-9 text-amber-300" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: 'Tổng số trận', val: String(stats.totalPlayed) },
              { label: 'Thắng / Thua / Hòa', val: `${stats.wins} / ${stats.losses} / ${stats.draws}` },
              { label: 'Tỷ lệ thắng', val: `${winRate}%` },
              { label: 'Đấu với AI', val: `${stats.aiWins}/${stats.aiPlayed}` },
              { label: 'Đấu Online', val: `${stats.onlineWins}/${stats.onlinePlayed}` },
              { label: 'Chuỗi thắng / TB trận', val: `${stats.bestStreak} · ${Math.floor(avgSec / 60)}p${avgSec % 60}s` },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-amber-900/50 bg-[#241510] p-3 text-center"
              >
                <div className="text-[11px] font-bold text-amber-200/75">{item.label}</div>
                <div className="mt-1 font-mono text-base font-black text-white tabular-nums">
                  {item.val}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const XiangqiLeaderboardModal: React.FC<{
  stats: XiangqiStats;
  onClose: () => void;
}> = ({ stats, onClose }) => {
  type SortBy = 'elo' | 'wins' | 'winRate' | 'streak';
  const [sortBy, setSortBy] = useState<SortBy>('elo');
  const [onlineEntries, setOnlineEntries] = useState<XiangqiLeaderboardEntry[]>([]);

  useEffect(() => {
    fetchXiangqiOnlineLeaderboard()
      .then((list) => setOnlineEntries(list))
      .catch(() => {});
  }, []);

  const merged = React.useMemo(() => {
    const map = new Map<string, XiangqiLeaderboardEntry>();
    for (const e of stats.leaderboard) map.set(e.playerId, e);
    for (const e of onlineEntries) map.set(e.playerId, e);
    const arr = Array.from(map.values());
    arr.sort((a, b) => {
      if (sortBy === 'wins') return b.onlineWins - a.onlineWins;
      if (sortBy === 'winRate') return b.winRate - a.winRate;
      if (sortBy === 'streak') return b.bestStreak - a.bestStreak;
      return b.elo - a.elo;
    });
    return arr;
  }, [stats.leaderboard, onlineEntries, sortBy]);

  return (
    <div className={MODAL_BACKDROP} role="dialog" aria-modal="true" aria-label="Bảng xếp hạng Cờ Tướng">
      <div className={MODAL_CARD}>
        <div className="px-5 py-4 border-b border-amber-900/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-extrabold font-display text-white">
              Bảng xếp hạng Kỳ thủ (Online ELO)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-amber-200/70 hover:text-white hover:bg-amber-900/40 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-amber-900/50 flex flex-wrap gap-1.5">
          {[
            { id: 'elo' as const, label: 'Điểm ELO' },
            { id: 'wins' as const, label: 'Thắng nhiều' },
            { id: 'winRate' as const, label: 'Tỷ lệ thắng' },
            { id: 'streak' as const, label: 'Chuỗi thắng' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSortBy(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                sortBy === t.id
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-[#2A1812] text-amber-100 hover:bg-[#3A221A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto space-y-2">
          {merged.length === 0 ? (
            <div className="text-center py-10 text-xs text-amber-200/70">
              Chưa có kỳ thủ nào trên bảng xếp hạng Online. Hoàn thành một trận Online để ghi danh!
            </div>
          ) : (
            merged.map((entry, idx) => (
              <div
                key={entry.playerId}
                className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-amber-900/50 bg-[#241510]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-amber-400/20 text-amber-300 font-mono text-xs font-black flex items-center justify-center">
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white truncate">
                      {entry.playerName} · <span className="text-amber-300">{entry.tier}</span>
                    </div>
                    <div className="text-[11px] text-amber-200/70">
                      {entry.onlineWins}/{entry.onlinePlayed} trận thắng ({entry.winRate}%) · Chuỗi {entry.bestStreak}
                    </div>
                  </div>
                </div>
                <div className="font-mono text-sm font-black text-amber-300 shrink-0 tabular-nums">
                  {entry.elo} ELO
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const XiangqiHistoryReplayModal: React.FC<{
  history: XiangqiMatchRecord[];
  settings: XiangqiSettings;
  onRefreshHistory: () => void;
  onClose: () => void;
}> = ({ history, settings, onRefreshHistory, onClose }) => {
  const [selectedMatch, setSelectedMatch] = useState<XiangqiMatchRecord | null>(
    history[0] ?? null
  );
  const [replayStep, setReplayStep] = useState<number>(0);
  const [autoPlaying, setAutoPlaying] = useState<boolean>(false);
  const [copiedUcci, setCopiedUcci] = useState(false);

  const boardAtStep = React.useMemo(() => {
    if (!selectedMatch) return createInitialXiangqiBoard();
    const parsedInit = selectedMatch.initialFen
      ? fenToBoard(selectedMatch.initialFen)
      : null;
    const b = parsedInit ? parsedInit.board : createInitialXiangqiBoard();
    const limit = Math.min(replayStep, selectedMatch.moves.length);
    for (let i = 0; i < limit; i++) {
      const m = selectedMatch.moves[i];
      applyMoveMutate(b, m.from, m.to);
    }
    return cloneXiangqiBoard(b);
  }, [selectedMatch, replayStep]);

  const lastReplayMove =
    selectedMatch && replayStep > 0
      ? selectedMatch.moves[replayStep - 1] ?? null
      : null;
  const currentTurn = lastReplayMove
    ? oppositeXiangqiColor(lastReplayMove.color)
    : 'red';
  const replayInCheck = isInCheck(boardAtStep, currentTurn) ? currentTurn : null;

  useEffect(() => {
    if (!autoPlaying || !selectedMatch) return;
    if (replayStep >= selectedMatch.moves.length) {
      setAutoPlaying(false);
      return;
    }
    const id = window.setTimeout(() => {
      setReplayStep((s) => Math.min(selectedMatch.moves.length, s + 1));
    }, 900);
    return () => window.clearTimeout(id);
  }, [autoPlaying, replayStep, selectedMatch]);

  const handleCopyUcci = async () => {
    if (!selectedMatch) return;
    const text = selectedMatch.moves.map((m) => m.ucci).join(' ');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUcci(true);
      setTimeout(() => setCopiedUcci(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className={MODAL_BACKDROP} role="dialog" aria-modal="true" aria-label="Lịch sử & Xem lại ván đấu">
      <div className="w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-2xl border border-amber-500/30 bg-[#1A100C] text-amber-50 shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-amber-900/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-extrabold font-display text-white">
              Lịch sử đấu & Phát lại ván cờ
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearXiangqiMatchHistory();
                  onRefreshHistory();
                  setSelectedMatch(null);
                }}
                className="px-3 py-1.5 rounded-lg border border-rose-800/70 text-[11px] font-bold text-rose-300 hover:bg-rose-950/50 cursor-pointer"
              >
                Xóa lịch sử
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-amber-200/70 hover:text-white hover:bg-amber-900/40 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="p-12 text-center text-xs text-amber-200/70">
            Chưa có ván đấu nào được lưu. Hoàn thành một trận Cờ Tướng để xem lại tại đây!
          </div>
        ) : (
          <div className="p-4 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Match list */}
            <div className="lg:col-span-4 space-y-2 max-h-[65vh] overflow-y-auto pr-1">
              {history.map((m) => {
                const active = selectedMatch?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedMatch(m);
                      setReplayStep(0);
                      setAutoPlaying(false);
                    }}
                    className={`w-full p-3 rounded-xl border text-left cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-400/15'
                        : 'border-amber-900/50 bg-[#241510] hover:border-amber-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-extrabold text-white">
                      <span className="truncate">
                        {m.redPlayerName} vs {m.blackPlayerName}
                      </span>
                      <span className="text-[10px] font-mono text-amber-300 shrink-0">
                        {m.movesCount} nước
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-amber-200/80">
                      {formatXiangqiOutcomeLabel(m.winner, m.endReason)}
                    </div>
                    <div className="mt-0.5 text-[10px] text-amber-200/60 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(m.endedAt).toLocaleString('vi-VN')}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Replay board + move list */}
            {selectedMatch && (
              <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                <div className="md:col-span-7 space-y-2.5">
                  <XiangqiBoard
                    board={boardAtStep}
                    boardTheme={settings.boardTheme}
                    pieceStyle={settings.pieceStyle}
                    riverLabelStyle={settings.riverLabelStyle}
                    showCoordinates={settings.showCoordinates}
                    showValidMoves={false}
                    animationsEnabled={settings.animationsEnabled}
                    flipped={false}
                    selectedCoord={null}
                    legalTargets={[]}
                    lastMove={
                      lastReplayMove
                        ? { from: lastReplayMove.from, to: lastReplayMove.to }
                        : null
                    }
                    inCheckColor={replayInCheck}
                    checkingCoords={[]}
                    hint={null}
                    interactive={false}
                    onCellClick={() => {}}
                  />

                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPlaying(false);
                        setReplayStep(0);
                      }}
                      className="p-2 rounded-xl bg-[#2A1812] hover:bg-[#3A221A] text-amber-200 cursor-pointer"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPlaying(false);
                        setReplayStep((s) => Math.max(0, s - 1));
                      }}
                      className="p-2 rounded-xl bg-[#2A1812] hover:bg-[#3A221A] text-amber-200 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoPlaying((p) => !p)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      {autoPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Tạm dừng</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Phát lại</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPlaying(false);
                        setReplayStep((s) =>
                          Math.min(selectedMatch.moves.length, s + 1)
                        );
                      }}
                      className="p-2 rounded-xl bg-[#2A1812] hover:bg-[#3A221A] text-amber-200 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPlaying(false);
                        setReplayStep(selectedMatch.moves.length);
                      }}
                      className="p-2 rounded-xl bg-[#2A1812] hover:bg-[#3A221A] text-amber-200 cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="md:col-span-5 rounded-xl border border-amber-900/50 bg-[#241510] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-extrabold text-amber-300">
                    <span>
                      Nước {replayStep}/{selectedMatch.moves.length}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyUcci}
                      className="inline-flex items-center gap-1 text-[11px] text-amber-200 hover:text-white cursor-pointer"
                    >
                      {copiedUcci ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedUcci ? 'Đã chép UCCI' : 'Xuất UCCI'}</span>
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto space-y-1 pr-1">
                    {selectedMatch.moves.map((mv, idx) => (
                      <button
                        key={mv.moveIndex}
                        type="button"
                        onClick={() => {
                          setAutoPlaying(false);
                          setReplayStep(idx + 1);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                          replayStep === idx + 1
                            ? 'bg-amber-400 text-slate-950 font-extrabold'
                            : 'hover:bg-[#331E17] text-amber-100'
                        }`}
                      >
                        <span>
                          {mv.moveIndex}. [{mv.color === 'red' ? 'Đỏ' : 'Đen'}] {mv.notation}
                        </span>
                        <span className="font-mono text-[10px] opacity-75">{mv.ucci}</span>
                      </button>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-amber-900/50 text-[11px] text-amber-200/75 flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5" />
                    <span>{formatXiangqiOutcomeLabel(selectedMatch.winner, selectedMatch.endReason)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

function formatTimeConfigSummary(cfg: XiangqiTimeConfig): string {
  if (!cfg.baseTimeSec) return 'Không giới hạn';
  const mins = Math.round(cfg.baseTimeSec / 60);
  if (cfg.incrementMode !== 'none' && cfg.incrementSec > 0) {
    return `${mins} phút +${cfg.incrementSec}s/nước`;
  }
  return `${mins} phút`;
}

/* ===== Machine Invite Send Confirmation Modal ===== */
export const XiangqiSendInviteConfirmModal: React.FC<{
  open: boolean;
  fromMachineName: string;
  targetMachineName: string;
  targetMachineOnline?: boolean;
  timeConfig: XiangqiTimeConfig;
  rulePreset: XiangqiRulePreset;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  open,
  fromMachineName,
  targetMachineName,
  targetMachineOnline,
  timeConfig,
  rulePreset,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-amber-500/35 bg-[#1A100C] text-amber-50 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-amber-900/60 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <Send className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-extrabold font-display text-white">
              Xác nhận gửi lời mời thi đấu
            </h3>
          </div>
          {typeof targetMachineOnline === 'boolean' && (
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                targetMachineOnline
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-[#281711] text-amber-200/80 border border-amber-800/60'
              }`}
            >
              {targetMachineOnline ? 'Đang online' : 'Chưa trực tuyến'}
            </span>
          )}
        </div>

        <div className="p-5 space-y-3 text-sm text-amber-100/90 leading-relaxed">
          <p>
            Bạn đang phụ trách <strong className="text-sky-300">{fromMachineName}</strong>. Hệ thống
            sẽ tạo phòng và gửi thông báo mời thi đấu Cờ Tướng trực tiếp đến máy tính đang mở ứng
            dụng và khóa cố định với máy{' '}
            <strong className="text-amber-300">{targetMachineName}</strong>.
          </p>
          {targetMachineOnline === false && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/35 p-3 text-xs text-amber-200 leading-relaxed">
              Máy <strong>{targetMachineName}</strong> hiện chưa trực tuyến trong ứng dụng. Bạn vẫn
              có thể tạo phòng ngay, sau đó gửi <strong>mã phòng</strong> hoặc{' '}
              <strong>link mời</strong> qua Zalo/Tin nhắn để bạn bè tham gia từ bất kỳ mạng Internet
              nào.
            </div>
          )}
          <div className="rounded-xl border border-amber-900/60 bg-[#241510] p-3 text-xs text-amber-100 flex items-center justify-between gap-2">
            <span>
              Đồng hồ:{' '}
              <strong className="font-mono text-white">{formatTimeConfigSummary(timeConfig)}</strong>
            </span>
            <span>
              Luật:{' '}
              <strong className="text-amber-300">
                {rulePreset === 'casual' ? 'Giao hữu' : 'Chuẩn Quốc tế'}
              </strong>
            </span>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-amber-900/60 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-bold rounded-xl border border-amber-800/70 bg-[#2A1812] hover:bg-[#3A221A] text-amber-100 cursor-pointer"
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
export const XiangqiIncomingInviteModal: React.FC<{
  invite: XiangqiMachineInvite | null;
  onAccept: (invite: XiangqiMachineInvite) => void;
  onDecline: (invite: XiangqiMachineInvite) => void;
}> = ({ invite, onAccept, onDecline }) => {
  if (!invite) return null;

  return (
    <div className="no-print fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="xiangqi-incoming-invite-title"
        className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-[#1A100C] text-amber-50 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-amber-900/60 bg-gradient-to-r from-[#2E1710] to-[#1A100C] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-700 border border-amber-300 text-amber-50 font-serif font-black text-lg flex items-center justify-center shrink-0">
              帥
            </div>
            <div>
              <h3
                id="xiangqi-incoming-invite-title"
                className="text-base font-extrabold font-display text-white"
              >
                Lời mời chơi Cờ Tướng Online
              </h3>
              <p className="text-xs text-amber-300">
                Gửi tới máy trạm {invite.targetMachineName}
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-3 text-sm leading-relaxed text-amber-100/90">
          <p>
            Người phụ trách máy{' '}
            <strong className="text-amber-300">{invite.fromMachineName}</strong> (
            <strong>{invite.fromPlayerName}</strong>) đang mời bạn tham gia ván đấu{' '}
            <strong>Cờ Tướng – Chinese Chess</strong>.
          </p>

          <div className="rounded-xl border border-amber-900/60 bg-[#241510] p-3.5 grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <div className="text-amber-200/70">Mã phòng</div>
              <div className="font-mono font-extrabold text-amber-300 mt-0.5">
                {invite.roomId}
              </div>
            </div>
            <div>
              <div className="text-amber-200/70">Đồng hồ</div>
              <div className="font-mono font-bold text-white mt-0.5 flex items-center justify-center gap-1">
                <Clock className="w-3 h-3 text-sky-300" />
                <span>{formatTimeConfigSummary(invite.timeConfig)}</span>
              </div>
            </div>
            <div>
              <div className="text-amber-200/70">Bộ luật</div>
              <div className="font-bold text-sky-300 mt-0.5">
                {invite.rulePreset === 'casual' ? 'Giao hữu' : 'Quốc tế'}
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-amber-900/60 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => onDecline(invite)}
            className="px-4 py-2 text-xs font-bold rounded-xl border border-amber-800/70 bg-[#2A1812] hover:bg-[#3A221A] text-amber-100 cursor-pointer"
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
