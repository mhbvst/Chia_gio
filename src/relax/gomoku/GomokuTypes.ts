export type GomokuMark = 'X' | 'O';
export type GomokuCell = GomokuMark | null;
export type GomokuBoardSize = 10 | 13 | 15 | 19;
export type GomokuBoardTheme =
  | 'classic-wood'
  | 'modern-dark'
  | 'premium-marble'
  | 'classic-paper'
  | 'neon-cyber'
  | 'ocean-blue'
  | 'forest-green'
  | 'minimal-white';
export type GomokuPieceStyle =
  | 'theme'
  | 'classic-xo'
  | 'stone-bw'
  | 'blue-yellow'
  | 'glow'
  | 'minimal';
export type GomokuWinRule = 'standard' | 'exact5';
export type GomokuMode = 'ai' | 'local' | 'online';
export type GomokuAiDifficulty = 'easy' | 'normal' | 'hard' | 'expert';

export interface GomokuCoord {
  row: number;
  col: number;
}

export interface GomokuMove {
  row: number;
  col: number;
  mark: GomokuMark;
  moveIndex: number;
  at: number;
}

export type GomokuConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected';

export type GomokuOnlineRoomStatus =
  | 'WAITING'
  | 'PLAYING'
  | 'FINISHED'
  | 'CANCELLED';

export type GomokuWinReason = 'five' | 'draw' | 'timeout' | 'forfeit' | null;

export interface GomokuPlayerPresence {
  playerId: string;
  name: string;
  mark: GomokuMark;
  machineKey?: string | null;
  machineName?: string | null;
  connectionStatus: 'connected' | 'disconnected';
  lastSeenAt: number;
  rematchReady?: boolean;
  leftRoom?: boolean;
}

export interface GomokuOnlineRoomState {
  roomId: string;
  hostPlayerId: string;
  boardSize: GomokuBoardSize;
  boardTheme: GomokuBoardTheme;
  winRule: GomokuWinRule;
  turnTimeLimitSec: number | null;
  status: GomokuOnlineRoomStatus;
  board: GomokuCell[][];
  movesCount: number;
  lastMove: GomokuMove | null;
  currentTurn: GomokuMark;
  turnStartedAt: number | null;
  turnDeadlineAt: number | null;
  serverNow: number;
  winner: GomokuMark | 'DRAW' | null;
  winReason: GomokuWinReason;
  winningLine: GomokuCoord[] | null;
  players: Partial<Record<GomokuMark, GomokuPlayerPresence>>;
  targetMachineKey?: string | null;
  targetMachineName?: string | null;
  createdAt: number;
  updatedAt: number;
  version: number;
}

export interface GomokuRoomSummary {
  roomId: string;
  hostName: string;
  hostMark: GomokuMark;
  hostMachineKey?: string | null;
  hostMachineName?: string | null;
  boardSize: GomokuBoardSize;
  boardTheme: GomokuBoardTheme;
  winRule: GomokuWinRule;
  turnTimeLimitSec: number | null;
  playerCount: number;
  status: GomokuOnlineRoomStatus;
  targetMachineKey?: string | null;
  targetMachineName?: string | null;
  createdAt: number;
}

export interface GomokuMachineInvite {
  inviteId: string;
  roomId: string;
  fromPlayerName: string;
  fromMachineKey: string;
  fromMachineName: string;
  targetMachineKey: string;
  targetMachineName: string;
  boardSize: GomokuBoardSize;
  turnTimeLimitSec: number | null;
  createdAt: number;
  expiresAt: number;
}

export interface GomokuMachineOption {
  key: string;
  name: string;
  supervisor: string;
}
