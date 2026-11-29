import {
  BoardShape,
  buildBoardMask,
  countMaskCells,
  MovementMechanic,
} from './GameEngine';

export type LevelDifficultyTier =
  | 'beginner'
  | 'easy'
  | 'normal'
  | 'advanced'
  | 'expert'
  | 'master';

export type CampaignLevelMode = 'timed' | 'relax' | 'moveLimit';

export interface StarCriteria {
  maxTimeSec?: number;
  maxMoves?: number;
  maxHints: number;
  minScore: number;
}

export interface CampaignLevelConfig {
  levelId: number;
  chapter: number;
  name: string;
  subtitle: string;
  isBoss?: boolean;
  difficulty: LevelDifficultyTier;
  mode: CampaignLevelMode;
  boardType: BoardShape;
  rows: number;
  cols: number;
  customPattern?: string[];
  distinctSprites: number;
  movement: MovementMechanic;
  movementSequence?: MovementMechanic[];
  rotateEveryPairs?: number;
  timeLimit: number | null;
  timeBonusPerMatchSec?: number;
  moveLimit: number | null;
  mismatchCostsMove?: boolean;
  initialHints: number;
  initialShuffles: number;
  hintTimePenaltySec?: number;
  comboTimeBonusSec?: number;
  pairCount: number;
  scoreMultiplier: number;
  tipText?: string;
  starThresholds: {
    threeStars: StarCriteria;
    twoStars: StarCriteria;
  };
}

export interface CampaignChapter {
  id: number;
  title: string;
  subtitle: string;
  tierLabel: string;
  description: string;
  levelRange: [number, number];
  requiredStars: number;
  accentHex: string;
  badgeBgClass: string;
  cardBorderClass: string;
  introGradientClass: string;
}

export const CAMPAIGN_CHAPTERS: CampaignChapter[] = [
  {
    id: 1,
    title: 'Pixel Garden – Khu vườn Pixel',
    subtitle: 'Khởi đầu nhẹ nhàng · Làm quen luật nối hình',
    tierLabel: 'Beginner',
    description:
      'Bàn chơi gọn gàng, tĩnh hoàn toàn và thời gian thoải mái để làm quen đường nối tối đa 2 góc rẽ.',
    levelRange: [1, 12],
    requiredStars: 0,
    accentHex: '#34D399',
    badgeBgClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
    cardBorderClass: 'border-emerald-400/30',
    introGradientClass: 'from-emerald-950/70 via-[#0E293A] to-[#081A27]',
  },
  {
    id: 2,
    title: 'Classic Forest – Khu rừng cổ điển',
    subtitle: 'Trọng lực cơ bản · Rơi, đẩy & dồn ngang',
    tierLabel: 'Easy',
    description:
      'Giới thiệu các cơ chế trượt ô cổ điển (rơi xuống, đẩy lên, dồn trái/phải) và cộng giờ khi ghép đúng.',
    levelRange: [13, 24],
    requiredStars: 10,
    accentHex: '#2DD4BF',
    badgeBgClass: 'bg-teal-500/20 text-teal-300 border-teal-400/40',
    cardBorderClass: 'border-teal-400/30',
    introGradientClass: 'from-teal-950/70 via-[#0E293A] to-[#081A27]',
  },
  {
    id: 3,
    title: 'Crystal Valley – Thung lũng pha lê',
    subtitle: 'Hình dạng đặc biệt & Thử thách lượt đi',
    tierLabel: 'Normal',
    description:
      'Chinh phục bàn chữ thập, kim cương, đồng hồ cát cùng chế độ giới hạn lượt và dồn về tâm.',
    levelRange: [25, 40],
    requiredStars: 24,
    accentHex: '#38BDF8',
    badgeBgClass: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    cardBorderClass: 'border-sky-400/30',
    introGradientClass: 'from-sky-950/70 via-[#0E293A] to-[#081A27]',
  },
  {
    id: 4,
    title: 'Neon City – Thành phố Neon',
    subtitle: 'Bàn vòng tròn, gợn sóng & dồn 4 phía',
    tierLabel: 'Advanced',
    description:
      'Nhịp độ nhanh trên các bố cục vòng tròn, gợn sóng và cơ chế dồn vào tâm hoặc tỏa ra ngoài.',
    levelRange: [41, 56],
    requiredStars: 40,
    accentHex: '#A78BFA',
    badgeBgClass: 'bg-violet-500/20 text-violet-300 border-violet-400/40',
    cardBorderClass: 'border-violet-400/30',
    introGradientClass: 'from-violet-950/70 via-[#0E293A] to-[#081A27]',
  },
  {
    id: 5,
    title: 'Sky Islands – Đảo trên không',
    subtitle: 'Bàn xoay 90° & Xoắn ốc tầng mây',
    tierLabel: 'Advanced / Expert',
    description:
      'Trải nghiệm bàn chơi tự xoay 90° theo chu kỳ, ma trận tùy chỉnh và xoắn ốc không trung.',
    levelRange: [57, 72],
    requiredStars: 58,
    accentHex: '#60A5FA',
    badgeBgClass: 'bg-blue-500/20 text-blue-300 border-blue-400/40',
    cardBorderClass: 'border-blue-400/30',
    introGradientClass: 'from-blue-950/70 via-[#0E293A] to-[#081A27]',
  },
  {
    id: 6,
    title: 'Mystic Temple – Ngôi đền bí ẩn',
    subtitle: 'Đa hướng liên hoàn · Chiến thuật chuyên sâu',
    tierLabel: 'Expert',
    description:
      'Kết hợp nhiều hướng di chuyển tuần tự trên bàn lớn với giới hạn thời gian và lượt đi chặt chẽ.',
    levelRange: [73, 88],
    requiredStars: 78,
    accentHex: '#F472B6',
    badgeBgClass: 'bg-pink-500/20 text-pink-300 border-pink-400/40',
    cardBorderClass: 'border-pink-400/30',
    introGradientClass: 'from-fuchsia-950/60 via-[#0E293A] to-[#081A27]',
  },
  {
    id: 7,
    title: 'Final Challenge – Thử thách cuối cùng',
    subtitle: 'Đỉnh cao Master · 12 cửa ải huyền thoại',
    tierLabel: 'Master',
    description:
      'Thử thách tối thượng hội tụ đủ 36 Pokémon, bàn lớn, hình khối đặc biệt và cơ chế tổng hợp.',
    levelRange: [89, 100],
    requiredStars: 96,
    accentHex: '#FACC15',
    badgeBgClass: 'bg-amber-400/20 text-amber-300 border-amber-400/45',
    cardBorderClass: 'border-amber-400/35',
    introGradientClass: 'from-amber-950/65 via-[#0E293A] to-[#081A27]',
  },
];

// Reusable verified custom mask matrices (guaranteed even active cell counts)
export const CUSTOM_BUTTERFLY_8x12 = [
  '###......###',
  '####....####',
  '#####..#####',
  '.##########.',
  '.##########.',
  '#####..#####',
  '####....####',
  '###......###',
];

export const CUSTOM_TWIN_TOWERS_8x14 = [
  '#####....#####',
  '#####....#####',
  '#####.##.#####',
  '##############',
  '##############',
  '#####.##.#####',
  '#####....#####',
  '#####....#####',
];

