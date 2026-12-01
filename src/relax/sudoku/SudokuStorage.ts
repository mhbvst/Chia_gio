import { loadGlobalRelaxSettings } from '../GameStorage';
import { getSudokuDailyDateKey, SUDOKU_DIFFICULTIES } from './SudokuEngine';
import { DEFAULT_SUDOKU_THEME, sanitizeSudokuTheme } from './SudokuThemes';
import type {
  SudokuAchievementDef,
  SudokuAchievementId,
  SudokuDailyRecord,
  SudokuDifficulty,
  SudokuDifficultyStats,
  SudokuDigitSize,
  SudokuLeaderboardEntry,
  SudokuSavedGame,
  SudokuSettings,
  SudokuStats,
  SudokuTimeMode,
} from './SudokuTypes';

const SETTINGS_KEY = 'relax_games_sudoku_settings_v1';
const STATS_KEY = 'relax_games_sudoku_stats_v1';
const PROGRESS_KEY = 'relax_games_sudoku_progress_v1';

export const SUDOKU_ACHIEVEMENTS: SudokuAchievementDef[] = [
  {
    id: 'first_puzzle',
    title: 'First Puzzle',
    description: 'Hoàn thành câu đố Sudoku đầu tiên của bạn.',
  },
  {
    id: 'beginner_master',
    title: 'Beginner Master',
    description: 'Chiến thắng ít nhất 1 ván ở cấp độ Dễ (Easy).',
  },
  {
    id: 'logic_master',
    title: 'Logic Master',
    description: 'Hoàn thành thành công cấp độ Trung bình (Medium) trở lên.',
  },
  {
    id: 'expert_solver',
    title: 'Expert Solver',
    description: 'Chinh phục thành công cấp độ Chuyên gia (Expert) hoặc Master.',
  },
  {
    id: 'speed_solver',
    title: 'Speed Solver',
    description: 'Hoàn thành câu đố trong thời gian chuẩn tốc độ của cấp độ.',
  },
  {
    id: 'perfect_sudoku',
    title: 'Perfect Sudoku',
    description: 'Hoàn thành toàn bộ bảng 9×9 với 0 lỗi.',
  },
  {
    id: 'no_hint',
    title: 'No Hint',
    description: 'Giải xong câu đố mà không sử dụng bất kỳ lượt gợi ý nào.',
  },
  {
    id: 'daily_champion',
    title: 'Daily Champion',
    description: 'Hoàn thành Thử thách hằng ngày (Daily Challenge).',
  },
];

function safeReadJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function sanitizeDifficulty(val: unknown): SudokuDifficulty {
  if (
    val === 'easy' ||
    val === 'medium' ||
    val === 'hard' ||
    val === 'expert' ||
    val === 'master'
  ) {
    return val;
  }
  return 'easy';
}

function sanitizeTimeMode(val: unknown): SudokuTimeMode {
  if (val === 'unlimited' || val === 'timed' || val === 'speed') return val;
  return 'unlimited';
}

function sanitizeDigitSize(val: unknown): SudokuDigitSize {
  if (val === 'sm' || val === 'md' || val === 'lg') return val;
  return 'md';
}

export function getDefaultSudokuSettings(): SudokuSettings {
  const global = loadGlobalRelaxSettings();
  return {
    theme: DEFAULT_SUDOKU_THEME,
    soundEnabled: global.soundEnabled,
    animationsEnabled: true,
    errorCheckingEnabled: true,
    strictSolutionCheck: false,
    highlightSameDigits: true,
    autoRemoveNotes: true,
    digitSize: 'md',
    playerName: global.playerName || 'Kỹ thuật viên',
    lastDifficulty: 'easy',
    lastTimeMode: 'unlimited',
  };
}

export function loadSudokuSettings(): SudokuSettings {
  const defaults = getDefaultSudokuSettings();
  const parsed = safeReadJson<Partial<SudokuSettings>>(SETTINGS_KEY);
  if (!parsed || typeof parsed !== 'object') return defaults;

  return {
    theme: sanitizeSudokuTheme(parsed.theme),
    soundEnabled:
      typeof parsed.soundEnabled === 'boolean'
        ? parsed.soundEnabled
        : defaults.soundEnabled,
    animationsEnabled:
      typeof parsed.animationsEnabled === 'boolean' ? parsed.animationsEnabled : true,
    errorCheckingEnabled:
      typeof parsed.errorCheckingEnabled === 'boolean'
        ? parsed.errorCheckingEnabled
        : true,
    strictSolutionCheck: Boolean(parsed.strictSolutionCheck),
    highlightSameDigits:
      typeof parsed.highlightSameDigits === 'boolean'
        ? parsed.highlightSameDigits
        : true,
    autoRemoveNotes:
      typeof parsed.autoRemoveNotes === 'boolean' ? parsed.autoRemoveNotes : true,
    digitSize: sanitizeDigitSize(parsed.digitSize),
    playerName:
      typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.trim().slice(0, 32)
        : defaults.playerName,
    lastDifficulty: sanitizeDifficulty(parsed.lastDifficulty),
    lastTimeMode: sanitizeTimeMode(parsed.lastTimeMode),
  };
}

