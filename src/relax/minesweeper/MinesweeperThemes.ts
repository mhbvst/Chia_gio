import type { MinesweeperThemeId } from './MinesweeperTypes';

export interface MinesweeperThemeConfig {
  id: MinesweeperThemeId;
  name: string;
  subtitle: string;
  isLight: boolean;
  boardFrameClass: string;
  gridBgClass: string;
  unrevealedCellClass: string;
  unrevealedHoverClass: string;
  revealedCellClass: string;
  explodedCellClass: string;
  wrongFlagCellClass: string;
  hintSafeRingClass: string;
  hintMineRingClass: string;
  hintSourceRingClass: string;
  cellBorderRadiusClass: string;
  previewSwatches: [string, string, string];
  numberColors: Record<number, string>;
}

export const DEFAULT_MINESWEEPER_THEME: MinesweeperThemeId = 'modern-dark';

export const MINESWEEPER_THEMES: MinesweeperThemeConfig[] = [
  {
    id: 'modern-dark',
    name: 'Modern Dark',
    subtitle: 'Xanh navy & xám thép hiện đại',
    isLight: false,
    boardFrameClass:
      'bg-[#0A192A] border border-sky-400/25 shadow-[0_14px_34px_rgba(2,8,20,0.65)]',
    gridBgClass: 'bg-[#071320]',
    unrevealedCellClass:
      'bg-gradient-to-b from-[#254465] to-[#1A334E] border border-[#3B628C]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_1px_2px_rgba(0,0,0,0.45)]',
    unrevealedHoverClass: 'hover:from-[#2F557D] hover:to-[#214060]',
    revealedCellClass: 'bg-[#0E2034] border border-[#1B3552]',
    explodedCellClass: 'bg-red-600/90 border border-red-300',
    wrongFlagCellClass: 'bg-red-950/85 border border-red-400/70',
    hintSafeRingClass: 'ring-2 ring-emerald-400 bg-emerald-500/25',
    hintMineRingClass: 'ring-2 ring-amber-400 bg-amber-500/25',
    hintSourceRingClass: 'ring-2 ring-sky-400',
    cellBorderRadiusClass: 'rounded-[4px]',
    previewSwatches: ['#0A192A', '#254465', '#38BDF8'],
    numberColors: {
      1: 'text-sky-400',
      2: 'text-emerald-400',
      3: 'text-rose-400',
      4: 'text-indigo-300',
      5: 'text-red-400',
      6: 'text-cyan-300',
      7: 'text-violet-300',
      8: 'text-slate-300',
    },
  },
  {
    id: 'classic-windows',
    name: 'Classic Windows',
    subtitle: 'Phong cách Dò Mìn 95/XP kinh điển',
    isLight: true,
    boardFrameClass:
      'bg-[#BDBDBD] border-2 border-t-[#FFFFFF] border-l-[#FFFFFF] border-r-[#6E6E6E] border-b-[#6E6E6E] shadow-xl',
    gridBgClass: 'bg-[#7B7B7B]',
    unrevealedCellClass:
      'bg-[#C6C6C6] border-2 border-t-[#FFFFFF] border-l-[#FFFFFF] border-r-[#7B7B7B] border-b-[#7B7B7B]',
    unrevealedHoverClass: 'hover:bg-[#D2D2D2]',
    revealedCellClass: 'bg-[#CFCFCF] border border-[#9E9E9E]',
    explodedCellClass: 'bg-[#EF4444] border border-[#991B1B]',
    wrongFlagCellClass: 'bg-[#FCA5A5] border border-[#B91C1C]',
    hintSafeRingClass: 'ring-2 ring-emerald-600 bg-emerald-200',
    hintMineRingClass: 'ring-2 ring-amber-600 bg-amber-200',
    hintSourceRingClass: 'ring-2 ring-blue-600',
    cellBorderRadiusClass: 'rounded-none',
    previewSwatches: ['#C6C6C6', '#7B7B7B', '#1D4ED8'],
    numberColors: {
      1: 'text-[#0000FF]',
      2: 'text-[#007B00]',
      3: 'text-[#FF0000]',
      4: 'text-[#00007B]',
      5: 'text-[#7B0000]',
      6: 'text-[#007B7B]',
      7: 'text-[#6B21A8]',
      8: 'text-[#374151]',
    },
  },
  {
    id: 'light-minimal',
    name: 'Light Minimal',
    subtitle: 'Trắng sáng và xanh dịu thanh thoát',
    isLight: true,
    boardFrameClass:
      'bg-[#F1F5F9] border border-[#CBD5E1] shadow-lg',
    gridBgClass: 'bg-[#DCE6F2]',
    unrevealedCellClass:
      'bg-white border border-[#BFD0E3] shadow-[0_1px_2px_rgba(15,23,42,0.08)]',
    unrevealedHoverClass: 'hover:bg-[#EFF6FF] hover:border-[#93C5FD]',
    revealedCellClass: 'bg-[#E8F0FA] border border-[#D3E0EF]',
    explodedCellClass: 'bg-rose-500 border border-rose-700',
    wrongFlagCellClass: 'bg-rose-100 border border-rose-400',
    hintSafeRingClass: 'ring-2 ring-emerald-500 bg-emerald-100',
    hintMineRingClass: 'ring-2 ring-amber-500 bg-amber-100',
    hintSourceRingClass: 'ring-2 ring-blue-500',
    cellBorderRadiusClass: 'rounded-[5px]',
    previewSwatches: ['#F1F5F9', '#FFFFFF', '#0D4EA6'],
    numberColors: {
      1: 'text-blue-600',
      2: 'text-emerald-600',
      3: 'text-red-600',
      4: 'text-blue-900',
      5: 'text-rose-800',
      6: 'text-cyan-700',
      7: 'text-purple-700',
      8: 'text-slate-700',
    },
  },
  {
    id: 'retro-pixel',
    name: 'Retro Pixel',
    subtitle: 'Arcade pixel sắc nét cổ điển',
    isLight: false,
    boardFrameClass:
      'bg-[#1B212C] border-2 border-[#475569] shadow-[0_12px_28px_rgba(0,0,0,0.75)]',
    gridBgClass: 'bg-[#0F131A]',
    unrevealedCellClass:
      'bg-[#334155] border-2 border-t-[#64748B] border-l-[#64748B] border-r-[#1E293B] border-b-[#1E293B]',
    unrevealedHoverClass: 'hover:bg-[#3F4E66]',
    revealedCellClass: 'bg-[#161D28] border border-[#283344]',
    explodedCellClass: 'bg-[#DC2626] border-2 border-[#FCA5A5]',
    wrongFlagCellClass: 'bg-[#7F1D1D] border-2 border-[#F87171]',
    hintSafeRingClass: 'ring-2 ring-lime-400 bg-lime-500/20',
    hintMineRingClass: 'ring-2 ring-yellow-400 bg-yellow-500/20',
    hintSourceRingClass: 'ring-2 ring-cyan-400',
    cellBorderRadiusClass: 'rounded-none',
    previewSwatches: ['#1B212C', '#334155', '#FACC15'],
    numberColors: {
      1: 'text-[#60A5FA]',
      2: 'text-[#4ADE80]',
      3: 'text-[#F87171]',
      4: 'text-[#A5B4FC]',
      5: 'text-[#FB7185]',
      6: 'text-[#22D3EE]',
      7: 'text-[#C084FC]',
      8: 'text-[#CBD5E1]',
    },
  },
  {
    id: 'neon-cyber',
    name: 'Neon Cyber',
    subtitle: 'Xanh cyan & tím công nghệ rõ nét',
    isLight: false,
    boardFrameClass:
      'bg-[#070D19] border border-cyan-400/40 shadow-[0_0_26px_rgba(34,211,238,0.14)]',
    gridBgClass: 'bg-[#040811]',
    unrevealedCellClass:
      'bg-[#102338] border border-cyan-400/35 shadow-[inset_0_0_8px_rgba(34,211,238,0.12)]',
    unrevealedHoverClass: 'hover:bg-[#173352] hover:border-cyan-300/75',
    revealedCellClass: 'bg-[#081222] border border-indigo-500/25',
    explodedCellClass: 'bg-rose-600 border border-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.65)]',
    wrongFlagCellClass: 'bg-fuchsia-950/90 border border-rose-400',
    hintSafeRingClass: 'ring-2 ring-emerald-400 bg-emerald-500/20',
    hintMineRingClass: 'ring-2 ring-amber-400 bg-amber-500/20',
    hintSourceRingClass: 'ring-2 ring-cyan-300',
    cellBorderRadiusClass: 'rounded-[4px]',
    previewSwatches: ['#070D19', '#102338', '#22D3EE'],
    numberColors: {
      1: 'text-cyan-300',
      2: 'text-emerald-300',
      3: 'text-rose-400',
      4: 'text-indigo-300',
      5: 'text-pink-400',
      6: 'text-teal-300',
      7: 'text-purple-300',
      8: 'text-slate-300',
    },
  },
  {
    id: 'premium',
    name: 'Premium',
    subtitle: 'Navy ánh vàng tinh tế sang trọng',
    isLight: false,
    boardFrameClass:
      'bg-gradient-to-b from-[#131C2E] to-[#0B1220] border border-amber-400/35 shadow-[0_18px_38px_rgba(0,0,0,0.7)]',
    gridBgClass: 'bg-[#090F1C]',
    unrevealedCellClass:
      'bg-gradient-to-b from-[#2A3955] to-[#1D2940] border border-amber-300/25 shadow-[inset_0_1px_0_rgba(253,224,71,0.16)]',
    unrevealedHoverClass: 'hover:from-[#35486A] hover:to-[#243450] hover:border-amber-300/50',
    revealedCellClass: 'bg-[#10192B] border border-[#22304B]',
    explodedCellClass: 'bg-red-600/95 border border-amber-200',
    wrongFlagCellClass: 'bg-red-950/90 border border-rose-400',
    hintSafeRingClass: 'ring-2 ring-emerald-400 bg-emerald-500/20',
    hintMineRingClass: 'ring-2 ring-amber-300 bg-amber-400/25',
    hintSourceRingClass: 'ring-2 ring-amber-200',
    cellBorderRadiusClass: 'rounded-[5px]',
    previewSwatches: ['#131C2E', '#2A3955', '#FBBF24'],
    numberColors: {
      1: 'text-sky-300',
      2: 'text-emerald-300',
      3: 'text-rose-400',
      4: 'text-blue-300',
      5: 'text-red-400',
      6: 'text-cyan-300',
      7: 'text-violet-300',
      8: 'text-amber-100/80',
    },
  },
];

export function sanitizeMinesweeperTheme(val: unknown): MinesweeperThemeId {
  if (
    val === 'classic-windows' ||
    val === 'modern-dark' ||
    val === 'light-minimal' ||
    val === 'retro-pixel' ||
    val === 'neon-cyber' ||
    val === 'premium'
  ) {
    return val;
  }
  return DEFAULT_MINESWEEPER_THEME;
}

export function getMinesweeperThemeConfig(
  id: MinesweeperThemeId
): MinesweeperThemeConfig {
  return (
    MINESWEEPER_THEMES.find((t) => t.id === id) ??
    MINESWEEPER_THEMES[0]
  );
}