export const CUSTOM_CROWN_9x14 = [
  '##....##....##',
  '###..####..###',
  '##############',
  '##############',
  '.############.',
  '.############.',
  '..##########..',
  '..##########..',
  '##############',
];

export const CUSTOM_POKEBALL_10x12 = [
  '...######...',
  '.##########.',
  '############',
  '####....####',
  '###......###',
  '###......###',
  '####....####',
  '############',
  '.##########.',
  '...######...',
];

export interface RawLevelSpec {
  name: string;
  subtitle: string;
  chapter: number;
  difficulty: LevelDifficultyTier;
  mode: CampaignLevelMode;
  boardType: BoardShape;
  rows: number;
  cols: number;
  customPattern?: string[];
  distinctSprites: number;
  movement: MovementMechanic;
  movementSequence?: MovementMechanic[];
  rotateEveryPairs?: number;
  timeSecPerPair?: number; // used to compute tailored timeLimit for timed levels
  timeBonusPerMatchSec?: number;
  comboTimeBonusSec?: number;
  moveAllowanceFactor?: number; // extra moves beyond minimum pairCount for moveLimit levels
  mismatchCostsMove?: boolean;
  initialHints?: number;
  initialShuffles?: number;
  hintTimePenaltySec?: number;
  isBoss?: boolean;
  tipText?: string;
}

