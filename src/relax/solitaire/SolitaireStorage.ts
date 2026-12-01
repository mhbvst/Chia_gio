import { loadGlobalRelaxSettings } from '../GameStorage';
import type {
  SolitaireAchievement,
  SolitaireAchievementId,
  SolitaireCardBack,
  SolitaireCardFaceStyle,
  SolitaireDrawMode,
  SolitaireGameMode,
  SolitaireLeaderboardEntry,
  SolitaireRecycleLimit,
  SolitaireSavedGame,
  SolitaireSettings,
  SolitaireShadowIntensity,
  SolitaireStats,
  SolitaireTableTheme,
} from './SolitaireTypes';

const SETTINGS_KEY = 'relax_games_solitaire_settings_v1';
const STATS_KEY = 'relax_games_solitaire_stats_v1';
const PROGRESS_KEY = 'relax_games_solitaire_progress_v1';

export const SOLITAIRE_ACHIEVEMENTS: SolitaireAchievement[] = [
  {
    id: 'first_win',
    title: 'Ván bài đầu tiên',
    description: 'Hoàn thành trọn vẹn 52 lá bài vào 4 cột Foundation.',
  },
  {
    id: 'draw3_master',
    title: 'Cao thủ Rút 3 lá',
    description: 'Chiến thắng một ván Klondike ở chế độ Rút 3 lá (Draw 3).',
  },
  {
    id: 'speed_runner',
    title: 'Tốc độ ánh sáng',
    description: 'Chiến thắng một ván Solitaire trong dưới 3 phút (180 giây).',
  },
  {
    id: 'no_hint_win',
    title: 'Độc lập tác chiến',
    description: 'Hoàn thành ván thắng mà không sử dụng Gợi ý (Hint).',
  },
  {
    id: 'no_undo_win',
    title: 'Chuẩn xác tuyệt đối',
    description: 'Hoàn thành ván thắng mà không cần Hoàn tác (Undo).',
  },
  {
    id: 'daily_hero',
    title: 'Thử thách mỗi ngày',
    description: 'Hoàn thành ít nhất 1 ván Daily Challenge.',
  },
  {
    id: 'streak_3',
    title: 'Chuỗi thắng 3 trận',
    description: 'Đạt chuỗi 3 ván thắng liên tiếp.',
  },
  {
    id: 'high_scorer',
    title: 'Điểm số xuất sắc',
    description: 'Đạt từ 1.200 điểm trở lên trong một ván thắng.',
  },
  {
    id: 'vegas_winner',
    title: 'Chiến thắng Vegas',
    description: 'Hoàn thành ván chế độ Vegas với số điểm dương (+$).',
  },
  {
    id: 'collector_10',
    title: 'Bậc thầy xếp bài',
    description: 'Đạt tổng cộng 10 ván thắng Solitaire.',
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
    // Ignore quota / private browsing errors
  }
}

export function getDefaultSolitaireSettings(): SolitaireSettings {
  const global = loadGlobalRelaxSettings();
  return {
    drawMode: 1,
    recycleLimit: 'unlimited',
    lastGameMode: 'classic',
    tableTheme: 'emerald-felt',
    cardBack: 'classic-blue',
    cardFaceStyle: 'royal-ivory',
    cardShadowIntensity: 'medium',
    cardEffectsEnabled: true,
    soundEnabled: global.soundEnabled,
    animationsEnabled: true,
    doubleClickAutoMove: true,
    highlightValidTargets: true,
    showTimerAndScore: true,
    playerName: global.playerName || 'Kỹ thuật viên',
  };
}

function sanitizeTableTheme(val: unknown): SolitaireTableTheme {
  const valid: SolitaireTableTheme[] = [
    'emerald-felt',
    'royal-navy',
    'mahogany-parlor',
    'crimson-velvet',
    'minimal-slate',
  ];
  return valid.includes(val as SolitaireTableTheme)
    ? (val as SolitaireTableTheme)
    : 'emerald-felt';
}

function sanitizeCardBack(val: unknown): SolitaireCardBack {
  const valid: SolitaireCardBack[] = [
    'classic-blue',
    'royal-red',
    'diamond-pattern',
    'vintage-gold',
    'emerald',
    'midnight',
    'minimal',
    'premium-ornament',
  ];
  return valid.includes(val as SolitaireCardBack)
    ? (val as SolitaireCardBack)
    : 'classic-blue';
}

function sanitizeCardFaceStyle(val: unknown): SolitaireCardFaceStyle {
  const valid: SolitaireCardFaceStyle[] = [
    'royal-ivory',
    'modern-clean',
    'classic-parchment',
    'high-contrast',
  ];
  return valid.includes(val as SolitaireCardFaceStyle)
    ? (val as SolitaireCardFaceStyle)
    : 'royal-ivory';
}

function sanitizeShadowIntensity(val: unknown): SolitaireShadowIntensity {
  const valid: SolitaireShadowIntensity[] = ['subtle', 'medium', 'deep'];
  return valid.includes(val as SolitaireShadowIntensity)
    ? (val as SolitaireShadowIntensity)
    : 'medium';
}

