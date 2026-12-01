export type SudokuDifficulty =
  | 'easy'
  | 'medium'
  | 'hard'
  | 'expert'
  | 'master';

export type SudokuTimeMode = 'unlimited' | 'timed' | 'speed';

export type SudokuThemeId =
  | 'classic-paper'
  | 'modern-dark'
  | 'minimal-white'
  | 'ocean-blue'
  | 'forest-green'
  | 'premium-gold';

export type SudokuDigitSize = 'sm' | 'md' | 'lg';

export type SudokuTechnique =
  | 'naked_single'
  | 'hidden_single'
  | 'naked_pair'
  | 'hidden_pair'
  | 'pointing_pair'
  | 'box_line'
  | 'x_wing'
  | 'swordfish';

export type SudokuGameStatus =
  | 'READY'
  | 'PLAYING'
  | 'PAUSED'
  | 'WON'
  | 'TIME_UP';

export type SudokuScreen = 'HOME' | 'PLAYING';

export interface SudokuHistorySnapshot {
  values: number[][];
  notes: number[][][];
}

export interface SudokuDifficultyConfig {
  id: SudokuDifficulty;
  label: string;
  shortLabel: string;
  targetBlanksRange: [number, number];
  maxHints: number | null;
  timedLimitSec: number;
  speedLimitSec: number;
  scoreMultiplier: number;
  description: string;
}

export interface SudokuHintResult {
  found: boolean;
  row?: number;
  col?: number;
  value?: number;
  technique?: SudokuTechnique;
  techniqueLabel: string;
  explanation: string;
  relatedCells?: { row: number; col: number }[];
}

export interface SudokuDifficultyAnalysis {
  solvedLogically: boolean;
  blanksCount: number;
  highestTier: 1 | 2 | 3 | 4;
  techniquesUsed: Partial<Record<SudokuTechnique, number>>;
  logicSteps: number;
  estimatedDifficulty: SudokuDifficulty;
}

export type SudokuAchievementId =
  | 'first_puzzle'
  | 'beginner_master'
  | 'logic_master'
  | 'expert_solver'
  | 'speed_solver'
  | 'perfect_sudoku'
  | 'no_hint'
  | 'daily_champion';

export interface SudokuAchievementDef {
  id: SudokuAchievementId;
  title: string;
  description: string;
}

export interface UnlockedSudokuAchievement {
  id: SudokuAchievementId;
  unlockedAt: string;
}

export interface SudokuSettings {
  theme: SudokuThemeId;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  errorCheckingEnabled: boolean;
  strictSolutionCheck: boolean;
  highlightSameDigits: boolean;
  autoRemoveNotes: boolean;
  digitSize: SudokuDigitSize;
  playerName: string;
  lastDifficulty: SudokuDifficulty;
  lastTimeMode: SudokuTimeMode;
}

export interface SudokuDifficultyStats {
  played: number;
  completed: number;
  totalTimeSec: number;
  bestTimeSec: number | null;
  totalMistakes: number;
  bestScore: number;
}

export interface SudokuLeaderboardEntry {
  id: string;
  playerName: string;
  difficulty: SudokuDifficulty;
  isDaily: boolean;
  dateKey?: string;
  timeSec: number;
  mistakes: number;
  hintsUsed: number;
  score: number;
  achievedAt: string;
}

export interface SudokuDailyRecord {
  dateKey: string;
  difficulty: SudokuDifficulty;
  attempts: number;
  completed: boolean;
  bestTimeSec: number | null;
  bestScore: number;
  lastPlayedAt: string;
}

export interface SudokuStats {
  totalPlayed: number;
  totalCompleted: number;
  totalTimeSec: number;
  bestTimeSec: number | null;
  totalMistakes: number;
  totalHintsUsed: number;
  bestScore: number;
  byDifficulty: Record<SudokuDifficulty, SudokuDifficultyStats>;
  leaderboard: SudokuLeaderboardEntry[];
  dailyHistory: Record<string, SudokuDailyRecord>;
  achievements: Partial<Record<SudokuAchievementId, UnlockedSudokuAchievement>>;
}

export interface SudokuSavedGame {
  puzzle: number[][];
  solution: number[][];
  values: number[][];
  notes: number[][][];
  difficulty: SudokuDifficulty;
  timeMode: SudokuTimeMode;
  timeLimitSec: number | null;
  elapsedSec: number;
  mistakes: number;
  hintsUsed: number;
  maxHints: number | null;
  undoCount: number;
  undoStack: SudokuHistorySnapshot[];
  redoStack: SudokuHistorySnapshot[];
  firstMoveDone: boolean;
  isDaily: boolean;
  dailyDateKey?: string;
  status: Exclude<SudokuGameStatus, 'WON' | 'TIME_UP'>;
  paused: boolean;
  savedAt: string;
}