const RAW_SPECS: RawLevelSpec[] = [
  // ================= CHAPTER 1: PIXEL GARDEN (1 - 12) =================
  {
    name: 'Bước Chân Đầu Tiên',
    subtitle: 'Làm quen nối hai ô giống nhau',
    chapter: 1,
    difficulty: 'beginner',
    mode: 'relax',
    boardType: 'rectangle',
    rows: 4,
    cols: 6,
    distinctSprites: 6,
    movement: 'static',
    initialHints: 6,
    initialShuffles: 6,
    tipText: 'Chọn 2 hình Pokémon giống nhau có đường nối tối đa 2 lần bẻ góc.',
  },
  {
    name: 'Vườn Hoa Sáng Sớm',
    subtitle: 'Lưới nhỏ 4×8 thư giãn',
    chapter: 1,
    difficulty: 'beginner',
    mode: 'relax',
    boardType: 'rectangle',
    rows: 4,
    cols: 8,
    distinctSprites: 8,
    movement: 'static',
    tipText: 'Các ô ở viền ngoài có thể nối vòng qua khoảng trống bên ngoài bàn.',
  },
  {
    name: 'Lối Mòn Cỏ Xanh',
    subtitle: 'Hình vuông 6×6 cân đối',
    chapter: 1,
    difficulty: 'beginner',
    mode: 'relax',
    boardType: 'square',
    rows: 6,
    cols: 6,
    distinctSprites: 9,
    movement: 'static',
  },
  {
    name: 'Bình Minh Pixel',
    subtitle: 'Thử sức tính giờ nhẹ nhàng',
    chapter: 1,
    difficulty: 'beginner',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 6,
    cols: 8,
    distinctSprites: 10,
    movement: 'static',
    timeSecPerPair: 5.5,
    timeBonusPerMatchSec: 1,
    tipText: 'Màn tính giờ đầu tiên: mỗi cặp ghép đúng sẽ cộng thêm +1 giây!',
  },
  {
    name: 'Khung Cửa Sổ Nhỏ',
    subtitle: 'Bàn trống tâm 6×8 đầu tiên',
    chapter: 1,
    difficulty: 'beginner',
    mode: 'relax',
    boardType: 'centerHole',
    rows: 6,
    cols: 8,
    distinctSprites: 10,
    movement: 'static',
    tipText: 'Khoảng trống ở giữa giúp bạn nối đường xuyên qua tâm bàn.',
  },
  {
    name: 'Hàng Rào Gỗ',
    subtitle: 'Bàn chuẩn 6×10 cổ điển',
    chapter: 1,
    difficulty: 'beginner',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 6,
    cols: 10,
    distinctSprites: 12,
    movement: 'static',
    timeSecPerPair: 5.2,
  },
  {
    name: 'Chữ Thập Nhỏ',
    subtitle: 'Làm quen hình chữ thập',
    chapter: 1,
    difficulty: 'beginner',
    mode: 'relax',
    boardType: 'cross',
    rows: 6,
    cols: 10,
    distinctSprites: 11,
    movement: 'static',
  },
  {
    name: 'Hạt Sương Mai',
    subtitle: 'Thử thách lượt đi cơ bản',
    chapter: 1,
    difficulty: 'beginner',
    mode: 'moveLimit',
    boardType: 'rectangle',
    rows: 6,
    cols: 8,
    distinctSprites: 12,
    movement: 'static',
    moveAllowanceFactor: 1.45,
    tipText: 'Chế độ Giới hạn lượt: hạn chế chọn nhầm để bảo toàn số lượt.',
  },
  {
    name: 'Thảm Cỏ Rộng',
    subtitle: 'Tăng số loài Pokémon lên 15',
    chapter: 1,
    difficulty: 'beginner',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 6,
    cols: 10,
    distinctSprites: 15,
    movement: 'static',
    timeSecPerPair: 5.0,
  },
  {
    name: 'Vườn Bướm Bay',
    subtitle: 'Bố cục cánh bướm đối xứng',
    chapter: 1,
    difficulty: 'beginner',
    mode: 'relax',
    boardType: 'custom',
    rows: 8,
    cols: 12,
    customPattern: CUSTOM_BUTTERFLY_8x12,
    distinctSprites: 14,
    movement: 'static',
  },
  {
    name: 'Ô Vuông Cổ Điển',
    subtitle: 'Lưới vuông 8×8 nhịp độ vừa',
    chapter: 1,
    difficulty: 'easy',
    mode: 'timed',
    boardType: 'square',
    rows: 8,
    cols: 8,
    distinctSprites: 16,
    movement: 'static',
    timeSecPerPair: 4.8,
  },
  {
    name: 'Thủ Lĩnh Khu Vườn',
    subtitle: 'Ải cuối Chương 1 · Bàn 8×10 đầy đủ',
    chapter: 1,
    difficulty: 'easy',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 8,
    cols: 10,
    distinctSprites: 18,
    movement: 'static',
    timeSecPerPair: 4.6,
    timeBonusPerMatchSec: 1,
    isBoss: true,
    tipText: 'Hoàn thành Thủ Lĩnh Khu Vườn để mở khóa Chương 2: Khu rừng cổ điển!',
  },

  // ================= CHAPTER 2: CLASSIC FOREST (13 - 24) =================
  {
    name: 'Lá Rơi Mùa Thu',
    subtitle: 'Làm quen trọng lực rơi xuống',
    chapter: 2,
    difficulty: 'easy',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 6,
    cols: 10,
    distinctSprites: 14,
    movement: 'fall',
    timeSecPerPair: 5.0,
    tipText: 'Sau khi ghép đúng, các ô phía trên sẽ tự động rơi xuống lấp chỗ trống.',
  },
  {
    name: 'Suối Ngược Dòng',
    subtitle: 'Cơ chế đẩy ô lên trên',
    chapter: 2,
    difficulty: 'easy',
    mode: 'relax',
    boardType: 'rectangle',
    rows: 6,
    cols: 10,
    distinctSprites: 15,
    movement: 'rise',
    tipText: 'Các ô bên dưới sẽ trồi lên trên sau mỗi cặp được xóa.',
  },
  {
    name: 'Gió Thổi Phương Tây',
    subtitle: 'Dồn toàn bộ hàng sang trái',
    chapter: 2,
    difficulty: 'easy',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 8,
    cols: 10,
    distinctSprites: 16,
    movement: 'shiftLeft',
    timeSecPerPair: 4.6,
    timeBonusPerMatchSec: 1,
  },
  {
    name: 'Nắng Chiều Phương Đông',
    subtitle: 'Dồn hàng sang bên phải',
    chapter: 2,
    difficulty: 'easy',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 8,
    cols: 10,
    distinctSprites: 16,
    movement: 'shiftRight',
    timeSecPerPair: 4.6,
  },
  {
    name: 'Khoảng Trống Giữa Rừng',
    subtitle: 'Bàn trống tâm kết hợp rơi xuống',
    chapter: 2,
    difficulty: 'easy',
    mode: 'relax',
    boardType: 'centerHole',
    rows: 8,
    cols: 10,
    distinctSprites: 17,
    movement: 'fall',
  },
  {
    name: 'Thử Thách Bước Rừng',
    subtitle: 'Hoàn thành trong giới hạn lượt',
    chapter: 2,
    difficulty: 'easy',
    mode: 'moveLimit',
    boardType: 'square',
    rows: 8,
    cols: 8,
    distinctSprites: 16,
    movement: 'shiftLeft',
    moveAllowanceFactor: 1.35,
  },
  {
    name: 'Vòm Cây Cổ Thụ',
    subtitle: 'Hình chữ thập rừng thưa',
    chapter: 2,
    difficulty: 'easy',
    mode: 'timed',
    boardType: 'cross',
    rows: 8,
    cols: 12,
    distinctSprites: 18,
    movement: 'static',
    timeSecPerPair: 4.5,
  },
  {
    name: 'Viên Ngọc Rừng Xanh',
    subtitle: 'Bàn kim cương 8×12 đầu tiên',
    chapter: 2,
    difficulty: 'easy',
    mode: 'relax',
    boardType: 'diamond',
    rows: 8,
    cols: 12,
    distinctSprites: 18,
    movement: 'static',
  },
  {
    name: 'Dòng Thác Đổ',
    subtitle: 'Lưới 8×12 rơi xuống liên tục',
    chapter: 2,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 8,
    cols: 12,
    distinctSprites: 20,
    movement: 'fall',
    timeSecPerPair: 4.3,
    timeBonusPerMatchSec: 1,
  },
  {
    name: 'Bụi Rậm Đẩy Ngang',
    subtitle: 'Bàn 8×12 dồn phải dưới áp lực giờ',
    chapter: 2,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 8,
    cols: 12,
    distinctSprites: 20,
    movement: 'shiftRight',
    timeSecPerPair: 4.2,
  },
  {
    name: 'Đồi Gió Lùa',
    subtitle: 'Bàn gợn sóng cổ điển 8×12',
    chapter: 2,
    difficulty: 'normal',
    mode: 'moveLimit',
    boardType: 'wave',
    rows: 8,
    cols: 12,
    distinctSprites: 18,
    movement: 'rise',
    moveAllowanceFactor: 1.32,
  },
  {
    name: 'Hộ Vệ Rừng Cổ',
    subtitle: 'Ải cuối Chương 2 · 8×14 trọng lực rơi',
    chapter: 2,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 8,
    cols: 14,
    distinctSprites: 24,
    movement: 'fall',
    timeSecPerPair: 4.1,
    timeBonusPerMatchSec: 1,
    isBoss: true,
    tipText: 'Chuẩn bị bước vào Chương 3 với các hình khối pha lê và cơ chế dồn tâm!',
  },

  // ================= CHAPTER 3: CRYSTAL VALLEY (25 - 40) =================
  {
    name: 'Lăng Kính Sơ Khởi',
    subtitle: 'Làm quen dồn ngang vào trung tâm',
    chapter: 3,
    difficulty: 'normal',
    mode: 'relax',
    boardType: 'rectangle',
    rows: 8,
    cols: 12,
    distinctSprites: 20,
    movement: 'centerCollapseH',
    tipText: 'Hai nửa trái/phải của từng hàng sẽ tự ép sát vào trục giữa.',
  },
  {
    name: 'Trục Pha Lê Dọc',
    subtitle: 'Cơ chế dồn dọc vào trung tâm',
    chapter: 3,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 8,
    cols: 12,
    distinctSprites: 20,
    movement: 'centerCollapseV',
    timeSecPerPair: 4.2,
    tipText: 'Nửa trên rơi xuống, nửa dưới trồi lên hướng về đường giữa bàn.',
  },
  {
    name: 'Ngã Tư Pha Lê',
    subtitle: 'Hình chữ thập 8×14 sắc bén',
    chapter: 3,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'cross',
    rows: 8,
    cols: 14,
    distinctSprites: 22,
    movement: 'fall',
    timeSecPerPair: 4.2,
  },
  {
    name: 'Kim Cương Tĩnh Lặng',
    subtitle: 'Hình kim cương 10×14 cổ điển',
    chapter: 3,
    difficulty: 'normal',
    mode: 'moveLimit',
    boardType: 'diamond',
    rows: 10,
    cols: 14,
    distinctSprites: 22,
    movement: 'static',
    moveAllowanceFactor: 1.28,
  },
  {
    name: 'Đồng Hồ Cát Thời Gian',
    subtitle: 'Eo thắt giữa & dồn trái',
    chapter: 3,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'hourglass',
    rows: 10,
    cols: 14,
    distinctSprites: 22,
    movement: 'shiftLeft',
    timeSecPerPair: 4.1,
    timeBonusPerMatchSec: 1,
  },
  {
    name: 'Hồ Pha Lê Vuông',
    subtitle: 'Bàn vuông 10×10 dồn tâm ngang',
    chapter: 3,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'square',
    rows: 10,
    cols: 10,
    distinctSprites: 24,
    movement: 'centerCollapseH',
    timeSecPerPair: 4.0,
  },
  {
    name: 'Vách Đá Đôi',
    subtitle: 'Tháp đôi tùy biến 8×14',
    chapter: 3,
    difficulty: 'normal',
    mode: 'relax',
    boardType: 'custom',
    rows: 8,
    cols: 14,
    customPattern: CUSTOM_TWIN_TOWERS_8x14,
    distinctSprites: 22,
    movement: 'fall',
  },
  {
    name: 'Vòng Tròn Băng Giá',
    subtitle: 'Bàn vòng rỗng tâm 10×12',
    chapter: 3,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'ring',
    rows: 10,
    cols: 12,
    distinctSprites: 20,
    movement: 'static',
    timeSecPerPair: 4.1,
  },
  {
    name: 'Cơn Mưa Ngọc',
    subtitle: 'Chuẩn 10×16 cổ điển rơi xuống',
    chapter: 3,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 26,
    movement: 'fall',
    timeSecPerPair: 4.1,
    hintTimePenaltySec: 5,
  },
  {
    name: 'Nhịp Đập Ngược',
    subtitle: '10×14 trồi lên kết hợp giới hạn lượt',
    chapter: 3,
    difficulty: 'normal',
    mode: 'moveLimit',
    boardType: 'rectangle',
    rows: 10,
    cols: 14,
    distinctSprites: 24,
    movement: 'rise',
    moveAllowanceFactor: 1.25,
    mismatchCostsMove: true,
  },
  {
    name: 'Hẻm Núi Sóng',
    subtitle: 'Hình sóng 9×14 dồn tâm dọc',
    chapter: 3,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'wave',
    rows: 9,
    cols: 14,
    distinctSprites: 22,
    movement: 'centerCollapseV',
    timeSecPerPair: 4.0,
  },
  {
    name: 'Bóng Gương Pha Lê',
    subtitle: 'Tâm trống 10×14 dồn phải',
    chapter: 3,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'centerHole',
    rows: 10,
    cols: 14,
    distinctSprites: 25,
    movement: 'shiftRight',
    timeSecPerPair: 3.9,
  },
  {
    name: 'Cát Chảy Ngược',
    subtitle: 'Đồng hồ cát 10×14 đẩy lên',
    chapter: 3,
    difficulty: 'normal',
    mode: 'moveLimit',
    boardType: 'hourglass',
    rows: 10,
    cols: 14,
    distinctSprites: 24,
    movement: 'rise',
    moveAllowanceFactor: 1.24,
  },
  {
    name: 'Hòa Tấu Pha Lê',
    subtitle: 'Đa hướng đầu tiên: Rơi + Dồn trái',
    chapter: 3,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 8,
    cols: 14,
    distinctSprites: 24,
    movement: 'multi',
    movementSequence: ['fall', 'shiftLeft'],
    timeSecPerPair: 4.0,
    tipText: 'Đa hướng: sau khi xóa cặp, ô sẽ rơi xuống rồi tự động dồn sang trái.',
  },
  {
    name: 'Kim Cương Đa Sắc',
    subtitle: 'Kim cương 10×16 dồn vào tâm ngang',
    chapter: 3,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'diamond',
    rows: 10,
    cols: 16,
    distinctSprites: 26,
    movement: 'centerCollapseH',
    timeSecPerPair: 3.9,
  },
  {
    name: 'Nữ Hoàng Pha Lê',
    subtitle: 'Ải cuối Chương 3 · Pokéball cổ điển',
    chapter: 3,
    difficulty: 'normal',
    mode: 'timed',
    boardType: 'custom',
    rows: 10,
    cols: 12,
    customPattern: CUSTOM_POKEBALL_10x12,
    distinctSprites: 26,
    movement: 'centerCollapse4',
    timeSecPerPair: 3.9,
    timeBonusPerMatchSec: 1,
    isBoss: true,
    tipText: 'Lần đầu xuất hiện cơ chế dồn 4 phía vào trung tâm!',
  },

  // ================= CHAPTER 4: NEON CITY (41 - 56) =================
  {
    name: 'Đại Lộ Ánh Sáng',
    subtitle: 'Bàn 10×16 dồn 4 phía vào tâm',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 28,
    movement: 'centerCollapse4',
    timeSecPerPair: 3.8,
  },
  {
    name: 'Làn Sóng Đêm',
    subtitle: 'Làm quen cơ chế dịch tỏa ra ngoài',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'relax',
    boardType: 'rectangle',
    rows: 10,
    cols: 14,
    distinctSprites: 26,
    movement: 'outward',
    tipText: 'Dịch ra ngoài: các ô tự tách khỏi trục giữa, mở dần khoảng trống ở trung tâm.',
  },
  {
    name: 'Vòng Xoay Trung Tâm',
    subtitle: 'Bàn vòng 10×14 dịch tỏa ra ngoài',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'timed',
    boardType: 'ring',
    rows: 10,
    cols: 14,
    distinctSprites: 26,
    movement: 'outward',
    timeSecPerPair: 3.8,
  },
  {
    name: 'Tín Hiệu Laser',
    subtitle: 'Chữ thập 10×16 giới hạn lượt nghiêm ngặt',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'moveLimit',
    boardType: 'cross',
    rows: 10,
    cols: 16,
    distinctSprites: 28,
    movement: 'centerCollapseH',
    moveAllowanceFactor: 1.2,
    mismatchCostsMove: true,
  },
  {
    name: 'Phố Đèn Neon',
    subtitle: 'Bàn sóng 10×16 tốc độ cao',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'timed',
    boardType: 'wave',
    rows: 10,
    cols: 16,
    distinctSprites: 28,
    movement: 'shiftLeft',
    timeSecPerPair: 3.7,
    hintTimePenaltySec: 6,
  },
  {
    name: 'Quảng Trường Số',
    subtitle: 'Bàn vuông 12×12 dồn 4 phía',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'timed',
    boardType: 'square',
    rows: 12,
    cols: 12,
    distinctSprites: 30,
    movement: 'centerCollapse4',
    timeSecPerPair: 3.6,
  },
  {
    name: 'Cầu Vượt Metro',
    subtitle: 'Đa hướng: Đẩy lên + Dồn phải',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 30,
    movement: 'multi',
    movementSequence: ['rise', 'shiftRight'],
    timeSecPerPair: 3.7,
    timeBonusPerMatchSec: 1,
  },
  {
    name: 'Tòa Tháp Đôi Đêm',
    subtitle: 'Tháp đôi 8×14 với 30 loài Pokémon',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'moveLimit',
    boardType: 'custom',
    rows: 8,
    cols: 14,
    customPattern: CUSTOM_TWIN_TOWERS_8x14,
    distinctSprites: 30,
    movement: 'outward',
    moveAllowanceFactor: 1.18,
    mismatchCostsMove: true,
  },
  {
    name: 'Mạch Điện Tử',
    subtitle: 'Xoắn ốc 10×14 đầu tiên',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'timed',
    boardType: 'spiral',
    rows: 10,
    cols: 14,
    distinctSprites: 28,
    movement: 'static',
    timeSecPerPair: 3.8,
    tipText: 'Bàn xoắn ốc tạo hành lang ziczac — tận dụng các lỗ hổng giữa vòng.',
  },
  {
    name: 'Đường Hầm Ánh Kim',
    subtitle: 'Tâm trống 10×16 tỏa ra ngoài',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'timed',
    boardType: 'centerHole',
    rows: 10,
    cols: 16,
    distinctSprites: 32,
    movement: 'outward',
    timeSecPerPair: 3.6,
  },
  {
    name: 'Siêu Đô Thị',
    subtitle: '10×16 chuẩn cổ điển đủ 32 hình',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 32,
    movement: 'fall',
    timeSecPerPair: 3.5,
  },
  {
    name: 'Đồng Hồ Thành Phố',
    subtitle: 'Đồng hồ cát 10×16 dồn tâm dọc',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'moveLimit',
    boardType: 'hourglass',
    rows: 10,
    cols: 16,
    distinctSprites: 30,
    movement: 'centerCollapseV',
    moveAllowanceFactor: 1.18,
    mismatchCostsMove: true,
  },
  {
    name: 'Mạng Lưới Cyber',
    subtitle: 'Vòng tròn 10×16 dồn trái',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'timed',
    boardType: 'ring',
    rows: 10,
    cols: 16,
    distinctSprites: 30,
    movement: 'shiftLeft',
    timeSecPerPair: 3.5,
  },
  {
    name: 'Bão Neon',
    subtitle: 'Kim cương 10×16 đa hướng Rơi + Tâm ngang',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'timed',
    boardType: 'diamond',
    rows: 10,
    cols: 16,
    distinctSprites: 32,
    movement: 'multi',
    movementSequence: ['fall', 'centerCollapseH'],
    timeSecPerPair: 3.6,
  },
  {
    name: 'Lõi Năng Lượng',
    subtitle: 'Xoắn ốc 10×16 đủ 34 hình',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'relax',
    boardType: 'spiral',
    rows: 10,
    cols: 16,
    distinctSprites: 34,
    movement: 'centerCollapseH',
  },
  {
    name: 'Kỹ Sư Tối Cao',
    subtitle: 'Ải cuối Chương 4 · Bàn vuông 12×12 36 hình',
    chapter: 4,
    difficulty: 'advanced',
    mode: 'timed',
    boardType: 'square',
    rows: 12,
    cols: 12,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['centerCollapse4', 'fall'],
    timeSecPerPair: 3.5,
    timeBonusPerMatchSec: 1,
    isBoss: true,
  },

  // ================= CHAPTER 5: SKY ISLANDS (57 - 72) =================
  {
    name: 'Bến Cảng Mây Trắng',
    subtitle: 'Làm quen bàn chơi xoay 90°',
    chapter: 5,
    difficulty: 'advanced',
    mode: 'relax',
    boardType: 'square',
    rows: 8,
    cols: 8,
    distinctSprites: 20,
    movement: 'rotate90',
    rotateEveryPairs: 5,
    tipText: 'Mỗi 5 cặp ghép xong, toàn bộ bàn chơi sẽ xoay 90° theo chiều kim đồng hồ!',
  },
  {
    name: 'Cối Xay Gió Trời',
    subtitle: 'Bàn vuông 10×10 xoay mỗi 6 cặp',
    chapter: 5,
    difficulty: 'advanced',
    mode: 'timed',
    boardType: 'square',
    rows: 10,
    cols: 10,
    distinctSprites: 26,
    movement: 'rotate90',
    rotateEveryPairs: 6,
    timeSecPerPair: 3.8,
  },
  {
    name: 'Vương Miện Tầng Mây',
    subtitle: 'Bố cục Vương miện 9×14',
    chapter: 5,
    difficulty: 'advanced',
    mode: 'timed',
    boardType: 'custom',
    rows: 9,
    cols: 14,
    customPattern: CUSTOM_CROWN_9x14,
    distinctSprites: 28,
    movement: 'fall',
    timeSecPerPair: 3.6,
  },
  {
    name: 'Đảo Xoắn Ốc',
    subtitle: 'Xoắn ốc 10×10 xoay 90°',
    chapter: 5,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'spiral',
    rows: 10,
    cols: 10,
    distinctSprites: 26,
    movement: 'rotate90',
    rotateEveryPairs: 5,
    timeSecPerPair: 3.7,
  },
  {
    name: 'Cánh Chim Bầu Trời',
    subtitle: 'Bàn bướm 8×12 giới hạn lượt',
    chapter: 5,
    difficulty: 'expert',
    mode: 'moveLimit',
    boardType: 'custom',
    rows: 8,
    cols: 12,
    customPattern: CUSTOM_BUTTERFLY_8x12,
    distinctSprites: 30,
    movement: 'centerCollapse4',
    moveAllowanceFactor: 1.15,
    mismatchCostsMove: true,
  },
  {
    name: 'Lốc Xoáy Tầng Không',
    subtitle: '10×16 đa hướng: Rơi + Tỏa ngang',
    chapter: 5,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 34,
    movement: 'multi',
    movementSequence: ['fall', 'outward'],
    timeSecPerPair: 3.4,
    hintTimePenaltySec: 7,
  },
  {
    name: 'Quần Đảo Vệ Tinh',
    subtitle: 'Bàn vòng 10×16 xoay mỗi 8 cặp',
    chapter: 5,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'ring',
    rows: 10,
    cols: 16,
    distinctSprites: 32,
    movement: 'rotate90',
    rotateEveryPairs: 8,
    timeSecPerPair: 3.5,
  },
  {
    name: 'Sóng Mây Bồng Bềnh',
    subtitle: 'Hình sóng 10×16 đẩy lên + dồn trái',
    chapter: 5,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'wave',
    rows: 10,
    cols: 16,
    distinctSprites: 34,
    movement: 'multi',
    movementSequence: ['rise', 'shiftLeft'],
    timeSecPerPair: 3.4,
  },
  {
    name: 'Tháp Gió Cao Nguyên',
    subtitle: 'Chữ thập 10×10 xoay 90° + Rơi xuống',
    chapter: 5,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'cross',
    rows: 10,
    cols: 10,
    distinctSprites: 28,
    movement: 'multi',
    movementSequence: ['fall', 'rotate90'],
    rotateEveryPairs: 5,
    timeSecPerPair: 3.6,
  },
  {
    name: 'Bình Minh Trên Không',
    subtitle: '10×16 chuẩn đủ 36 loài Pokémon',
    chapter: 5,
    difficulty: 'expert',
    mode: 'moveLimit',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'shiftRight',
    moveAllowanceFactor: 1.15,
    mismatchCostsMove: true,
  },
  {
    name: 'Vùng Trời Bất Định',
    subtitle: '12×12 dồn 4 phía + xoay 90°',
    chapter: 5,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'square',
    rows: 12,
    cols: 12,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['centerCollapse4', 'rotate90'],
    rotateEveryPairs: 7,
    timeSecPerPair: 3.4,
  },
  {
    name: 'Hành Lang Thiên Hà',
    subtitle: 'Đồng hồ cát 10×16 dồn ra ngoài',
    chapter: 5,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'hourglass',
    rows: 10,
    cols: 16,
    distinctSprites: 34,
    movement: 'outward',
    timeSecPerPair: 3.4,
  },
  {
    name: 'Tâm Bão Tầng Cao',
    subtitle: 'Tâm trống 10×16 đa hướng Đẩy lên + Dồn tâm ngang',
    chapter: 5,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'centerHole',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['rise', 'centerCollapseH'],
    timeSecPerPair: 3.3,
  },
  {
    name: 'Kim Tự Tháp Trời',
    subtitle: 'Kim cương 12×12 xoay mỗi 6 cặp',
    chapter: 5,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'diamond',
    rows: 12,
    cols: 12,
    distinctSprites: 34,
    movement: 'rotate90',
    rotateEveryPairs: 6,
    timeSecPerPair: 3.4,
  },
  {
    name: 'Vòng Xoáy Không Trung',
    subtitle: 'Xoắn ốc 10×16 đa hướng 36 hình',
    chapter: 5,
    difficulty: 'expert',
    mode: 'relax',
    boardType: 'spiral',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['fall', 'shiftRight'],
  },
  {
    name: 'Chúa Tể Bầu Trời',
    subtitle: 'Ải cuối Chương 5 · 12×12 xoay + dồn phải',
    chapter: 5,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'square',
    rows: 12,
    cols: 12,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['shiftRight', 'rotate90'],
    rotateEveryPairs: 6,
    timeSecPerPair: 3.3,
    timeBonusPerMatchSec: 1,
    isBoss: true,
  },

  // ================= CHAPTER 6: MYSTIC TEMPLE (73 - 88) =================
  {
    name: 'Cổng Đền Cổ Đại',
    subtitle: '10×16 dồn 4 phía · 36 hình',
    chapter: 6,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'centerCollapse4',
    timeSecPerPair: 3.2,
    hintTimePenaltySec: 8,
  },
  {
    name: 'Bí Ẩn Chữ Thập Đá',
    subtitle: 'Chữ thập 10×16 đa hướng Đẩy lên + Dồn trái',
    chapter: 6,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'cross',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['rise', 'shiftLeft'],
    timeSecPerPair: 3.2,
  },
  {
    name: 'Hành Lang Lửa Thiêng',
    subtitle: 'Bàn vòng 10×16 giới hạn lượt chặt',
    chapter: 6,
    difficulty: 'expert',
    mode: 'moveLimit',
    boardType: 'ring',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'fall',
    moveAllowanceFactor: 1.12,
    mismatchCostsMove: true,
  },
  {
    name: 'Xoắn Ốc Cổ Ngữ',
    subtitle: 'Xoắn ốc 12×12 xoay mỗi 5 cặp',
    chapter: 6,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'spiral',
    rows: 12,
    cols: 12,
    distinctSprites: 36,
    movement: 'rotate90',
    rotateEveryPairs: 5,
    timeSecPerPair: 3.2,
  },
  {
    name: 'Vũ Điệu Cát Đền',
    subtitle: 'Đồng hồ cát 10×16 đa hướng Rơi + Tỏa',
    chapter: 6,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'hourglass',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['fall', 'outward'],
    timeSecPerPair: 3.2,
  },
  {
    name: 'Ngọn Sóng Huyền Bí',
    subtitle: 'Hình sóng 10×16 xoay mỗi 7 cặp',
    chapter: 6,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'wave',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'rotate90',
    rotateEveryPairs: 7,
    timeSecPerPair: 3.2,
  },
  {
    name: 'Điện Thờ Vương Miện',
    subtitle: 'Vương miện 9×14 dồn 4 phía',
    chapter: 6,
    difficulty: 'expert',
    mode: 'moveLimit',
    boardType: 'custom',
    rows: 9,
    cols: 14,
    customPattern: CUSTOM_CROWN_9x14,
    distinctSprites: 36,
    movement: 'centerCollapse4',
    moveAllowanceFactor: 1.12,
    mismatchCostsMove: true,
  },
  {
    name: 'Bức Tường Tâm Linh',
    subtitle: '10×16 dịch tỏa ra ngoài tốc độ cao',
    chapter: 6,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'outward',
    timeSecPerPair: 3.1,
  },
  {
    name: 'Kim Cương Huyền Thoại',
    subtitle: 'Kim cương 10×16 đa hướng Đẩy lên + Dồn phải',
    chapter: 6,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'diamond',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['rise', 'shiftRight'],
    timeSecPerPair: 3.1,
  },
  {
    name: 'Lăng Mộ Pokéball',
    subtitle: 'Pokéball 10×12 xoay mỗi 4 cặp',
    chapter: 6,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'custom',
    rows: 10,
    cols: 12,
    customPattern: CUSTOM_POKEBALL_10x12,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['fall', 'rotate90'],
    rotateEveryPairs: 4,
    timeSecPerPair: 3.1,
  },
  {
    name: 'Mê Cung Trống Tâm',
    subtitle: 'Tâm trống 10×16 dồn 4 phía',
    chapter: 6,
    difficulty: 'expert',
    mode: 'moveLimit',
    boardType: 'centerHole',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'centerCollapse4',
    moveAllowanceFactor: 1.1,
    mismatchCostsMove: true,
  },
  {
    name: 'Trục Thời Gian Ngược',
    subtitle: '10×16 dồn tâm dọc liên hoàn',
    chapter: 6,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'centerCollapseV',
    timeSecPerPair: 3.0,
  },
  {
    name: 'Đấu Trường Cánh Bướm',
    subtitle: 'Cánh bướm 8×12 dồn trái + xoay',
    chapter: 6,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'custom',
    rows: 8,
    cols: 12,
    customPattern: CUSTOM_BUTTERFLY_8x12,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['shiftLeft', 'rotate90'],
    rotateEveryPairs: 5,
    timeSecPerPair: 3.0,
  },
  {
    name: 'Ma Trận Cổ Tự',
    subtitle: 'Xoắn ốc 10×16 dồn 4 phía',
    chapter: 6,
    difficulty: 'expert',
    mode: 'timed',
    boardType: 'spiral',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'centerCollapse4',
    timeSecPerPair: 3.0,
  },
  {
    name: 'Thánh Tích Bất Tận',
    subtitle: '10×16 dồn trái + rơi xuống (Thư giãn chiến thuật)',
    chapter: 6,
    difficulty: 'expert',
    mode: 'relax',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['shiftLeft', 'fall'],
  },
  {
    name: 'Thần Thủ Đền Cổ',
    subtitle: 'Ải cuối Chương 6 · 10×16 xoay + dồn tâm',
    chapter: 6,
    difficulty: 'master',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['centerCollapseH', 'rotate90'],
    rotateEveryPairs: 8,
    timeSecPerPair: 2.95,
    timeBonusPerMatchSec: 1,
    isBoss: true,
  },

  // ================= CHAPTER 7: FINAL CHALLENGE (89 - 100) =================
  {
    name: 'Khúc Dạo Đầu Đại Sư',
    subtitle: '10×16 rơi xuống · 36 Pokémon · 3.0s/cặp',
    chapter: 7,
    difficulty: 'master',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'fall',
    timeSecPerPair: 2.9,
    hintTimePenaltySec: 10,
  },
  {
    name: 'Tháp Đôi Bất Khả',
    subtitle: 'Tháp đôi 8×14 đa hướng Đẩy lên + Dồn tâm',
    chapter: 7,
    difficulty: 'master',
    mode: 'timed',
    boardType: 'custom',
    rows: 8,
    cols: 14,
    customPattern: CUSTOM_TWIN_TOWERS_8x14,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['rise', 'centerCollapseH'],
    timeSecPerPair: 2.9,
  },
  {
    name: 'Áp Lực Tuyệt Đối',
    subtitle: '10×16 giới hạn lượt sát nút',
    chapter: 7,
    difficulty: 'master',
    mode: 'moveLimit',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'centerCollapse4',
    moveAllowanceFactor: 1.08,
    mismatchCostsMove: true,
    tipText: 'Chỉ được phép sai sót rất ít lượt — quan sát kỹ chuỗi nối trước khi bấm.',
  },
  {
    name: 'Chữ Thập Vô Cực',
    subtitle: 'Chữ thập 10×16 tỏa ra ngoài + rơi',
    chapter: 7,
    difficulty: 'master',
    mode: 'timed',
    boardType: 'cross',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['outward', 'fall'],
    timeSecPerPair: 2.85,
  },
  {
    name: 'Xoay Chuyển Càn Khôn',
    subtitle: 'Bàn vuông 12×12 xoay mỗi 4 cặp',
    chapter: 7,
    difficulty: 'master',
    mode: 'timed',
    boardType: 'square',
    rows: 12,
    cols: 12,
    distinctSprites: 36,
    movement: 'rotate90',
    rotateEveryPairs: 4,
    timeSecPerPair: 2.85,
  },
  {
    name: 'Vòng Xoáy Hỗn Nguyên',
    subtitle: 'Bàn vòng 10×16 đa hướng Đẩy lên + Tỏa ngoài',
    chapter: 7,
    difficulty: 'master',
    mode: 'timed',
    boardType: 'ring',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['rise', 'outward'],
    timeSecPerPair: 2.8,
  },
  {
    name: 'Kim Cương Huyết Thạch',
    subtitle: 'Kim cương 10×16 giới hạn lượt nghiêm ngặt',
    chapter: 7,
    difficulty: 'master',
    mode: 'moveLimit',
    boardType: 'diamond',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['fall', 'shiftRight'],
    moveAllowanceFactor: 1.08,
    mismatchCostsMove: true,
  },
  {
    name: 'Đồng Hồ Tận Thế',
    subtitle: 'Đồng hồ cát 10×16 xoay mỗi 6 cặp',
    chapter: 7,
    difficulty: 'master',
    mode: 'timed',
    boardType: 'hourglass',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['centerCollapseV', 'rotate90'],
    rotateEveryPairs: 6,
    timeSecPerPair: 2.8,
  },
  {
    name: 'Sóng Thần Pixel',
    subtitle: 'Hình sóng 10×16 dồn 4 phía siêu tốc',
    chapter: 7,
    difficulty: 'master',
    mode: 'timed',
    boardType: 'wave',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'centerCollapse4',
    timeSecPerPair: 2.75,
  },
  {
    name: 'Mê Cung Vô Tận',
    subtitle: 'Xoắn ốc 10×16 đa hướng + xoay 90°',
    chapter: 7,
    difficulty: 'master',
    mode: 'timed',
    boardType: 'spiral',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['fall', 'rotate90'],
    rotateEveryPairs: 6,
    timeSecPerPair: 2.75,
  },
  {
    name: 'Ngai Vàng Huyền Thoại',
    subtitle: 'Vương miện 9×14 dồn 4 phía + xoay mỗi 5 cặp',
    chapter: 7,
    difficulty: 'master',
    mode: 'timed',
    boardType: 'custom',
    rows: 9,
    cols: 14,
    customPattern: CUSTOM_CROWN_9x14,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['centerCollapse4', 'rotate90'],
    rotateEveryPairs: 5,
    timeSecPerPair: 2.7,
  },
  {
    name: 'Đỉnh Cao Pokémon Master',
    subtitle: 'Màn 100 · Trận chiến tối thượng 10×16 (36 hình)',
    chapter: 7,
    difficulty: 'master',
    mode: 'timed',
    boardType: 'rectangle',
    rows: 10,
    cols: 16,
    distinctSprites: 36,
    movement: 'multi',
    movementSequence: ['fall', 'centerCollapseH', 'rotate90'],
    rotateEveryPairs: 10,
    timeSecPerPair: 2.65,
    timeBonusPerMatchSec: 1,
    initialHints: 2,
    initialShuffles: 4,
    isBoss: true,
    tipText: 'Thử thách cuối cùng của hành trình 100 màn! Giữ bình tĩnh và giữ chuỗi combo thật dài.',
  },
];

