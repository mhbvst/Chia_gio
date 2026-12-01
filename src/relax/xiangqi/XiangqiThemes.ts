import type {
  XiangqiBoardTheme,
  XiangqiPieceStyle,
  XiangqiRiverLabelStyle,
} from './XiangqiTypes';

export interface XiangqiBoardThemeConfig {
  id: XiangqiBoardTheme;
  name: string;
  subtitle: string;
  frameBgClass: string;
  boardBgHex: string;
  boardInnerHex: string;
  gridLineHex: string;
  outerBorderHex: string;
  riverTextHex: string;
  coordTextClass: string;
  previewSwatches: [string, string, string];
  useDarkContrastPieces?: boolean;
}

export interface XiangqiPieceStyleConfig {
  id: XiangqiPieceStyle;
  name: string;
  subtitle: string;
  redBg: string;
  redBorder: string;
  redInnerRing: string;
  redText: string;
  blackBg: string;
  blackBorder: string;
  blackInnerRing: string;
  blackText: string;
}

export const XIANGQI_BOARD_THEMES: XiangqiBoardThemeConfig[] = [
  {
    id: 'traditional-wood',
    name: 'Traditional Wood',
    subtitle: 'Gỗ tự nhiên cổ điển, đường nét rõ ràng',
    frameBgClass: 'bg-[#6E4423] border-[#4A2C13]',
    boardBgHex: '#DEB377',
    boardInnerHex: '#E6BF85',
    gridLineHex: '#4B2B14',
    outerBorderHex: '#3A1F0D',
    riverTextHex: '#4B2B14',
    coordTextClass: 'text-amber-100/80',
    previewSwatches: ['#6E4423', '#DEB377', '#B91C1C'],
  },
  {
    id: 'premium-chinese',
    name: 'Premium Chinese',
    subtitle: 'Gỗ gụ Á Đông & viền vàng đồng sang trọng',
    frameBgClass: 'bg-[#3D1C12] border-[#C59B43]/60',
    boardBgHex: '#C58B52',
    boardInnerHex: '#CF975E',
    gridLineHex: '#2E140B',
    outerBorderHex: '#B8892E',
    riverTextHex: '#2E140B',
    coordTextClass: 'text-amber-200/85',
    previewSwatches: ['#3D1C12', '#C58B52', '#D4AF37'],
  },
  {
    id: 'modern-dark',
    name: 'Modern Dark',
    subtitle: 'Xanh navy hiện đại, đường kẻ sáng dịu mắt',
    frameBgClass: 'bg-[#091828] border-sky-400/35',
    boardBgHex: '#10243A',
    boardInnerHex: '#142C47',
    gridLineHex: '#64A3D8',
    outerBorderHex: '#38BDF8',
    riverTextHex: '#7DD3FC',
    coordTextClass: 'text-sky-300/80',
    previewSwatches: ['#091828', '#142C47', '#F87171'],
    useDarkContrastPieces: true,
  },
  {
    id: 'minimal',
    name: 'Minimal',
    subtitle: 'Trắng ngà tối giản, tương phản cao không rối mắt',
    frameBgClass: 'bg-[#E2DDD2] border-[#B8B0A0]',
    boardBgHex: '#F7F4EC',
    boardInnerHex: '#FAF8F2',
    gridLineHex: '#334155',
    outerBorderHex: '#1E293B',
    riverTextHex: '#475569',
    coordTextClass: 'text-slate-700',
    previewSwatches: ['#F7F4EC', '#334155', '#DC2626'],
  },
  {
    id: 'imperial-gold',
    name: 'Imperial Gold',
    subtitle: 'Cung đình vàng đồng & đỏ đô quyền uy',
    frameBgClass: 'bg-[#4C0E11] border-[#D4AF37]/75',
    boardBgHex: '#E8C56E',
    boardInnerHex: '#EED081',
    gridLineHex: '#4F1215',
    outerBorderHex: '#7A1C20',
    riverTextHex: '#631417',
    coordTextClass: 'text-amber-200',
    previewSwatches: ['#4C0E11', '#E8C56E', '#7A1C20'],
  },
  {
    id: 'classic-green',
    name: 'Classic Green',
    subtitle: 'Xanh lá trầm thư thái dễ quan sát lâu',
    frameBgClass: 'bg-[#123123] border-emerald-400/35',
    boardBgHex: '#1B4B36',
    boardInnerHex: '#20563E',
    gridLineHex: '#9FD9BE',
    outerBorderHex: '#6EE7B7',
    riverTextHex: '#A7F3D0',
    coordTextClass: 'text-emerald-200/80',
    previewSwatches: ['#123123', '#1B4B36', '#FCA5A5'],
    useDarkContrastPieces: true,
  },
];

