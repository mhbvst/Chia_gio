import { loadGlobalRelaxSettings } from '../GameStorage';
import {
  clampMasterConfig,
  DEFAULT_MASTER_CONFIG,
  getDailyChallengeDateKey,
} from './MineEngine';
import {
  DEFAULT_MINESWEEPER_THEME,
  sanitizeMinesweeperTheme,
} from './MinesweeperThemes';
import type {
  AchievementDefinition,
  DailyChallengeRecord,
  MinesweeperAchievementId,
  MinesweeperDifficulty,
  MinesweeperDifficultyStats,
  MinesweeperLeaderboardEntry,
  MinesweeperSavedGame,
  MinesweeperSettings,
  MinesweeperStats,
} from './MinesweeperTypes';

const SETTINGS_KEY = 'relax_games_minesweeper_settings_v1';
const STATS_KEY = 'relax_games_minesweeper_stats_v1';
const PROGRESS_KEY = 'relax_games_minesweeper_progress_v1';

export const ACHIEVEMENT_CATALOG: AchievementDefinition[] = [
  {
    id: 'first_victory',
    title: 'Chiến thắng đầu tiên',
    description: 'Hoàn thành thành công một bàn Dò Mìn bất kỳ.',
  },
  {
    id: 'speed_solver',
    title: 'Tia chớp giải mìn',
    description: 'Thắng Dễ ≤ 45 giây, Trung bình ≤ 180 giây hoặc Khó ≤ 420 giây.',
  },
  {
    id: 'expert_player',
    title: 'Bậc thầy Expert',
    description: 'Chinh phục thành công bản đồ Expert 30×16 (99 mìn).',
  },
  {
    id: 'perfect_game',
    title: 'Trí tuệ thuần khiết',
    description: 'Chiến thắng một ván (từ Trung bình trở lên) mà không dùng gợi ý.',
  },
  {
    id: 'flag_master',
    title: 'Xạ thủ cắm cờ',
    description: 'Cắm cờ chính xác 100% toàn bộ số mìn trước khi kết thúc ván thắng.',
  },
  {
    id: 'daily_champion',
    title: 'Nhà vô địch mỗi ngày',
    description: 'Hoàn thành thành công Thử thách hằng ngày (Daily Challenge).',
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
    // Ignore storage quota or private browsing errors
  }
}

function sanitizeDifficulty(val: unknown): MinesweeperDifficulty {
  if (
    val === 'beginner' ||
    val === 'intermediate' ||
    val === 'expert' ||
    val === 'master' ||
    val === 'daily'
  ) {
    return val;
  }
  return 'beginner';
}

export function getDefaultMinesweeperSettings(): MinesweeperSettings {
  const global = loadGlobalRelaxSettings();
  return {
    theme: DEFAULT_MINESWEEPER_THEME,
    soundEnabled: global.soundEnabled,
    animationsEnabled: true,
    firstClickPolicy: 'zero',
    enableQuestionMark: true,
    playerName: global.playerName || 'Kỹ thuật viên',
    lastDifficulty: 'beginner',
    masterConfig: { ...DEFAULT_MASTER_CONFIG },
  };
}

export function loadMinesweeperSettings(): MinesweeperSettings {
  const defaults = getDefaultMinesweeperSettings();
  const parsed = safeReadJson<Partial<MinesweeperSettings>>(SETTINGS_KEY);
  if (!parsed || typeof parsed !== 'object') return defaults;

  const firstClickPolicy = parsed.firstClickPolicy === 'safe' ? 'safe' : 'zero';
  return {
    theme: sanitizeMinesweeperTheme(parsed.theme),
    soundEnabled:
      typeof parsed.soundEnabled === 'boolean'
        ? parsed.soundEnabled
        : defaults.soundEnabled,
    animationsEnabled:
      typeof parsed.animationsEnabled === 'boolean'
        ? parsed.animationsEnabled
        : true,
    firstClickPolicy,
    enableQuestionMark:
      typeof parsed.enableQuestionMark === 'boolean'
        ? parsed.enableQuestionMark
        : true,
    playerName:
      typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.trim().slice(0, 32)
        : defaults.playerName,
    lastDifficulty: sanitizeDifficulty(parsed.lastDifficulty),
    masterConfig: clampMasterConfig(
      parsed.masterConfig ?? DEFAULT_MASTER_CONFIG,
      firstClickPolicy
    ),
  };
}

export function saveMinesweeperSettings(settings: MinesweeperSettings): void {
  safeWriteJson(SETTINGS_KEY, settings);
}

function createEmptyDiffStats(): MinesweeperDifficultyStats {
  return { played: 0, wins: 0, bestTimeSec: null, bestScore: 0 };
}

export function getEmptyMinesweeperStats(): MinesweeperStats {
  return {
    totalPlayed: 0,
    totalWins: 0,
    totalLosses: 0,
    bestScore: 0,
    totalHintsUsed: 0,
    byDifficulty: {
      beginner: createEmptyDiffStats(),
      intermediate: createEmptyDiffStats(),
      expert: createEmptyDiffStats(),
      master: createEmptyDiffStats(),
      daily: createEmptyDiffStats(),
    },
    leaderboard: [],
    dailyHistory: {},
    achievements: {},
  };
}

