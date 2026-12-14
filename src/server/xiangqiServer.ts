import crypto from 'crypto';
import type { Express } from 'express';
import type { Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import {
  applyMoveMutate,
  cloneXiangqiBoard,
  createInitialXiangqiBoard,
  evaluateGameStatus,
  formatMoveNotationVN,
  getCheckingPieces,
  getPositionKey,
  isInCheck,
  isLegalXiangqiMove,
  isWithinBoard,
  moveToUcci,
  oppositeXiangqiColor,
} from '../relax/xiangqi/XiangqiEngine';
import type {
  XiangqiBoard,
  XiangqiColor,
  XiangqiCoord,
  XiangqiEndReason,
  XiangqiLeaderboardEntry,
  XiangqiMachineInvite,
  XiangqiMoveRecord,
  XiangqiOnlineRoomState,
  XiangqiOnlineRoomStatus,
  XiangqiPendingRequest,
  XiangqiPlayerPresence,
  XiangqiRoomSummary,
  XiangqiRulePreset,
  XiangqiTimeConfig,
  XiangqiTournament,
  XiangqiTournamentFormat,
  XiangqiTournamentMatch,
  XiangqiTournamentParticipant,
  XiangqiWinner,
} from '../relax/xiangqi/XiangqiTypes';
import { computeZobristHash } from '../relax/xiangqi/XiangqiZobrist';

interface InternalSeat extends XiangqiPlayerPresence {
  seatToken: string;
}

interface InternalSnapshot {
  board: XiangqiBoard;
  turn: XiangqiColor;
  noCapturePlies: number;
  redTimeMs: number | null;
  blackTimeMs: number | null;
}

interface InternalRoom {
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
  snapshots: InternalSnapshot[];
  currentTurn: XiangqiColor;
  moves: XiangqiMoveRecord[];
  positionKeys: string[];
  noCapturePlies: number;
  inCheckColor: XiangqiColor | null;
  checkingCoords: XiangqiCoord[];
  turnStartedAt: number | null;
  redTimeMs: number | null;
  blackTimeMs: number | null;
  winner: XiangqiWinner;
  endReason: XiangqiEndReason;
  pendingRequest: XiangqiPendingRequest | null;
  players: Partial<Record<XiangqiColor, InternalSeat>>;
  targetMachineKey: string | null;
  targetMachineName: string | null;
  createdAt: number;
  updatedAt: number;
  version: number;
}

interface QuickMatchEntry {
  playerId: string;
  playerName: string;
  elo: number;
  timeConfig: XiangqiTimeConfig;
  rulePreset: XiangqiRulePreset;
  enqueuedAt: number;
}

interface ClientSessionMeta {
  ws: WebSocket;
  playerId: string | null;
  playerName: string | null;
  elo: number;
  lockedMachineKey: string | null;
  lockedMachineName: string | null;
  roomId: string | null;
  isAlive: boolean;
}

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_ID_RE = /^[A-Z0-9]{4,12}$/;
const PLAYER_ID_RE = /^[a-zA-Z0-9_-]{6,64}$/;
const WAITING_ROOM_TTL_MS = 30 * 60_000;
const FINISHED_ROOM_TTL_MS = 25 * 60_000;
const INVITE_TTL_MS = 120_000;

function sanitizeName(raw: unknown, fallback = 'Kỳ thủ'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 32);
  return cleaned || fallback;
}

function sanitizeMachineKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase().slice(0, 32);
  return /^[A-Z0-9_-]{2,32}$/.test(cleaned) ? cleaned : null;
}

function sanitizeMachineName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().slice(0, 48);
  return cleaned || null;
}

function sanitizeElo(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 1200;
  return Math.max(600, Math.min(3500, Math.round(n)));
}

function sanitizeRulePreset(raw: unknown): XiangqiRulePreset {
  return raw === 'casual' ? 'casual' : 'international';
}

function sanitizeTimeConfig(raw: unknown): XiangqiTimeConfig {
  const def: XiangqiTimeConfig = {
    preset: '10m',
    baseTimeSec: 600,
    incrementMode: 'fischer',
    incrementSec: 5,
    reconnectGraceSec: 120,
  };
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

  let baseTimeSec: number | null = 600;
  if (preset === 'unlimited') baseTimeSec = null;
  else if (preset === '5m') baseTimeSec = 300;
  else if (preset === '10m') baseTimeSec = 600;
  else if (preset === '15m') baseTimeSec = 900;
  else if (preset === '30m') baseTimeSec = 1800;
  else {
    const n = Number(r.baseTimeSec);
    baseTimeSec = Number.isFinite(n) && n >= 60 && n <= 7200 ? Math.round(n) : 600;
  }

  const incrementMode =
    r.incrementMode === 'none' || r.incrementMode === 'increment' || r.incrementMode === 'fischer'
      ? r.incrementMode
      : 'none';
  const inc = Number(r.incrementSec);
  const incrementSec =
    incrementMode === 'none'
      ? 0
      : Number.isFinite(inc) && inc >= 0 && inc <= 60
      ? Math.round(inc)
      : 5;
  const grace = Number(r.reconnectGraceSec);
  const reconnectGraceSec =
    Number.isFinite(grace) && grace >= 30 && grace <= 300 ? Math.round(grace) : 120;

  return {
    preset,
    baseTimeSec,
    incrementMode,
    incrementSec,
    reconnectGraceSec,
  };
}

function getRankTier(elo: number): XiangqiLeaderboardEntry['tier'] {
  if (elo >= 2200) return 'Đại Cao Thủ';
  if (elo >= 1950) return 'Cao Thủ';
  if (elo >= 1750) return 'Kim Cương';
  if (elo >= 1550) return 'Bạch Kim';
  if (elo >= 1380) return 'Vàng';
  if (elo >= 1240) return 'Bạc';
  return 'Đồng';
}