const TIER_MULTIPLIER: Record<LevelDifficultyTier, number> = {
  beginner: 1.0,
  easy: 1.15,
  normal: 1.35,
  advanced: 1.6,
  expert: 1.9,
  master: 2.3,
};

export function buildCampaignLevel(spec: RawLevelSpec, index: number): CampaignLevelConfig {
  const levelId = index + 1;
  const mask = buildBoardMask(spec.boardType, spec.rows, spec.cols, spec.customPattern);
  const activeCells = countMaskCells(mask);
  const pairCount = Math.floor(activeCells / 2);
  const mult = TIER_MULTIPLIER[spec.difficulty];

  const timeLimit =
    spec.mode === 'timed'
      ? Math.max(75, Math.round(pairCount * (spec.timeSecPerPair ?? 4.0)))
      : null;

  const moveLimit =
    spec.mode === 'moveLimit'
      ? Math.max(pairCount + 2, Math.round(pairCount * (spec.moveAllowanceFactor ?? 1.25)))
      : null;

  const defaultHints =
    spec.difficulty === 'beginner'
      ? 6
      : spec.difficulty === 'easy'
      ? 5
      : spec.difficulty === 'normal'
      ? 4
      : spec.difficulty === 'advanced'
      ? 3
      : 2;

  const defaultShuffles =
    spec.difficulty === 'beginner'
      ? 8
      : spec.difficulty === 'easy'
      ? 7
      : spec.difficulty === 'normal'
      ? 6
      : 5;

  const baseExpectedScore = Math.round(pairCount * 110 * mult);

  const threeStarTime =
    timeLimit !== null ? Math.round(timeLimit * 0.62) : undefined;
  const twoStarTime =
    timeLimit !== null ? Math.round(timeLimit * 0.88) : undefined;

  const threeStarMoves =
    spec.mode === 'relax' || spec.mode === 'moveLimit'
      ? Math.round(pairCount * 1.12)
      : undefined;
  const twoStarMoves =
    spec.mode === 'relax' || spec.mode === 'moveLimit'
      ? Math.round(pairCount * 1.35)
      : undefined;

  return {
    levelId,
    chapter: spec.chapter,
    name: spec.name,
    subtitle: spec.subtitle,
    isBoss: spec.isBoss,
    difficulty: spec.difficulty,
    mode: spec.mode,
    boardType: spec.boardType,
    rows: spec.rows,
    cols: spec.cols,
    customPattern: spec.customPattern,
    distinctSprites: Math.min(36, Math.max(4, spec.distinctSprites)),
    movement: spec.movement,
    movementSequence: spec.movementSequence,
    rotateEveryPairs: spec.rotateEveryPairs,
    timeLimit,
    timeBonusPerMatchSec: spec.timeBonusPerMatchSec ?? 0,
    comboTimeBonusSec: spec.comboTimeBonusSec ?? 0,
    moveLimit,
    mismatchCostsMove: spec.mismatchCostsMove ?? false,
    initialHints: spec.initialHints ?? defaultHints,
    initialShuffles: spec.initialShuffles ?? defaultShuffles,
    hintTimePenaltySec: spec.hintTimePenaltySec ?? 0,
    pairCount,
    scoreMultiplier: mult,
    tipText: spec.tipText,
    starThresholds: {
      threeStars: {
        maxTimeSec: threeStarTime,
        maxMoves: threeStarMoves,
        maxHints: 1,
        minScore: Math.round(baseExpectedScore * 1.15),
      },
      twoStars: {
        maxTimeSec: twoStarTime,
        maxMoves: twoStarMoves,
        maxHints: 3,
        minScore: Math.round(baseExpectedScore * 0.85),
      },
    },
  };
}

