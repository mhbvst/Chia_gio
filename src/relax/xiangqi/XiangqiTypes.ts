export type XiangqiColor = 'red' | 'black';

export type XiangqiPieceType =
  | 'king'
  | 'advisor'
  | 'elephant'
  | 'rook'
  | 'knight'
  | 'cannon'
  | 'pawn';

export interface XiangqiPiece {
  id: string;
  color: XiangqiColor;
  type: XiangqiPieceType;
}

export type XiangqiBoard = (XiangqiPiece | null)[][]; // 10 rows x 9 cols

export interface XiangqiCoord {
  row: number; // 0..9 (0 = Black top, 9 = Red bottom)
  col: number; // 0..8 (0 = left, 8 = right from Red's perspective)
}

export interface XiangqiMove {
  from: XiangqiCoord;
  to: XiangqiCoord;
}

export interface XiangqiMoveRecord {
  moveIndex: number;
  color: XiangqiColor;
  pieceType: XiangqiPieceType;
  from: XiangqiCoord;
  to: XiangqiCoord;
  captured: XiangqiPiece | null;
  ucci: string;
  notation: string;
  inCheckAfter: boolean;
  elapsedMoveMs: number;
  at: number;
}

export type XiangqiAIDifficulty =
  | 'beginner'
  | 'easy'
  | 'medium'
  | 'hard'
  | 'expert';

export type XiangqiPlayMode =
  | 'ai'
  | 'local'
  | 'timed_local'
  | 'online';

export type XiangqiBoardTheme =
  | 'traditional-wood'
  | 'premium-chinese'
  | 'modern-dark'
  | 'minimal'
  | 'imperial-gold'
  | 'classic-green';

export type XiangqiPieceStyle =
  | 'traditional'
  | 'classic'
  | 'premium'
  | 'modern';

export type XiangqiRiverLabelStyle = 'so-ha-han-gioi' | 'chu-han-gioi';

export type XiangqiRulePreset = 'international' | 'casual';

export type XiangqiTimePreset =
  | 'unlimited'
  | '5m'
  | '10m'
  | '15m'
  | '30m'
  | 'custom';

export type XiangqiIncrementMode = 'none' | 'increment' | 'fischer';

export interface XiangqiTimeConfig {
  preset: XiangqiTimePreset;
  baseTimeSec: number | null; // null = unlimited
  incrementMode: XiangqiIncrementMode;
  incrementSec: number;
  reconnectGraceSec: number;
}

export type XiangqiEndReason =
  | 'checkmate'
  | 'stalemate'
  | 'timeout'
  | 'resign'
  | 'draw_agreement'
  | 'threefold_repetition'
  | 'perpetual_check'
  | 'perpetual_chase'
  | 'sixty_move_draw'
  | 'forfeit'
  | null;

export type XiangqiWinner = XiangqiColor | 'draw' | null;

export type XiangqiScreen =
  | 'MENU'
  | 'PLAYING'
  | 'ONLINE_LOBBY'
  | 'TOURNAMENT';

export type XiangqiGameStatus =
  | 'READY'
  | 'PLAYING'
  | 'PAUSED'
  | 'FINISHED';

export type XiangqiRankTier =
  | 'Đồng'
  | 'Bạc'
  | 'Vàng'
  | 'Bạch Kim'
  | 'Kim Cương'
  | 'Cao Thủ'
  | 'Đại Cao Thủ';

export interface XiangqiSettings {
  boardTheme: XiangqiBoardTheme;
  pieceStyle: XiangqiPieceStyle;
  riverLabelStyle: XiangqiRiverLabelStyle;
  rulePreset: XiangqiRulePreset;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  showValidMoves: boolean;
  showCoordinates: boolean;
  allowLocalUndo: boolean;
  playerName: string;
  aiDifficulty: XiangqiAIDifficulty;
  aiPlayerColorChoice: XiangqiColor | 'random';
  timeConfig: XiangqiTimeConfig;
}

export interface XiangqiHintResult {
  move: XiangqiMove | null;
  score: number;
  reason: string;
}

export interface XiangqiMatchRecord {
  id: string;
  mode: XiangqiPlayMode;
  aiDifficulty?: XiangqiAIDifficulty;
  redPlayerName: string;
  blackPlayerName: string;
  playerColor: XiangqiColor;
  winner: XiangqiWinner;
  endReason: XiangqiEndReason;
  movesCount: number;
  moves: XiangqiMoveRecord[];
  initialFen: string;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  eloDelta?: number;
}

export interface XiangqiLeaderboardEntry {
  playerId: string;
  playerName: string;
  elo: number;
  tier: XiangqiRankTier;
  onlineWins: number;
  onlinePlayed: number;
  winRate: number;
  bestStreak: number;
  updatedAt: string;
}

