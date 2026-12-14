import crypto from 'crypto';
import type { Express } from 'express';
import type { Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import {
  checkWinnerAt,
  createEmptyBoard,
  isBoardFull,
  isValidCoord,
  oppositeMark,
  sanitizeBoardSize,
  sanitizeBoardTheme,
  sanitizeWinRule,
} from '../relax/gomoku/GomokuEngine';
import type {
  GomokuBoardSize,
  GomokuBoardTheme,
  GomokuCell,
  GomokuCoord,
  GomokuMachineInvite,
  GomokuMark,
  GomokuMove,
  GomokuOnlineRoomState,
  GomokuOnlineRoomStatus,
  GomokuPlayerPresence,
  GomokuRoomSummary,
  GomokuWinReason,
  GomokuWinRule,
} from '../relax/gomoku/GomokuTypes';

interface InternalSeat extends GomokuPlayerPresence {
  seatToken: string;
}

interface InternalRoom {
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
  winner: GomokuMark | 'DRAW' | null;
  winReason: GomokuWinReason;
  winningLine: GomokuCoord[] | null;
  players: Partial<Record<GomokuMark, InternalSeat>>;
  targetMachineKey: string | null;
  targetMachineName: string | null;
  createdAt: number;
  updatedAt: number;
  version: number;
}

interface ClientSessionMeta {
  ws: WebSocket;
  playerId: string | null;
  playerName: string | null;
  lockedMachineKey: string | null;
  lockedMachineName: string | null;
  roomId: string | null;
  isAlive: boolean;
}

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_ID_RE = /^[A-Z0-9]{4,12}$/;
const PLAYER_ID_RE = /^[a-zA-Z0-9_-]{6,64}$/;
const DISCONNECT_GRACE_MS = 120_000;
const WAITING_ROOM_TTL_MS = 30 * 60_000;
const FINISHED_ROOM_TTL_MS = 20 * 60_000;
const INVITE_TTL_MS = 120_000;

function sanitizeName(raw: unknown, fallback = 'Người chơi'): string {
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

function sanitizeTurnLimit(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === 0) return null;
  const n = Number(raw);
  if (n === 20 || n === 30 || n === 45 || n === 60) return n;
  return 45;
}

function generateRoomId(existing: Map<string, InternalRoom>): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
      code += ROOM_CODE_ALPHABET[idx];
    }
    if (!existing.has(code)) return code;
  }
  return `GM${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function toPublicPlayer(seat: InternalSeat): GomokuPlayerPresence {
  return {
    playerId: seat.playerId,
    name: seat.name,
    mark: seat.mark,
    machineKey: seat.machineKey,
    machineName: seat.machineName,
    connectionStatus: seat.connectionStatus,
    lastSeenAt: seat.lastSeenAt,
    rematchReady: Boolean(seat.rematchReady),
    leftRoom: Boolean(seat.leftRoom),
  };
}

function toPublicRoomState(room: InternalRoom): GomokuOnlineRoomState {
  const players: Partial<Record<GomokuMark, GomokuPlayerPresence>> = {};
  if (room.players.X) players.X = toPublicPlayer(room.players.X);
  if (room.players.O) players.O = toPublicPlayer(room.players.O);

  return {
    roomId: room.roomId,
    hostPlayerId: room.hostPlayerId,
    boardSize: room.boardSize,
    boardTheme: room.boardTheme,
    winRule: room.winRule,
    turnTimeLimitSec: room.turnTimeLimitSec,
    status: room.status,
    board: room.board.map((r) => [...r]),
    movesCount: room.movesCount,
    lastMove: room.lastMove,
    currentTurn: room.currentTurn,
    turnStartedAt: room.turnStartedAt,
    turnDeadlineAt: room.turnDeadlineAt,
    serverNow: Date.now(),
    winner: room.winner,
    winReason: room.winReason,
    winningLine: room.winningLine,
    players,
    targetMachineKey: room.targetMachineKey,
    targetMachineName: room.targetMachineName,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
    version: room.version,
  };
}

function toRoomSummary(room: InternalRoom): GomokuRoomSummary {
  const hostSeat =
    room.players.X?.playerId === room.hostPlayerId
      ? room.players.X
      : room.players.O?.playerId === room.hostPlayerId
      ? room.players.O
      : room.players.X || room.players.O;

  const playerCount =
    (room.players.X ? 1 : 0) + (room.players.O ? 1 : 0);

  return {
    roomId: room.roomId,
    hostName: hostSeat?.name || 'Chủ phòng',
    hostMark: hostSeat?.mark || 'X',
    hostMachineKey: hostSeat?.machineKey || null,
    hostMachineName: hostSeat?.machineName || null,
    boardSize: room.boardSize,
    boardTheme: room.boardTheme,
    winRule: room.winRule,
    turnTimeLimitSec: room.turnTimeLimitSec,
    playerCount,
    status: room.status,
    targetMachineKey: room.targetMachineKey,
    targetMachineName: room.targetMachineName,
    createdAt: room.createdAt,
  };
}

export function createGomokuManager(app: Express): {
  attachWebSocket: (httpServer: HttpServer) => void;
} {
  const rooms = new Map<string, InternalRoom>();
  const invites = new Map<string, GomokuMachineInvite>();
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

  const broadcastRoomState = (
    room: InternalRoom,
    eventType = 'room:state',
    excludeWs?: WebSocket | Set<WebSocket>
  ) => {
    const snapshot = toPublicRoomState(room);
    for (const c of clients) {
      if (c.roomId !== room.roomId || c.ws.readyState !== WebSocket.OPEN) continue;
      if (excludeWs instanceof WebSocket && c.ws === excludeWs) continue;
      if (excludeWs instanceof Set && excludeWs.has(c.ws)) continue;
      sendJson(c.ws, { type: eventType, room: snapshot });
    }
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
      if (
        c.lockedMachineKey === machineKey &&
        c.ws.readyState === WebSocket.OPEN
      ) {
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

  const findSeatByPlayerId = (
    room: InternalRoom,
    playerId: string
  ): InternalSeat | null => {
    if (room.players.X?.playerId === playerId) return room.players.X;
    if (room.players.O?.playerId === playerId) return room.players.O;
    return null;
  };

  const findRoomForClient = (
    roomIdRaw: unknown,
    playerIdRaw: unknown,
    seatTokenRaw: unknown
  ): { room: InternalRoom; seat: InternalSeat } | null => {
    if (typeof roomIdRaw !== 'string' || typeof playerIdRaw !== 'string' || typeof seatTokenRaw !== 'string') {
      return null;
    }
    const roomId = roomIdRaw.trim().toUpperCase();
    const room = rooms.get(roomId);
    if (!room) return null;
    const seat = findSeatByPlayerId(room, playerIdRaw.trim());
    if (!seat || seat.seatToken !== seatTokenRaw) return null;
    return { room, seat };
  };

  const bindClientToRoom = (meta: ClientSessionMeta, roomId: string | null) => {
    meta.roomId = roomId;
  };

  // HTTP REST endpoints for listing & validating rooms before joining
  app.get('/api/gomoku/rooms', (_req, res) => {
    const list: GomokuRoomSummary[] = [];
    for (const room of rooms.values()) {
      if (room.status === 'WAITING' || room.status === 'PLAYING') {
        list.push(toRoomSummary(room));
      }
    }
    list.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'WAITING' ? -1 : 1;
      return b.createdAt - a.createdAt;
    });
    res.json({ ok: true, rooms: list });
  });

  app.get('/api/gomoku/online-machines', (_req, res) => {
    res.json({ ok: true, onlineMachines: getOnlineMachineKeys() });
  });

  app.get('/api/gomoku/rooms/:roomId', (req, res) => {
    const code = String(req.params.roomId || '').trim().toUpperCase();
    if (!ROOM_ID_RE.test(code)) {
      res.status(400).json({ ok: false, message: 'Mã phòng không đúng định dạng.' });
      return;
    }
    const room = rooms.get(code);
    if (!room || room.status === 'CANCELLED') {
      res.status(404).json({ ok: false, message: `Không tìm thấy phòng "${code}" hoặc phòng đã bị hủy.` });
      return;
    }
    const summary = toRoomSummary(room);
    res.json({
      ok: true,
      room: summary,
      joinable: room.status === 'WAITING' && summary.playerCount < 2,
    });
  });

  const attachWebSocket = (httpServer: HttpServer) => {
    // WebSocket upgrade only on /ws/gomoku so Vite/HMR is untouched
    httpServer.on('upgrade', (req, socket, head) => {
      try {
        const url = new URL(req.url || '/', 'http://localhost');
        if (url.pathname !== '/ws/gomoku') return;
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
          sendError(ws, 'PAYLOAD_TOO_LARGE', 'Dữ liệu gửi lên vượt quá giới hạn.');
          return;
        }
        msg = JSON.parse(text) as Record<string, unknown>;
      } catch {
        sendError(ws, 'BAD_JSON', 'Định dạng gói tin không hợp lệ.');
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
          meta.playerName = sanitizeName(msg.playerName, 'Kỹ thuật viên');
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

          // Deliver any pending unexpired invite targeted at this locked workstation
          if (meta.lockedMachineKey) {
            for (const inv of invites.values()) {
              if (
                inv.targetMachineKey === meta.lockedMachineKey &&
                inv.expiresAt > now
              ) {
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
              : `gm_${crypto.randomBytes(8).toString('hex')}`;
          const playerName = sanitizeName(msg.playerName, 'Chủ phòng');
          const preferredMark: GomokuMark = msg.preferredMark === 'O' ? 'O' : 'X';
          const boardSize = sanitizeBoardSize(msg.boardSize);
          const boardTheme = sanitizeBoardTheme(msg.boardTheme);
          const winRule = sanitizeWinRule(msg.winRule);
          const turnTimeLimitSec = sanitizeTurnLimit(msg.turnTimeLimitSec);
          const fromMachineKey = sanitizeMachineKey(msg.fromMachineKey) ?? meta.lockedMachineKey;
          const fromMachineName = sanitizeMachineName(msg.fromMachineName) ?? meta.lockedMachineName;
          const targetMachineKey = sanitizeMachineKey(msg.targetMachineKey);
          const targetMachineName = sanitizeMachineName(msg.targetMachineName);

          // Detach and clean up previous waiting room if any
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

          const roomId = generateRoomId(rooms);
          const seatToken = crypto.randomBytes(16).toString('hex');
          const hostSeat: InternalSeat = {
            playerId: pid,
            name: playerName,
            mark: preferredMark,
            machineKey: fromMachineKey,
            machineName: fromMachineName,
            connectionStatus: 'connected',
            lastSeenAt: now,
            rematchReady: false,
            seatToken,
          };

          const room: InternalRoom = {
            roomId,
            hostPlayerId: pid,
            boardSize,
            boardTheme,
            winRule,
            turnTimeLimitSec,
            status: 'WAITING',
            board: createEmptyBoard(boardSize),
            movesCount: 0,
            lastMove: null,
            currentTurn: 'X',
            turnStartedAt: null,
            turnDeadlineAt: null,
            winner: null,
            winReason: null,
            winningLine: null,
            players: { [preferredMark]: hostSeat },
            targetMachineKey,
            targetMachineName,
            createdAt: now,
            updatedAt: now,
            version: 1,
          };
          rooms.set(roomId, room);

          meta.playerId = pid;
          meta.playerName = playerName;
          bindClientToRoom(meta, roomId);

          sendJson(ws, {
            type: 'room:joined',
            room: toPublicRoomState(room),
            yourMark: preferredMark,
            seatToken,
            playerId: pid,
          });

          // Send real-time invitation notification to target locked workstation
          if (targetMachineKey && targetMachineName) {
            const invite: GomokuMachineInvite = {
              inviteId: `inv_${crypto.randomBytes(6).toString('hex')}`,
              roomId,
              fromPlayerName: playerName,
              fromMachineKey: fromMachineKey || 'WORKSTATION',
              fromMachineName: fromMachineName || 'Máy trạm khác',
              targetMachineKey,
              targetMachineName,
              boardSize,
              turnTimeLimitSec,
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
          const roomId =
            typeof msg.roomId === 'string' ? msg.roomId.trim().toUpperCase() : '';
          if (!ROOM_ID_RE.test(roomId)) {
            sendError(ws, 'INVALID_ROOM_CODE', 'Mã phòng không hợp lệ. Vui lòng kiểm tra lại.');
            return;
          }
          const room = rooms.get(roomId);
          if (!room) {
            sendError(ws, 'ROOM_NOT_FOUND', `Phòng "${roomId}" không tồn tại hoặc đã kết thúc.`);
            return;
          }
          if (room.status === 'CANCELLED') {
            sendError(ws, 'ROOM_CANCELLED', `Phòng "${roomId}" đã bị chủ phòng hủy.`);
            return;
          }

          const pid =
            typeof msg.playerId === 'string' && PLAYER_ID_RE.test(msg.playerId.trim())
              ? msg.playerId.trim()
              : `gm_${crypto.randomBytes(8).toString('hex')}`;
          const playerName = sanitizeName(msg.playerName, 'Người chơi 2');
          const machineKey = sanitizeMachineKey(msg.machineKey) ?? meta.lockedMachineKey;
          const machineName = sanitizeMachineName(msg.machineName) ?? meta.lockedMachineName;

          // If host had another waiting room open, cancel it cleanly before joining a new room
          if (meta.roomId && meta.roomId !== roomId) {
            const prev = rooms.get(meta.roomId);
            if (prev && prev.status === 'WAITING' && prev.hostPlayerId === pid) {
              prev.status = 'CANCELLED';
              prev.updatedAt = now;
              cancelInvitesForRoom(prev.roomId, prev.targetMachineKey);
              broadcastRoomState(prev, 'room:cancelled');
              rooms.delete(prev.roomId);
            }
          }

          // If same playerId already holds a seat (reconnecting via join), restore cleanly
          const existingSeat = findSeatByPlayerId(room, pid);
          if (existingSeat) {
            existingSeat.connectionStatus = 'connected';
            existingSeat.leftRoom = false;
            existingSeat.lastSeenAt = now;
            if (playerName) existingSeat.name = playerName;
            room.updatedAt = now;
            room.version += 1;
            meta.playerId = pid;
            meta.playerName = existingSeat.name;
            bindClientToRoom(meta, roomId);

            sendJson(ws, {
              type: 'room:joined',
              room: toPublicRoomState(room),
              yourMark: existingSeat.mark,
              seatToken: existingSeat.seatToken,
              playerId: pid,
            });
            broadcastRoomState(room, 'room:state', ws);
            return;
          }

          if (room.status !== 'WAITING') {
            sendError(
              ws,
              'ROOM_IN_PROGRESS',
              room.status === 'FINISHED'
                ? 'Trận đấu trong phòng này đã kết thúc.'
                : 'Phòng này đã đủ 2 người và đang thi đấu.'
            );
            return;
          }

          const openMark: GomokuMark | null = !room.players.X
            ? 'X'
            : !room.players.O
            ? 'O'
            : null;
          if (!openMark) {
            sendError(ws, 'ROOM_FULL', 'Phòng đã đủ 2/2 người chơi.');
            return;
          }

          const seatToken = crypto.randomBytes(16).toString('hex');
          room.players[openMark] = {
            playerId: pid,
            name: playerName,
            mark: openMark,
            machineKey,
            machineName,
            connectionStatus: 'connected',
            lastSeenAt: now,
            rematchReady: false,
            seatToken,
          };

          // Both players present -> start match synchronously
          room.status = 'PLAYING';
          room.currentTurn = 'X';
          room.turnStartedAt = now;
          room.turnDeadlineAt =
            room.turnTimeLimitSec !== null ? now + room.turnTimeLimitSec * 1000 : null;
          room.updatedAt = now;
          room.version += 1;

          // Clear pending invite for this room
          cancelInvitesForRoom(roomId, room.targetMachineKey);

          meta.playerId = pid;
          meta.playerName = playerName;
          bindClientToRoom(meta, roomId);

          sendJson(ws, {
            type: 'room:joined',
            room: toPublicRoomState(room),
            yourMark: openMark,
            seatToken,
            playerId: pid,
          });
          broadcastRoomState(room, 'room:state', ws);
          break;
        }

        case 'room:rejoin': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          if (!found) {
            sendError(ws, 'REJOIN_EXPIRED', 'Phiên phòng chơi trước đó không còn tồn tại.');
            return;
          }
          const { room, seat } = found;
          seat.connectionStatus = 'connected';
          seat.leftRoom = false;
          seat.lastSeenAt = now;
          room.updatedAt = now;
          room.version += 1;

          meta.playerId = seat.playerId;
          meta.playerName = seat.name;
          bindClientToRoom(meta, room.roomId);

          sendJson(ws, {
            type: 'room:joined',
            room: toPublicRoomState(room),
            yourMark: seat.mark,
            seatToken: seat.seatToken,
            playerId: seat.playerId,
          });
          broadcastRoomState(room, 'room:state', ws);
          break;
        }

        case 'room:cancel': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          if (!found) {
            sendError(ws, 'NOT_AUTHORIZED', 'Không thể hủy phòng hoặc phiên không hợp lệ.');
            return;
          }
          const { room, seat } = found;
          if (room.hostPlayerId !== seat.playerId || room.status !== 'WAITING') {
            sendError(ws, 'CANNOT_CANCEL', 'Chỉ chủ phòng mới có thể hủy khi phòng đang chờ.');
            return;
          }
          room.status = 'CANCELLED';
          room.updatedAt = now;
          room.version += 1;

          cancelInvitesForRoom(room.roomId, room.targetMachineKey);

          broadcastRoomState(room, 'room:cancelled');
          bindClientToRoom(meta, null);
          rooms.delete(room.roomId);
          break;
        }

        case 'room:leave': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          if (!found) {
            bindClientToRoom(meta, null);
            return;
          }
          const { room, seat } = found;
          bindClientToRoom(meta, null);

          if (room.status === 'WAITING') {
            if (room.hostPlayerId === seat.playerId) {
              room.status = 'CANCELLED';
              room.updatedAt = now;
              room.version += 1;
              cancelInvitesForRoom(room.roomId, room.targetMachineKey);
              broadcastRoomState(room, 'room:cancelled');
              rooms.delete(room.roomId);
            } else {
              delete room.players[seat.mark];
              room.updatedAt = now;
              room.version += 1;
              broadcastRoomState(room);
            }
            return;
          }

          if (room.status === 'PLAYING') {
            const oppMark = oppositeMark(seat.mark);
            room.status = 'FINISHED';
            room.winner = oppMark;
            room.winReason = 'forfeit';
            room.turnDeadlineAt = null;
            room.updatedAt = now;
            room.version += 1;
            seat.connectionStatus = 'disconnected';
            seat.leftRoom = true;
            seat.rematchReady = false;
            broadcastRoomState(room);
            return;
          }

          if (room.status === 'FINISHED') {
            seat.connectionStatus = 'disconnected';
            seat.leftRoom = true;
            seat.rematchReady = false;
            room.updatedAt = now;
            room.version += 1;
            broadcastRoomState(room);
          }
          break;
        }

        case 'move:place': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          if (!found) {
            sendError(ws, 'NOT_IN_ROOM', 'Bạn không ở trong phòng hoặc phiên xác thực không hợp lệ.');
            return;
          }
          const { room, seat } = found;

          if (room.status !== 'PLAYING') {
            sendError(ws, 'GAME_NOT_ACTIVE', 'Trận đấu chưa bắt đầu hoặc đã kết thúc.');
            return;
          }
          if (room.currentTurn !== seat.mark) {
            sendError(ws, 'NOT_YOUR_TURN', 'Chưa đến lượt của bạn.');
            return;
          }

          const row = Number(msg.row);
          const col = Number(msg.col);
          if (!isValidCoord(room.board, row, col)) {
            sendError(ws, 'INVALID_COORD', 'Tọa độ nước đi không hợp lệ.');
            return;
          }
          if (room.board[row][col] !== null) {
            sendError(ws, 'CELL_OCCUPIED', 'Ô này đã có quân cờ.');
            return;
          }

          room.board[row][col] = seat.mark;
          room.movesCount += 1;
          room.lastMove = {
            row,
            col,
            mark: seat.mark,
            moveIndex: room.movesCount,
            at: now,
          };
          seat.lastSeenAt = now;
          seat.connectionStatus = 'connected';

          const win = checkWinnerAt(room.board, row, col, room.winRule);
          if (win) {
            room.status = 'FINISHED';
            room.winner = win.winner;
            room.winReason = 'five';
            room.winningLine = win.winningLine;
            room.turnDeadlineAt = null;
          } else if (isBoardFull(room.board)) {
            room.status = 'FINISHED';
            room.winner = 'DRAW';
            room.winReason = 'draw';
            room.winningLine = null;
            room.turnDeadlineAt = null;
          } else {
            room.currentTurn = oppositeMark(seat.mark);
            room.turnStartedAt = now;
            room.turnDeadlineAt =
              room.turnTimeLimitSec !== null ? now + room.turnTimeLimitSec * 1000 : null;
          }

          room.updatedAt = now;
          room.version += 1;
          broadcastRoomState(room);
          break;
        }

        case 'room:rematch': {
          const found = findRoomForClient(msg.roomId, msg.playerId, msg.seatToken);
          if (!found) {
            sendError(ws, 'NOT_IN_ROOM', 'Phiên phòng chơi không hợp lệ.');
            return;
          }
          const { room, seat } = found;
          if (room.status !== 'FINISHED') return;
          if (!room.players.X || !room.players.O) {
            sendError(ws, 'MISSING_OPPONENT', 'Cần đủ 2 người chơi để đấu lại.');
            return;
          }
          const oppSeat = room.players[oppositeMark(seat.mark)];
          if (oppSeat?.leftRoom) {
            sendError(ws, 'OPPONENT_LEFT', 'Đối thủ đã rời khỏi phòng đấu.');
            return;
          }

          seat.rematchReady = true;
          seat.leftRoom = false;
          seat.lastSeenAt = now;
          room.updatedAt = now;
          room.version += 1;

          if (room.players.X.rematchReady && room.players.O.rematchReady) {
            // Swap X/O seats cleanly on rematch so turn advantage alternates fairly
            const oldX = room.players.X;
            const oldO = room.players.O;
            oldX.mark = 'O';
            oldX.rematchReady = false;
            oldX.leftRoom = false;
            oldO.mark = 'X';
            oldO.rematchReady = false;
            oldO.leftRoom = false;
            room.players = { X: oldO, O: oldX };

            room.board = createEmptyBoard(room.boardSize);
            room.movesCount = 0;
            room.lastMove = null;
            room.status = 'PLAYING';
            room.currentTurn = 'X';
            room.turnStartedAt = now;
            room.turnDeadlineAt =
              room.turnTimeLimitSec !== null ? now + room.turnTimeLimitSec * 1000 : null;
            room.winner = null;
            room.winReason = null;
            room.winningLine = null;
            room.version += 1;

            // Inform each socket of its updated mark so clients update seamlessly
            for (const c of clients) {
              if (c.roomId === room.roomId && c.ws.readyState === WebSocket.OPEN) {
                const cSeat = c.playerId ? findSeatByPlayerId(room, c.playerId) : null;
                if (cSeat) {
                  sendJson(c.ws, {
                    type: 'room:joined',
                    room: toPublicRoomState(room),
                    yourMark: cSeat.mark,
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
      if (!meta.roomId || !meta.playerId) return;
      const room = rooms.get(meta.roomId);
      if (!room) return;

      // Only mark disconnected if no other active WebSocket exists for the same player in this room
      const hasOtherSocket = Array.from(clients).some(
        (c) =>
          c.roomId === meta.roomId &&
          c.playerId === meta.playerId &&
          c.ws.readyState === WebSocket.OPEN
      );
      if (hasOtherSocket) return;

      const seat = findSeatByPlayerId(room, meta.playerId);
      if (!seat) return;

      seat.connectionStatus = 'disconnected';
      seat.lastSeenAt = Date.now();
      room.updatedAt = Date.now();
      room.version += 1;
      broadcastRoomState(room);
    });
  });

  // 1-second authoritative server tick: turn timer expiration, disconnect grace timeout, & room GC
  const intervalId = setInterval(() => {
    const now = Date.now();

    for (const [inviteId, inv] of invites.entries()) {
      if (inv.expiresAt <= now) {
        invites.delete(inviteId);
      }
    }

    for (const [roomId, room] of rooms.entries()) {
      if (room.status === 'PLAYING') {
        // 1. Check authoritative turn timer timeout
        if (room.turnDeadlineAt !== null && now >= room.turnDeadlineAt) {
          room.status = 'FINISHED';
          room.winner = oppositeMark(room.currentTurn);
          room.winReason = 'timeout';
          room.turnDeadlineAt = null;
          room.updatedAt = now;
          room.version += 1;
          broadcastRoomState(room);
          continue;
        }

        // 2. Check long-term disconnect grace timeout (120s)
        const seats = [room.players.X, room.players.O].filter(
          (s): s is InternalSeat => Boolean(s)
        );
        for (const s of seats) {
          if (
            s.connectionStatus === 'disconnected' &&
            now - s.lastSeenAt >= DISCONNECT_GRACE_MS
          ) {
            room.status = 'FINISHED';
            room.winner = oppositeMark(s.mark);
            room.winReason = 'forfeit';
            room.turnDeadlineAt = null;
            room.updatedAt = now;
            room.version += 1;
            broadcastRoomState(room);
            break;
          }
        }
      } else if (
        room.status === 'WAITING' &&
        now - room.updatedAt >= WAITING_ROOM_TTL_MS
      ) {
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

  // WebSocket heartbeat every 25s
  const pingId = setInterval(() => {
    for (const c of clients) {
      if (!c.isAlive) {
        c.ws.terminate();
        continue;
      }
      c.isAlive = false;
      if (c.ws.readyState === WebSocket.OPEN) {
        c.ws.ping();
      }
    }
  }, 25_000);
  pingId.unref();

  return { attachWebSocket };
}
