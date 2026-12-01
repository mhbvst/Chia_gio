import type {
  SolitaireCardBack,
  SolitaireCardFaceStyle,
  SolitaireShadowIntensity,
  SolitaireTableTheme,
} from './SolitaireTypes';

export interface SolitaireTableThemeConfig {
  id: SolitaireTableTheme;
  name: string;
  subtitle: string;
  tableBgClass: string;
  tableGradientStyle: string;
  panelBgClass: string;
  borderClass: string;
  emptySlotClass: string;
  accentHex: string;
  swatches: [string, string, string];
}

export const SOLITAIRE_TABLE_THEMES: SolitaireTableThemeConfig[] = [
  {
    id: 'emerald-felt',
    name: 'Classic Emerald Felt',
    subtitle: 'Nỉ xanh lá đậm cao cấp, tương phản sắc nét với quân bài trắng ngà',
    tableBgClass: 'bg-[#093A24]',
    tableGradientStyle:
      'radial-gradient(ellipse at 50% 24%, #155B3B 0%, #0B4028 58%, #062517 100%)',
    panelBgClass: 'bg-[#072618]/90',
    borderClass: 'border-amber-300/30',
    emptySlotClass: 'border-emerald-100/25 bg-[#051F13]/50',
    accentHex: '#D4AF37',
    swatches: ['#155B3B', '#062517', '#D4AF37'],
  },
  {
    id: 'royal-navy',
    name: 'Royal Velvet Navy',
    subtitle: 'Nhung xanh navy sang trọng, dịu mắt cho phiên chơi dài',
    tableBgClass: 'bg-[#0B1D36]',
    tableGradientStyle:
      'radial-gradient(ellipse at 50% 24%, #163866 0%, #0D2240 58%, #061224 100%)',
    panelBgClass: 'bg-[#081529]/90',
    borderClass: 'border-sky-300/25',
    emptySlotClass: 'border-sky-200/25 bg-[#061121]/55',
    accentHex: '#F59E0B',
    swatches: ['#163866', '#061224', '#F59E0B'],
  },
  {
    id: 'mahogany-parlor',
    name: 'Mahogany Club',
    subtitle: 'Gỗ gụ trầm ấm phong cách câu lạc bộ bài châu Âu',
    tableBgClass: 'bg-[#2D1812]',
    tableGradientStyle:
      'radial-gradient(ellipse at 50% 24%, #4B281E 0%, #2F1711 58%, #1A0C08 100%)',
    panelBgClass: 'bg-[#1D0F0B]/90',
    borderClass: 'border-amber-500/30',
    emptySlotClass: 'border-amber-200/25 bg-[#160A07]/55',
    accentHex: '#EAB308',
    swatches: ['#4B281E', '#1A0C08', '#EAB308'],
  },
  {
    id: 'crimson-velvet',
    name: 'Burgundy Royal',
    subtitle: 'Đỏ đô quý tộc tương phản nổi bật với lá bài trắng kem',
    tableBgClass: 'bg-[#451118]',
    tableGradientStyle:
      'radial-gradient(ellipse at 50% 24%, #6D1B26 0%, #441017 58%, #26070B 100%)',
    panelBgClass: 'bg-[#2B090E]/90',
    borderClass: 'border-amber-300/30',
    emptySlotClass: 'border-rose-200/25 bg-[#22070B]/55',
    accentHex: '#FBBF24',
    swatches: ['#6D1B26', '#26070B', '#FBBF24'],
  },
  {
    id: 'minimal-slate',
    name: 'Minimal Slate',
    subtitle: 'Xám đậm tối giản tập trung tuyệt đối vào bộ bài',
    tableBgClass: 'bg-[#18202B]',
    tableGradientStyle:
      'radial-gradient(ellipse at 50% 24%, #263140 0%, #19212C 60%, #0F141B 100%)',
    panelBgClass: 'bg-[#10161E]/90',
    borderClass: 'border-slate-500/35',
    emptySlotClass: 'border-slate-300/25 bg-[#0D1219]/55',
    accentHex: '#38BDF8',
    swatches: ['#263140', '#0F141B', '#38BDF8'],
  },
];

export interface SolitaireCardBackMeta {
  id: SolitaireCardBack;
  name: string;
  subtitle: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
}