export const CAMPAIGN_LEVELS: CampaignLevelConfig[] = RAW_SPECS.map(buildCampaignLevel);

export function getCampaignLevelById(levelId: number): CampaignLevelConfig {
  return (
    CAMPAIGN_LEVELS.find((lvl) => lvl.levelId === levelId) ?? CAMPAIGN_LEVELS[0]
  );
}

export function getChapterForLevel(levelId: number): CampaignChapter {
  return (
    CAMPAIGN_CHAPTERS.find(
      (ch) => levelId >= ch.levelRange[0] && levelId <= ch.levelRange[1]
    ) ?? CAMPAIGN_CHAPTERS[0]
  );
}

export function evaluateCampaignStars(
  level: CampaignLevelConfig,
  stats: {
    score: number;
    elapsedSec: number;
    moves: number;
    hintsUsed: number;
  }
): 1 | 2 | 3 {
  const { threeStars, twoStars } = level.starThresholds;

  const meetsThree =
    stats.score >= threeStars.minScore &&
    stats.hintsUsed <= threeStars.maxHints &&
    (threeStars.maxTimeSec === undefined || stats.elapsedSec <= threeStars.maxTimeSec) &&
    (threeStars.maxMoves === undefined || stats.moves <= threeStars.maxMoves);

  if (meetsThree) return 3;

  const meetsTwo =
    stats.score >= twoStars.minScore &&
    stats.hintsUsed <= twoStars.maxHints &&
    (twoStars.maxTimeSec === undefined || stats.elapsedSec <= twoStars.maxTimeSec) &&
    (twoStars.maxMoves === undefined || stats.moves <= twoStars.maxMoves);

  if (meetsTwo) return 2;

  return 1;
}