export const XIANGQI_PIECE_STYLES: XiangqiPieceStyleConfig[] = [
  {
    id: 'traditional',
    name: 'Traditional (Gỗ khắc)',
    subtitle: 'Quân gỗ ấm chạm khắc viền nổi truyền thống',
    redBg: 'radial-gradient(circle at 32% 28%, #FCEFD2 0%, #EAD2A2 62%, #CFAF74 100%)',
    redBorder: '#8B5A2B',
    redInnerRing: '#B91C1C',
    redText: '#B91C1C',
    blackBg: 'radial-gradient(circle at 32% 28%, #FCEFD2 0%, #EAD2A2 62%, #CFAF74 100%)',
    blackBorder: '#5C3A1E',
    blackInnerRing: '#1E293B',
    blackText: '#111827',
  },
  {
    id: 'classic',
    name: 'Classic (Đỏ & Đen cổ điển)',
    subtitle: 'Quân đỏ và đen tách màu tương phản mạnh',
    redBg: 'radial-gradient(circle at 30% 25%, #B91C1C 0%, #881313 70%, #5B0B0B 100%)',
    redBorder: '#FCA5A5',
    redInnerRing: '#FDE68A',
    redText: '#FEF2F2',
    blackBg: 'radial-gradient(circle at 30% 25%, #334155 0%, #1E293B 70%, #090D16 100%)',
    blackBorder: '#94A3B8',
    blackInnerRing: '#CBD5E1',
    blackText: '#F8FAFC',
  },
  {
    id: 'premium',
    name: 'Premium (Ngà khảm vàng)',
    subtitle: 'Mặt ngà bóng viền đồng cao cấp sang trọng',
    redBg: 'radial-gradient(circle at 32% 28%, #FFFDF8 0%, #F4E9D2 68%, #DFC89D 100%)',
    redBorder: '#B8860B',
    redInnerRing: '#991B1B',
    redText: '#991B1B',
    blackBg: 'radial-gradient(circle at 32% 28%, #27272A 0%, #18181B 70%, #09090B 100%)',
    blackBorder: '#D4AF37',
    blackInnerRing: '#EAB308',
    blackText: '#FDE68A',
  },
  {
    id: 'modern',
    name: 'Modern (Tối giản)',
    subtitle: 'Phẳng sắc nét, tối ưu cho màn hình nhỏ',
    redBg: '#FFF1F2',
    redBorder: '#E11D48',
    redInnerRing: '#FDA4AF',
    redText: '#BE123C',
    blackBg: '#0F172A',
    blackBorder: '#64748B',
    blackInnerRing: '#475569',
    blackText: '#F1F5F9',
  },
];

export function getXiangqiBoardTheme(id: XiangqiBoardTheme): XiangqiBoardThemeConfig {
  return XIANGQI_BOARD_THEMES.find((t) => t.id === id) ?? XIANGQI_BOARD_THEMES[0];
}

export function getXiangqiPieceStyle(id: XiangqiPieceStyle): XiangqiPieceStyleConfig {
  return XIANGQI_PIECE_STYLES.find((s) => s.id === id) ?? XIANGQI_PIECE_STYLES[0];
}

export function getRiverLabels(style: XiangqiRiverLabelStyle): [string, string] {
  return style === 'chu-han-gioi'
    ? ['楚 漢 界', 'CHU HÀN GIỚI']
    : ['楚 河', '漢 界'];
}
