import { buildWsUrl, fetchJsonWithRetry, warmUpBackend } from '../../utils/apiBase';
import {
  clearGomokuOnlineSession,
  getOrCreateGomokuPlayerId,
  loadGomokuOnlineSession,
  saveGomokuOnlineSession,
} from './GomokuStorage';
import type {
  GomokuBoardSize,
  GomokuBoardTheme,
  GomokuConnectionStatus,
  GomokuMachineInvite,
  GomokuMark,
  GomokuOnlineRoomState,
  GomokuRoomSummary,
  GomokuWinRule,
} from './GomokuTypes';

export interface GomokuClientSnapshot {
  connectionStatus: GomokuConnectionStatus;
  room: GomokuOnlineRoomState | null;
  yourMark: GomokuMark | null;
  seatToken: string | null;
  playerId: string;
  incomingInvite: GomokuMachineInvite | null;
  onlineMachines: string[];
  serverOffsetMs: number;
  lastError: { id: number; message: string; code?: string } | null;
  lastNotice: { id: number; message: string } | null;
}

type Listener = (snap: GomokuClientSnapshot) => void;

const PING_INTERVAL_MS = 15_000;
const PONG_TIMEOUT_MS = 8_000;

class GomokuWsClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private pongTimeoutTimer: number | null = null;
  private reconnectAttempt = 0;
  private manuallyClosed = false;
  private hasNetworkListeners = false;
  private msgSeq = 1;
  private pendingOutboundQueue: Record<string, unknown>[] = [];

  private presence: {
    playerName: string;
    lockedMachineKey: string | null;
    lockedMachineName: string | null;
  } = {
    playerName: 'Kỹ thuật viên',
    lockedMachineKey: null,
    lockedMachineName: null,
  };

  private snapshot: GomokuClientSnapshot = {
    connectionStatus: 'disconnected',
    room: null,
    yourMark: null,
    seatToken: null,
    playerId: getOrCreateGomokuPlayerId(),
    incomingInvite: null,
    onlineMachines: [],
    serverOffsetMs: 0,
    lastError: null,
    lastNotice: null,
  };

  constructor() {
    const saved = loadGomokuOnlineSession();
    if (saved) {
      this.snapshot.yourMark = saved.mark;
      this.snapshot.seatToken = saved.seatToken;
      this.snapshot.playerId = saved.playerId;
    }
  }

  public getSnapshot(): GomokuClientSnapshot {
    return this.snapshot;
  }

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.snapshot);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private sameStringArray(a: string[], b: string[]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  private emit() {
    for (const fn of this.listeners) {
      fn(this.snapshot);
    }
  }

  private updateSnapshot(partial: Partial<GomokuClientSnapshot>) {
    this.snapshot = { ...this.snapshot, ...partial };
    this.emit();
  }

  private bindNetworkListeners() {
    if (this.hasNetworkListeners || typeof window === 'undefined') return;
    this.hasNetworkListeners = true;

    window.addEventListener('online', () => {
      if (this.manuallyClosed) return;
      if (this.listeners.size > 0 || this.snapshot.room || this.presence.lockedMachineKey) {
        this.forceReconnectNow();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || this.manuallyClosed) return;
      if (this.listeners.size === 0 && !this.snapshot.room && !this.presence.lockedMachineKey) return;
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        this.forceReconnectNow();
      } else {
        this.sendPingWithWatchdog();
      }
    });
  }

  public forceReconnectNow() {
    if (typeof window === 'undefined') return;
    this.manuallyClosed = false;
    this.reconnectAttempt = 0;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.clearTimers();
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    void warmUpBackend();
    this.openSocket();
  }

  public ensureConnected() {
    if (typeof window === 'undefined') return;
    this.bindNetworkListeners();
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    this.manuallyClosed = false;
    void warmUpBackend();
    this.openSocket();
  }

  public setPresence(opts: {
    playerName?: string;
    lockedMachineKey?: string | null;
    lockedMachineName?: string | null;
  }) {
    const next = {
      playerName: opts.playerName?.trim() || this.presence.playerName,
      lockedMachineKey:
        opts.lockedMachineKey !== undefined
          ? opts.lockedMachineKey
          : this.presence.lockedMachineKey,
      lockedMachineName:
        opts.lockedMachineName !== undefined
          ? opts.lockedMachineName
          : this.presence.lockedMachineName,
    };
    const changed =
      next.playerName !== this.presence.playerName ||
      next.lockedMachineKey !== this.presence.lockedMachineKey ||
      next.lockedMachineName !== this.presence.lockedMachineName;

    this.presence = next;
    this.ensureConnected();
    if (changed && this.ws?.readyState === WebSocket.OPEN) {
      this.send({
        type: 'presence:register',
        playerId: this.snapshot.playerId,
        playerName: this.presence.playerName,
        lockedMachineKey: this.presence.lockedMachineKey,
        lockedMachineName: this.presence.lockedMachineName,
      });
    }
  }

  private clearTimers() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.pongTimeoutTimer !== null) {
      window.clearTimeout(this.pongTimeoutTimer);
      this.pongTimeoutTimer = null;
    }
  }

  private clearPongWatchdog() {
    if (this.pongTimeoutTimer !== null) {
      window.clearTimeout(this.pongTimeoutTimer);
      this.pongTimeoutTimer = null;
    }
  }

  private sendPingWithWatchdog() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.send({ type: 'ping' });
    this.clearPongWatchdog();
    const activeSocket = this.ws;
    this.pongTimeoutTimer = window.setTimeout(() => {
      if (this.ws !== activeSocket) return;
      // Half-open NAT/proxy connection stalled silently: recycle socket cleanly
      try {
        activeSocket.close();
      } catch {
        // Ignore close errors
      }
      if (this.ws === activeSocket) {
        this.ws = null;
        this.clearTimers();
        if (!this.manuallyClosed) {
          this.reconnectAttempt = 0;
          this.scheduleReconnect(400);
        }
      }
    }, PONG_TIMEOUT_MS);
  }

  private openSocket() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    const wsUrl = buildWsUrl('/ws/gomoku');

    this.updateSnapshot({
      connectionStatus:
        this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting',
    });

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        if (this.ws !== ws) return;
        this.reconnectAttempt = 0;
        this.updateSnapshot({ connectionStatus: 'connected' });

        this.send({
          type: 'presence:register',
          playerId: this.snapshot.playerId,
          playerName: this.presence.playerName,
          lockedMachineKey: this.presence.lockedMachineKey,
          lockedMachineName: this.presence.lockedMachineName,
        });

        // Auto-rejoin active online session on reconnect / refresh (unless a fresh join/create is queued)
        const hasQueuedJoin = this.pendingOutboundQueue.some(
          (m) => m.type === 'room:join' || m.type === 'room:create'
        );
        const saved = loadGomokuOnlineSession();
        if (!hasQueuedJoin && saved && saved.roomId && saved.seatToken) {
          this.send({
            type: 'room:rejoin',
            roomId: saved.roomId,
            playerId: saved.playerId,
            seatToken: saved.seatToken,
          });
        }

        if (this.pendingOutboundQueue.length > 0) {
          const toFlush = [...this.pendingOutboundQueue];
          this.pendingOutboundQueue = [];
          for (const queued of toFlush) {
            this.send(queued);
          }
        }

        this.clearTimers();
        this.pingTimer = window.setInterval(() => {
          this.sendPingWithWatchdog();
        }, PING_INTERVAL_MS);
      };

      ws.onmessage = (ev) => {
        this.clearPongWatchdog();
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== 'string') return;
        this.handleServerMessage(msg);
      };

      ws.onclose = () => {
        if (this.ws !== ws) return;
        this.ws = null;
        this.clearTimers();
        if (this.manuallyClosed) {
          this.updateSnapshot({ connectionStatus: 'disconnected' });
          return;
        }
        this.scheduleReconnect();
      };

      ws.onerror = () => {
        // Error triggers onclose which handles reconnect cleanly
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(explicitDelayMs?: number) {
    if (this.reconnectTimer !== null) return;
    this.reconnectAttempt += 1;
    const delayMs =
      explicitDelayMs ??
      Math.min(5000, 350 * Math.pow(1.5, Math.min(this.reconnectAttempt, 6)));
    this.updateSnapshot({ connectionStatus: 'reconnecting' });
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delayMs);
  }

  private send(payload: Record<string, unknown>, queueIfConnecting = false): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.ensureConnected();
      if (queueIfConnecting) {
        if (
          payload.type === 'room:create' ||
          payload.type === 'room:join'
        ) {
          this.pendingOutboundQueue = this.pendingOutboundQueue.filter(
            (m) => m.type !== 'room:create' && m.type !== 'room:join'
          );
        }
        this.pendingOutboundQueue.push(payload);
        return true;
      }
      return false;
    }
    this.ws.send(JSON.stringify(payload));
    return true;
  }

  private handleServerMessage(msg: Record<string, unknown>) {
    switch (msg.type) {
      case 'ws:connected':
      case 'pong': {
        const patch: Partial<GomokuClientSnapshot> = {};
        if (typeof msg.serverNow === 'number') {
          const nextOffset = msg.serverNow - Date.now();
          if (Math.abs(nextOffset - this.snapshot.serverOffsetMs) > 1500) {
            patch.serverOffsetMs = nextOffset;
          }
        }
        if (Array.isArray(msg.onlineMachines)) {
          const nextMachines = msg.onlineMachines.filter(
            (m): m is string => typeof m === 'string'
          );
          if (!this.sameStringArray(this.snapshot.onlineMachines, nextMachines)) {
            patch.onlineMachines = nextMachines;
          }
        }
        if (Object.keys(patch).length > 0) {
          this.updateSnapshot(patch);
        }
        break;
      }

      case 'presence:machines': {
        if (Array.isArray(msg.onlineMachines)) {
          const nextMachines = msg.onlineMachines.filter(
            (m): m is string => typeof m === 'string'
          );
          if (!this.sameStringArray(this.snapshot.onlineMachines, nextMachines)) {
            this.updateSnapshot({ onlineMachines: nextMachines });
          }
        }
        break;
      }

      case 'room:joined': {
        const room = msg.room as GomokuOnlineRoomState | undefined;
        const yourMark = (msg.yourMark === 'O' ? 'O' : 'X') as GomokuMark;
        const seatToken = typeof msg.seatToken === 'string' ? msg.seatToken : null;
        const playerId =
          typeof msg.playerId === 'string' ? msg.playerId : this.snapshot.playerId;

        if (room && seatToken) {
          const myPlayer = room.players[yourMark];
          saveGomokuOnlineSession({
            roomId: room.roomId,
            playerId,
            seatToken,
            playerName: myPlayer?.name || this.presence.playerName,
            mark: yourMark,
            savedAt: Date.now(),
          });
          this.updateSnapshot({
            room,
            yourMark,
            seatToken,
            playerId,
            incomingInvite: null,
            serverOffsetMs: room.serverNow - Date.now(),
          });
        }
        break;
      }

      case 'room:state': {
        const room = msg.room as GomokuOnlineRoomState | undefined;
        if (!room) return;
        const cur = this.snapshot.room;
        if (
          cur &&
          cur.roomId === room.roomId &&
          (room.version < cur.version ||
            (room.version === cur.version &&
              room.updatedAt === cur.updatedAt &&
              room.status === cur.status))
        ) {
          return;
        }
        this.updateSnapshot({
          room,
          serverOffsetMs: room.serverNow - Date.now(),
        });
        break;
      }

      case 'room:cancelled': {
        clearGomokuOnlineSession();
        this.updateSnapshot({
          room: null,
          yourMark: null,
          seatToken: null,
          lastNotice: {
            id: this.msgSeq++,
            message: 'Phòng chơi đã bị chủ phòng hủy hoặc hết hạn chờ.',
          },
        });
        break;
      }

      case 'invite:incoming': {
        const invite = msg.invite as GomokuMachineInvite | undefined;
        if (invite && invite.roomId) {
          this.updateSnapshot({ incomingInvite: invite });
        }
        break;
      }

      case 'invite:cancelled': {
        const cancelledRoomId =
          typeof msg.roomId === 'string' ? msg.roomId.trim().toUpperCase() : '';
        if (
          this.snapshot.incomingInvite &&
          (!cancelledRoomId || this.snapshot.incomingInvite.roomId === cancelledRoomId)
        ) {
          this.updateSnapshot({ incomingInvite: null });
        }
        break;
      }

      case 'invite:declined': {
        const machineName =
          typeof msg.targetMachineName === 'string'
            ? msg.targetMachineName
            : 'máy trạm được mời';
        this.updateSnapshot({
          lastNotice: {
            id: this.msgSeq++,
            message: `Người phụ trách ${machineName} đã từ chối lời mời tham gia phòng.`,
          },
        });
        break;
      }

      case 'error': {
        const code = typeof msg.code === 'string' ? msg.code : undefined;
        const message =
          typeof msg.message === 'string'
            ? msg.message
            : 'Có lỗi kết nối máy chủ cờ Caro.';
        if (code === 'REJOIN_EXPIRED') {
          clearGomokuOnlineSession();
          this.updateSnapshot({
            room: null,
            yourMark: null,
            seatToken: null,
          });
          return;
        }
        this.updateSnapshot({
          lastError: { id: this.msgSeq++, code, message },
        });
        break;
      }
    }
  }

  public createRoom(params: {
    playerName: string;
    preferredMark: GomokuMark;
    boardSize: GomokuBoardSize;
    boardTheme: GomokuBoardTheme;
    winRule: WinRuleArg;
    turnTimeLimitSec: number | null;
    fromMachineKey?: string | null;
    fromMachineName?: string | null;
    targetMachineKey?: string | null;
    targetMachineName?: string | null;
  }): boolean {
    this.ensureConnected();
    return this.send(
      {
        type: 'room:create',
        playerId: this.snapshot.playerId,
        ...params,
      },
      true
    );
  }

  public joinRoom(params: {
    roomId: string;
    playerName: string;
    machineKey?: string | null;
    machineName?: string | null;
  }): boolean {
    this.ensureConnected();
    return this.send(
      {
        type: 'room:join',
        playerId: this.snapshot.playerId,
        ...params,
      },
      true
    );
  }

  public placeMove(row: number, col: number): boolean {
    const { room, playerId, seatToken } = this.snapshot;
    if (!room || !seatToken) return false;
    return this.send({
      type: 'move:place',
      roomId: room.roomId,
      playerId,
      seatToken,
      row,
      col,
    });
  }

  public cancelWaitingRoom(): void {
    this.pendingOutboundQueue = this.pendingOutboundQueue.filter(
      (m) => m.type !== 'room:create' && m.type !== 'room:join'
    );
    const { room, playerId, seatToken } = this.snapshot;
    if (room && seatToken) {
      this.send({
        type: 'room:cancel',
        roomId: room.roomId,
        playerId,
        seatToken,
      });
    }
    clearGomokuOnlineSession();
    this.updateSnapshot({ room: null, yourMark: null, seatToken: null });
  }

  public leaveRoom(): void {
    this.pendingOutboundQueue = this.pendingOutboundQueue.filter(
      (m) => m.type !== 'room:create' && m.type !== 'room:join'
    );
    const { room, playerId, seatToken } = this.snapshot;
    if (room && seatToken) {
      this.send({
        type: 'room:leave',
        roomId: room.roomId,
        playerId,
        seatToken,
      });
    }
    clearGomokuOnlineSession();
    this.updateSnapshot({ room: null, yourMark: null, seatToken: null });
  }

  public requestRematch(): boolean {
    const { room, playerId, seatToken } = this.snapshot;
    if (!room || !seatToken) return false;
    return this.send({
      type: 'room:rematch',
      roomId: room.roomId,
      playerId,
      seatToken,
    });
  }

  public declineIncomingInvite(inviteId?: string) {
    const id = inviteId || this.snapshot.incomingInvite?.inviteId;
    if (id) {
      this.send({ type: 'invite:decline', inviteId: id });
    }
    this.updateSnapshot({ incomingInvite: null });
  }

  public clearIncomingInvite() {
    this.updateSnapshot({ incomingInvite: null });
  }

  public clearActiveRoomLocally() {
    clearGomokuOnlineSession();
    this.updateSnapshot({ room: null, yourMark: null, seatToken: null });
  }
}

