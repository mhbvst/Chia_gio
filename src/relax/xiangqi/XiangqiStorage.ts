import { loadGlobalRelaxSettings } from '../GameStorage';
import type {
  XiangqiAIDifficulty,
  XiangqiBoardTheme,
  XiangqiColor,
  XiangqiLeaderboardEntry,
  XiangqiMatchRecord,
  XiangqiPieceStyle,
  XiangqiRankTier,
  XiangqiRiverLabelStyle,
  XiangqiRulePreset,
  XiangqiSavedOfflineGame,
  XiangqiSettings,
  XiangqiStats,
  XiangqiTimeConfig,
  XiangqiTournament,
  XiangqiWinner,
} from './XiangqiTypes';

const SETTINGS_KEY = 'relax_games_xiangqi_settings_v1';
const STATS_KEY = 'relax_games_xiangqi_stats_v1';
const HISTORY_KEY = 'relax_games_xiangqi_history_v1';
const OFFLINE_PROGRESS_KEY = 'relax_games_xiangqi_offline_progress_v1';
const ONLINE_SESSION_KEY = 'relax_games_xiangqi_online_session_v1';
const PLAYER_ID_KEY = 'relax_games_xiangqi_player_id_v1';
const LOCAL_TOURNAMENTS_KEY = 'relax_games_xiangqi_local_tournaments_v1';

export interface XiangqiOnlineSession {
  roomId: string;
  playerId: string;
  seatToken: string;
  playerName: string;
  color: XiangqiColor;
  savedAt: number;
}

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
    // Ignore quota/private mode errors
  }
}

