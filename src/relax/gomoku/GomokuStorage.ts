import { loadGlobalRelaxSettings } from '../GameStorage';
import {
  DEFAULT_BOARD_THEME,
  DEFAULT_PIECE_STYLE,
  sanitizePieceStyle,
} from './BoardThemeManager';
import {
  sanitizeBoardSize,
  sanitizeBoardTheme,
  sanitizeWinRule,
} from './GomokuEngine';
import type {
  GomokuAiDifficulty,
  GomokuBoardSize,
  GomokuBoardTheme,
  GomokuMark,
  GomokuMode,
  GomokuPieceStyle,
  GomokuWinReason,
  GomokuWinRule,
} from './GomokuTypes';

export interface GomokuSettings {
  boardSize: GomokuBoardSize;
  boardTheme: GomokuBoardTheme;
  pieceStyle: GomokuPieceStyle;
  showLastMoveHighlight: boolean;
  glowEffectsEnabled: boolean;
  animationsEnabled: boolean;
  winRule: GomokuWinRule;
  turnTimeLimitSec: number | null;
  soundEnabled: boolean;
  playerName: string;
  aiDifficulty: GomokuAiDifficulty;
}

export interface GomokuMatchHistoryItem {
  id: string;
  mode: GomokuMode;
  boardSize: GomokuBoardSize;
  playerXName: string;
  playerOName: string;
  winner: GomokuMark | 'DRAW';
  winReason: GomokuWinReason;
  movesCount: number;
  durationSec: number;
  myMark?: GomokuMark;
  aiDifficulty?: GomokuAiDifficulty;
  roomId?: string;
  playedAt: string;
}

export interface GomokuStats {
  totalPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  onlineWins: number;
  aiWins: number;
  history: GomokuMatchHistoryItem[];
}

export interface GomokuOnlineSession {
  roomId: string;
  playerId: string;
  seatToken: string;
  playerName: string;
  mark: GomokuMark;
  savedAt: number;
}

export interface GomokuOfflineProgress {
  mode: 'ai' | 'local';
  boardSize: GomokuBoardSize;
  winRule: GomokuWinRule;
  turnTimeLimitSec: number | null;
  aiDifficulty: GomokuAiDifficulty;
  playerAiMark: GomokuMark;
  board: ('X' | 'O' | null)[][];
  movesHistory: {
    row: number;
    col: number;
    mark: GomokuMark;
    moveIndex: number;
    at: number;
  }[];
  currentTurn: GomokuMark;
  turnRemaining: number | null;
  elapsedSec: number;
  sessionScore: { X: number; O: number };
  paused: boolean;
  savedAt: number;
}

const GOMOKU_SETTINGS_KEY = 'relax_games_gomoku_settings_v1';
const GOMOKU_HISTORY_KEY = 'relax_games_gomoku_history_v1';
const GOMOKU_PLAYER_ID_KEY = 'relax_gomoku_player_id_v1';
const GOMOKU_ONLINE_SESSION_KEY = 'relax_gomoku_online_session_v1';
const GOMOKU_OFFLINE_PROGRESS_KEY = 'relax_gomoku_offline_progress_v1';

export const DEFAULT_GOMOKU_SETTINGS: GomokuSettings = {
  boardSize: 15,
  boardTheme: DEFAULT_BOARD_THEME,
  pieceStyle: DEFAULT_PIECE_STYLE,
  showLastMoveHighlight: true,
  glowEffectsEnabled: true,
  animationsEnabled: true,
  winRule: 'standard',
  turnTimeLimitSec: 45,
  soundEnabled: true,
  playerName: 'Kỹ thuật viên',
  aiDifficulty: 'normal',
};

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
    // Ignore storage quota / private mode errors
  }
}