export function saveSudokuSettings(settings: SudokuSettings): void {
  safeWriteJson(SETTINGS_KEY, settings);
}

function createEmptyDiffStats(): SudokuDifficultyStats {
  return {
    played: 0,
    completed: 0,
    totalTimeSec: 0,
    bestTimeSec: null,
    totalMistakes: 0,
    bestScore: 0,
  };
}

export function getEmptySudokuStats(): SudokuStats {
  return {
    totalPlayed: 0,
    totalCompleted: 0,
    totalTimeSec: 0,
    bestTimeSec: null,
    totalMistakes: 0,
    totalHintsUsed: 0,
    bestScore: 0,
    byDifficulty: {
      easy: createEmptyDiffStats(),
      medium: createEmptyDiffStats(),
      hard: createEmptyDiffStats(),
      expert: createEmptyDiffStats(),
      master: createEmptyDiffStats(),
    },
    leaderboard: [],
    dailyHistory: {},
    achievements: {},
  };
}

export function loadSudokuStats(): SudokuStats {
  const empty = getEmptySudokuStats();
  const parsed = safeReadJson<Partial<SudokuStats>>(STATS_KEY);
  if (!parsed || typeof parsed !== 'object') return empty;

  const cleanDiff = (d: SudokuDifficulty): SudokuDifficultyStats => {
    const raw = parsed.byDifficulty?.[d];
    return {
      played: Math.max(0, Number(raw?.played) || 0),
      completed: Math.max(0, Number(raw?.completed) || 0),
      totalTimeSec: Math.max(0, Number(raw?.totalTimeSec) || 0),
      bestTimeSec:
        typeof raw?.bestTimeSec === 'number' && raw.bestTimeSec >= 0
          ? raw.bestTimeSec
          : null,
      totalMistakes: Math.max(0, Number(raw?.totalMistakes) || 0),
      bestScore: Math.max(0, Number(raw?.bestScore) || 0),
    };
  };

  const leaderboard = Array.isArray(parsed.leaderboard)
    ? parsed.leaderboard
        .filter(
          (e): e is SudokuLeaderboardEntry =>
            Boolean(e) &&
            typeof e.id === 'string' &&
            typeof e.timeSec === 'number' &&
            typeof e.score === 'number'
        )
        .slice(0, 120)
    : [];

  const dailyHistory: Record<string, SudokuDailyRecord> = {};
  if (parsed.dailyHistory && typeof parsed.dailyHistory === 'object') {
    for (const [k, rec] of Object.entries(parsed.dailyHistory)) {
      if (!rec || typeof rec !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
      dailyHistory[k] = {
        dateKey: k,
        difficulty: sanitizeDifficulty(rec.difficulty),
        attempts: Math.max(0, Number(rec.attempts) || 0),
        completed: Boolean(rec.completed),
        bestTimeSec:
          typeof rec.bestTimeSec === 'number' && rec.bestTimeSec >= 0
            ? rec.bestTimeSec
            : null,
        bestScore: Math.max(0, Number(rec.bestScore) || 0),
        lastPlayedAt:
          typeof rec.lastPlayedAt === 'string' ? rec.lastPlayedAt : new Date().toISOString(),
      };
    }
  }

  return {
    totalPlayed: Math.max(0, Number(parsed.totalPlayed) || 0),
    totalCompleted: Math.max(0, Number(parsed.totalCompleted) || 0),
    totalTimeSec: Math.max(0, Number(parsed.totalTimeSec) || 0),
    bestTimeSec:
      typeof parsed.bestTimeSec === 'number' && parsed.bestTimeSec >= 0
        ? parsed.bestTimeSec
        : null,
    totalMistakes: Math.max(0, Number(parsed.totalMistakes) || 0),
    totalHintsUsed: Math.max(0, Number(parsed.totalHintsUsed) || 0),
    bestScore: Math.max(0, Number(parsed.bestScore) || 0),
    byDifficulty: {
      easy: cleanDiff('easy'),
      medium: cleanDiff('medium'),
      hard: cleanDiff('hard'),
      expert: cleanDiff('expert'),
      master: cleanDiff('master'),
    },
    leaderboard,
    dailyHistory,
    achievements:
      parsed.achievements && typeof parsed.achievements === 'object'
        ? parsed.achievements
        : {},
  };
}

export function saveSudokuStats(stats: SudokuStats): void {
  safeWriteJson(STATS_KEY, stats);
}

export function recordSudokuCompletion(params: {
  difficulty: SudokuDifficulty;
  completed: boolean;
  timeSec: number;
  mistakes: number;
  hintsUsed: number;
  score: number;
  playerName: string;
  isDaily: boolean;
  dailyDateKey?: string;
}): {
  stats: SudokuStats;
  newlyUnlocked: SudokuAchievementId[];
  isNewBestTime: boolean;
  isNewBestScore: boolean;
} {
  const cur = loadSudokuStats();
  const prevDiff = cur.byDifficulty[params.difficulty];
  const isNewBestTime =
    params.completed &&
    (prevDiff.bestTimeSec === null || params.timeSec < prevDiff.bestTimeSec);
  const isNewBestScore = params.completed && params.score > cur.bestScore;

  const nextDiff: SudokuDifficultyStats = {
    played: prevDiff.played + 1,
    completed: prevDiff.completed + (params.completed ? 1 : 0),
    totalTimeSec: prevDiff.totalTimeSec + (params.completed ? params.timeSec : 0),
    bestTimeSec: params.completed
      ? prevDiff.bestTimeSec === null
        ? params.timeSec
        : Math.min(prevDiff.bestTimeSec, params.timeSec)
      : prevDiff.bestTimeSec,
    totalMistakes: prevDiff.totalMistakes + params.mistakes,
    bestScore: params.completed
      ? Math.max(prevDiff.bestScore, params.score)
      : prevDiff.bestScore,
  };

  let nextLeaderboard = cur.leaderboard;
  if (params.completed) {
    const entry: SudokuLeaderboardEntry = {
      id: `sd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      playerName: (params.playerName || '').trim() || 'Kỹ thuật viên',
      difficulty: params.difficulty,
      isDaily: params.isDaily,
      dateKey: params.dailyDateKey,
      timeSec: params.timeSec,
      mistakes: params.mistakes,
      hintsUsed: params.hintsUsed,
      score: params.score,
      achievedAt: new Date().toISOString(),
    };

    const matchBucket = (e: SudokuLeaderboardEntry) =>
      params.isDaily ? e.isDaily : !e.isDaily && e.difficulty === params.difficulty;

    const bucket = [entry, ...cur.leaderboard.filter(matchBucket)]
      .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.timeSec - b.timeSec))
      .slice(0, 15);
    const others = cur.leaderboard.filter((e) => !matchBucket(e));
    nextLeaderboard = [...bucket, ...others];
  }

  const nextDailyHistory = { ...cur.dailyHistory };
  if (params.isDaily) {
    const todayKey = getSudokuDailyDateKey();
    const dk = params.dailyDateKey || todayKey;
    // Prevent future-date clock manipulation from inflating daily records
    if (dk <= todayKey) {
      const prevDaily = nextDailyHistory[dk];
      nextDailyHistory[dk] = {
        dateKey: dk,
        difficulty: params.difficulty,
        attempts: (prevDaily?.attempts ?? 0) + 1,
        completed: Boolean(prevDaily?.completed || params.completed),
        bestTimeSec: params.completed
          ? prevDaily?.bestTimeSec !== null && prevDaily?.bestTimeSec !== undefined
            ? Math.min(prevDaily.bestTimeSec, params.timeSec)
            : params.timeSec
          : prevDaily?.bestTimeSec ?? null,
        bestScore: params.completed
          ? Math.max(prevDaily?.bestScore ?? 0, params.score)
          : prevDaily?.bestScore ?? 0,
        lastPlayedAt: new Date().toISOString(),
      };
    }
  }

  // Verified achievement evaluation
  const nextAchievements = { ...cur.achievements };
  const newlyUnlocked: SudokuAchievementId[] = [];
  const unlock = (id: SudokuAchievementId) => {
    if (!nextAchievements[id]) {
      nextAchievements[id] = { id, unlockedAt: new Date().toISOString() };
      newlyUnlocked.push(id);
    }
  };

  if (params.completed) {
    unlock('first_puzzle');
    if (params.difficulty === 'easy') unlock('beginner_master');
    if (
      params.difficulty === 'medium' ||
      params.difficulty === 'hard' ||
      params.difficulty === 'expert' ||
      params.difficulty === 'master'
    ) {
      unlock('logic_master');
    }
    if (params.difficulty === 'expert' || params.difficulty === 'master') {
      unlock('expert_solver');
    }
    if (params.timeSec <= SUDOKU_DIFFICULTIES[params.difficulty].speedLimitSec) {
      unlock('speed_solver');
    }
    if (params.mistakes === 0) unlock('perfect_sudoku');
    if (params.hintsUsed === 0) unlock('no_hint');
    if (params.isDaily && (!params.dailyDateKey || params.dailyDateKey <= getSudokuDailyDateKey())) {
      unlock('daily_champion');
    }
  }

  const nextStats: SudokuStats = {
    totalPlayed: cur.totalPlayed + 1,
    totalCompleted: cur.totalCompleted + (params.completed ? 1 : 0),
    totalTimeSec: cur.totalTimeSec + (params.completed ? params.timeSec : 0),
    bestTimeSec: params.completed
      ? cur.bestTimeSec === null
        ? params.timeSec
        : Math.min(cur.bestTimeSec, params.timeSec)
      : cur.bestTimeSec,
    totalMistakes: cur.totalMistakes + params.mistakes,
    totalHintsUsed: cur.totalHintsUsed + params.hintsUsed,
    bestScore: params.completed ? Math.max(cur.bestScore, params.score) : cur.bestScore,
    byDifficulty: {
      ...cur.byDifficulty,
      [params.difficulty]: nextDiff,
    },
    leaderboard: nextLeaderboard,
    dailyHistory: nextDailyHistory,
    achievements: nextAchievements,
  };

  saveSudokuStats(nextStats);
  return {
    stats: nextStats,
    newlyUnlocked,
    isNewBestTime,
    isNewBestScore,
  };
}

function isValid9x9Numbers(grid: unknown): grid is number[][] {
  return (
    Array.isArray(grid) &&
    grid.length === 9 &&
    grid.every(
      (r) =>
        Array.isArray(r) &&
        r.length === 9 &&
        r.every((v) => typeof v === 'number' && v >= 0 && v <= 9)
    )
  );
}

export function loadSudokuProgress(): SudokuSavedGame | null {
  const parsed = safeReadJson<Partial<SudokuSavedGame>>(PROGRESS_KEY);
  if (!parsed || typeof parsed !== 'object') return null;
  if (
    !isValid9x9Numbers(parsed.puzzle) ||
    !isValid9x9Numbers(parsed.solution) ||
    !isValid9x9Numbers(parsed.values) ||
    !Array.isArray(parsed.notes) ||
    parsed.notes.length !== 9
  ) {
    return null;
  }

  const status =
    parsed.status === 'READY' || parsed.status === 'PLAYING' || parsed.status === 'PAUSED'
      ? parsed.status
      : 'PAUSED';

  return {
    puzzle: parsed.puzzle,
    solution: parsed.solution,
    values: parsed.values,
    notes: parsed.notes as number[][][],
    difficulty: sanitizeDifficulty(parsed.difficulty),
    timeMode: sanitizeTimeMode(parsed.timeMode),
    timeLimitSec:
      typeof parsed.timeLimitSec === 'number' && parsed.timeLimitSec > 0
        ? parsed.timeLimitSec
        : null,
    elapsedSec: Math.max(0, Math.floor(Number(parsed.elapsedSec) || 0)),
    mistakes: Math.max(0, Math.floor(Number(parsed.mistakes) || 0)),
    hintsUsed: Math.max(0, Math.floor(Number(parsed.hintsUsed) || 0)),
    maxHints:
      typeof parsed.maxHints === 'number' || parsed.maxHints === null
        ? parsed.maxHints
        : 5,
    undoCount: Math.max(0, Math.floor(Number(parsed.undoCount) || 0)),
    undoStack: Array.isArray(parsed.undoStack) ? parsed.undoStack.slice(-60) : [],
    redoStack: Array.isArray(parsed.redoStack) ? parsed.redoStack.slice(-60) : [],
    firstMoveDone: Boolean(parsed.firstMoveDone),
    isDaily: Boolean(parsed.isDaily),
    dailyDateKey: typeof parsed.dailyDateKey === 'string' ? parsed.dailyDateKey : undefined,
    status,
    paused: Boolean(parsed.paused),
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
  };
}

export function saveSudokuProgress(progress: SudokuSavedGame): void {
  safeWriteJson(PROGRESS_KEY, progress);
}

export function clearSudokuProgress(): void {
  try {
    localStorage.removeItem(PROGRESS_KEY);
  } catch {
    // Ignore storage errors
  }
}
