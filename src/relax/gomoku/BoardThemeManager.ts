import type { GomokuBoardTheme, GomokuPieceStyle } from './GomokuTypes';

export interface GomokuThemeConfig {
  id: GomokuBoardTheme;
  name: string;
  subtitle: string;
  description: string;
  isDarkSurface: boolean;
  frameBg: string;
  frameBorder: string;
  boardBg: string;
  boardGradient?: string;
  boardPattern?: 'wood' | 'marble' | 'forest' | 'grid-glow' | 'none';
  lineColor: string;
  outerLineColor: string;
  starColor: string;
  coordColor: string;
  hoverCellBg: string;
  lastMoveBg: string;
  lastMoveRing: string;
  winCellBg: string;
  winLineColor: string;
  xColor: string;
  xSecondaryColor: string;
  oColor: string;
  oSecondaryColor: string;
  pieceGlowX?: string;
  pieceGlowO?: string;
  stoneShadow: string;
}

export const DEFAULT_BOARD_THEME: GomokuBoardTheme = 'classic-wood';
export const DEFAULT_PIECE_STYLE: GomokuPieceStyle = 'theme';

export const GOMOKU_THEMES: readonly GomokuThemeConfig[] = [
  {
    id: 'classic-wood',
    name: 'Classic Wood',
    subtitle: 'Gỗ cổ điển',
    description: 'Nền gỗ vàng nâu vân nhẹ, đường kẻ nâu đậm, quân X đen và O trắng truyền thống.',
    isDarkSurface: false,
    frameBg: '#5C3A1E',
    frameBorder: '#8B5E34',
    boardBg: '#DFB67E',
    boardGradient: 'linear-gradient(145deg, #E5BF89 0%, #D9AC70 50%, #D3A262 100%)',
    boardPattern: 'wood',
    lineColor: '#5C3A1E',
    outerLineColor: '#432813',
    starColor: '#3B210E',
    coordColor: '#FDE6C4',
    hoverCellBg: 'rgba(67, 40, 19, 0.10)',
    lastMoveBg: 'rgba(217, 119, 6, 0.22)',
    lastMoveRing: '#B45309',
    winCellBg: 'rgba(245, 158, 11, 0.34)',
    winLineColor: '#B45309',
    xColor: '#18181B',
    xSecondaryColor: '#3F3F46',
    oColor: '#FFFFFF',
    oSecondaryColor: '#D4D4D8',
    stoneShadow: '0 2px 4px rgba(34, 18, 6, 0.32)',
  },
  {
    id: 'modern-dark',
    name: 'Modern Dark',
    subtitle: 'Hiện đại tối',
    description: 'Nền xanh navy đậm, kẻ xanh xám dịu mắt, quân X cyan và O vàng sáng phát sáng nhẹ.',
    isDarkSurface: true,
    frameBg: '#091526',
    frameBorder: '#1E3A5F',
    boardBg: '#0E2038',
    boardGradient: 'linear-gradient(155deg, #102440 0%, #0C1B31 100%)',
    boardPattern: 'none',
    lineColor: '#33527A',
    outerLineColor: '#4A72A5',
    starColor: '#60A5FA',
    coordColor: '#93C5FD',
    hoverCellBg: 'rgba(56, 189, 248, 0.14)',
    lastMoveBg: 'rgba(56, 189, 248, 0.20)',
    lastMoveRing: '#38BDF8',
    winCellBg: 'rgba(250, 204, 21, 0.22)',
    winLineColor: '#FDE047',
    xColor: '#22D3EE',
    xSecondaryColor: '#0891B2',
    oColor: '#FACC15',
    oSecondaryColor: '#CA8A04',
    pieceGlowX: '0 0 8px rgba(34, 211, 238, 0.45)',
    pieceGlowO: '0 0 8px rgba(250, 204, 21, 0.42)',
    stoneShadow: '0 2px 6px rgba(0, 0, 0, 0.45)',
  },
  {
    id: 'premium-marble',
    name: 'Premium Marble',
    subtitle: 'Đá cẩm thạch',
    description: 'Bề mặt đá marble sang trọng, đường kẻ tinh tế, quân X đen bóng và O trắng bạc.',
    isDarkSurface: false,
    frameBg: '#334155',
    frameBorder: '#64748B',
    boardBg: '#EDF1F6',
    boardGradient: 'linear-gradient(135deg, #F8FAFC 0%, #E5EBF2 52%, #DCE3EC 100%)',
    boardPattern: 'marble',
    lineColor: '#94A3B8',
    outerLineColor: '#475569',
    starColor: '#475569',
    coordColor: '#E2E8F0',
    hoverCellBg: 'rgba(51, 65, 85, 0.08)',
    lastMoveBg: 'rgba(14, 165, 233, 0.16)',
    lastMoveRing: '#0284C7',
    winCellBg: 'rgba(245, 158, 11, 0.24)',
    winLineColor: '#D97706',
    xColor: '#0F172A',
    xSecondaryColor: '#334155',
    oColor: '#F8FAFC',
    oSecondaryColor: '#64748B',
    stoneShadow: '0 2px 5px rgba(15, 23, 42, 0.25)',
  },
  {
    id: 'classic-paper',
    name: 'Classic Paper',
    subtitle: 'Giấy cổ điển',
    description: 'Nền giấy kem ấm thân thiện, kẻ nâu nhạt kiểu vở kẻ ô, quân X đen và O đỏ.',
    isDarkSurface: false,
    frameBg: '#B89B74',
    frameBorder: '#9A7D56',
    boardBg: '#FAF4E4',
    boardGradient: 'linear-gradient(180deg, #FCF8EC 0%, #F5ECD7 100%)',
    boardPattern: 'none',
    lineColor: '#C4A882',
    outerLineColor: '#8C6E48',
    starColor: '#8C6E48',
    coordColor: '#3F2E1A',
    hoverCellBg: 'rgba(140, 110, 72, 0.10)',
    lastMoveBg: 'rgba(234, 179, 8, 0.20)',
    lastMoveRing: '#B45309',
    winCellBg: 'rgba(22, 163, 74, 0.18)',
    winLineColor: '#15803D',
    xColor: '#1E293B',
    xSecondaryColor: '#475569',
    oColor: '#DC2626',
    oSecondaryColor: '#991B1B',
    stoneShadow: '0 1px 2px rgba(63, 46, 26, 0.18)',
  },
  {
    id: 'neon-cyber',
    name: 'Neon Cyber',
    subtitle: 'Công nghệ tương lai',
    description: 'Nền đen xanh công nghệ, lưới cyan sắc nét, quân X xanh và O tím phát sáng dịu.',
    isDarkSurface: true,
    frameBg: '#040812',
    frameBorder: '#0E7490',
    boardBg: '#07101E',
    boardGradient: 'radial-gradient(circle at 50% 45%, #0B1B30 0%, #050B16 100%)',
    boardPattern: 'grid-glow',
    lineColor: '#155E75',
    outerLineColor: '#06B6D4',
    starColor: '#22D3EE',
    coordColor: '#67E8F9',
    hoverCellBg: 'rgba(34, 211, 238, 0.14)',
    lastMoveBg: 'rgba(34, 211, 238, 0.20)',
    lastMoveRing: '#22D3EE',
    winCellBg: 'rgba(192, 132, 252, 0.24)',
    winLineColor: '#E879F9',
    xColor: '#38BDF8',
    xSecondaryColor: '#0284C7',
    oColor: '#C084FC',
    oSecondaryColor: '#9333EA',
    pieceGlowX: '0 0 9px rgba(56, 189, 248, 0.55)',
    pieceGlowO: '0 0 9px rgba(192, 132, 252, 0.55)',
    stoneShadow: '0 2px 6px rgba(0, 0, 0, 0.6)',
  },
  {
    id: 'ocean-blue',
    name: 'Ocean Blue',
    subtitle: 'Đại dương',
    description: 'Nền xanh biển nhạt chuyển sắc êm mắt, kẻ xanh đậm, quân X navy và O trắng xanh.',
    isDarkSurface: false,
    frameBg: '#075985',
    frameBorder: '#0369A1',
    boardBg: '#D8F0FE',
    boardGradient: 'linear-gradient(155deg, #E8F6FF 0%, #CBE9FC 55%, #BCE2FA 100%)',
    boardPattern: 'none',
    lineColor: '#2B78A8',
    outerLineColor: '#0C4A6E',
    starColor: '#0369A1',
    coordColor: '#E0F2FE',
    hoverCellBg: 'rgba(3, 105, 161, 0.11)',
    lastMoveBg: 'rgba(2, 132, 199, 0.20)',
    lastMoveRing: '#0369A1',
    winCellBg: 'rgba(245, 158, 11, 0.25)',
    winLineColor: '#B45309',
    xColor: '#0B2545',
    xSecondaryColor: '#1E3A8A',
    oColor: '#FFFFFF',
    oSecondaryColor: '#0284C7',
    stoneShadow: '0 2px 4px rgba(11, 37, 69, 0.24)',
  },
  {
    id: 'forest-green',
    name: 'Forest Green',
    subtitle: 'Rừng xanh',
    description: 'Nền xanh lá trầm tự nhiên với họa tiết dịu nhẹ, quân X trắng và O vàng nổi bật.',
    isDarkSurface: true,
    frameBg: '#0A281B',
    frameBorder: '#1B5E3F',
    boardBg: '#13442E',
    boardGradient: 'linear-gradient(155deg, #164D34 0%, #103A27 100%)',
    boardPattern: 'forest',
    lineColor: '#2A6F4E',
    outerLineColor: '#45946D',
    starColor: '#86EFAC',
    coordColor: '#BBF7D0',
    hoverCellBg: 'rgba(134, 239, 172, 0.14)',
    lastMoveBg: 'rgba(250, 204, 21, 0.18)',
    lastMoveRing: '#FACC15',
    winCellBg: 'rgba(250, 204, 21, 0.26)',
    winLineColor: '#FDE047',
    xColor: '#F8FAFC',
    xSecondaryColor: '#CBD5E1',
    oColor: '#FDE047',
    oSecondaryColor: '#EAB308',
    stoneShadow: '0 2px 5px rgba(4, 20, 13, 0.45)',
  },
  {
    id: 'minimal-white',
    name: 'Minimal White',
    subtitle: 'Trắng tối giản',
    description: 'Nền trắng tinh khiết, đường kẻ xám sắc nét, quân X đen và O đỏ tập trung tối đa.',
    isDarkSurface: false,
    frameBg: '#E2E8F0',
    frameBorder: '#CBD5E1',
    boardBg: '#FFFFFF',
    boardGradient: 'linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%)',
    boardPattern: 'none',
    lineColor: '#CBD5E1',
    outerLineColor: '#64748B',
    starColor: '#475569',
    coordColor: '#334155',
    hoverCellBg: 'rgba(15, 23, 42, 0.06)',
    lastMoveBg: 'rgba(59, 130, 246, 0.14)',
    lastMoveRing: '#2563EB',
    winCellBg: 'rgba(245, 158, 11, 0.22)',
    winLineColor: '#D97706',
    xColor: '#0F172A',
    xSecondaryColor: '#334155',
    oColor: '#E11D48',
    oSecondaryColor: '#BE123C',
    stoneShadow: '0 1px 2px rgba(15, 23, 42, 0.14)',
  },
];