export const SOLITAIRE_CARD_BACKS: SolitaireCardBackMeta[] = [
  {
    id: 'classic-blue',
    name: '1. Royal Blue',
    subtitle: 'Xanh hoàng gia mắt lưới filigree & huy hiệu vương miện',
    primaryHex: '#1D4ED8',
    secondaryHex: '#172554',
    accentHex: '#DBEAFE',
  },
  {
    id: 'diamond-pattern',
    name: '2. Diamond Luxury',
    subtitle: 'Họa tiết kim cương cắt giác ngọc bích viền ánh kim',
    primaryHex: '#0F766E',
    secondaryHex: '#042F2E',
    accentHex: '#CCFBF1',
  },
  {
    id: 'vintage-gold',
    name: '3. Golden Ornament',
    subtitle: 'Hoa văn vàng Art-Deco trên nền hổ phách trầm',
    primaryHex: '#92400E',
    secondaryHex: '#451A03',
    accentHex: '#FDE68A',
  },
  {
    id: 'premium-ornament',
    name: '4. Vintage Classic',
    subtitle: 'Cổ điển quý tộc đỏ rượu vang & chạm khắc hoàng kim',
    primaryHex: '#5C0B20',
    secondaryHex: '#2D040E',
    accentHex: '#FACC15',
  },
  {
    id: 'midnight',
    name: '5. Midnight Black',
    subtitle: 'Đen huyền bí kết hợp la bàn tinh tú ánh bạc',
    primaryHex: '#1E293B',
    secondaryHex: '#070B14',
    accentHex: '#93C5FD',
  },
  {
    id: 'emerald',
    name: '6. Emerald Green',
    subtitle: 'Xanh ngọc lục bảo với họa tiết cỏ bốn lá hoàng gia',
    primaryHex: '#047857',
    secondaryHex: '#022C22',
    accentHex: '#D1FAE5',
  },
  {
    id: 'royal-red',
    name: '7. Royal Red',
    subtitle: 'Đỏ hoàng gia hoa hồng đối xứng & đường viền kép',
    primaryHex: '#B91C1C',
    secondaryHex: '#7F1D1D',
    accentHex: '#FEE2E2',
  },
  {
    id: 'minimal',
    name: '8. Minimal Geometric',
    subtitle: 'Hình học tối giản hiện đại với ấn ký kim cương mảnh',
    primaryHex: '#334155',
    secondaryHex: '#0F172A',
    accentHex: '#E2E8F0',
  },
];

export interface SolitaireCardFaceStyleConfig {
  id: SolitaireCardFaceStyle;
  name: string;
  subtitle: string;
  bgHex: string;
  innerBorderHex: string;
  outerBorderHex: string;
  redHex: string;
  blackHex: string;
  courtGoldHex: string;
  rankFontFamily: string;
}

export const SOLITAIRE_CARD_FACE_STYLES: SolitaireCardFaceStyleConfig[] = [
  {
    id: 'royal-ivory',
    name: 'Royal Ivory (Mặc định)',
    subtitle: 'Giấy bài trắng ngà cao cấp, sắc đỏ ruby & đen than cân đối',
    bgHex: '#FCF9F0',
    innerBorderHex: '#E8DFC8',
    outerBorderHex: '#D6CFC0',
    redHex: '#C81E2B',
    blackHex: '#141923',
    courtGoldHex: '#D4AF37',
    rankFontFamily: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'modern-clean',
    name: 'Modern Pearl White',
    subtitle: 'Trắng ngọc trai tinh khiết, đường nét tối giản sắc sảo',
    bgHex: '#FFFFFF',
    innerBorderHex: '#E2E8F0',
    outerBorderHex: '#CBD5E1',
    redHex: '#DC2626',
    blackHex: '#0F172A',
    courtGoldHex: '#CA8A04',
    rankFontFamily: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'classic-parchment',
    name: 'Heritage Linen',
    subtitle: 'Chất giấy kem cổ điển ấm áp theo phong cách châu Âu',
    bgHex: '#F7F1E1',
    innerBorderHex: '#DDD1B5',
    outerBorderHex: '#C7B899',
    redHex: '#B91C1C',
    blackHex: '#1C1917',
    courtGoldHex: '#B45309',
    rankFontFamily: 'Georgia, "Times New Roman", serif',
  },
  {
    id: 'high-contrast',
    name: 'High Contrast Pro',
    subtitle: 'Độ tương phản cực đại, chữ số đậm rõ dễ đọc trên mọi màn hình',
    bgHex: '#FFFFFF',
    innerBorderHex: '#CBD5E1',
    outerBorderHex: '#94A3B8',
    redHex: '#E11D48',
    blackHex: '#020617',
    courtGoldHex: '#D97706',
    rankFontFamily: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
  },
];

export const SOLITAIRE_SHADOW_OPTIONS: {
  id: SolitaireShadowIntensity;
  name: string;
  restShadowClass: string;
}[] = [
  {
    id: 'subtle',
    name: 'Nhẹ nhàng',
    restShadowClass: 'shadow-[0_1px_4px_rgba(0,0,0,0.28)]',
  },
  {
    id: 'medium',
    name: 'Tiêu chuẩn',
    restShadowClass: 'shadow-[0_3px_9px_rgba(0,0,0,0.42),0_1px_2px_rgba(0,0,0,0.26)]',
  },
  {
    id: 'deep',
    name: 'Nổi khối sâu',
    restShadowClass: 'shadow-[0_6px_14px_rgba(0,0,0,0.55),0_2px_4px_rgba(0,0,0,0.34)]',
  },
];

export function getSolitaireTableTheme(
  id: SolitaireTableTheme
): SolitaireTableThemeConfig {
  return (
    SOLITAIRE_TABLE_THEMES.find((t) => t.id === id) ?? SOLITAIRE_TABLE_THEMES[0]
  );
}

export function getSolitaireCardBackMeta(
  id: SolitaireCardBack
): SolitaireCardBackMeta {
  return (
    SOLITAIRE_CARD_BACKS.find((b) => b.id === id) ?? SOLITAIRE_CARD_BACKS[0]
  );
}

export function getSolitaireCardFaceStyle(
  id: SolitaireCardFaceStyle
): SolitaireCardFaceStyleConfig {
  return (
    SOLITAIRE_CARD_FACE_STYLES.find((f) => f.id === id) ??
    SOLITAIRE_CARD_FACE_STYLES[0]
  );
}

export function getSolitaireShadowConfig(id: SolitaireShadowIntensity) {
  return (
    SOLITAIRE_SHADOW_OPTIONS.find((s) => s.id === id) ??
    SOLITAIRE_SHADOW_OPTIONS[1]
  );
}
