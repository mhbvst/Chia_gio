import pikachuCoverWebp from '../assets/images/relax_pikachu_cover_1795777279234.webp';
import pikachuCoverMobileWebp from '../assets/images/relax_pikachu_cover_1795777279234_600w.webp';
import pikachuCoverLqip from '../assets/images/relax_pikachu_cover_1795777279234_lqip.webp?inline';
import gomokuCoverImg from '../assets/images/gomoku_battle_cover_1795964961868.jpg';
import minesweeperCoverImg from '../assets/images/minesweeper_classic_cover_1796042712940.jpg';
import sudokuCoverImg from '../assets/images/sudoku_classic_cover_1796044992908.jpg';
import xiangqiCoverImg from '../assets/images/xiangqi_chinese_chess_cover_1796136556683.jpg';
import solitaireCoverImg from '../assets/images/solitaire_classic_cover_1796137859009.jpg';

export type RelaxGameId =
  | 'pikachu'
  | 'sudoku'
  | 'minesweeper'
  | 'xiangqi'
  | 'solitaire'
  | '2048'
  | 'caro'
  | 'memory'
  | 'puzzle'
  | 'snake';

export interface RelaxGameCatalogItem {
  id: RelaxGameId;
  title: string;
  subtitle: string;
  description: string;
  genre: string;
  status: 'available' | 'coming_soon';
  coverImage?: string;
  coverSrcSet?: string;
  coverLqip?: string;
  accentHex: string;
}

export const RELAX_GAME_LIBRARY: RelaxGameCatalogItem[] = [
  {
    id: 'pikachu',
    title: 'Pikachu Classic – Pokémon Connect',
    subtitle: 'Nối cặp hình kinh điển',
    description:
      'Ghép đôi các nhân vật Pokémon pixel cổ điển bằng đường nối tối đa 3 đoạn thẳng. Hỗ trợ nhiều độ khó, gợi ý, đổi vị trí và lưu kỷ lục.',
    genre: 'Xếp hình · Nối cặp',
    status: 'available',
    coverImage: pikachuCoverWebp,
    coverSrcSet: `${pikachuCoverMobileWebp} 600w, ${pikachuCoverWebp} 1200w`,
    coverLqip: pikachuCoverLqip,
    accentHex: '#F59E0B',
  },
  {
    id: 'caro',
    title: 'GOMOKU CLASSIC – ONLINE BATTLE',
    subtitle: 'Cờ Caro Online Realtime',
    description:
      'Đấu trí 5 quân liên tiếp với AI 4 cấp độ, 2 người cùng thiết bị hoặc thách đấu trực tuyến hai thiết bị qua Internet theo thời gian thực.',
    genre: 'Cờ bàn · Online',
    status: 'available',
    coverImage: gomokuCoverImg,
    accentHex: '#10B981',
  },
  {
    id: 'minesweeper',
    title: 'Minesweeper – Dò Mìn',
    subtitle: 'Chiến thuật dò mìn cổ điển',
    description:
      'Phân tích gợi ý số lượng để mở toàn bộ ô an toàn và cắm cờ chính xác các vị trí có mìn.',
    genre: 'Chiến thuật · Logic',
    status: 'available',
    coverImage: minesweeperCoverImg,
    accentHex: '#38BDF8',
  },
  {
    id: '2048',
    title: '2048 Hợp Nhất',
    subtitle: 'Trượt số nhẹ nhàng',
    description:
      'Trượt các ô cùng giá trị để gộp đôi thành 2048 với thao tác mượt mà trên cả máy tính và điện thoại.',
    genre: 'Giải đố · Số học',
    status: 'coming_soon',
    accentHex: '#FBBF24',
  },
  {
    id: 'sudoku',
    title: 'Sudoku Cổ Điển',
    subtitle: 'Sudoku Classic – Brain Puzzle',
    description:
      'Thử thách khả năng tư duy và suy luận bằng cách điền các con số từ 1 đến 9 vào bảng Sudoku mà không trùng hàng, cột và vùng 3x3.',
    genre: 'Trí tuệ · Logic',
    status: 'available',
    coverImage: sudokuCoverImg,
    accentHex: '#38BDF8',
  },
  {
    id: 'xiangqi',
    title: 'Cờ Tướng – Chinese Chess',
    subtitle: 'Chinese Chess – Cờ Tướng Online',
    description:
      'Thử thách tư duy chiến thuật, điều binh khiển tướng và đánh bại đối thủ trong những ván cờ tướng hấp dẫn.',
    genre: 'Chiến thuật · Trí tuệ',
    status: 'available',
    coverImage: xiangqiCoverImg,
    accentHex: '#F59E0B',
  },
  {
    id: 'solitaire',
    title: 'Solitaire Classic',
    subtitle: 'Solitaire Classic – The Card Puzzle',
    description:
      'Trải nghiệm trò chơi xếp bài kinh điển, sắp xếp 52 lá bài theo chất và thứ tự từ Át đến K.',
    genre: 'Trí tuệ · Giải trí',
    status: 'available',
    coverImage: solitaireCoverImg,
    accentHex: '#10B981',
  },
  {
    id: 'memory',
    title: 'Memory Match',
    subtitle: 'Lật thẻ rèn trí nhớ',
    description:
      'Ghi nhớ vị trí các thẻ hình pixel và tìm đủ các cặp giống nhau với ít lượt lật nhất.',
    genre: 'Trí nhớ · Thư giãn',
    status: 'coming_soon',
    accentHex: '#A78BFA',
  },
  {
    id: 'puzzle',
    title: 'Xếp Hình Puzzle',
    subtitle: 'Ghép tranh trượt ô',
    description:
      'Di chuyển các mảnh ghép theo thứ tự để hoàn thiện bức tranh pixel cổ điển hoàn chỉnh.',
    genre: 'Xếp hình · Cổ điển',
    status: 'coming_soon',
    accentHex: '#FB7185',
  },
  {
    id: 'snake',
    title: 'Snake Cổ Điển',
    subtitle: 'Rắn săn mồi retro',
    description:
      'Điều khiển chú rắn ăn điểm và tránh va chạm tường trên màn hình arcade cổ điển.',
    genre: 'Arcade · Phản xạ',
    status: 'coming_soon',
    accentHex: '#34D399',
  },
];