export const GOMOKU_THEME_MAP: Record<GomokuBoardTheme, GomokuThemeConfig> =
  GOMOKU_THEMES.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {} as Record<GomokuBoardTheme, GomokuThemeConfig>);

export function normalizeBoardThemeId(raw: unknown): GomokuBoardTheme {
  if (typeof raw !== 'string') return DEFAULT_BOARD_THEME;
  switch (raw) {
    case 'classic-wood':
    case 'modern-dark':
    case 'premium-marble':
    case 'classic-paper':
    case 'neon-cyber':
    case 'ocean-blue':
    case 'forest-green':
    case 'minimal-white':
      return raw;
    // Legacy saved IDs compatibility
    case 'wood':
      return 'classic-wood';
    case 'navy':
    case 'slate':
      return 'modern-dark';
    case 'emerald':
      return 'forest-green';
    default:
      return DEFAULT_BOARD_THEME;
  }
}

export function getBoardThemeConfig(theme: unknown): GomokuThemeConfig {
  const id = normalizeBoardThemeId(theme);
  return GOMOKU_THEME_MAP[id] || GOMOKU_THEME_MAP[DEFAULT_BOARD_THEME];
}

export function getBoardThemeCssVariables(
  theme: GomokuThemeConfig
): Record<string, string> {
  return {
    '--gomoku-frame-bg': theme.frameBg,
    '--gomoku-frame-border': theme.frameBorder,
    '--gomoku-board-bg': theme.boardBg,
    '--gomoku-line-color': theme.lineColor,
    '--gomoku-outer-line': theme.outerLineColor,
    '--gomoku-star-color': theme.starColor,
    '--gomoku-coord-color': theme.coordColor,
    '--gomoku-hover-bg': theme.hoverCellBg,
    '--gomoku-last-bg': theme.lastMoveBg,
    '--gomoku-last-ring': theme.lastMoveRing,
    '--gomoku-win-bg': theme.winCellBg,
    '--gomoku-win-line': theme.winLineColor,
    '--gomoku-x-color': theme.xColor,
    '--gomoku-o-color': theme.oColor,
  };
}

