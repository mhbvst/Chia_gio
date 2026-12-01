export type MinesweeperDifficulty =
  | 'beginner'
  | 'intermediate'
  | 'expert'
  | 'master'
  | 'daily';

export type MinesweeperThemeId =
  | 'classic-windows'
  | 'modern-dark'
  | 'light-minimal'
  | 'retro-pixel'
  | 'neon-cyber'
  | 'premium';

export type FirstClickPolicy = 'zero' | 'safe';

export type CellMark = 'none' | 'flag' | 'question';

export type TouchActionTool = 'reveal' | 'flag' | 'question';

export interface MinesweeperCell {
  row: number;
  col: number;
  isMine: boolean;
  adjacentMines: number;
  revealed: boolean;
  mark: CellMark;
  exploded?: boolean;
  wrongFlag?: boolean;
}

export type MinesweeperGameStatus =
  | 'READY'
  | 'PLAYING'
  | 'PAUSED'
  | 'WON'
  | 'LOST';

export type MinesweeperScreen = 'HOME' | 'PLAYING';

export interface MasterCustomConfig {
  rows: number;
  cols: number;
  mines: number;
  timeLimitSec: number | null;
  allowHints: boolean;
}

export interface DifficultyPresetConfig {
  id: MinesweeperDifficulty;
  label: string;
  shortLabel: string;
  rows: number;
  cols: number;
  mines: number;
  maxHints: number | null;
  description: string;
}

export interface MinesweeperHintResult {
  kind: 'safe' | 'mine' | 'indeterminate';
  target?: { row: number; col: number };
  sourceCell?: { row: number; col: number };
  ruleName: string;
  reason: string;
}

export type MinesweeperAchievementId =
  | 'first_victory'
  | 'speed_solver'
  | 'expert_player'
  | 'perfect_game'
  | 'flag_master'
  | 'daily_champion';

export interface AchievementDefinition {
  id: MinesweeperAchievementId;
  title: string;
  description: string;
}

export interface UnlockedAchievementRecord {
  id: MinesweeperAchievementId;
  unlockedAt: string;
}

export interface MinesweeperSettings {
  theme: MinesweeperThemeId;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  firstClickPolicy: FirstClickPolicy;
  enableQuestionMark: boolean;
  playerName: string;
  lastDifficulty: MinesweeperDifficulty;
  masterConfig: MasterCustomConfig;
}

export interface MinesweeperDifficultyStats {
  played: number;
  wins: number;
  bestTimeSec: number | null;
  bestScore: number;
}

export interface MinesweeperLeaderboardEntry {
  id: string;
  playerName: string;
  difficulty: MinesweeperDifficulty;
  rows: number;
  cols: number;
  mines: number;
  timeSec: number;
  score: number;
  hintsUsed: number;
  dateKey?: string;
  achievedAt: string;
}

export interface DailyChallengeRecord {
  dateKey: string;
  attempts: number;
  won: boolean;
  bestTimeSec: number | null;
  bestScore: number;
  lastPlayedAt: string;
}

export interface MinesweeperStats {
  totalPlayed: number;
  totalWins: number;
  totalLosses: number;
  bestScore: number;
  totalHintsUsed: number;
  byDifficulty: Record<MinesweeperDifficulty, MinesweeperDifficultyStats>;
  leaderboard: MinesweeperLeaderboardEntry[];
  dailyHistory: Record<string, DailyChallengeRecord>;
  achievements: Partial<Record<MinesweeperAchievementId, UnlockedAchievementRecord>>;
}

export interface MinesweeperSavedGame {
  difficulty: MinesweeperDifficulty;
  rows: number;
  cols: number;
  mines: number;
  timeLimitSec: number | null;
  allowHints: boolean;
  maxHints: number | null;
  firstClickPolicy: FirstClickPolicy;
  firstClickDone: boolean;
  dailyDateKey?: string;
  board: MinesweeperCell[][];
  elapsedSec: number;
  hintsUsed: number;
  status: Exclude<MinesweeperGameStatus, 'WON' | 'LOST'>;
  paused: boolean;
  savedAt: string;
}