export function getBoardShapeLabel(shape: BoardShape): string {
  switch (shape) {
    case 'rectangle':
      return 'Chữ nhật';
    case 'square':
      return 'Hình vuông';
    case 'cross':
      return 'Chữ thập';
    case 'diamond':
      return 'Kim cương';
    case 'ring':
      return 'Vòng tròn';
    case 'hourglass':
      return 'Đồng hồ cát';
    case 'spiral':
      return 'Xoắn ốc';
    case 'centerHole':
      return 'Trống tâm';
    case 'wave':
      return 'Gợn sóng';
    case 'custom':
      return 'Hình đặc biệt';
  }
}

export function getMovementShortTag(movement: MovementMechanic): string {
  switch (movement) {
    case 'static':
      return 'Tĩnh';
    case 'fall':
      return 'Rơi ↓';
    case 'rise':
      return 'Đẩy ↑';
    case 'shiftLeft':
      return 'Trái ←';
    case 'shiftRight':
      return 'Phải →';
    case 'centerCollapseH':
      return 'Tâm ↔';
    case 'centerCollapseV':
      return 'Tâm ↕';
    case 'centerCollapse4':
      return 'Tâm 4 hướng';
    case 'outwardH':
      return 'Tỏa ↔';
    case 'outwardV':
      return 'Tỏa ↕';
    case 'outward':
      return 'Tỏa 4 hướng';
    case 'rowAlternate':
      return 'Hàng chẵn/lẻ';
    case 'colAlternate':
      return 'Cột chẵn/lẻ';
    case 'rowColDynamic':
      return 'Hàng & Cột';
    case 'rotate90':
      return 'Xoay 90°';
    case 'multi':
      return 'Kết hợp';
    case 'cycle':
      return 'Chu kỳ';
  }
}