function generateRoomCode(existing: Map<string, InternalRoom>): string {
  for (let i = 0; i < 40; i++) {
    let code = '';
    for (let j = 0; j < 6; j++) {
      code += ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `XQ${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function computeLiveClocks(
  room: InternalRoom,
  now: number
): { redTimeMs: number | null; blackTimeMs: number | null } {
  let red = room.redTimeMs;
  let black = room.blackTimeMs;
  if (room.status === 'PLAYING' && room.turnStartedAt !== null) {
    const elapsed = Math.max(0, now - room.turnStartedAt);
    if (room.currentTurn === 'red' && red !== null) {
      red = Math.max(0, red - elapsed);
    } else if (room.currentTurn === 'black' && black !== null) {
      black = Math.max(0, black - elapsed);
    }
  }
  return { redTimeMs: red, blackTimeMs: black };
}

function toPublicPlayer(seat: InternalSeat, timeRemainingMs: number | null): XiangqiPlayerPresence {
  return {
    playerId: seat.playerId,
    name: seat.name,
    color: seat.color,
    elo: seat.elo,
    machineKey: seat.machineKey,
    machineName: seat.machineName,
    connectionStatus: seat.connectionStatus,
    lastSeenAt: seat.lastSeenAt,
    rematchReady: Boolean(seat.rematchReady),
    leftRoom: Boolean(seat.leftRoom),
    timeRemainingMs,
  };
}

function toPublicRoomState(room: InternalRoom, now = Date.now()): XiangqiOnlineRoomState {
  const clocks = computeLiveClocks(room, now);
  const players: Partial<Record<XiangqiColor, XiangqiPlayerPresence>> = {};
  if (room.players.red) players.red = toPublicPlayer(room.players.red, clocks.redTimeMs);
  if (room.players.black) players.black = toPublicPlayer(room.players.black, clocks.blackTimeMs);

  return {
    roomId: room.roomId,
    hostPlayerId: room.hostPlayerId,
    isPublic: room.isPublic,
    isQuickMatch: room.isQuickMatch,
    tournamentId: room.tournamentId,
    tournamentMatchId: room.tournamentMatchId,
    rulePreset: room.rulePreset,
    timeConfig: room.timeConfig,
    status: room.status,
    board: cloneXiangqiBoard(room.board),
    currentTurn: room.currentTurn,
    moves: [...room.moves],
    positionKeys: [],
    noCapturePlies: room.noCapturePlies,
    inCheckColor: room.inCheckColor,
    checkingCoords: [...room.checkingCoords],
    turnStartedAt: room.turnStartedAt,
    redTimeMs: clocks.redTimeMs,
    blackTimeMs: clocks.blackTimeMs,
    serverNow: now,
    winner: room.winner,
    endReason: room.endReason,
    pendingRequest: room.pendingRequest,
    players,
    targetMachineKey: room.targetMachineKey,
    targetMachineName: room.targetMachineName,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
    version: room.version,
  };
}

function toRoomSummary(room: InternalRoom): XiangqiRoomSummary {
  const hostSeat =
    room.players.red?.playerId === room.hostPlayerId
      ? room.players.red
      : room.players.black?.playerId === room.hostPlayerId
      ? room.players.black
      : room.players.red || room.players.black;
  const playerCount = (room.players.red ? 1 : 0) + (room.players.black ? 1 : 0);

  return {
    roomId: room.roomId,
    hostName: hostSeat?.name || 'Chủ phòng',
    hostColor: hostSeat?.color || 'red',
    hostMachineKey: hostSeat?.machineKey || null,
    hostMachineName: hostSeat?.machineName || null,
    isPublic: room.isPublic,
    playerCount,
    status: room.status,
    timeConfig: room.timeConfig,
    rulePreset: room.rulePreset,
    targetMachineKey: room.targetMachineKey,
    targetMachineName: room.targetMachineName,
    createdAt: room.createdAt,
  };
}

export function createXiangqiManager(app: Express): {
  attachWebSocket: (httpServer: HttpServer) => void;
} {
  const rooms = new Map<string, InternalRoom>();
  const invites = new Map<string, XiangqiMachineInvite>();
  const quickQueue: QuickMatchEntry[] = [];
  const tournaments = new Map<string, XiangqiTournament>();
  const onlineLeaderboard = new Map<string, XiangqiLeaderboardEntry>();
  const clients = new Set<ClientSessionMeta>();

  const wss = new WebSocketServer({ noServer: true });

  const sendJson = (ws: WebSocket, payload: unknown) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const sendError = (ws: WebSocket, code: string, message: string) => {
    sendJson(ws, { type: 'error', code, message });
  };

  const getOnlineMachineKeys = (): string[] => {
    const keys = new Set<string>();
    for (const c of clients) {
      if (c.lockedMachineKey && c.ws.readyState === WebSocket.OPEN) {
        keys.add(c.lockedMachineKey);
      }
    }
    return Array.from(keys);
  };

  const broadcastOnlineMachines = () => {
    const onlineMachines = getOnlineMachineKeys();
    for (const c of clients) {
      if (c.ws.readyState === WebSocket.OPEN) {
        sendJson(c.ws, { type: 'presence:machines', onlineMachines });
      }
    }
  };

  const broadcastToMachine = (machineKey: string, payload: unknown) => {
    for (const c of clients) {
      if (c.lockedMachineKey === machineKey && c.ws.readyState === WebSocket.OPEN) {
        sendJson(c.ws, payload);
      }
    }
  };

  const cancelInvitesForRoom = (roomId: string, targetMachineKey?: string | null) => {
    let targetKey = targetMachineKey || null;
    for (const [invId, inv] of invites.entries()) {
      if (inv.roomId === roomId) {
        if (!targetKey) targetKey = inv.targetMachineKey;
        invites.delete(invId);
      }
    }
    if (targetKey) {
      broadcastToMachine(targetKey, { type: 'invite:cancelled', roomId });
    }
  };

  const findSeatByPlayerId = (room: InternalRoom, playerId: string): InternalSeat | null => {
    if (room.players.red?.playerId === playerId) return room.players.red;
    if (room.players.black?.playerId === playerId) return room.players.black;
    return null;
  };

  const findRoomForClient = (
    roomIdRaw: unknown,
    playerIdRaw: unknown,
    seatTokenRaw: unknown
  ): { room: InternalRoom; seat: InternalSeat } | null => {
    if (
      typeof roomIdRaw !== 'string' ||
      typeof playerIdRaw !== 'string' ||
      typeof seatTokenRaw !== 'string'
    ) {
      return null;
    }
    const room = rooms.get(roomIdRaw.trim().toUpperCase());
    if (!room) return null;
    const seat = findSeatByPlayerId(room, playerIdRaw.trim());
    if (!seat || seat.seatToken !== seatTokenRaw) return null;
    return { room, seat };
  };

  const broadcastRoomState = (
    room: InternalRoom,
    eventType = 'room:state',
    excludeWs?: WebSocket | Set<WebSocket>
  ) => {
    const snap = toPublicRoomState(room);
    for (const c of clients) {
      if (c.roomId !== room.roomId || c.ws.readyState !== WebSocket.OPEN) continue;
      if (excludeWs instanceof WebSocket && c.ws === excludeWs) continue;
      if (excludeWs instanceof Set && excludeWs.has(c.ws)) continue;
      sendJson(c.ws, { type: eventType, room: snap });
    }
  };

  const broadcastTournaments = () => {
    const list = Array.from(tournaments.values()).sort((a, b) => b.createdAt - a.createdAt);
    for (const c of clients) {
      if (c.ws.readyState === WebSocket.OPEN) {
        sendJson(c.ws, { type: 'tournaments:list', tournaments: list });
      }
    }
  };

  const applyOnlineRatingsAndTournament = (room: InternalRoom) => {
    if (room.winner === null) return;
    const red = room.players.red;
    const black = room.players.black;
    if (red && black && room.moves.length >= 2) {
      const redScore = room.winner === 'red' ? 1 : room.winner === 'draw' ? 0.5 : 0;
      const blackScore = 1 - redScore;
      const expRed = 1 / (1 + Math.pow(10, (black.elo - red.elo) / 400));
      const deltaRed = Math.round(28 * (redScore - expRed));
      const deltaBlack = Math.round(28 * (blackScore - (1 - expRed)));
      red.elo = Math.max(600, Math.min(3500, red.elo + deltaRed));
      black.elo = Math.max(600, Math.min(3500, black.elo + deltaBlack));

      for (const seat of [red, black]) {
        const prev = onlineLeaderboard.get(seat.playerId);
        const isWin = room.winner === seat.color;
        const played = (prev?.onlinePlayed ?? 0) + 1;
        const wins = (prev?.onlineWins ?? 0) + (isWin ? 1 : 0);
        const streak = isWin ? (prev?.bestStreak ?? 0) + 1 : prev?.bestStreak ?? 0;
        onlineLeaderboard.set(seat.playerId, {
          playerId: seat.playerId,
          playerName: seat.name,
          elo: seat.elo,
          tier: getRankTier(seat.elo),
          onlineWins: wins,
          onlinePlayed: played,
          winRate: Math.round((wins / played) * 100),
          bestStreak: streak,
          updatedAt: new Date().toISOString(),
        });
      }
    }

    // Update tournament match if linked
    if (room.tournamentId && room.tournamentMatchId) {
      const tour = tournaments.get(room.tournamentId);
      if (tour) {
        const match = tour.matches.find((m) => m.id === room.tournamentMatchId);
        if (match && match.status !== 'finished') {
          match.status = 'finished';
          if (room.winner === 'draw') {
            match.winnerId = 'draw';
          } else if (room.winner === 'red') {
            match.winnerId = match.redId;
          } else {
            match.winnerId = match.blackId;
          }

          const redP = tour.participants.find((p) => p.id === match.redId);
          const blackP = tour.participants.find((p) => p.id === match.blackId);
          if (redP && blackP) {
            if (room.winner === 'draw') {
              redP.draws += 1;
              blackP.draws += 1;
              redP.score += 0.5;
              blackP.score += 0.5;
            } else if (room.winner === 'red') {
              redP.wins += 1;
              redP.score += 1;
              blackP.losses += 1;
              if (tour.format === 'knockout') blackP.eliminated = true;
            } else {
              blackP.wins += 1;
              blackP.score += 1;
              redP.losses += 1;
              if (tour.format === 'knockout') redP.eliminated = true;
            }
          }
          advanceTournamentIfRoundComplete(tour);
          broadcastTournaments();
        }
      }
    }
  };

  const advanceTournamentIfRoundComplete = (tour: XiangqiTournament) => {
    const curRoundMatches = tour.matches.filter((m) => m.round === tour.currentRound);
    if (curRoundMatches.length === 0 || curRoundMatches.some((m) => m.status !== 'finished')) {
      return;
    }

    if (tour.format === 'round_robin') {
      const hasMoreRounds = tour.matches.some((m) => m.round > tour.currentRound);
      if (hasMoreRounds) {
        tour.currentRound += 1;
      } else {
        tour.status = 'completed';
      }
      return;
    }

    if (tour.format === 'knockout') {
      const alive = tour.participants.filter((p) => !p.eliminated);
      if (alive.length <= 1) {
        tour.status = 'completed';
        return;
      }
      const nextRound = tour.currentRound + 1;
      tour.currentRound = nextRound;
      for (let i = 0; i < alive.length; i += 2) {
        const a = alive[i];
        const b = alive[i + 1];
        if (!b) {
          tour.matches.push({
            id: `tm_${nextRound}_${i}`,
            round: nextRound,
            redId: a.id,
            blackId: null,
            winnerId: a.id,
            roomId: null,
            status: 'finished',
          });
          a.wins += 1;
          a.score += 1;
        } else {
          tour.matches.push({
            id: `tm_${nextRound}_${i}`,
            round: nextRound,
            redId: a.id,
            blackId: b.id,
            winnerId: null,
            roomId: null,
            status: 'pending',
          });
        }
      }
      return;
    }

    // Swiss system: max 3 rounds (or ceil(log2(n)))
    const maxSwissRounds = Math.min(5, Math.max(2, Math.ceil(Math.log2(tour.participants.length))));
    if (tour.currentRound >= maxSwissRounds) {
      tour.status = 'completed';
      return;
    }
    const nextRound = tour.currentRound + 1;
    tour.currentRound = nextRound;
    const sorted = [...tour.participants].sort((a, b) =>
      b.score !== a.score ? b.score - a.score : b.elo - a.elo
    );
    for (let i = 0; i < sorted.length; i += 2) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (!b) {
        tour.matches.push({
          id: `tm_${nextRound}_${i}`,
          round: nextRound,
          redId: a.id,
          blackId: null,
          winnerId: a.id,
          roomId: null,
          status: 'finished',
        });
        a.score += 1;
        a.wins += 1;
      } else {
        tour.matches.push({
          id: `tm_${nextRound}_${i}`,
          round: nextRound,
          redId: a.id,
          blackId: b.id,
          winnerId: null,
          roomId: null,
          status: 'pending',
        });
      }
    }
  };

  // REST Endpoints
  app.get('/api/xiangqi/rooms', (_req, res) => {
    const list: XiangqiRoomSummary[] = [];
    for (const room of rooms.values()) {
      if ((room.status === 'WAITING' && room.isPublic) || room.status === 'PLAYING') {
        list.push(toRoomSummary(room));
      }
    }
    list.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'WAITING' ? -1 : 1;
      return b.createdAt - a.createdAt;
    });
    res.json({ ok: true, rooms: list });
  });

  app.get('/api/xiangqi/online-machines', (_req, res) => {
    res.json({ ok: true, onlineMachines: getOnlineMachineKeys() });
  });

  app.get('/api/xiangqi/rooms/:roomId', (req, res) => {
    const code = String(req.params.roomId || '').trim().toUpperCase();
    if (!ROOM_ID_RE.test(code)) {
      res.status(400).json({ ok: false, message: 'Mã phòng không đúng định dạng.' });
      return;
    }
    const room = rooms.get(code);
    if (!room || room.status === 'CANCELLED') {
      res.status(404).json({ ok: false, message: `Không tìm thấy phòng "${code}" hoặc phòng đã đóng.` });
      return;
    }
    const summary = toRoomSummary(room);
    res.json({
      ok: true,
      room: summary,
      joinable: room.status === 'WAITING' && summary.playerCount < 2,
    });
  });

  app.get('/api/xiangqi/leaderboard', (_req, res) => {
    const entries = Array.from(onlineLeaderboard.values())
      .sort((a, b) => b.elo - a.elo)
      .slice(0, 50);
    res.json({ ok: true, leaderboard: entries });
  });

  app.get('/api/xiangqi/tournaments', (_req, res) => {
    const list = Array.from(tournaments.values()).sort((a, b) => b.createdAt - a.createdAt);
    res.json({ ok: true, tournaments: list });
  });

  const createInitializedRoom = (params: {
    hostPlayerId: string;
    hostName: string;
    hostElo: number;
    hostColor: XiangqiColor;
    hostMachineKey?: string | null;
    hostMachineName?: string | null;
    targetMachineKey?: string | null;
    targetMachineName?: string | null;
    isPublic: boolean;
    isQuickMatch: boolean;
    timeConfig: XiangqiTimeConfig;
    rulePreset: XiangqiRulePreset;
    tournamentId?: string;
    tournamentMatchId?: string;
  }): { room: InternalRoom; hostSeat: InternalSeat } => {
    const now = Date.now();
    const roomId = generateRoomCode(rooms);
    const board = createInitialXiangqiBoard();
    const baseMs = params.timeConfig.baseTimeSec !== null ? params.timeConfig.baseTimeSec * 1000 : null;
    const hostSeat: InternalSeat = {
      playerId: params.hostPlayerId,
      name: params.hostName,
      color: params.hostColor,
      elo: params.hostElo,
      machineKey: params.hostMachineKey ?? null,
      machineName: params.hostMachineName ?? null,
      connectionStatus: 'connected',
      lastSeenAt: now,
      rematchReady: false,
      timeRemainingMs: baseMs,
      seatToken: crypto.randomBytes(16).toString('hex'),
    };
    const initKey = getPositionKey(board, 'red');
    const room: InternalRoom = {
      roomId,
      hostPlayerId: params.hostPlayerId,
      isPublic: params.isPublic,
      isQuickMatch: params.isQuickMatch,
      tournamentId: params.tournamentId,
      tournamentMatchId: params.tournamentMatchId,
      rulePreset: params.rulePreset,
      timeConfig: params.timeConfig,
      status: 'WAITING',
      board,
      snapshots: [
        {
          board: cloneXiangqiBoard(board),
          turn: 'red',
          noCapturePlies: 0,
          redTimeMs: baseMs,
          blackTimeMs: baseMs,
        },
      ],
      currentTurn: 'red',
      moves: [],
      positionKeys: [initKey],
      noCapturePlies: 0,
      inCheckColor: null,
      checkingCoords: [],
      turnStartedAt: null,
      redTimeMs: baseMs,
      blackTimeMs: baseMs,
      winner: null,
      endReason: null,
      pendingRequest: null,
      players: { [params.hostColor]: hostSeat },
      targetMachineKey: params.targetMachineKey ?? null,
      targetMachineName: params.targetMachineName ?? null,
      createdAt: now,
      updatedAt: now,
      version: 1,
    };
    rooms.set(roomId, room);
    return { room, hostSeat };
  };

  const attachWebSocket = (httpServer: HttpServer) => {
    httpServer.on('upgrade', (req, socket, head) => {
      try {
        const url = new URL(req.url || '/', 'http://localhost');
        if (url.pathname !== '/ws/xiangqi') return;
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      } catch {
        socket.destroy();
      }
    });
  };

  wss.on('connection', (ws) => {
    const meta: ClientSessionMeta = {
      ws,
      playerId: null,
      playerName: null,
      elo: 1200,
      lockedMachineKey: null,
      lockedMachineName: null,
      roomId: null,
      isAlive: true,
    };
    clients.add(meta);

    sendJson(ws, {
      type: 'ws:connected',
      serverNow: Date.now(),
      onlineMachines: getOnlineMachineKeys(),
    });

    ws.on('pong', () => {
      meta.isAlive = true;
    });

    ws.on('message', (rawBuf) => {
      meta.isAlive = true;
      let msg: Record<string, unknown>;
      try {
        const text = typeof rawBuf === 'string' ? rawBuf : rawBuf.toString('utf8');
        if (text.length > 16_384) {
          sendError(ws, 'PAYLOAD_TOO_LARGE', 'Dữ liệu vượt quá giới hạn.');
          return;
        }
        msg = JSON.parse(text) as Record<string, unknown>;
      } catch {
        sendError(ws, 'BAD_JSON', 'Dữ liệu gói tin không hợp lệ.');
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;
      const now = Date.now();

      switch (msg.type) {
        case 'ping': {
          meta.isAlive = true;
          sendJson(ws, { type: 'pong', serverNow: now });
          break;
        }

        case 'presence:register': {
          const prevLockedKey = meta.lockedMachineKey;
          const pid =
            typeof msg.playerId === 'string' && PLAYER_ID_RE.test(msg.playerId.trim())
              ? msg.playerId.trim()
              : null;
          meta.playerId = pid;
          meta.playerName = sanitizeName(msg.playerName, 'Kỳ thủ');
          meta.elo = sanitizeElo(msg.elo);
          meta.lockedMachineKey = sanitizeMachineKey(msg.lockedMachineKey);
          meta.lockedMachineName = sanitizeMachineName(msg.lockedMachineName);

          if (prevLockedKey !== meta.lockedMachineKey) {
            broadcastOnlineMachines();
          } else {
            sendJson(ws, {
              type: 'presence:machines',
              onlineMachines: getOnlineMachineKeys(),
            });
          }

          if (meta.lockedMachineKey) {
            for (const inv of invites.values()) {
              if (inv.targetMachineKey === meta.lockedMachineKey && inv.expiresAt > now) {
                const targetRoom = rooms.get(inv.roomId);
                if (
                  targetRoom &&
                  targetRoom.status === 'WAITING' &&
                  inv.fromMachineKey !== meta.lockedMachineKey
                ) {
                  sendJson(ws, { type: 'invite:incoming', invite: inv });
                }
              }
            }
          }
          break;
        }

        case 'room:create': {
          const pid =
            typeof msg.playerId === 'string' && PLAYER_ID_RE.test(msg.playerId.trim())
              ? msg.playerId.trim()
              : null;
          if (!pid) {
            sendError(ws, 'INVALID_PLAYER', 'Mã người chơi không hợp lệ.');
            return;
          }
          const playerName = sanitizeName(msg.playerName, 'Chủ phòng');
          const elo = sanitizeElo(msg.elo);
          const hostColor: XiangqiColor = msg.preferredColor === 'black' ? 'black' : 'red';
          const isPublic = msg.isPublic !== false;
          const timeConfig = sanitizeTimeConfig(msg.timeConfig);
          const rulePreset = sanitizeRulePreset(msg.rulePreset);
          const fromMachineKey = sanitizeMachineKey(msg.fromMachineKey) ?? meta.lockedMachineKey;
          const fromMachineName = sanitizeMachineName(msg.fromMachineName) ?? meta.lockedMachineName;
          const targetMachineKey = sanitizeMachineKey(msg.targetMachineKey);
          const targetMachineName = sanitizeMachineName(msg.targetMachineName);

          if (meta.roomId) {
            const prev = rooms.get(meta.roomId);
            if (prev && prev.status === 'WAITING' && prev.hostPlayerId === pid) {
              prev.status = 'CANCELLED';
              prev.updatedAt = now;
              cancelInvitesForRoom(prev.roomId, prev.targetMachineKey);
              broadcastRoomState(prev, 'room:cancelled');
              rooms.delete(prev.roomId);
            }
          }

          meta.playerId = pid;
          meta.playerName = playerName;
          meta.elo = elo;

          const { room, hostSeat } = createInitializedRoom({
            hostPlayerId: pid,
            hostName: playerName,
            hostElo: elo,
            hostColor,
            hostMachineKey: fromMachineKey,
            hostMachineName: fromMachineName,
            targetMachineKey,
            targetMachineName,
            isPublic,
            isQuickMatch: false,
            timeConfig,
            rulePreset,
          });
          meta.roomId = room.roomId;

          sendJson(ws, {
            type: 'room:joined',
            room: toPublicRoomState(room, now),
            yourColor: hostSeat.color,
            seatToken: hostSeat.seatToken,
            playerId: pid,
          });

          if (targetMachineKey && targetMachineName) {
            const invite: XiangqiMachineInvite = {
              inviteId: `inv_${crypto.randomBytes(6).toString('hex')}`,
              roomId: room.roomId,
              fromPlayerName: playerName,
              fromMachineKey: fromMachineKey || 'WORKSTATION',
              fromMachineName: fromMachineName || 'Máy trạm khác',
              targetMachineKey,
              targetMachineName,
              timeConfig,
              rulePreset,
              createdAt: now,
              expiresAt: now + INVITE_TTL_MS,
            };
            invites.set(invite.inviteId, invite);
            broadcastToMachine(targetMachineKey, {
              type: 'invite:incoming',
              invite,
            });
          }
          break;
        }

        case 'room:join': {
          const pid =
            typeof msg.playerId === 'string' && PLAYER_ID_RE.test(msg.playerId.trim())
              ? msg.playerId.trim()
              : null;
          const roomCode =
            typeof msg.roomId === 'string' ? msg.roomId.trim().toUpperCase() : '';
          if (!pid || !ROOM_ID_RE.test(roomCode)) {
            sendError(ws, 'INVALID_JOIN', 'Mã phòng hoặc người chơi không hợp lệ.');
            return;
          }

          const room = rooms.get(roomCode);
          if (!room || room.status === 'CANCELLED') {
            sendError(ws, 'ROOM_NOT_FOUND', `Phòng "${roomCode}" không tồn tại hoặc đã đóng.`);
            return;
          }

          if (meta.roomId && meta.roomId !== roomCode) {
            const prev = rooms.get(meta.roomId);
            if (prev && prev.status === 'WAITING' && prev.hostPlayerId === pid) {
              prev.status = 'CANCELLED';
              prev.updatedAt = now;
              cancelInvitesForRoom(prev.roomId, prev.targetMachineKey);
              broadcastRoomState(prev, 'room:cancelled');
              rooms.delete(prev.roomId);
            }
          }

          const machineKey = sanitizeMachineKey(msg.machineKey) ?? meta.lockedMachineKey;
          const machineName = sanitizeMachineName(msg.machineName) ?? meta.lockedMachineName;

          const existingSeat = findSeatByPlayerId(room, pid);
          if (existingSeat) {
            existingSeat.connectionStatus = 'connected';
            existingSeat.leftRoom = false;
            existingSeat.lastSeenAt = now;
            if (machineKey) existingSeat.machineKey = machineKey;
            if (machineName) existingSeat.machineName = machineName;
            meta.playerId = pid;
            meta.roomId = room.roomId;
            sendJson(ws, {
              type: 'room:joined',
              room: toPublicRoomState(room, now),
              yourColor: existingSeat.color,
              seatToken: existingSeat.seatToken,
              playerId: pid,
            });
            broadcastRoomState(room, 'room:state', ws);
            return;
          }

          if (room.status !== 'WAITING') {
            sendError(ws, 'ROOM_STARTED', 'Phòng này đã bắt đầu hoặc đã kết thúc.');
            return;
          }

          const openColor: XiangqiColor | null = !room.players.red
            ? 'red'
            : !room.players.black
            ? 'black'
            : null;
          if (!openColor) {
            sendError(ws, 'ROOM_FULL', 'Phòng đã đủ 2 kỳ thủ.');
            return;
          }

          const playerName = sanitizeName(msg.playerName, 'Khách');
          const elo = sanitizeElo(msg.elo);
          const guestSeat: InternalSeat = {
            playerId: pid,
            name: playerName,
            color: openColor,
            elo,
            machineKey,
            machineName,
            connectionStatus: 'connected',
            lastSeenAt: now,
            rematchReady: false,
            timeRemainingMs: openColor === 'red' ? room.redTimeMs : room.blackTimeMs,
            seatToken: crypto.randomBytes(16).toString('hex'),
          };
          room.players[openColor] = guestSeat;
          room.status = 'PLAYING';
          room.currentTurn = 'red';
          room.turnStartedAt = now;
          room.updatedAt = now;
          room.version += 1;

          cancelInvitesForRoom(room.roomId, room.targetMachineKey);

          meta.playerId = pid;
          meta.playerName = playerName;
          meta.elo = elo;
          meta.roomId = room.roomId;

          sendJson(ws, {
            type: 'room:joined',
            room: toPublicRoomState(room, now),
            yourColor: guestSeat.color,
            seatToken: guestSeat.seatToken,
            playerId: pid,
          });
          broadcastRoomState(room, 'room:state', ws);
          break;
        }

        case 'room:rejoin': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          if (!found) {
            sendError(ws, 'REJOIN_EXPIRED', 'Phiên đấu cũ đã kết thúc hoặc hết hạn.');
            return;
          }
          const { room, seat } = found;
          seat.connectionStatus = 'connected';
          seat.leftRoom = false;
          seat.lastSeenAt = now;
          meta.playerId = seat.playerId;
          meta.playerName = seat.name;
          meta.elo = seat.elo;
          meta.roomId = room.roomId;

          sendJson(ws, {
            type: 'room:joined',
            room: toPublicRoomState(room, now),
            yourColor: seat.color,
            seatToken: seat.seatToken,
            playerId: seat.playerId,
          });
          broadcastRoomState(room, 'room:state', ws);
          break;
        }

        case 'quickmatch:join': {
          const pid =
            typeof msg.playerId === 'string' && PLAYER_ID_RE.test(msg.playerId.trim())
              ? msg.playerId.trim()
              : null;
          if (!pid) {
            sendError(ws, 'INVALID_PLAYER', 'Mã người chơi không hợp lệ.');
            return;
          }
          const playerName = sanitizeName(msg.playerName, 'Kỳ thủ');
          const elo = sanitizeElo(msg.elo);
          const timeConfig = sanitizeTimeConfig(msg.timeConfig);
          const rulePreset = sanitizeRulePreset(msg.rulePreset);

          meta.playerId = pid;
          meta.playerName = playerName;
          meta.elo = elo;

          // Purge stale / disconnected entries from quickQueue before matching
          for (let i = quickQueue.length - 1; i >= 0; i--) {
            const q = quickQueue[i];
            const hasLiveSocket = Array.from(clients).some(
              (c) => c.playerId === q.playerId && c.ws.readyState === WebSocket.OPEN
            );
            if (q.playerId === pid || !hasLiveSocket) {
              quickQueue.splice(i, 1);
            }
          }

          // Find waiting human opponent with matching time preset and live open socket
          const matchIdx = quickQueue.findIndex(
            (q) =>
              q.playerId !== pid &&
              q.timeConfig.preset === timeConfig.preset &&
              Array.from(clients).some(
                (c) => c.playerId === q.playerId && c.ws.readyState === WebSocket.OPEN
              )
          );

          if (matchIdx === -1) {
            quickQueue.push({
              playerId: pid,
              playerName,
              elo,
              timeConfig,
              rulePreset,
              enqueuedAt: now,
            });
            sendJson(ws, {
              type: 'quickmatch:searching',
              queueCount: quickQueue.length,
            });
            break;
          }

          const opponent = quickQueue.splice(matchIdx, 1)[0];
          const hostIsRed = crypto.randomInt(0, 2) === 0;
          const { room, hostSeat } = createInitializedRoom({
            hostPlayerId: opponent.playerId,
            hostName: opponent.playerName,
            hostElo: opponent.elo,
            hostColor: hostIsRed ? 'red' : 'black',
            isPublic: false,
            isQuickMatch: true,
            timeConfig: opponent.timeConfig,
            rulePreset: opponent.rulePreset,
          });

          const guestColor = oppositeXiangqiColor(hostSeat.color);
          const guestSeat: InternalSeat = {
            playerId: pid,
            name: playerName,
            color: guestColor,
            elo,
            connectionStatus: 'connected',
            lastSeenAt: now,
            rematchReady: false,
            timeRemainingMs: guestColor === 'red' ? room.redTimeMs : room.blackTimeMs,
            seatToken: crypto.randomBytes(16).toString('hex'),
          };
          room.players[guestColor] = guestSeat;
          room.status = 'PLAYING';
          room.currentTurn = 'red';
          room.turnStartedAt = now;
          room.updatedAt = now;
          room.version += 1;

          meta.roomId = room.roomId;

          const oppClient = Array.from(clients).find(
            (c) => c.playerId === opponent.playerId && c.ws.readyState === WebSocket.OPEN
          );
          const excludedSockets = new Set<WebSocket>([ws]);
          if (oppClient) {
            oppClient.roomId = room.roomId;
            excludedSockets.add(oppClient.ws);
            sendJson(oppClient.ws, {
              type: 'room:joined',
              room: toPublicRoomState(room, now),
              yourColor: hostSeat.color,
              seatToken: hostSeat.seatToken,
              playerId: hostSeat.playerId,
            });
          }

          sendJson(ws, {
            type: 'room:joined',
            room: toPublicRoomState(room, now),
            yourColor: guestSeat.color,
            seatToken: guestSeat.seatToken,
            playerId: guestSeat.playerId,
          });
          broadcastRoomState(room, 'room:state', excludedSockets);
          break;
        }

        case 'quickmatch:cancel': {
          const pid =
            typeof msg.playerId === 'string' ? msg.playerId.trim() : meta.playerId;
          if (pid) {
            const idx = quickQueue.findIndex((q) => q.playerId === pid);
            if (idx >= 0) quickQueue.splice(idx, 1);
          }
          sendJson(ws, { type: 'quickmatch:cancelled' });
          break;
        }

        case 'move:place': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          if (!found) {
            sendError(ws, 'NOT_IN_ROOM', 'Phiên phòng đấu không hợp lệ.');
            return;
          }
          const { room, seat } = found;
          if (room.status !== 'PLAYING') {
            sendError(ws, 'GAME_NOT_ACTIVE', 'Ván đấu chưa bắt đầu hoặc đã kết thúc.');
            return;
          }
          if (room.currentTurn !== seat.color) {
            sendError(ws, 'NOT_YOUR_TURN', 'Chưa đến lượt đi của bạn.');
            return;
          }

          const from = msg.from as XiangqiCoord | undefined;
          const to = msg.to as XiangqiCoord | undefined;
          if (
            !from ||
            !to ||
            !isWithinBoard(Number(from.row), Number(from.col)) ||
            !isWithinBoard(Number(to.row), Number(to.col))
          ) {
            sendError(ws, 'INVALID_COORD', 'Tọa độ nước đi không hợp lệ.');
            return;
          }
          const fromCoord = { row: Number(from.row), col: Number(from.col) };
          const toCoord = { row: Number(to.row), col: Number(to.col) };

          if (!isLegalXiangqiMove(room.board, fromCoord, toCoord, seat.color)) {
            sendError(ws, 'ILLEGAL_MOVE', 'Nước đi vi phạm luật cờ tướng.');
            return;
          }

          // Deduct elapsed server clock + apply increment/Fischer if configured
          const elapsedMs =
            room.turnStartedAt !== null ? Math.max(0, now - room.turnStartedAt) : 0;
          if (seat.color === 'red' && room.redTimeMs !== null) {
            room.redTimeMs = Math.max(0, room.redTimeMs - elapsedMs);
            if (room.redTimeMs <= 0) {
              room.status = 'FINISHED';
              room.winner = 'black';
              room.endReason = 'timeout';
              room.turnStartedAt = null;
              room.updatedAt = now;
              room.version += 1;
              applyOnlineRatingsAndTournament(room);
              broadcastRoomState(room);
              return;
            }
            if (room.timeConfig.incrementMode !== 'none') {
              room.redTimeMs += room.timeConfig.incrementSec * 1000;
            }
          } else if (seat.color === 'black' && room.blackTimeMs !== null) {
            room.blackTimeMs = Math.max(0, room.blackTimeMs - elapsedMs);
            if (room.blackTimeMs <= 0) {
              room.status = 'FINISHED';
              room.winner = 'red';
              room.endReason = 'timeout';
              room.turnStartedAt = null;
              room.updatedAt = now;
              room.version += 1;
              applyOnlineRatingsAndTournament(room);
              broadcastRoomState(room);
              return;
            }
            if (room.timeConfig.incrementMode !== 'none') {
              room.blackTimeMs += room.timeConfig.incrementSec * 1000;
            }
          }

          const boardBefore = cloneXiangqiBoard(room.board);
          const movingPiece = boardBefore[fromCoord.row][fromCoord.col]!;
          const notation = formatMoveNotationVN(boardBefore, {
            from: fromCoord,
            to: toCoord,
          });
          const captured = applyMoveMutate(room.board, fromCoord, toCoord);
          const nextTurn = oppositeXiangqiColor(seat.color);
          const inCheckAfter = isInCheck(room.board, nextTurn);

          const nextNoCapturePlies = captured ? 0 : room.noCapturePlies + 1;
          const posKey = getPositionKey(room.board, nextTurn);
          // Also reference Zobrist hash cleanly for server integrity
          void computeZobristHash(room.board, nextTurn);

          const moveRec: XiangqiMoveRecord = {
            moveIndex: room.moves.length + 1,
            color: seat.color,
            pieceType: movingPiece.type,
            from: fromCoord,
            to: toCoord,
            captured,
            ucci: moveToUcci({ from: fromCoord, to: toCoord }),
            notation,
            inCheckAfter,
            elapsedMoveMs: elapsedMs,
            at: now,
          };

          room.moves.push(moveRec);
          room.positionKeys.push(posKey);
          room.noCapturePlies = nextNoCapturePlies;
          room.currentTurn = nextTurn;
          room.pendingRequest = null;
          room.snapshots.push({
            board: cloneXiangqiBoard(room.board),
            turn: nextTurn,
            noCapturePlies: nextNoCapturePlies,
            redTimeMs: room.redTimeMs,
            blackTimeMs: room.blackTimeMs,
          });

          const statusEval = evaluateGameStatus({
            board: room.board,
            nextTurn,
            positionKeys: room.positionKeys,
            moveRecords: room.moves,
            noCapturePlies: room.noCapturePlies,
            rulePreset: room.rulePreset,
          });

          room.inCheckColor = statusEval.inCheck ? nextTurn : null;
          room.checkingCoords = statusEval.checkingCoords;

          if (statusEval.finished) {
            room.status = 'FINISHED';
            room.winner = statusEval.winner;
            room.endReason = statusEval.endReason;
            room.turnStartedAt = null;
            applyOnlineRatingsAndTournament(room);
          } else {
            room.turnStartedAt = now;
          }

          seat.lastSeenAt = now;
          seat.connectionStatus = 'connected';
          room.updatedAt = now;
          room.version += 1;
          broadcastRoomState(room);
          break;
        }

        case 'draw:offer': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          if (!found) return;
          const { room, seat } = found;
          if (room.status !== 'PLAYING') return;
          room.pendingRequest = {
            type: 'draw',
            fromColor: seat.color,
            fromName: seat.name,
            createdAt: now,
          };
          room.updatedAt = now;
          room.version += 1;
          broadcastRoomState(room);
          break;
        }

        case 'undo:request': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          if (!found) return;
          const { room, seat } = found;
          if (room.status !== 'PLAYING' || room.moves.length === 0) return;
          room.pendingRequest = {
            type: 'undo',
            fromColor: seat.color,
            fromName: seat.name,
            createdAt: now,
          };
          room.updatedAt = now;
          room.version += 1;
          broadcastRoomState(room);
          break;
        }

        case 'request:respond': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          if (!found) return;
          const { room, seat } = found;
          if (room.status !== 'PLAYING' || !room.pendingRequest) return;
          if (room.pendingRequest.fromColor === seat.color) return;

          const accepted = Boolean(msg.accept);
          const reqType = room.pendingRequest.type;
          room.pendingRequest = null;

          if (accepted) {
            if (reqType === 'draw') {
              room.status = 'FINISHED';
              room.winner = 'draw';
              room.endReason = 'draw_agreement';
              room.turnStartedAt = null;
              applyOnlineRatingsAndTournament(room);
            } else if (reqType === 'undo' && room.snapshots.length > 1) {
              room.snapshots.pop();
              room.moves.pop();
              room.positionKeys.pop();
              const prevSnap = room.snapshots[room.snapshots.length - 1];
              room.board = cloneXiangqiBoard(prevSnap.board);
              room.currentTurn = prevSnap.turn;
              room.noCapturePlies = prevSnap.noCapturePlies;
              room.redTimeMs = prevSnap.redTimeMs;
              room.blackTimeMs = prevSnap.blackTimeMs;
              const checkCoords = getCheckingPieces(room.board, room.currentTurn);
              room.inCheckColor = checkCoords.length > 0 ? room.currentTurn : null;
              room.checkingCoords = checkCoords;
              room.turnStartedAt = now;
            }
          }

          room.updatedAt = now;
          room.version += 1;
          broadcastRoomState(room);
          break;
        }

        case 'room:resign': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          if (!found) return;
          const { room, seat } = found;
          if (room.status !== 'PLAYING') return;
          room.status = 'FINISHED';
          room.winner = oppositeXiangqiColor(seat.color);
          room.endReason = 'resign';
          room.turnStartedAt = null;
          room.pendingRequest = null;
          room.updatedAt = now;
          room.version += 1;
          applyOnlineRatingsAndTournament(room);
          broadcastRoomState(room);
          break;
        }

        case 'room:cancel': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          if (!found) return;
          const { room, seat } = found;
          if (room.status === 'WAITING' && room.hostPlayerId === seat.playerId) {
            room.status = 'CANCELLED';
            room.updatedAt = now;
            cancelInvitesForRoom(room.roomId, room.targetMachineKey);
            broadcastRoomState(room, 'room:cancelled');
            rooms.delete(room.roomId);
          }
          meta.roomId = null;
          break;
        }

        case 'room:leave': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          meta.roomId = null;
          if (!found) return;
          const { room, seat } = found;
          if (room.status === 'WAITING') {
            if (room.hostPlayerId === seat.playerId) {
              room.status = 'CANCELLED';
              cancelInvitesForRoom(room.roomId, room.targetMachineKey);
              broadcastRoomState(room, 'room:cancelled');
              rooms.delete(room.roomId);
            } else {
              delete room.players[seat.color];
              room.updatedAt = now;
              room.version += 1;
              broadcastRoomState(room);
            }
          } else if (room.status === 'PLAYING') {
            room.status = 'FINISHED';
            room.winner = oppositeXiangqiColor(seat.color);
            room.endReason = 'resign';
            room.turnStartedAt = null;
            seat.connectionStatus = 'disconnected';
            seat.leftRoom = true;
            seat.rematchReady = false;
            room.updatedAt = now;
            room.version += 1;
            applyOnlineRatingsAndTournament(room);
            broadcastRoomState(room);
          } else if (room.status === 'FINISHED') {
            seat.connectionStatus = 'disconnected';
            seat.leftRoom = true;
            seat.rematchReady = false;
            room.updatedAt = now;
            room.version += 1;
            broadcastRoomState(room);
          }
          break;
        }

        case 'room:rematch': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          if (!found) return;
          const { room, seat } = found;
          if (room.status !== 'FINISHED' || !room.players.red || !room.players.black) {
            return;
          }
          const oppSeat = room.players[oppositeXiangqiColor(seat.color)];
          if (oppSeat?.leftRoom) {
            sendError(ws, 'OPPONENT_LEFT', 'Đối thủ đã rời khỏi phòng đấu.');
            return;
          }
          seat.rematchReady = true;
          seat.leftRoom = false;
          seat.lastSeenAt = now;
          room.updatedAt = now;
          room.version += 1;

          if (room.players.red.rematchReady && room.players.black.rematchReady) {
            const oldRed = room.players.red;
            const oldBlack = room.players.black;
            oldRed.color = 'black';
            oldRed.rematchReady = false;
            oldRed.leftRoom = false;
            oldBlack.color = 'red';
            oldBlack.rematchReady = false;
            oldBlack.leftRoom = false;
            room.players = { red: oldBlack, black: oldRed };

            const baseMs =
              room.timeConfig.baseTimeSec !== null ? room.timeConfig.baseTimeSec * 1000 : null;
            room.board = createInitialXiangqiBoard();
            room.currentTurn = 'red';
            room.moves = [];
            room.positionKeys = [getPositionKey(room.board, 'red')];
            room.noCapturePlies = 0;
            room.inCheckColor = null;
            room.checkingCoords = [];
            room.redTimeMs = baseMs;
            room.blackTimeMs = baseMs;
            room.snapshots = [
              {
                board: cloneXiangqiBoard(room.board),
                turn: 'red',
                noCapturePlies: 0,
                redTimeMs: baseMs,
                blackTimeMs: baseMs,
              },
            ];
            room.status = 'PLAYING';
            room.turnStartedAt = now;
            room.winner = null;
            room.endReason = null;
            room.pendingRequest = null;
            room.version += 1;

            for (const c of clients) {
              if (c.roomId === room.roomId && c.ws.readyState === WebSocket.OPEN) {
                const cSeat = c.playerId ? findSeatByPlayerId(room, c.playerId) : null;
                if (cSeat) {
                  sendJson(c.ws, {
                    type: 'room:joined',
                    room: toPublicRoomState(room, now),
                    yourColor: cSeat.color,
                    seatToken: cSeat.seatToken,
                    playerId: cSeat.playerId,
                  });
                }
              }
            }
          } else {
            broadcastRoomState(room);
          }
          break;
        }

        // ===== Online Tournaments =====
        case 'tournament:create': {
          const pid =
            typeof msg.playerId === 'string' && PLAYER_ID_RE.test(msg.playerId.trim())
              ? msg.playerId.trim()
              : null;
          if (!pid) return;
          const title = sanitizeName(msg.title, 'Giải Cờ Tướng Online');
          const format: XiangqiTournamentFormat =
            msg.format === 'round_robin' || msg.format === 'swiss' ? msg.format : 'knockout';
          const maxPlayers = Math.max(4, Math.min(16, Number(msg.maxPlayers) || 8));
          const timeConfig = sanitizeTimeConfig(msg.timeConfig);
          const id = `TRN_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
          const hostName = sanitizeName(msg.playerName, 'Kỳ thủ');
          const hostElo = sanitizeElo(msg.elo);

          const tournament: XiangqiTournament = {
            id,
            title,
            format,
            status: 'open',
            maxPlayers,
            hostPlayerId: pid,
            timeConfig,
            participants: [
              {
                id: pid,
                name: hostName,
                elo: hostElo,
                score: 0,
                wins: 0,
                draws: 0,
                losses: 0,
                buchholz: 0,
                eliminated: false,
              },
            ],
            matches: [],
            currentRound: 0,
            createdAt: now,
          };
          tournaments.set(id, tournament);
          broadcastTournaments();
          break;
        }

        case 'tournament:join': {
          const pid =
            typeof msg.playerId === 'string' && PLAYER_ID_RE.test(msg.playerId.trim())
              ? msg.playerId.trim()
              : null;
          const tid = typeof msg.tournamentId === 'string' ? msg.tournamentId.trim() : '';
          const tour = tournaments.get(tid);
          if (!pid || !tour || tour.status !== 'open') return;
          if (tour.participants.some((p) => p.id === pid)) return;
          if (tour.participants.length >= tour.maxPlayers) return;

          tour.participants.push({
            id: pid,
            name: sanitizeName(msg.playerName, 'Kỳ thủ'),
            elo: sanitizeElo(msg.elo),
            score: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            buchholz: 0,
            eliminated: false,
          });
          broadcastTournaments();
          break;
        }

        case 'tournament:start': {
          const pid = typeof msg.playerId === 'string' ? msg.playerId.trim() : '';
          const tid = typeof msg.tournamentId === 'string' ? msg.tournamentId.trim() : '';
          const tour = tournaments.get(tid);
          if (!tour || tour.hostPlayerId !== pid || tour.status !== 'open') return;
          if (tour.participants.length < 2) {
            sendError(ws, 'TOURNAMENT_NEED_PLAYERS', 'Cần ít nhất 2 kỳ thủ để bắt đầu giải đấu.');
            return;
          }

          tour.status = 'in_progress';
          tour.currentRound = 1;
          const list = [...tour.participants];

          if (tour.format === 'round_robin') {
            // Circle method round-robin pairing
            const players = [...list];
            if (players.length % 2 === 1) {
              players.push({
                id: '__BYE__',
                name: 'BYE',
                elo: 0,
                score: 0,
                wins: 0,
                draws: 0,
                losses: 0,
                buchholz: 0,
                eliminated: false,
              });
            }
            const n = players.length;
            const rounds = n - 1;
            const half = n / 2;
            const rot = [...players];
            for (let r = 1; r <= rounds; r++) {
              for (let i = 0; i < half; i++) {
                const a = rot[i];
                const b = rot[n - 1 - i];
                if (a.id === '__BYE__' || b.id === '__BYE__') continue;
                tour.matches.push({
                  id: `tm_${r}_${i}`,
                  round: r,
                  redId: r % 2 === 1 ? a.id : b.id,
                  blackId: r % 2 === 1 ? b.id : a.id,
                  winnerId: null,
                  roomId: null,
                  status: 'pending',
                });
              }
              const fixed = rot[0];
              const tail = rot.pop()!;
              rot.splice(1, 0, tail);
              rot[0] = fixed;
            }
          } else {
            for (let i = 0; i < list.length; i += 2) {
              const a = list[i];
              const b = list[i + 1];
              if (!b) {
                tour.matches.push({
                  id: `tm_1_${i}`,
                  round: 1,
                  redId: a.id,
                  blackId: null,
                  winnerId: a.id,
                  roomId: null,
                  status: 'finished',
                });
                a.wins += 1;
                a.score += 1;
              } else {
                tour.matches.push({
                  id: `tm_1_${i}`,
                  round: 1,
                  redId: a.id,
                  blackId: b.id,
                  winnerId: null,
                  roomId: null,
                  status: 'pending',
                });
              }
            }
          }
          broadcastTournaments();
          break;
        }

        case 'tournament:launch_match': {
          const pid = typeof msg.playerId === 'string' ? msg.playerId.trim() : '';
          const tid = typeof msg.tournamentId === 'string' ? msg.tournamentId.trim() : '';
          const mid = typeof msg.matchId === 'string' ? msg.matchId.trim() : '';
          const tour = tournaments.get(tid);
          if (!tour) return;
          const match = tour.matches.find((m) => m.id === mid);
          if (!match || !match.redId || !match.blackId) return;
          if (pid !== match.redId && pid !== match.blackId) return;

          if (match.roomId && rooms.has(match.roomId)) {
            const existingRoom = rooms.get(match.roomId)!;
            const seat = findSeatByPlayerId(existingRoom, pid);
            if (seat) {
              meta.roomId = existingRoom.roomId;
              sendJson(ws, {
                type: 'room:joined',
                room: toPublicRoomState(existingRoom, now),
                yourColor: seat.color,
                seatToken: seat.seatToken,
                playerId: pid,
              });
            }
            return;
          }

          const redP = tour.participants.find((p) => p.id === match.redId)!;
          const blackP = tour.participants.find((p) => p.id === match.blackId)!;
          const { room, hostSeat } = createInitializedRoom({
            hostPlayerId: redP.id,
            hostName: redP.name,
            hostElo: redP.elo,
            hostColor: 'red',
            isPublic: false,
            isQuickMatch: false,
            timeConfig: tour.timeConfig,
            rulePreset: 'international',
            tournamentId: tour.id,
            tournamentMatchId: match.id,
          });
          const blackSeat: InternalSeat = {
            playerId: blackP.id,
            name: blackP.name,
            color: 'black',
            elo: blackP.elo,
            connectionStatus: 'connected',
            lastSeenAt: now,
            rematchReady: false,
            timeRemainingMs: room.blackTimeMs,
            seatToken: crypto.randomBytes(16).toString('hex'),
          };
          room.players.black = blackSeat;
          room.status = 'PLAYING';
          room.currentTurn = 'red';
          room.turnStartedAt = now;
          match.roomId = room.roomId;
          match.status = 'active';
          broadcastTournaments();

          for (const seat of [hostSeat, blackSeat]) {
            const client = Array.from(clients).find(
              (c) => c.playerId === seat.playerId && c.ws.readyState === WebSocket.OPEN
            );
            if (client) {
              client.roomId = room.roomId;
              sendJson(client.ws, {
                type: 'room:joined',
                room: toPublicRoomState(room, now),
                yourColor: seat.color,
                seatToken: seat.seatToken,
                playerId: seat.playerId,
              });
            }
          }
          break;
        }
        case 'invite:decline': {
          const inviteId = typeof msg.inviteId === 'string' ? msg.inviteId.trim() : '';
          const inv = invites.get(inviteId);
          if (inv) {
            invites.delete(inviteId);
            const room = rooms.get(inv.roomId);
            if (room) {
              for (const c of clients) {
                if (c.roomId === room.roomId && c.ws.readyState === WebSocket.OPEN) {
                  sendJson(c.ws, {
                    type: 'invite:declined',
                    roomId: room.roomId,
                    targetMachineName: inv.targetMachineName,
                  });
                }
              }
            }
          }
          break;
        }
      }
    });

    ws.on('close', () => {
      clients.delete(meta);
      if (meta.lockedMachineKey) {
        broadcastOnlineMachines();
      }
      if (meta.playerId) {
        const qIdx = quickQueue.findIndex((q) => q.playerId === meta.playerId);
        if (qIdx >= 0) quickQueue.splice(qIdx, 1);
      }
      if (!meta.roomId || !meta.playerId) return;
      const room = rooms.get(meta.roomId);
      if (!room) return;

      const hasOther = Array.from(clients).some(
        (c) =>
          c.roomId === meta.roomId &&
          c.playerId === meta.playerId &&
          c.ws.readyState === WebSocket.OPEN
      );
      if (hasOther) return;

      const seat = findSeatByPlayerId(room, meta.playerId);
      if (!seat) return;
      seat.connectionStatus = 'disconnected';
      seat.lastSeenAt = Date.now();
      room.updatedAt = Date.now();
      room.version += 1;
      broadcastRoomState(room);
    });
  });

  // 1s Server-authoritative clock timeout + disconnect grace check + room GC
  const intervalId = setInterval(() => {
    const now = Date.now();

    for (const [inviteId, inv] of invites.entries()) {
      if (inv.expiresAt <= now) {
        invites.delete(inviteId);
      }
    }

    for (const [roomId, room] of rooms.entries()) {
      if (room.status === 'PLAYING') {
        const clocks = computeLiveClocks(room, now);
        if (room.currentTurn === 'red' && clocks.redTimeMs !== null && clocks.redTimeMs <= 0) {
          room.redTimeMs = 0;
          room.status = 'FINISHED';
          room.winner = 'black';
          room.endReason = 'timeout';
          room.turnStartedAt = null;
          room.updatedAt = now;
          room.version += 1;
          applyOnlineRatingsAndTournament(room);
          broadcastRoomState(room);
          continue;
        }
        if (room.currentTurn === 'black' && clocks.blackTimeMs !== null && clocks.blackTimeMs <= 0) {
          room.blackTimeMs = 0;
          room.status = 'FINISHED';
          room.winner = 'red';
          room.endReason = 'timeout';
          room.turnStartedAt = null;
          room.updatedAt = now;
          room.version += 1;
          applyOnlineRatingsAndTournament(room);
          broadcastRoomState(room);
          continue;
        }

        const graceMs = (room.timeConfig.reconnectGraceSec || 120) * 1000;
        const seats = [room.players.red, room.players.black].filter(
          (s): s is InternalSeat => Boolean(s)
        );
        for (const s of seats) {
          if (s.connectionStatus === 'disconnected' && now - s.lastSeenAt >= graceMs) {
            room.status = 'FINISHED';
            room.winner = oppositeXiangqiColor(s.color);
            room.endReason = 'forfeit';
            room.turnStartedAt = null;
            room.updatedAt = now;
            room.version += 1;
            applyOnlineRatingsAndTournament(room);
            broadcastRoomState(room);
            break;
          }
        }
      } else if (room.status === 'WAITING' && now - room.updatedAt >= WAITING_ROOM_TTL_MS) {
        room.status = 'CANCELLED';
        cancelInvitesForRoom(room.roomId, room.targetMachineKey);
        broadcastRoomState(room, 'room:cancelled');
        rooms.delete(roomId);
      } else if (
        (room.status === 'FINISHED' || room.status === 'CANCELLED') &&
        now - room.updatedAt >= FINISHED_ROOM_TTL_MS
      ) {
        rooms.delete(roomId);
      }
    }
  }, 1000);
  intervalId.unref();

  const pingId = setInterval(() => {
    for (const c of clients) {
      if (!c.isAlive) {
        c.ws.terminate();
        continue;
      }
      c.isAlive = false;
      if (c.ws.readyState === WebSocket.OPEN) c.ws.ping();
    }
  }, 25_000);
  pingId.unref();

  return { attachWebSocket };
}