export interface GomokuPieceStyleOption {
  id: GomokuPieceStyle;
  name: string;
  description: string;
}

export const GOMOKU_PIECE_STYLES: readonly GomokuPieceStyleOption[] = [
  {
    id: 'theme',
    name: 'Theo giao diện',
    description: 'Tự động phối màu quân X/O hài hòa với theme bàn cờ đang chọn.',
  },
  {
    id: 'classic-xo',
    name: 'X / O truyền thống',
    description: 'Chữ X và vòng O nét đậm sắc sảo theo phong cách cờ Caro cổ điển.',
  },
  {
    id: 'stone-bw',
    name: 'Quân tròn đen / trắng',
    description: 'Quân cờ tròn nổi khối 3D kiểu cờ vây đen (X) và trắng (O) dễ phân biệt.',
  },
  {
    id: 'blue-yellow',
    name: 'Xanh / Vàng tương phản',
    description: 'Quân X xanh dương/cyan và quân O vàng rực độ tương phản cao.',
  },
  {
    id: 'glow',
    name: 'Quân cờ phát sáng',
    description: 'Quân X/O có viền ánh sáng dịu, cực kỳ nổi bật trên nền tối.',
  },
  {
    id: 'minimal',
    name: 'Tối giản hiện đại',
    description: 'Đường nét hình học thanh mảnh, tinh gọn và thoáng mắt.',
  },
];

export function sanitizePieceStyle(val: unknown): GomokuPieceStyle {
  if (
    val === 'theme' ||
    val === 'classic-xo' ||
    val === 'stone-bw' ||
    val === 'blue-yellow' ||
    val === 'glow' ||
    val === 'minimal'
  ) {
    return val;
  }
  return DEFAULT_PIECE_STYLE;
}