type WinRuleArg = GomokuWinRule;

export const gomokuWsClient = new GomokuWsClient();

export async function fetchGomokuRooms(): Promise<GomokuRoomSummary[]> {
  const data = await fetchJsonWithRetry<{ ok?: boolean; rooms?: GomokuRoomSummary[] }>(
    '/api/gomoku/rooms',
    { fallbackErrorMessage: 'Không thể tải danh sách phòng chơi.' }
  );
  if (!data.ok || !Array.isArray(data.rooms)) {
    throw new Error('Không thể tải danh sách phòng chơi.');
  }
  return data.rooms;
}

export async function inspectGomokuRoom(
  roomId: string
): Promise<{ room: GomokuRoomSummary; joinable: boolean }> {
  const code = roomId.trim().toUpperCase();
  const data = await fetchJsonWithRetry<{
    ok?: boolean;
    room?: GomokuRoomSummary;
    joinable?: boolean;
    message?: string;
  }>(`/api/gomoku/rooms/${encodeURIComponent(code)}`, {
    fallbackErrorMessage: `Không tìm thấy phòng "${code}".`,
  });
  if (!data.ok || !data.room) {
    throw new Error(data.message || `Không tìm thấy phòng "${code}".`);
  }
  return { room: data.room, joinable: Boolean(data.joinable) };
}