export function loadSolitaireSettings(): SolitaireSettings {
  const def = getDefaultSolitaireSettings();
  const parsed = safeReadJson<Partial<SolitaireSettings>>(SETTINGS_KEY);
  if (!parsed || typeof parsed !== 'object') return def;

  const drawMode: SolitaireDrawMode = parsed.drawMode === 3 ? 3 : 1;
  const recycleLimit: SolitaireRecycleLimit =
    parsed.recycleLimit === 'three_passes' || parsed.recycleLimit === 'single_pass'
      ? parsed.recycleLimit
      : 'unlimited';
  const lastGameMode: Exclude<SolitaireGameMode, 'daily'> =
    parsed.lastGameMode === 'timed' ||
    parsed.lastGameMode === 'speed' ||
    parsed.lastGameMode === 'vegas'
      ? parsed.lastGameMode
      : 'classic';

  return {
    drawMode,
    recycleLimit,
    lastGameMode,
    tableTheme: sanitizeTableTheme(parsed.tableTheme),
    cardBack: sanitizeCardBack(parsed.cardBack),
    cardFaceStyle: sanitizeCardFaceStyle(parsed.cardFaceStyle),
    cardShadowIntensity: sanitizeShadowIntensity(parsed.cardShadowIntensity),
    cardEffectsEnabled:
      typeof parsed.cardEffectsEnabled === 'boolean'
        ? parsed.cardEffectsEnabled
        : true,
    soundEnabled:
      typeof parsed.soundEnabled === 'boolean'
        ? parsed.soundEnabled
        : def.soundEnabled,
    animationsEnabled:
      typeof parsed.animationsEnabled === 'boolean'
        ? parsed.animationsEnabled
        : true,
    doubleClickAutoMove:
      typeof parsed.doubleClickAutoMove === 'boolean'
        ? parsed.doubleClickAutoMove
        : true,
    highlightValidTargets:
      typeof parsed.highlightValidTargets === 'boolean'
        ? parsed.highlightValidTargets
        : true,
    showTimerAndScore:
      typeof parsed.showTimerAndScore === 'boolean'
        ? parsed.showTimerAndScore
        : true,
    playerName:
      typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.trim().slice(0, 32)
        : def.playerName,
  };
}

export function saveSolitaireSettings(settings: SolitaireSettings): void {
  safeWriteJson(SETTINGS_KEY, settings);
}

export function getEmptySolitaireStats(): SolitaireStats {
  return {
    totalPlayed: 0,
    totalWins: 0,
    draw1Played: 0,
    draw1Wins: 0,
    draw3Played: 0,
    draw3Wins: 0,
    bestScore: 0,
    bestTimeSec: null,
    bestMoves: null,
    currentStreak: 0,
    bestStreak: 0,
    vegasNetBalance: 0,
    dailyCompletedDates: [],
    unlockedAchievements: [],
    leaderboard: [],
  };
}

export function loadSolitaireStats(): SolitaireStats {
  const empty = getEmptySolitaireStats();
  const parsed = safeReadJson<Partial<SolitaireStats>>(STATS_KEY);
  if (!parsed || typeof parsed !== 'object') return empty;

  return {
    totalPlayed: Math.max(0, Number(parsed.totalPlayed) || 0),
    totalWins: Math.max(0, Number(parsed.totalWins) || 0),
    draw1Played: Math.max(0, Number(parsed.draw1Played) || 0),
    draw1Wins: Math.max(0, Number(parsed.draw1Wins) || 0),
    draw3Played: Math.max(0, Number(parsed.draw3Played) || 0),
    draw3Wins: Math.max(0, Number(parsed.draw3Wins) || 0),
    bestScore: Math.max(0, Number(parsed.bestScore) || 0),
    bestTimeSec:
      typeof parsed.bestTimeSec === 'number' && parsed.bestTimeSec >= 0
        ? parsed.bestTimeSec
        : null,
    bestMoves:
      typeof parsed.bestMoves === 'number' && parsed.bestMoves >= 0
        ? parsed.bestMoves
        : null,
    currentStreak: Math.max(0, Number(parsed.currentStreak) || 0),
    bestStreak: Math.max(0, Number(parsed.bestStreak) || 0),
    vegasNetBalance:
      typeof parsed.vegasNetBalance === 'number' &&
      Number.isFinite(parsed.vegasNetBalance)
        ? parsed.vegasNetBalance
        : 0,
    dailyCompletedDates: Array.isArray(parsed.dailyCompletedDates)
      ? parsed.dailyCompletedDates.filter((d) => typeof d === 'string').slice(0, 120)
      : [],
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
      ? (parsed.unlockedAchievements.filter((id) =>
          SOLITAIRE_ACHIEVEMENTS.some((a) => a.id === id)
        ) as SolitaireAchievementId[])
      : [],
    leaderboard: Array.isArray(parsed.leaderboard)
      ? parsed.leaderboard.slice(0, 40)
      : [],
  };
}

export function saveSolitaireStats(stats: SolitaireStats): void {
  safeWriteJson(STATS_KEY, stats);
}

