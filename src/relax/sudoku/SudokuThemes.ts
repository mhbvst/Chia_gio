import type { SudokuThemeId } from './SudokuTypes';

export interface SudokuThemeConfig {
  id: SudokuThemeId;
  name: string;
  subtitle: string;
  isLight: boolean;
  boardFrameClass: string;
  outerBorderClass: string;
  cellBaseBgClass: string;
  givenCellBgClass: string;
  selectedCellBgClass: string;
  relatedCellBgClass: string;
  sameDigitBgClass: string;
  errorCellBgClass: string;
  hintCellBgClass: string;
  thinBorderClass: string;
  thickBorderClass: string;
  givenTextClass: string;
  userTextClass: string;
  errorTextClass: string;
  noteTextClass: string;
  previewSwatches: [string, string, string];
}

export const DEFAULT_SUDOKU_THEME: SudokuThemeId = 'modern-dark';

export const SUDOKU_THEMES: SudokuThemeConfig[] = [
  {
    id: 'modern-dark',
    name: 'Modern Dark',
    subtitle: 'Xanh navy & cyan rõ nét dịu mắt',
    isLight: false,
    boardFrameClass: 'bg-[#081728] border border-sky-400/25 shadow-2xl',
    outerBorderClass: 'border-2 border-sky-300/60',
    cellBaseBgClass: 'bg-[#0D2138] hover:bg-[#132C49]',
    givenCellBgClass: 'bg-[#122A45]',
    selectedCellBgClass: 'bg-[#1B4B7A] ring-2 ring-inset ring-sky-400',
    relatedCellBgClass: 'bg-[#132E4D]',
    sameDigitBgClass: 'bg-[#183E66]',
    errorCellBgClass: 'bg-red-950/85 ring-1 ring-inset ring-red-400',
    hintCellBgClass: 'bg-amber-500/25 ring-2 ring-inset ring-amber-400',
    thinBorderClass: 'border-sky-300/15',
    thickBorderClass: 'border-sky-300/60',
    givenTextClass: 'text-white',
    userTextClass: 'text-cyan-300',
    errorTextClass: 'text-red-400',
    noteTextClass: 'text-slate-300',
    previewSwatches: ['#081728', '#122A45', '#22D3EE'],
  },
  {
    id: 'classic-paper',
    name: 'Classic Paper',
    subtitle: 'Giấy kem cổ điển thân thiện',
    isLight: true,
    boardFrameClass: 'bg-[#EFE6D2] border border-[#C9B99B] shadow-xl',
    outerBorderClass: 'border-2 border-[#4A3B2A]',
    cellBaseBgClass: 'bg-[#FAF5E9] hover:bg-[#F3EBD8]',
    givenCellBgClass: 'bg-[#EFE6D5]',
    selectedCellBgClass: 'bg-[#CFE4FA] ring-2 ring-inset ring-[#1D4ED8]',
    relatedCellBgClass: 'bg-[#F0E9DA]',
    sameDigitBgClass: 'bg-[#DBEAFE]',
    errorCellBgClass: 'bg-[#FEE2E2] ring-1 ring-inset ring-[#DC2626]',
    hintCellBgClass: 'bg-[#FEF3C7] ring-2 ring-inset ring-[#D97706]',
    thinBorderClass: 'border-[#CBBCA2]',
    thickBorderClass: 'border-[#4A3B2A]',
    givenTextClass: 'text-[#1E293B]',
    userTextClass: 'text-[#0369A1]',
    errorTextClass: 'text-[#DC2626]',
    noteTextClass: 'text-[#57534E]',
    previewSwatches: ['#FAF5E9', '#EFE6D5', '#0369A1'],
  },
  {
    id: 'minimal-white',
    name: 'Minimal White',
    subtitle: 'Trắng tối giản độ tương phản cao',
    isLight: true,
    boardFrameClass: 'bg-white border border-slate-300 shadow-xl',
    outerBorderClass: 'border-2 border-slate-800',
    cellBaseBgClass: 'bg-white hover:bg-slate-50',
    givenCellBgClass: 'bg-slate-100',
    selectedCellBgClass: 'bg-sky-200/80 ring-2 ring-inset ring-blue-600',
    relatedCellBgClass: 'bg-slate-100/85',
    sameDigitBgClass: 'bg-sky-100',
    errorCellBgClass: 'bg-rose-100 ring-1 ring-inset ring-rose-500',
    hintCellBgClass: 'bg-amber-100 ring-2 ring-inset ring-amber-500',
    thinBorderClass: 'border-slate-200',
    thickBorderClass: 'border-slate-800',
    givenTextClass: 'text-slate-950',
    userTextClass: 'text-blue-600',
    errorTextClass: 'text-red-600',
    noteTextClass: 'text-slate-500',
    previewSwatches: ['#FFFFFF', '#F1F5F9', '#2563EB'],
  },
  {
    id: 'ocean-blue',
    name: 'Ocean Blue',
    subtitle: 'Xanh đại dương sâu lắng',
    isLight: false,
    boardFrameClass: 'bg-[#072136] border border-cyan-400/30 shadow-2xl',
    outerBorderClass: 'border-2 border-cyan-300/65',
    cellBaseBgClass: 'bg-[#0C2E4A] hover:bg-[#113C5E]',
    givenCellBgClass: 'bg-[#123959]',
    selectedCellBgClass: 'bg-[#0E5A8A] ring-2 ring-inset ring-cyan-300',
    relatedCellBgClass: 'bg-[#113A5C]',
    sameDigitBgClass: 'bg-[#154C75]',
    errorCellBgClass: 'bg-rose-950/90 ring-1 ring-inset ring-rose-400',
    hintCellBgClass: 'bg-amber-500/25 ring-2 ring-inset ring-amber-300',
    thinBorderClass: 'border-cyan-300/20',
    thickBorderClass: 'border-cyan-300/65',
    givenTextClass: 'text-sky-50',
    userTextClass: 'text-cyan-300',
    errorTextClass: 'text-rose-400',
    noteTextClass: 'text-sky-200/75',
    previewSwatches: ['#072136', '#0C2E4A', '#67E8F9'],
  },
  {
    id: 'forest-green',
    name: 'Forest Green',
    subtitle: 'Xanh lá trầm thư thái tự nhiên',
    isLight: false,
    boardFrameClass: 'bg-[#0B2219] border border-emerald-400/30 shadow-2xl',
    outerBorderClass: 'border-2 border-emerald-300/60',
    cellBaseBgClass: 'bg-[#113024] hover:bg-[#173F2F]',
    givenCellBgClass: 'bg-[#173D2E]',
    selectedCellBgClass: 'bg-[#1E5C45] ring-2 ring-inset ring-emerald-300',
    relatedCellBgClass: 'bg-[#163B2D]',
    sameDigitBgClass: 'bg-[#1C4B39]',
    errorCellBgClass: 'bg-red-950/90 ring-1 ring-inset ring-red-400',
    hintCellBgClass: 'bg-amber-500/25 ring-2 ring-inset ring-amber-300',
    thinBorderClass: 'border-emerald-300/18',
    thickBorderClass: 'border-emerald-300/60',
    givenTextClass: 'text-emerald-50',
    userTextClass: 'text-amber-300',
    errorTextClass: 'text-red-400',
    noteTextClass: 'text-emerald-200/75',
    previewSwatches: ['#0B2219', '#113024', '#34D399'],
  },
  {
    id: 'premium-gold',
    name: 'Premium Gold',
    subtitle: 'Đen huyền & vàng ánh kim sang trọng',
    isLight: false,
    boardFrameClass: 'bg-[#0C0F16] border border-amber-400/40 shadow-2xl',
    outerBorderClass: 'border-2 border-amber-400/75',
    cellBaseBgClass: 'bg-[#141925] hover:bg-[#1B2232]',
    givenCellBgClass: 'bg-[#1B2230]',
    selectedCellBgClass: 'bg-[#2E384D] ring-2 ring-inset ring-amber-300',
    relatedCellBgClass: 'bg-[#1A2130]',
    sameDigitBgClass: 'bg-[#252E42]',
    errorCellBgClass: 'bg-red-950/90 ring-1 ring-inset ring-red-400',
    hintCellBgClass: 'bg-amber-400/25 ring-2 ring-inset ring-amber-300',
    thinBorderClass: 'border-amber-300/18',
    thickBorderClass: 'border-amber-400/70',
    givenTextClass: 'text-amber-50',
    userTextClass: 'text-cyan-300',
    errorTextClass: 'text-red-400',
    noteTextClass: 'text-amber-100/70',
    previewSwatches: ['#0C0F16', '#1B2230', '#FBBF24'],
  },
];

export function sanitizeSudokuTheme(val: unknown): SudokuThemeId {
  if (
    val === 'classic-paper' ||
    val === 'modern-dark' ||
    val === 'minimal-white' ||
    val === 'ocean-blue' ||
    val === 'forest-green' ||
    val === 'premium-gold'
  ) {
    return val;
  }
  return DEFAULT_SUDOKU_THEME;
}

export function getSudokuThemeConfig(id: SudokuThemeId): SudokuThemeConfig {
  return SUDOKU_THEMES.find((t) => t.id === id) ?? SUDOKU_THEMES[0];
}