export function getOrCreateGomokuPlayerId(): string {
  try {
    const existing = localStorage.getItem(GOMOKU_PLAYER_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `gm_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`
        : `gm_${Math.random().toString(36).slice(2, 14)}${Date.now().toString(36)}`;
    localStorage.setItem(GOMOKU_PLAYER_ID_KEY, generated);
    return generated;
  } catch {
    return `gm_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  }
}

export function loadGomokuSettings(): GomokuSettings {
  const global = loadGlobalRelaxSettings();
  const parsed = safeReadJson<Partial<GomokuSettings>>(GOMOKU_SETTINGS_KEY);
  if (!parsed || typeof parsed !== 'object') {
    return {
      ...DEFAULT_GOMOKU_SETTINGS,
      soundEnabled: global.soundEnabled,
      playerName: global.playerName || DEFAULT_GOMOKU_SETTINGS.playerName,
    };
  }
  const diff: GomokuAiDifficulty =
    parsed.aiDifficulty === 'easy' ||
    parsed.aiDifficulty === 'normal' ||
    parsed.aiDifficulty === 'hard' ||
    parsed.aiDifficulty === 'expert'
      ? parsed.aiDifficulty
      : 'normal';

  const turnLimit =
    parsed.turnTimeLimitSec === null ||
    parsed.turnTimeLimitSec === 20 ||
    parsed.turnTimeLimitSec === 30 ||
    parsed.turnTimeLimitSec === 45 ||
    parsed.turnTimeLimitSec === 60
      ? parsed.turnTimeLimitSec
      : 45;

  return {
    boardSize: sanitizeBoardSize(parsed.boardSize),
    boardTheme: sanitizeBoardTheme(parsed.boardTheme),
    pieceStyle: sanitizePieceStyle(parsed.pieceStyle),
    showLastMoveHighlight:
      typeof parsed.showLastMoveHighlight === 'boolean'
        ? parsed.showLastMoveHighlight
        : true,
    glowEffectsEnabled:
      typeof parsed.glowEffectsEnabled === 'boolean'
        ? parsed.glowEffectsEnabled
        : true,
    animationsEnabled:
      typeof parsed.animationsEnabled === 'boolean'
        ? parsed.animationsEnabled
        : true,
    winRule: sanitizeWinRule(parsed.winRule),
    turnTimeLimitSec: turnLimit,
    soundEnabled:
      typeof parsed.soundEnabled === 'boolean'
        ? parsed.soundEnabled
        : global.soundEnabled,
    playerName:
      typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.trim().slice(0, 32)
        : global.playerName || DEFAULT_GOMOKU_SETTINGS.playerName,
    aiDifficulty: diff,
  };
}

export function saveGomokuSettings(settings: GomokuSettings): void {
  safeWriteJson(GOMOKU_SETTINGS_KEY, settings);
}

export function loadGomokuStats(): GomokuStats {
  const parsed = safeReadJson<Partial<GomokuStats>>(GOMOKU_HISTORY_KEY);
  if (!parsed || typeof parsed !== 'object') {
    return {
      totalPlayed: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      onlineWins: 0,
      aiWins: 0,
      history: [],
    };
  }
  const history = Array.isArray(parsed.history)
    ? parsed.history
        .filter(
          (item): item is GomokuMatchHistoryItem =>
            Boolean(item) &&
            typeof item.id === 'string' &&
            typeof item.boardSize === 'number'
        )
        .slice(0, 50)
    : [];
  return {
    totalPlayed: Number(parsed.totalPlayed) || 0,
    wins: Number(parsed.wins) || 0,
    losses: Number(parsed.losses) || 0,
    draws: Number(parsed.draws) || 0,
    onlineWins: Number(parsed.onlineWins) || 0,
    aiWins: Number(parsed.aiWins) || 0,
    history,
  };
}

export function recordGomokuMatch(item: GomokuMatchHistoryItem): GomokuStats {
  const cur = loadGomokuStats();
  if (cur.history.some((h) => h.id === item.id)) {
    return cur;
  }

  let wins = cur.wins;
  let losses = cur.losses;
  let draws = cur.draws;
  let onlineWins = cur.onlineWins;
  let aiWins = cur.aiWins;

  if (item.winner === 'DRAW') {
    draws += 1;
  } else if (item.mode === 'local') {
    wins += 1;
  } else if (item.myMark) {
    if (item.winner === item.myMark) {
      wins += 1;
      if (item.mode === 'online') onlineWins += 1;
      if (item.mode === 'ai') aiWins += 1;
    } else {
      losses += 1;
    }
  }

  const next: GomokuStats = {
    totalPlayed: cur.totalPlayed + 1,
    wins,
    losses,
    draws,
    onlineWins,
    aiWins,
    history: [item, ...cur.history].slice(0, 50),
  };
  safeWriteJson(GOMOKU_HISTORY_KEY, next);
  return next;
}

export function clearGomokuHistory(): GomokuStats {
  const empty: GomokuStats = {
    totalPlayed: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    onlineWins: 0,
    aiWins: 0,
    history: [],
  };
  safeWriteJson(GOMOKU_HISTORY_KEY, empty);
  return empty;
}

const ONLINE_SESSION_TTL_MS = 25 * 60_000;

export function loadGomokuOnlineSession(): GomokuOnlineSession | null {
  try {
    const raw = sessionStorage.getItem(GOMOKU_ONLINE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GomokuOnlineSession>;
    if (
      parsed &&
      typeof parsed.roomId === 'string' &&
      typeof parsed.playerId === 'string' &&
      typeof parsed.seatToken === 'string' &&
      (parsed.mark === 'X' || parsed.mark === 'O')
    ) {
      const savedAt = Number(parsed.savedAt) || Date.now();
      if (Date.now() - savedAt > ONLINE_SESSION_TTL_MS) {
        sessionStorage.removeItem(GOMOKU_ONLINE_SESSION_KEY);
        return null;
      }
      return {
        roomId: parsed.roomId,
        playerId: parsed.playerId,
        seatToken: parsed.seatToken,
        playerName:
          typeof parsed.playerName === 'string' && parsed.playerName.trim()
            ? parsed.playerName.trim()
            : 'Người chơi',
        mark: parsed.mark,
        savedAt,
      };
    }
  } catch {
    // Ignore sessionStorage errors
  }
  return null;
}

export function saveGomokuOnlineSession(session: GomokuOnlineSession): void {
  try {
    sessionStorage.setItem(GOMOKU_ONLINE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore sessionStorage errors
  }
}

export function clearGomokuOnlineSession(): void {
  try {
    sessionStorage.removeItem(GOMOKU_ONLINE_SESSION_KEY);
  } catch {
    // Ignore sessionStorage errors
  }
}

export function loadGomokuOfflineProgress(): GomokuOfflineProgress | null {
  const parsed = safeReadJson<Partial<GomokuOfflineProgress>>(GOMOKU_OFFLINE_PROGRESS_KEY);
  if (!parsed || typeof parsed !== 'object') return null;

  const mode = parsed.mode === 'local' ? 'local' : parsed.mode === 'ai' ? 'ai' : null;
  if (!mode) return null;

  const boardSize = sanitizeBoardSize(parsed.boardSize);
  if (
    !Array.isArray(parsed.board) ||
    parsed.board.length !== boardSize ||
    parsed.board.some(
      (row) =>
        !Array.isArray(row) ||
        row.length !== boardSize ||
        row.some((c) => c !== null && c !== 'X' && c !== 'O')
    )
  ) {
    return null;
  }

  const movesHistory = Array.isArray(parsed.movesHistory)
    ? parsed.movesHistory.filter(
        (m) =>
          m &&
          typeof m.row === 'number' &&
          typeof m.col === 'number' &&
          (m.mark === 'X' || m.mark === 'O') &&
          typeof m.moveIndex === 'number'
      )
    : [];

  const diff: GomokuAiDifficulty =
    parsed.aiDifficulty === 'easy' ||
    parsed.aiDifficulty === 'normal' ||
    parsed.aiDifficulty === 'hard' ||
    parsed.aiDifficulty === 'expert'
      ? parsed.aiDifficulty
      : 'normal';

  const turnTimeLimitSec =
    parsed.turnTimeLimitSec === null ||
    parsed.turnTimeLimitSec === 20 ||
    parsed.turnTimeLimitSec === 30 ||
    parsed.turnTimeLimitSec === 45 ||
    parsed.turnTimeLimitSec === 60
      ? parsed.turnTimeLimitSec
      : null;

  return {
    mode,
    boardSize,
    winRule: sanitizeWinRule(parsed.winRule),
    turnTimeLimitSec,
    aiDifficulty: diff,
    playerAiMark: parsed.playerAiMark === 'O' ? 'O' : 'X',
    board: parsed.board,
    movesHistory,
    currentTurn: parsed.currentTurn === 'O' ? 'O' : 'X',
    turnRemaining:
      typeof parsed.turnRemaining === 'number' && Number.isFinite(parsed.turnRemaining)
        ? Math.max(1, Math.round(parsed.turnRemaining))
        : null,
    elapsedSec:
      typeof parsed.elapsedSec === 'number' && Number.isFinite(parsed.elapsedSec)
        ? Math.max(0, Math.round(parsed.elapsedSec))
        : 0,
    sessionScore: {
      X: Math.max(0, Number(parsed.sessionScore?.X) || 0),
      O: Math.max(0, Number(parsed.sessionScore?.O) || 0),
    },
    paused: Boolean(parsed.paused),
    savedAt: Number(parsed.savedAt) || Date.now(),
  };
}

export function saveGomokuOfflineProgress(progress: GomokuOfflineProgress): void {
  safeWriteJson(GOMOKU_OFFLINE_PROGRESS_KEY, progress);
}

export function clearGomokuOfflineProgress(): void {
  try {
    localStorage.removeItem(GOMOKU_OFFLINE_PROGRESS_KEY);
  } catch {
    // Ignore storage errors
  }
}
