import React, { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  Palette,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DEFAULT_BOARD_THEME,
  DEFAULT_PIECE_STYLE,
  GOMOKU_PIECE_STYLES,
  GOMOKU_THEMES,
  getBoardThemeConfig,
} from './BoardThemeManager';
import type { GomokuSettings } from './GomokuStorage';
import type { GomokuBoardTheme, GomokuPieceStyle } from './GomokuTypes';
import { PieceRenderer } from './PieceRenderer';
import { ThemePreview } from './ThemePreview';

interface BoardSettingsModalProps {
  open: boolean;
  settings: GomokuSettings;
  onClose: () => void;
  onApplyBoardAppearance: (patch: {
    boardTheme: GomokuBoardTheme;
    pieceStyle: GomokuPieceStyle;
    showLastMoveHighlight: boolean;
    glowEffectsEnabled: boolean;
    animationsEnabled: boolean;
    soundEnabled: boolean;
  }) => void;
}

export const BoardSettingsModal: React.FC<BoardSettingsModalProps> = ({
  open,
  settings,
  onClose,
  onApplyBoardAppearance,
}) => {
  const [previewTheme, setPreviewTheme] = useState<GomokuBoardTheme>(settings.boardTheme);
  const [previewPiece, setPreviewPiece] = useState<GomokuPieceStyle>(settings.pieceStyle);
  const [showLastMove, setShowLastMove] = useState<boolean>(settings.showLastMoveHighlight);
  const [glowEnabled, setGlowEnabled] = useState<boolean>(settings.glowEffectsEnabled);
  const [animEnabled, setAnimEnabled] = useState<boolean>(settings.animationsEnabled);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(settings.soundEnabled);

  useEffect(() => {
    if (open) {
      setPreviewTheme(settings.boardTheme);
      setPreviewPiece(settings.pieceStyle);
      setShowLastMove(settings.showLastMoveHighlight);
      setGlowEnabled(settings.glowEffectsEnabled);
      setAnimEnabled(settings.animationsEnabled);
      setSoundEnabled(settings.soundEnabled);
    }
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

  const activePreviewConfig = getBoardThemeConfig(previewTheme);

  const commitPatch = (
    overrideTheme?: GomokuBoardTheme,
    closeAfter = false
  ) => {
    onApplyBoardAppearance({
      boardTheme: overrideTheme ?? previewTheme,
      pieceStyle: previewPiece,
      showLastMoveHighlight: showLastMove,
      glowEffectsEnabled: glowEnabled,
      animationsEnabled: animEnabled,
      soundEnabled,
    });
    if (closeAfter) onClose();
  };

  const handleResetDefault = () => {
    setPreviewTheme(DEFAULT_BOARD_THEME);
    setPreviewPiece(DEFAULT_PIECE_STYLE);
    setShowLastMove(true);
    setGlowEnabled(true);
    setAnimEnabled(true);
    onApplyBoardAppearance({
      boardTheme: DEFAULT_BOARD_THEME,
      pieceStyle: DEFAULT_PIECE_STYLE,
      showLastMoveHighlight: true,
      glowEffectsEnabled: true,
      animationsEnabled: true,
      soundEnabled,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#040B16]/80 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="board-settings-modal-title"
        className="w-full max-w-5xl rounded-2xl border border-[#1E3A5F] bg-[#0B1728] text-slate-100 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#1E3A5F] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Palette className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3
                id="board-settings-modal-title"
                className="text-base sm:text-lg font-extrabold font-display truncate"
              >
                Cài đặt giao diện bàn cờ
              </h3>
              <p className="text-xs text-slate-400 truncate">
                Thay đổi ngay lập tức mà không reset bàn cờ, không mất nước đi hay ảnh hưởng trận Online
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt giao diện"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto dual-scroll space-y-6">
          {/* Top Live Preview + Piece Style + Observation Effects */}
          <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5 items-start">
            {/* Live Preview Panel */}
            <div className="rounded-2xl border border-[#1E3A5F] bg-[#081324] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                  <Eye className="w-3.5 h-3.5" />
                  <span>Xem trước trực tiếp</span>
                </div>
                <span className="text-[11px] font-bold text-slate-400">
                  {activePreviewConfig.name}
                </span>
              </div>

              <div className="max-w-[220px] mx-auto">
                <ThemePreview
                  themeId={previewTheme}
                  pieceStyle={previewPiece}
                  compact={false}
                />
              </div>

              <div className="text-xs text-slate-300 leading-relaxed">
                {activePreviewConfig.description}
              </div>
            </div>

            {/* Piece Style & Observation Toggles */}
            <div className="space-y-4">
              <div>
                <div className="text-xs font-bold text-slate-300 mb-2">
                  Kiểu quân cờ X &amp; O
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {GOMOKU_PIECE_STYLES.map((ps) => {
                    const selected = previewPiece === ps.id;
                    return (
                      <button
                        key={ps.id}
                        type="button"
                        onClick={() => setPreviewPiece(ps.id)}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-amber-400 bg-amber-400/15'
                            : 'border-[#1E3A5F] bg-[#0F2038] hover:border-sky-500/60'
                        }`}
                      >
                        <div
                          className="w-9 h-9 rounded-lg flex items-center justify-center gap-0.5 shrink-0 border"
                          style={{
                            backgroundColor: activePreviewConfig.boardBg,
                            borderColor: activePreviewConfig.frameBorder,
                          }}
                        >
                          <div className="w-4 h-4">
                            <PieceRenderer
                              mark="X"
                              theme={activePreviewConfig}
                              pieceStyle={ps.id}
                              glowEnabled={glowEnabled}
                            />
                          </div>
                          <div className="w-4 h-4">
                            <PieceRenderer
                              mark="O"
                              theme={activePreviewConfig}
                              pieceStyle={ps.id}
                              glowEnabled={glowEnabled}
                            />
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">
                            {ps.name}
                          </div>
                          <div className="text-[11px] text-slate-400 line-clamp-1">
                            {ps.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-300 mb-2">
                  Hiệu ứng hỗ trợ quan sát &amp; Âm thanh
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLastMove((v) => !v)}
                    className={`px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                      showLastMove
                        ? 'border-sky-400 bg-sky-500/15 text-white'
                        : 'border-[#1E3A5F] bg-[#0F2038] text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-bold">Highlight nước cuối</div>
                    <div className="text-[11px] text-sky-300 mt-0.5">
                      {showLastMove ? 'Đang bật' : 'Đang tắt'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setGlowEnabled((v) => !v)}
                    className={`px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                      glowEnabled
                        ? 'border-sky-400 bg-sky-500/15 text-white'
                        : 'border-[#1E3A5F] bg-[#0F2038] text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>Hiệu ứng phát sáng</span>
                    </div>
                    <div className="text-[11px] text-sky-300 mt-0.5">
                      {glowEnabled ? 'Đang bật' : 'Đang tắt'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAnimEnabled((v) => !v)}
                    className={`px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                      animEnabled
                        ? 'border-sky-400 bg-sky-500/15 text-white'
                        : 'border-[#1E3A5F] bg-[#0F2038] text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-bold">Hiệu ứng chuyển động</div>
                    <div className="text-[11px] text-sky-300 mt-0.5">
                      {animEnabled ? 'Đang bật' : 'Đang tắt'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSoundEnabled((v) => !v)}
                    className={`px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                      soundEnabled
                        ? 'border-sky-400 bg-sky-500/15 text-white'
                        : 'border-[#1E3A5F] bg-[#0F2038] text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center gap-1">
                      {soundEnabled ? (
                        <Volume2 className="w-3 h-3 text-emerald-300" />
                      ) : (
                        <VolumeX className="w-3 h-3 text-slate-500" />
                      )}
                      <span>Âm thanh</span>
                    </div>
                    <div className="text-[11px] text-sky-300 mt-0.5">
                      {soundEnabled ? 'Đang bật' : 'Đang tắt'}
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 8 Board Theme Cards Grid */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="text-xs font-bold text-slate-300">
                8 Phong cách bàn cờ chuyên nghiệp
              </div>
              <div className="text-[11px] text-slate-400">
                Bấm thẻ để xem trước hoặc bấm Áp dụng trên từng giao diện
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {GOMOKU_THEMES.map((themeItem) => {
                const isSelected = previewTheme === themeItem.id;
                const isCurrentlyApplied = settings.boardTheme === themeItem.id;

                return (
                  <div
                    key={themeItem.id}
                    onClick={() => setPreviewTheme(themeItem.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPreviewTheme(themeItem.id);
                      }
                    }}
                    className={`rounded-2xl border p-3 flex flex-col justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-amber-400 bg-[#122644]'
                        : 'border-[#1E3A5F] bg-[#0F2038] hover:border-sky-500/60'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="max-w-[165px] mx-auto">
                        <ThemePreview
                          themeId={themeItem.id}
                          pieceStyle={previewPiece}
                          compact={true}
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-sm font-extrabold text-white truncate">
                            {themeItem.name}
                          </span>
                          {isCurrentlyApplied && (
                            <span className="text-[11px] font-bold text-emerald-400 shrink-0">
                              Đang dùng
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-semibold text-sky-300">
                          {themeItem.subtitle}
                        </div>
                        <p className="mt-1 text-xs text-slate-400 leading-snug line-clamp-2">
                          {themeItem.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewTheme(themeItem.id);
                        }}
                        className={`flex-1 py-1.5 px-2 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                            : 'border-[#1E3A5F] bg-[#091526] text-slate-300 hover:bg-[#132948]'
                        }`}
                      >
                        Xem trước
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewTheme(themeItem.id);
                          commitPatch(themeItem.id, true);
                        }}
                        className="flex-1 py-1.5 px-2 text-xs font-extrabold rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer"
                      >
                        Áp dụng
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#1E3A5F] flex flex-wrap items-center justify-between gap-2.5 bg-[#091526]">
          <button
            type="button"
            onClick={handleResetDefault}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#0F2038] hover:bg-[#162D4D] text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
            <span>Khôi phục giao diện mặc định</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#0F2038] text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={() => commitPatch(undefined, true)}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Áp dụng ngay</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