export function recordSolitaireGameStart(drawMode: SolitaireDrawMode): SolitaireStats {
  const cur = loadSolitaireStats();
  const next: SolitaireStats = {
    ...cur,
    totalPlayed: cur.totalPlayed + 1,
    draw1Played: cur.draw1Played + (drawMode === 1 ? 1 : 0),
    draw3Played: cur.draw3Played + (drawMode === 3 ? 1 : 0),
  };
  saveSolitaireStats(next);
  return next;
}

export function recordSolitaireLossOrAbandon(params: {
  gameMode: SolitaireGameMode;
  vegasBalance: number;
}): SolitaireStats {
  const cur = loadSolitaireStats();
  const next: SolitaireStats = {
    ...cur,
    currentStreak: 0,
    vegasNetBalance:
      params.gameMode === 'vegas'
        ? cur.vegasNetBalance + params.vegasBalance
        : cur.vegasNetBalance,
  };
  saveSolitaireStats(next);
  return next;
}

export function recordSolitaireWin(params: {
  playerName: string;
  gameMode: SolitaireGameMode;
  drawMode: SolitaireDrawMode;
  finalScore: number;
  vegasBalance: number;
  elapsedSec: number;
  moves: number;
  hintsUsed: number;
  undosUsed: number;
  dailyDateKey: string | null;
}): { stats: SolitaireStats; newlyUnlocked: SolitaireAchievementId[] } {
  const cur = loadSolitaireStats();
  const nextWins = cur.totalWins + 1;
  const nextStreak = cur.currentStreak + 1;
  const nextBestStreak = Math.max(cur.bestStreak, nextStreak);
  const nextDailyDates =
    params.dailyDateKey && !cur.dailyCompletedDates.includes(params.dailyDateKey)
      ? [params.dailyDateKey, ...cur.dailyCompletedDates].slice(0, 120)
      : cur.dailyCompletedDates;

  const unlockSet = new Set<SolitaireAchievementId>(cur.unlockedAchievements);
  const candidates: SolitaireAchievementId[] = [];
  const check = (id: SolitaireAchievementId, cond: boolean) => {
    if (cond && !unlockSet.has(id)) {
      unlockSet.add(id);
      candidates.push(id);
    }
  };

  check('first_win', true);
  check('draw3_master', params.drawMode === 3);
  check('speed_runner', params.elapsedSec <= 180);
  check('no_hint_win', params.hintsUsed === 0);
  check('no_undo_win', params.undosUsed === 0);
  check('daily_hero', params.gameMode === 'daily' || nextDailyDates.length > 0);
  check('streak_3', nextStreak >= 3);
  check('high_scorer', params.finalScore >= 1200);
  check('vegas_winner', params.gameMode === 'vegas' && params.vegasBalance > 0);
  check('collector_10', nextWins >= 10);

  const entry: SolitaireLeaderboardEntry = {
    id: `sol_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    playerName: params.playerName.trim() || 'Kỹ thuật viên',
    gameMode: params.gameMode,
    drawMode: params.drawMode,
    score: params.finalScore,
    vegasBalance: params.vegasBalance,
    timeSec: params.elapsedSec,
    moves: params.moves,
    achievedAt: new Date().toISOString(),
  };

  const leaderboard = [entry, ...cur.leaderboard]
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.timeSec - b.timeSec))
    .slice(0, 40);

  const next: SolitaireStats = {
    ...cur,
    totalWins: nextWins,
    draw1Wins: cur.draw1Wins + (params.drawMode === 1 ? 1 : 0),
    draw3Wins: cur.draw3Wins + (params.drawMode === 3 ? 1 : 0),
    bestScore: Math.max(cur.bestScore, params.finalScore),
    bestTimeSec:
      cur.bestTimeSec === null
        ? params.elapsedSec
        : Math.min(cur.bestTimeSec, params.elapsedSec),
    bestMoves:
      cur.bestMoves === null
        ? params.moves
        : Math.min(cur.bestMoves, params.moves),
    currentStreak: nextStreak,
    bestStreak: nextBestStreak,
    vegasNetBalance:
      params.gameMode === 'vegas'
        ? cur.vegasNetBalance + params.vegasBalance
        : cur.vegasNetBalance,
    dailyCompletedDates: nextDailyDates,
    unlockedAchievements: Array.from(unlockSet),
    leaderboard,
  };

  saveSolitaireStats(next);
  return { stats: next, newlyUnlocked: candidates };
}

export function loadSolitaireProgress(): SolitaireSavedGame | null {
  const parsed = safeReadJson<SolitaireSavedGame>(PROGRESS_KEY);
  if (!parsed || typeof parsed !== 'object') return null;
  if (!parsed.state || !Array.isArray(parsed.state.tableau) || parsed.state.tableau.length !== 7) {
    return null;
  }
  return parsed;
}

export function saveSolitaireProgress(progress: SolitaireSavedGame): void {
  safeWriteJson(PROGRESS_KEY, progress);
}

export function clearSolitaireProgress(): void {
  try {
    localStorage.removeItem(PROGRESS_KEY);
  } catch {
    // Ignore errors
  }
}