export function getMovementLabel(
  movement: MovementMechanic,
  sequence?: MovementMechanic[]
): string {
  switch (movement) {
    case 'static':
      return 'Bàn tĩnh';
    case 'fall':
      return 'Rơi xuống';
    case 'rise':
      return 'Đẩy lên';
    case 'shiftLeft':
      return 'Dồn trái';
    case 'shiftRight':
      return 'Dồn phải';
    case 'centerCollapseH':
      return 'Dồn tâm ngang';
    case 'centerCollapseV':
      return 'Dồn tâm dọc';
    case 'centerCollapse4':
      return 'Dồn 4 phía vào tâm';
    case 'outwardH':
      return 'Tỏa ngang ra 2 biên';
    case 'outwardV':
      return 'Tỏa dọc lên xuống';
    case 'outward':
      return 'Dịch tỏa ra ngoài';
    case 'rowAlternate':
      return 'Hàng dịch ngược chiều';
    case 'colAlternate':
      return 'Cột rơi/đẩy xen kẽ';
    case 'rowColDynamic':
      return 'Hàng & cột xen kẽ';
    case 'rotate90':
      return 'Xoay bàn 90°';
    case 'multi':
      if (sequence && sequence.length > 0) {
        return sequence.map((s) => getMovementLabel(s)).join(' + ');
      }
      return 'Đa hướng';
    case 'cycle':
      if (sequence && sequence.length > 0) {
        return `Chu kỳ: ${sequence.map((s) => getMovementShortTag(s)).join(' → ')}`;
      }
      return 'Chu kỳ đổi hướng';
  }
}