export interface XiangqiStats {
  totalPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  aiPlayed: number;
  aiWins: number;
  onlinePlayed: number;
  onlineWins: number;
  onlineLosses: number;
  onlineDraws: number;
  totalDurationSec: number;
  currentStreak: number;
  bestStreak: number;
  elo: number;
  tier: XiangqiRankTier;
  leaderboard: XiangqiLeaderboardEntry[];
}

export interface XiangqiSavedOfflineGame {
  mode: Exclude<XiangqiPlayMode, 'online'>;
  board: XiangqiBoard;
  turn: XiangqiColor;
  humanColor: XiangqiColor;
  aiDifficulty: XiangqiAIDifficulty;
  redName: string;
  blackName: string;
  moves: XiangqiMoveRecord[];
  positionKeys: string[];
  noCapturePlies: number;
  timeConfig: XiangqiTimeConfig;
  redTimeMs: number | null;
  blackTimeMs: number | null;
  flipped: boolean;
  faceToFace: boolean;
  hintsUsed: number;
  status: Exclude<XiangqiGameStatus, 'FINISHED'>;
  paused: boolean;
  startedAt: string;
  savedAt: string;
}

// ===== Online Multiplayer Types =====
export type XiangqiConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

export type XiangqiOnlineRoomStatus =
  | 'WAITING'
  | 'PLAYING'
  | 'FINISHED'
  | 'CANCELLED';

export interface XiangqiMachineOption {
  key: string;
  name: string;
  supervisor: string;
}

export interface XiangqiMachineInvite {
  inviteId: string;
  roomId: string;
  fromPlayerName: string;
  fromMachineKey: string;
  fromMachineName: string;
  targetMachineKey: string;
  targetMachineName: string;
  timeConfig: XiangqiTimeConfig;
  rulePreset: XiangqiRulePreset;
  createdAt: number;
  expiresAt: number;
}

export interface XiangqiPlayerPresence {
  playerId: string;
  name: string;
  color: XiangqiColor;
  elo: number;
  machineKey?: string | null;
  machineName?: string | null;
  connectionStatus: 'connected' | 'disconnected';
  lastSeenAt: number;
  rematchReady: boolean;
  leftRoom?: boolean;
  timeRemainingMs: number | null;
}

export interface XiangqiPendingRequest {
  type: 'draw' | 'undo';
  fromColor: XiangqiColor;
  fromName: string;
  createdAt: number;
}

export interface XiangqiOnlineRoomState {
  roomId: string;
  hostPlayerId: string;
  isPublic: boolean;
  isQuickMatch: boolean;
  tournamentId?: string;
  tournamentMatchId?: string;
  rulePreset: XiangqiRulePreset;
  timeConfig: XiangqiTimeConfig;
  status: XiangqiOnlineRoomStatus;
  board: XiangqiBoard;
  currentTurn: XiangqiColor;
  moves: XiangqiMoveRecord[];
  positionKeys: string[];
  noCapturePlies: number;
  inCheckColor: XiangqiColor | null;
  checkingCoords: XiangqiCoord[];
  turnStartedAt: number | null;
  redTimeMs: number | null;
  blackTimeMs: number | null;
  serverNow: number;
  winner: XiangqiWinner;
  endReason: XiangqiEndReason;
  pendingRequest: XiangqiPendingRequest | null;
  players: Partial<Record<XiangqiColor, XiangqiPlayerPresence>>;
  targetMachineKey?: string | null;
  targetMachineName?: string | null;
  createdAt: number;
  updatedAt: number;
  version: number;
}

export interface XiangqiRoomSummary {
  roomId: string;
  hostName: string;
  hostColor: XiangqiColor;
  hostMachineKey?: string | null;
  hostMachineName?: string | null;
  isPublic: boolean;
  playerCount: number;
  status: XiangqiOnlineRoomStatus;
  timeConfig: XiangqiTimeConfig;
  rulePreset: XiangqiRulePreset;
  targetMachineKey?: string | null;
  targetMachineName?: string | null;
  createdAt: number;
}

// ===== Tournament Types =====
export type XiangqiTournamentFormat = 'knockout' | 'round_robin' | 'swiss';

export interface XiangqiTournamentParticipant {
  id: string;
  name: string;
  elo: number;
  score: number;
  wins: number;
  draws: number;
  losses: number;
  buchholz: number;
  eliminated: boolean;
}

export interface XiangqiTournamentMatch {
  id: string;
  round: number;
  redId: string | null;
  blackId: string | null;
  winnerId: string | 'draw' | null;
  roomId: string | null;
  status: 'pending' | 'active' | 'finished';
}

export interface XiangqiTournament {
  id: string;
  title: string;
  format: XiangqiTournamentFormat;
  status: 'open' | 'in_progress' | 'completed';
  maxPlayers: number;
  hostPlayerId: string;
  timeConfig: XiangqiTimeConfig;
  participants: XiangqiTournamentParticipant[];
  matches: XiangqiTournamentMatch[];
  currentRound: number;
  createdAt: number;
}