export function getOrCreateXiangqiPlayerId(): string {
  try {
    const existing = localStorage.getItem(PLAYER_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,64}$/.test(existing)) {
      return existing;
    }
    const next = `xq_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    localStorage.setItem(PLAYER_ID_KEY, next);
    return next;
  } catch {
    return `xq_${Date.now().toString(36)}_anon`;
  }
}

export function getRankTierForElo(elo: number): XiangqiRankTier {
  if (elo >= 2200) return 'Đại Cao Thủ';
  if (elo >= 1950) return 'Cao Thủ';
  if (elo >= 1750) return 'Kim Cương';
  if (elo >= 1550) return 'Bạch Kim';
  if (elo >= 1380) return 'Vàng';
  if (elo >= 1240) return 'Bạc';
  return 'Đồng';
}

export function getDefaultTimeConfig(): XiangqiTimeConfig {
  return {
    preset: '10m',
    baseTimeSec: 600,
    incrementMode: 'fischer',
    incrementSec: 5,
    reconnectGraceSec: 120,
  };
}

export function getDefaultXiangqiSettings(): XiangqiSettings {
  const global = loadGlobalRelaxSettings();
  return {
    boardTheme: 'traditional-wood',
    pieceStyle: 'traditional',
    riverLabelStyle: 'so-ha-han-gioi',
    rulePreset: 'international',
    soundEnabled: global.soundEnabled,
    animationsEnabled: true,
    showValidMoves: true,
    showCoordinates: true,
    allowLocalUndo: true,
    playerName: global.playerName || 'Kỹ thuật viên',
    aiDifficulty: 'medium',
    aiPlayerColorChoice: 'red',
    timeConfig: getDefaultTimeConfig(),
  };
}

function sanitizeBoardTheme(val: unknown): XiangqiBoardTheme {
  const valid: XiangqiBoardTheme[] = [
    'traditional-wood',
    'premium-chinese',
    'modern-dark',
    'minimal',
    'imperial-gold',
    'classic-green',
  ];
  return valid.includes(val as XiangqiBoardTheme)
    ? (val as XiangqiBoardTheme)
    : 'traditional-wood';
}

function sanitizePieceStyle(val: unknown): XiangqiPieceStyle {
  const valid: XiangqiPieceStyle[] = ['traditional', 'classic', 'premium', 'modern'];
  return valid.includes(val as XiangqiPieceStyle)
    ? (val as XiangqiPieceStyle)
    : 'traditional';
}

function sanitizeAIDifficulty(val: unknown): XiangqiAIDifficulty {
  const valid: XiangqiAIDifficulty[] = [
    'beginner',
    'easy',
    'medium',
    'hard',
    'expert',
  ];
  return valid.includes(val as XiangqiAIDifficulty)
    ? (val as XiangqiAIDifficulty)
    : 'medium';
}

export function sanitizeTimeConfig(raw: unknown): XiangqiTimeConfig {
  const def = getDefaultTimeConfig();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Partial<XiangqiTimeConfig>;
  const preset =
    r.preset === 'unlimited' ||
    r.preset === '5m' ||
    r.preset === '10m' ||
    r.preset === '15m' ||
    r.preset === '30m' ||
    r.preset === 'custom'
      ? r.preset
      : '10m';

  let baseTimeSec: number | null = def.baseTimeSec;
  if (preset === 'unlimited') baseTimeSec = null;
  else if (preset === '5m') baseTimeSec = 300;
  else if (preset === '10m') baseTimeSec = 600;
  else if (preset === '15m') baseTimeSec = 900;
  else if (preset === '30m') baseTimeSec = 1800;
  else {
    const n = Number(r.baseTimeSec);
    baseTimeSec =
      Number.isFinite(n) && n >= 60 && n <= 7200 ? Math.round(n) : 600;
  }

  const incrementMode =
    r.incrementMode === 'none' ||
    r.incrementMode === 'increment' ||
    r.incrementMode === 'fischer'
      ? r.incrementMode
      : 'none';
  const incNum = Number(r.incrementSec);
  const incrementSec =
    incrementMode === 'none'
      ? 0
      : Number.isFinite(incNum) && incNum >= 0 && incNum <= 60
      ? Math.round(incNum)
      : 5;
  const graceNum = Number(r.reconnectGraceSec);
  const reconnectGraceSec =
    Number.isFinite(graceNum) && graceNum >= 30 && graceNum <= 300
      ? Math.round(graceNum)
      : 120;

  return {
    preset,
    baseTimeSec,
    incrementMode,
    incrementSec,
    reconnectGraceSec,
  };
}

export function loadXiangqiSettings(): XiangqiSettings {
  const def = getDefaultXiangqiSettings();
  const parsed = safeReadJson<Partial<XiangqiSettings>>(SETTINGS_KEY);
  if (!parsed || typeof parsed !== 'object') return def;

  const riverLabelStyle: XiangqiRiverLabelStyle =
    parsed.riverLabelStyle === 'chu-han-gioi' ? 'chu-han-gioi' : 'so-ha-han-gioi';
  const rulePreset: XiangqiRulePreset =
    parsed.rulePreset === 'casual' ? 'casual' : 'international';
  const aiPlayerColorChoice: XiangqiColor | 'random' =
    parsed.aiPlayerColorChoice === 'red' ||
    parsed.aiPlayerColorChoice === 'black' ||
    parsed.aiPlayerColorChoice === 'random'
      ? parsed.aiPlayerColorChoice
      : 'red';

  return {
    boardTheme: sanitizeBoardTheme(parsed.boardTheme),
    pieceStyle: sanitizePieceStyle(parsed.pieceStyle),
    riverLabelStyle,
    rulePreset,
    soundEnabled:
      typeof parsed.soundEnabled === 'boolean'
        ? parsed.soundEnabled
        : def.soundEnabled,
    animationsEnabled:
      typeof parsed.animationsEnabled === 'boolean'
        ? parsed.animationsEnabled
        : true,
    showValidMoves:
      typeof parsed.showValidMoves === 'boolean' ? parsed.showValidMoves : true,
    showCoordinates:
      typeof parsed.showCoordinates === 'boolean' ? parsed.showCoordinates : true,
    allowLocalUndo:
      typeof parsed.allowLocalUndo === 'boolean' ? parsed.allowLocalUndo : true,
    playerName:
      typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.trim().slice(0, 32)
        : def.playerName,
    aiDifficulty: sanitizeAIDifficulty(parsed.aiDifficulty),
    aiPlayerColorChoice,
    timeConfig: sanitizeTimeConfig(parsed.timeConfig),
  };
}

export function saveXiangqiSettings(settings: XiangqiSettings): void {
  safeWriteJson(SETTINGS_KEY, settings);
}

export function getEmptyXiangqiStats(): XiangqiStats {
  return {
    totalPlayed: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    aiPlayed: 0,
    aiWins: 0,
    onlinePlayed: 0,
    onlineWins: 0,
    onlineLosses: 0,
    onlineDraws: 0,
    totalDurationSec: 0,
    currentStreak: 0,
    bestStreak: 0,
    elo: 1200,
    tier: 'Đồng',
    leaderboard: [],
  };
}

export function loadXiangqiStats(): XiangqiStats {
  const empty = getEmptyXiangqiStats();
  const parsed = safeReadJson<Partial<XiangqiStats>>(STATS_KEY);
  if (!parsed || typeof parsed !== 'object') return empty;

  const elo =
    typeof parsed.elo === 'number' && Number.isFinite(parsed.elo)
      ? Math.max(600, Math.min(3500, Math.round(parsed.elo)))
      : 1200;

  return {
    totalPlayed: Math.max(0, Number(parsed.totalPlayed) || 0),
    wins: Math.max(0, Number(parsed.wins) || 0),
    losses: Math.max(0, Number(parsed.losses) || 0),
    draws: Math.max(0, Number(parsed.draws) || 0),
    aiPlayed: Math.max(0, Number(parsed.aiPlayed) || 0),
    aiWins: Math.max(0, Number(parsed.aiWins) || 0),
    onlinePlayed: Math.max(0, Number(parsed.onlinePlayed) || 0),
    onlineWins: Math.max(0, Number(parsed.onlineWins) || 0),
    onlineLosses: Math.max(0, Number(parsed.onlineLosses) || 0),
    onlineDraws: Math.max(0, Number(parsed.onlineDraws) || 0),
    totalDurationSec: Math.max(0, Number(parsed.totalDurationSec) || 0),
    currentStreak: Math.max(0, Number(parsed.currentStreak) || 0),
    bestStreak: Math.max(0, Number(parsed.bestStreak) || 0),
    elo,
    tier: getRankTierForElo(elo),
    leaderboard: Array.isArray(parsed.leaderboard)
      ? parsed.leaderboard.slice(0, 50)
      : [],
  };
}

export function saveXiangqiStats(stats: XiangqiStats): void {
  safeWriteJson(STATS_KEY, stats);
}

function computeEloDelta(
  myElo: number,
  oppElo: number,
  outcomeScore: 1 | 0.5 | 0
): number {
  const expected = 1 / (1 + Math.pow(10, (oppElo - myElo) / 400));
  const kFactor = 28;
  return Math.round(kFactor * (outcomeScore - expected));
}

export function recordXiangqiMatchResult(params: {
  record: XiangqiMatchRecord;
  opponentElo?: number;
  playerName: string;
}): { stats: XiangqiStats; eloDelta: number } {
  const cur = loadXiangqiStats();
  const { record, opponentElo = 1200, playerName } = params;
  const isOnline = record.mode === 'online';
  const isAI = record.mode === 'ai';

  // Only completed matches with valid winner/draw count toward stats; AI never affects Online ELO
  const outcome: 'win' | 'loss' | 'draw' =
    record.winner === 'draw'
      ? 'draw'
      : record.winner === record.playerColor
      ? 'win'
      : 'loss';

  let eloDelta = 0;
  let nextElo = cur.elo;
  // Require at least 2 half-moves for ELO rating changes to deter instant abandon farming
  if (isOnline && record.movesCount >= 2) {
    const score = outcome === 'win' ? 1 : outcome === 'draw' ? 0.5 : 0;
    eloDelta = computeEloDelta(cur.elo, opponentElo, score);
    nextElo = Math.max(600, Math.min(3500, cur.elo + eloDelta));
  }

  const nextStreak =
    outcome === 'win'
      ? cur.currentStreak + 1
      : outcome === 'loss'
      ? 0
      : cur.currentStreak;
  const nextBestStreak = Math.max(cur.bestStreak, nextStreak);
  const nextOnlinePlayed = cur.onlinePlayed + (isOnline ? 1 : 0);
  const nextOnlineWins = cur.onlineWins + (isOnline && outcome === 'win' ? 1 : 0);
  const nextTier = getRankTierForElo(nextElo);
  const myId = getOrCreateXiangqiPlayerId();

  const updatedSelfEntry: XiangqiLeaderboardEntry = {
    playerId: myId,
    playerName: playerName.trim() || 'Kỹ thuật viên',
    elo: nextElo,
    tier: nextTier,
    onlineWins: nextOnlineWins,
    onlinePlayed: nextOnlinePlayed,
    winRate:
      nextOnlinePlayed > 0
        ? Math.round((nextOnlineWins / nextOnlinePlayed) * 100)
        : 0,
    bestStreak: nextBestStreak,
    updatedAt: new Date().toISOString(),
  };

  const otherEntries = cur.leaderboard.filter((e) => e.playerId !== myId);
  const nextLeaderboard =
    isOnline || cur.leaderboard.some((e) => e.playerId === myId)
      ? [updatedSelfEntry, ...otherEntries]
      : cur.leaderboard;

  const nextStats: XiangqiStats = {
    totalPlayed: cur.totalPlayed + 1,
    wins: cur.wins + (outcome === 'win' ? 1 : 0),
    losses: cur.losses + (outcome === 'loss' ? 1 : 0),
    draws: cur.draws + (outcome === 'draw' ? 1 : 0),
    aiPlayed: cur.aiPlayed + (isAI ? 1 : 0),
    aiWins: cur.aiWins + (isAI && outcome === 'win' ? 1 : 0),
    onlinePlayed: nextOnlinePlayed,
    onlineWins: nextOnlineWins,
    onlineLosses: cur.onlineLosses + (isOnline && outcome === 'loss' ? 1 : 0),
    onlineDraws: cur.onlineDraws + (isOnline && outcome === 'draw' ? 1 : 0),
    totalDurationSec: cur.totalDurationSec + Math.max(0, record.durationSec),
    currentStreak: nextStreak,
    bestStreak: nextBestStreak,
    elo: nextElo,
    tier: nextTier,
    leaderboard: nextLeaderboard,
  };

  saveXiangqiStats(nextStats);
  appendXiangqiMatchHistory({ ...record, eloDelta });
  return { stats: nextStats, eloDelta };
}

export function loadXiangqiMatchHistory(): XiangqiMatchRecord[] {
  const parsed = safeReadJson<XiangqiMatchRecord[]>(HISTORY_KEY);
  if (!Array.isArray(parsed)) return [];
  return parsed.slice(0, 60);
}

export function appendXiangqiMatchHistory(record: XiangqiMatchRecord): void {
  const existing = loadXiangqiMatchHistory();
  if (existing.some((r) => r.id === record.id)) return;
  const next = [record, ...existing].slice(0, 60);
  safeWriteJson(HISTORY_KEY, next);
}

export function clearXiangqiMatchHistory(): void {
  safeWriteJson(HISTORY_KEY, []);
}

export function loadXiangqiOfflineProgress(): XiangqiSavedOfflineGame | null {
  const parsed = safeReadJson<XiangqiSavedOfflineGame>(OFFLINE_PROGRESS_KEY);
  if (!parsed || typeof parsed !== 'object') return null;
  if (!Array.isArray(parsed.board) || parsed.board.length !== 10) return null;
  return parsed;
}

export function saveXiangqiOfflineProgress(progress: XiangqiSavedOfflineGame): void {
  safeWriteJson(OFFLINE_PROGRESS_KEY, progress);
}

export function clearXiangqiOfflineProgress(): void {
  try {
    localStorage.removeItem(OFFLINE_PROGRESS_KEY);
  } catch {
    // Ignore errors
  }
}

export function loadXiangqiOnlineSession(): XiangqiOnlineSession | null {
  try {
    const raw = sessionStorage.getItem(ONLINE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<XiangqiOnlineSession>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.roomId || !parsed.seatToken || !parsed.playerId) return null;
    if (Date.now() - Number(parsed.savedAt || 0) > 2 * 60 * 60_000) {
      clearXiangqiOnlineSession();
      return null;
    }
    return {
      roomId: parsed.roomId,
      playerId: parsed.playerId,
      seatToken: parsed.seatToken,
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim()
          ? parsed.playerName.trim()
          : 'Kỳ thủ',
      color: parsed.color === 'black' ? 'black' : 'red',
      savedAt: Number(parsed.savedAt) || Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveXiangqiOnlineSession(session: XiangqiOnlineSession): void {
  try {
    sessionStorage.setItem(ONLINE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore sessionStorage errors
  }
}

export function clearXiangqiOnlineSession(): void {
  try {
    sessionStorage.removeItem(ONLINE_SESSION_KEY);
  } catch {
    // Ignore errors
  }
  try {
    localStorage.removeItem(ONLINE_SESSION_KEY);
  } catch {
    // Clean up any legacy key
  }
}

export function loadLocalXiangqiTournaments(): XiangqiTournament[] {
  const parsed = safeReadJson<XiangqiTournament[]>(LOCAL_TOURNAMENTS_KEY);
  return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
}

export function saveLocalXiangqiTournaments(list: XiangqiTournament[]): void {
  safeWriteJson(LOCAL_TOURNAMENTS_KEY, list.slice(0, 20));
}

export function formatXiangqiOutcomeLabel(
  winner: XiangqiWinner,
  endReason: XiangqiMatchRecord['endReason']
): string {
  if (winner === 'draw') {
    if (endReason === 'threefold_repetition') return 'Hòa (Lặp lại vị trí 3 lần)';
    if (endReason === 'sixty_move_draw') return 'Hòa (60 nước không ăn quân)';
    if (endReason === 'draw_agreement') return 'Hòa (Hai bên đồng ý)';
    return 'Hòa cờ';
  }
  const side = winner === 'red' ? 'Bên Đỏ thắng' : 'Bên Đen thắng';
  switch (endReason) {
    case 'checkmate':
      return `${side} (Chiếu bí)`;
    case 'stalemate':
      return `${side} (Đối thủ hết nước đi)`;
    case 'timeout':
      return `${side} (Hết giờ)`;
    case 'resign':
      return `${side} (Đối thủ đầu hàng)`;
    case 'perpetual_check':
      return `${side} (Đối thủ phạm luật chiếu liên tục)`;
    case 'perpetual_chase':
      return `${side} (Đối thủ phạm luật đuổi quân liên tục)`;
    case 'forfeit':
      return `${side} (Đối thủ mất kết nối)`;
    default:
      return side;
  }
}
