export type SolitaireSuit = 'hearts' | 'diamonds' | 'clubs' | 'spades';

export type SolitaireRank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export interface SolitaireCard {
  id: string;
  suit: SolitaireSuit;
  rank: SolitaireRank;
  faceUp: boolean;
}

export type SolitaireLocation =
  | { zone: 'stock' }
  | { zone: 'waste' }
  | { zone: 'foundation'; index: 0 | 1 | 2 | 3 }
  | { zone: 'tableau'; col: number; cardIndex: number };

export type SolitaireDrawMode = 1 | 3;

export type SolitaireRecycleLimit = 'unlimited' | 'three_passes' | 'single_pass';

export type SolitaireGameMode = 'classic' | 'timed' | 'speed' | 'vegas' | 'daily';

export type SolitaireTableTheme =
  | 'emerald-felt'
  | 'royal-navy'
  | 'mahogany-parlor'
  | 'crimson-velvet'
  | 'minimal-slate';

export type SolitaireCardBack =
  | 'classic-blue'
  | 'royal-red'
  | 'diamond-pattern'
  | 'vintage-gold'
  | 'emerald'
  | 'midnight'
  | 'minimal'
  | 'premium-ornament';

export type SolitaireCardFaceStyle =
  | 'royal-ivory'
  | 'modern-clean'
  | 'classic-parchment'
  | 'high-contrast';

export type SolitaireShadowIntensity = 'subtle' | 'medium' | 'deep';

export interface SolitaireBoardState {
  stock: SolitaireCard[];
  waste: SolitaireCard[];
  foundations: [
    SolitaireCard[],
    SolitaireCard[],
    SolitaireCard[],
    SolitaireCard[]
  ];
  tableau: [
    SolitaireCard[],
    SolitaireCard[],
    SolitaireCard[],
    SolitaireCard[],
    SolitaireCard[],
    SolitaireCard[],
    SolitaireCard[]
  ];
  score: number;
  vegasBalance: number;
  moves: number;
  drawsCount: number;
  recycleCount: number;
  hintsUsed: number;
  undosUsed: number;
  awardedFlipCardIds: string[];
  awardedWasteToTableauIds: string[];
  awardedFoundationIds: string[];
  scoredTableauTransferKeys: string[];
}

export interface SolitaireHint {
  from: SolitaireLocation;
  to: SolitaireLocation;
  cardId: string;
  description: string;
  kind:
    | 'flip_reveal'
    | 'foundation'
    | 'free_column'
    | 'tableau'
    | 'draw_stock'
    | 'recycle_stock'
    | 'none';
}

export interface SolitaireSettings {
  drawMode: SolitaireDrawMode;
  recycleLimit: SolitaireRecycleLimit;
  lastGameMode: Exclude<SolitaireGameMode, 'daily'>;
  tableTheme: SolitaireTableTheme;
  cardBack: SolitaireCardBack;
  cardFaceStyle: SolitaireCardFaceStyle;
  cardShadowIntensity: SolitaireShadowIntensity;
  cardEffectsEnabled: boolean;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  doubleClickAutoMove: boolean;
  highlightValidTargets: boolean;
  showTimerAndScore: boolean;
  playerName: string;
}

export type SolitaireAchievementId =
  | 'first_win'
  | 'draw3_master'
  | 'speed_runner'
  | 'no_hint_win'
  | 'no_undo_win'
  | 'daily_hero'
  | 'streak_3'
  | 'high_scorer'
  | 'vegas_winner'
  | 'collector_10';

export interface SolitaireAchievement {
  id: SolitaireAchievementId;
  title: string;
  description: string;
}

export interface SolitaireLeaderboardEntry {
  id: string;
  playerName: string;
  gameMode: SolitaireGameMode;
  drawMode: SolitaireDrawMode;
  score: number;
  vegasBalance: number;
  timeSec: number;
  moves: number;
  achievedAt: string;
}

export interface SolitaireStats {
  totalPlayed: number;
  totalWins: number;
  draw1Played: number;
  draw1Wins: number;
  draw3Played: number;
  draw3Wins: number;
  bestScore: number;
  bestTimeSec: number | null;
  bestMoves: number | null;
  currentStreak: number;
  bestStreak: number;
  vegasNetBalance: number;
  dailyCompletedDates: string[];
  unlockedAchievements: SolitaireAchievementId[];
  leaderboard: SolitaireLeaderboardEntry[];
}

export interface SolitaireSavedGame {
  gameMode: SolitaireGameMode;
  drawMode: SolitaireDrawMode;
  recycleLimit: SolitaireRecycleLimit;
  dailyDateKey: string | null;
  seed: number;
  initialDeal: SolitaireBoardState;
  state: SolitaireBoardState;
  undoStack: SolitaireBoardState[];
  redoStack: SolitaireBoardState[];
  hasStartedAction: boolean;
  elapsedSec: number;
  timeLimitSec: number | null;
  paused: boolean;
  startedAt: string;
  savedAt: string;
}

export type SolitaireScreen = 'MENU' | 'PLAYING';
export type SolitaireGameStatus = 'READY' | 'PLAYING' | 'PAUSED' | 'WON' | 'LOST';