export function loadMinesweeperStats(): MinesweeperStats {
  const empty = getEmptyMinesweeperStats();
  const parsed = safeReadJson<Partial<MinesweeperStats>>(STATS_KEY);
  if (!parsed || typeof parsed !== 'object') return empty;

  const cleanDiff = (d: MinesweeperDifficulty): MinesweeperDifficultyStats => {
    const raw = parsed.byDifficulty?.[d];
    return {
      played: Math.max(0, Number(raw?.played) || 0),
      wins: Math.max(0, Number(raw?.wins) || 0),
      bestTimeSec:
        typeof raw?.bestTimeSec === 'number' && raw.bestTimeSec >= 0
          ? raw.bestTimeSec
          : null,
      bestScore: Math.max(0, Number(raw?.bestScore) || 0),
    };
  };

  const leaderboard = Array.isArray(parsed.leaderboard)
    ? parsed.leaderboard
        .filter(
          (e): e is MinesweeperLeaderboardEntry =>
            Boolean(e) &&
            typeof e.id === 'string' &&
            typeof e.timeSec === 'number' &&
            typeof e.score === 'number'
        )
        .slice(0, 100)
    : [];

  const dailyHistory: Record<string, DailyChallengeRecord> = {};
  if (parsed.dailyHistory && typeof parsed.dailyHistory === 'object') {
    for (const [k, rec] of Object.entries(parsed.dailyHistory)) {
      if (!rec || typeof rec !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
      dailyHistory[k] = {
        dateKey: k,
        attempts: Math.max(0, Number(rec.attempts) || 0),
        won: Boolean(rec.won),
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
    totalWins: Math.max(0, Number(parsed.totalWins) || 0),
    totalLosses: Math.max(0, Number(parsed.totalLosses) || 0),
    bestScore: Math.max(0, Number(parsed.bestScore) || 0),
    totalHintsUsed: Math.max(0, Number(parsed.totalHintsUsed) || 0),
    byDifficulty: {
      beginner: cleanDiff('beginner'),
      intermediate: cleanDiff('intermediate'),
      expert: cleanDiff('expert'),
      master: cleanDiff('master'),
      daily: cleanDiff('daily'),
    },
    leaderboard,
    dailyHistory,
    achievements:
      parsed.achievements && typeof parsed.achievements === 'object'
        ? parsed.achievements
        : {},
  };
}

export function saveMinesweeperStats(stats: MinesweeperStats): void {
  safeWriteJson(STATS_KEY, stats);
}

export function recordMinesweeperResult(params: {
  difficulty: MinesweeperDifficulty;
  won: boolean;
  rows: number;
  cols: number;
  mines: number;
  timeSec: number;
  score: number;
  hintsUsed: number;
  allMinesCorrectlyFlaggedBeforeWin: boolean;
  playerName: string;
  dailyDateKey?: string;
}): {
  stats: MinesweeperStats;
  newlyUnlockedAchievements: MinesweeperAchievementId[];
  isNewBestTime: boolean;
  isNewBestScore: boolean;
} {
  const cur = loadMinesweeperStats();
  const prevDiff = cur.byDifficulty[params.difficulty];
  const isNewBestTime =
    params.won &&
    (prevDiff.bestTimeSec === null || params.timeSec < prevDiff.bestTimeSec);
  const isNewBestScore = params.won && params.score > cur.bestScore;

  const nextDiff: MinesweeperDifficultyStats = {
    played: prevDiff.played + 1,
    wins: prevDiff.wins + (params.won ? 1 : 0),
    bestTimeSec: params.won
      ? prevDiff.bestTimeSec === null
        ? params.timeSec
        : Math.min(prevDiff.bestTimeSec, params.timeSec)
      : prevDiff.bestTimeSec,
    bestScore: params.won ? Math.max(prevDiff.bestScore, params.score) : prevDiff.bestScore,
  };

  let nextLeaderboard = cur.leaderboard;
  if (params.won) {
    const entry: MinesweeperLeaderboardEntry = {
      id: `ms_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      playerName: (params.playerName || '').trim() || 'Kỹ thuật viên',
      difficulty: params.difficulty,
      rows: params.rows,
      cols: params.cols,
      mines: params.mines,
      timeSec: params.timeSec,
      score: params.score,
      hintsUsed: params.hintsUsed,
      dateKey: params.dailyDateKey,
      achievedAt: new Date().toISOString(),
    };
    const sameDiff = [
      entry,
      ...cur.leaderboard.filter((e) => e.difficulty === params.difficulty),
    ]
      .sort((a, b) => (a.timeSec !== b.timeSec ? a.timeSec - b.timeSec : b.score - a.score))
      .slice(0, 15);
    const otherDiff = cur.leaderboard.filter((e) => e.difficulty !== params.difficulty);
    nextLeaderboard = [...sameDiff, ...otherDiff];
  }

  const nextDailyHistory = { ...cur.dailyHistory };
  if (params.difficulty === 'daily') {
    const dk = params.dailyDateKey || getDailyChallengeDateKey();
    const prevDaily = nextDailyHistory[dk];
    nextDailyHistory[dk] = {
      dateKey: dk,
      attempts: (prevDaily?.attempts ?? 0) + 1,
      won: Boolean(prevDaily?.won || params.won),
      bestTimeSec: params.won
        ? prevDaily?.bestTimeSec !== null && prevDaily?.bestTimeSec !== undefined
          ? Math.min(prevDaily.bestTimeSec, params.timeSec)
          : params.timeSec
        : prevDaily?.bestTimeSec ?? null,
      bestScore: params.won
        ? Math.max(prevDaily?.bestScore ?? 0, params.score)
        : prevDaily?.bestScore ?? 0,
      lastPlayedAt: new Date().toISOString(),
    };
  }

  // Evaluate achievements ONLY on verified real wins
  const nextAchievements = { ...cur.achievements };
  const newlyUnlocked: MinesweeperAchievementId[] = [];
  const unlock = (id: MinesweeperAchievementId) => {
    if (!nextAchievements[id]) {
      nextAchievements[id] = { id, unlockedAt: new Date().toISOString() };
      newlyUnlocked.push(id);
    }
  };

  if (params.won) {
    unlock('first_victory');

    if (
      (params.difficulty === 'beginner' && params.timeSec <= 45) ||
      (params.difficulty === 'intermediate' && params.timeSec <= 180) ||
      (params.difficulty === 'expert' && params.timeSec <= 420) ||
      (params.difficulty === 'daily' && params.timeSec <= 150)
    ) {
      unlock('speed_solver');
    }

    if (params.difficulty === 'expert') {
      unlock('expert_player');
    }

    if (
      params.hintsUsed === 0 &&
      params.difficulty !== 'beginner'
    ) {
      unlock('perfect_game');
    }

    if (params.allMinesCorrectlyFlaggedBeforeWin) {
      unlock('flag_master');
    }

    if (params.difficulty === 'daily') {
      unlock('daily_champion');
    }
  }

  const nextStats: MinesweeperStats = {
    totalPlayed: cur.totalPlayed + 1,
    totalWins: cur.totalWins + (params.won ? 1 : 0),
    totalLosses: cur.totalLosses + (params.won ? 0 : 1),
    bestScore: params.won ? Math.max(cur.bestScore, params.score) : cur.bestScore,
    totalHintsUsed: cur.totalHintsUsed + params.hintsUsed,
    byDifficulty: {
      ...cur.byDifficulty,
      [params.difficulty]: nextDiff,
    },
    leaderboard: nextLeaderboard,
    dailyHistory: nextDailyHistory,
    achievements: nextAchievements,
  };

  saveMinesweeperStats(nextStats);
  return {
    stats: nextStats,
    newlyUnlockedAchievements: newlyUnlocked,
    isNewBestTime,
    isNewBestScore,
  };
}

export function loadMinesweeperProgress(): MinesweeperSavedGame | null {
  const parsed = safeReadJson<Partial<MinesweeperSavedGame>>(PROGRESS_KEY);
  if (!parsed || typeof parsed !== 'object') return null;
  if (!Array.isArray(parsed.board) || parsed.board.length === 0) return null;
  const rows = Number(parsed.rows);
  const cols = Number(parsed.cols);
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || parsed.board.length !== rows) {
    return null;
  }
  if (parsed.board.some((r) => !Array.isArray(r) || r.length !== cols)) {
    return null;
  }
  const status =
    parsed.status === 'READY' || parsed.status === 'PLAYING' || parsed.status === 'PAUSED'
      ? parsed.status
      : 'PAUSED';

  return {
    difficulty: sanitizeDifficulty(parsed.difficulty),
    rows,
    cols,
    mines: Math.max(1, Number(parsed.mines) || 10),
    timeLimitSec:
      typeof parsed.timeLimitSec === 'number' && parsed.timeLimitSec > 0
        ? parsed.timeLimitSec
        : null,
    allowHints: typeof parsed.allowHints === 'boolean' ? parsed.allowHints : true,
    maxHints:
      typeof parsed.maxHints === 'number' || parsed.maxHints === null
        ? parsed.maxHints
        : 3,
    firstClickPolicy: parsed.firstClickPolicy === 'safe' ? 'safe' : 'zero',
    firstClickDone: Boolean(parsed.firstClickDone),
    dailyDateKey: typeof parsed.dailyDateKey === 'string' ? parsed.dailyDateKey : undefined,
    board: parsed.board,
    elapsedSec: Math.max(0, Math.floor(Number(parsed.elapsedSec) || 0)),
    hintsUsed: Math.max(0, Math.floor(Number(parsed.hintsUsed) || 0)),
    status,
    paused: Boolean(parsed.paused),
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
  };
}

export function saveMinesweeperProgress(progress: MinesweeperSavedGame): void {
  safeWriteJson(PROGRESS_KEY, progress);
}

export function clearMinesweeperProgress(): void {
  try {
    localStorage.removeItem(PROGRESS_KEY);
  } catch {
    // Ignore storage errors
  }
}