export function getCampaignModeLabel(mode: CampaignLevelMode): string {
  switch (mode) {
    case 'timed':
      return 'Tính giờ';
    case 'relax':
      return 'Thư giãn';
    case 'moveLimit':
      return 'Giới hạn lượt';
  }
}

export function getTierLabel(tier: LevelDifficultyTier): string {
  switch (tier) {
    case 'beginner':
      return 'Tân thủ';
    case 'easy':
      return 'Dễ';
    case 'normal':
      return 'Bình thường';
    case 'advanced':
      return 'Nâng cao';
    case 'expert':
      return 'Chuyên gia';
    case 'master':
      return 'Đại sư';
  }
}

export interface SurvivalStageConfig {
  stage: number;
  rows: number;
  cols: number;
  boardType: BoardShape;
  movement: MovementMechanic;
  movementSequence?: MovementMechanic[];
  distinctSprites: number;
  initialTimeSec: number;
  carryBonusSec: number;
  initialHints: number;
  initialShuffles: number;
  scoreMultiplier: number;
}

const SURVIVAL_SHAPES: BoardShape[] = [
  'rectangle',
  'centerHole',
  'diamond',
  'cross',
  'ring',
  'hourglass',
  'wave',
  'spiral',
];

const SURVIVAL_MOVEMENTS: MovementMechanic[] = [
  'static',
  'fall',
  'shiftLeft',
  'centerCollapseH',
  'rise',
  'shiftRight',
  'centerCollapse4',
  'outward',
  'multi',
];

export function getSurvivalStageConfig(stage: number): SurvivalStageConfig {
  const s = Math.max(1, stage);
  const rows = s <= 1 ? 6 : s <= 3 ? 8 : 10;
  const cols = s <= 1 ? 10 : s <= 2 ? 12 : s <= 4 ? 14 : 16;
  const boardType = s === 1 ? 'rectangle' : SURVIVAL_SHAPES[(s - 1) % SURVIVAL_SHAPES.length];
  const movement = s === 1 ? 'static' : SURVIVAL_MOVEMENTS[(s - 1) % SURVIVAL_MOVEMENTS.length];
  const distinctSprites = Math.min(36, 14 + (s - 1) * 3);
  const initialTimeSec = 180;
  const carryBonusSec = Math.max(14, 28 - s * 2);

  return {
    stage: s,
    rows,
    cols,
    boardType,
    movement,
    movementSequence: movement === 'multi' ? ['fall', 'shiftLeft'] : undefined,
    distinctSprites,
    initialTimeSec,
    carryBonusSec,
    initialHints: Math.max(1, 3 - Math.floor((s - 1) / 3)),
    initialShuffles: Math.max(2, 5 - Math.floor((s - 1) / 3)),
    scoreMultiplier: Number((1 + (s - 1) * 0.2).toFixed(2)),
  };
}
