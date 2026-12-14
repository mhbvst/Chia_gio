import { buildWsUrl, fetchJsonWithRetry, warmUpBackend } from '../../utils/apiBase';
import {
  clearXiangqiOnlineSession,
  getOrCreateXiangqiPlayerId,
  loadXiangqiOnlineSession,
  saveXiangqiOnlineSession,
} from './XiangqiStorage';
import type {
  XiangqiColor,
  XiangqiConnectionStatus,
  XiangqiCoord,
  XiangqiLeaderboardEntry,
  XiangqiMachineInvite,
  XiangqiOnlineRoomState,
  XiangqiRoomSummary,
  XiangqiRulePreset,
  XiangqiTimeConfig,
  XiangqiTournament,
  XiangqiTournamentFormat,
} from './XiangqiTypes';

export interface XiangqiClientSnapshot {
  connectionStatus: XiangqiConnectionStatus;
  room: XiangqiOnlineRoomState | null;
  yourColor: XiangqiColor | null;
  seatToken: string | null;
  playerId: string;
  searchingQuickMatch: boolean;
  tournaments: XiangqiTournament[];
  incomingInvite: XiangqiMachineInvite | null;
  onlineMachines: string[];
  serverOffsetMs: number;
  lastError: { id: number; message: string; code?: string } | null;
  lastNotice: { id: number; message: string } | null;
}

type Listener = (snap: XiangqiClientSnapshot) => void;

const PING_INTERVAL_MS = 15_000;
const PONG_TIMEOUT_MS = 8_000;

class XiangqiWsClient {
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
    elo: number;
    lockedMachineKey: string | null;
    lockedMachineName: string | null;
  } = {
    playerName: 'Kỹ thuật viên',
    elo: 1200,
    lockedMachineKey: null,
    lockedMachineName: null,
  };

  private snapshot: XiangqiClientSnapshot = {
    connectionStatus: 'disconnected',
    room: null,
    yourColor: null,
    seatToken: null,
    playerId: getOrCreateXiangqiPlayerId(),
    searchingQuickMatch: false,
    tournaments: [],
    incomingInvite: null,
    onlineMachines: [],
    serverOffsetMs: 0,
    lastError: null,
    lastNotice: null,
  };

  constructor() {
    const saved = loadXiangqiOnlineSession();
    if (saved) {
      this.snapshot.yourColor = saved.color;
      this.snapshot.seatToken = saved.seatToken;
      this.snapshot.playerId = saved.playerId;
    }
  }

  public getSnapshot(): XiangqiClientSnapshot {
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
    for (const fn of this.listeners) fn(this.snapshot);
  }

  private updateSnapshot(partial: Partial<XiangqiClientSnapshot>) {
    this.snapshot = { ...this.snapshot, ...partial };
    this.emit();
  }

  private bindNetworkListeners() {
    if (this.hasNetworkListeners || typeof window === 'undefined') return;
    this.hasNetworkListeners = true;

    window.addEventListener('online', () => {
      if (this.manuallyClosed) return;
      if (
        this.listeners.size > 0 ||
        this.snapshot.room ||
        this.snapshot.searchingQuickMatch ||
        this.presence.lockedMachineKey
      ) {
        this.forceReconnectNow();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || this.manuallyClosed) return;
      if (
        this.listeners.size === 0 &&
        !this.snapshot.room &&
        !this.snapshot.searchingQuickMatch &&
        !this.presence.lockedMachineKey
      ) {
        return;
      }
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
    elo?: number;
    lockedMachineKey?: string | null;
    lockedMachineName?: string | null;
  }) {
    const next = {
      playerName: opts.playerName?.trim() || this.presence.playerName,
      elo: typeof opts.elo === 'number' ? opts.elo : this.presence.elo,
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
      next.elo !== this.presence.elo ||
      next.lockedMachineKey !== this.presence.lockedMachineKey ||
      next.lockedMachineName !== this.presence.lockedMachineName;
    this.presence = next;
    this.ensureConnected();
    if (changed && this.ws?.readyState === WebSocket.OPEN) {
      this.send({
        type: 'presence:register',
        playerId: this.snapshot.playerId,
        playerName: this.presence.playerName,
        elo: this.presence.elo,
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

    const wsUrl = buildWsUrl('/ws/xiangqi');

    this.updateSnapshot({
      connectionStatus: this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting',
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
          elo: this.presence.elo,
          lockedMachineKey: this.presence.lockedMachineKey,
          lockedMachineName: this.presence.lockedMachineName,
        });

        const hasQueuedJoin = this.pendingOutboundQueue.some(
          (m) =>
            m.type === 'room:join' ||
            m.type === 'room:create' ||
            m.type === 'quickmatch:join'
        );
        const saved = loadXiangqiOnlineSession();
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
          for (const q of toFlush) this.send(q);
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
        // Reconnect handled on close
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
          payload.type === 'room:join' ||
          payload.type === 'quickmatch:join'
        ) {
          this.pendingOutboundQueue = this.pendingOutboundQueue.filter(
            (m) =>
              m.type !== 'room:create' &&
              m.type !== 'room:join' &&
              m.type !== 'quickmatch:join'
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
        const patch: Partial<XiangqiClientSnapshot> = {};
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
        const room = msg.room as XiangqiOnlineRoomState | undefined;
        const yourColor = (msg.yourColor === 'black' ? 'black' : 'red') as XiangqiColor;
        const seatToken = typeof msg.seatToken === 'string' ? msg.seatToken : null;
        const playerId =
          typeof msg.playerId === 'string' ? msg.playerId : this.snapshot.playerId;
        if (room && seatToken) {
          const myPlayer = room.players[yourColor];
          saveXiangqiOnlineSession({
            roomId: room.roomId,
            playerId,
            seatToken,
            playerName: myPlayer?.name || this.presence.playerName,
            color: yourColor,
            savedAt: Date.now(),
          });
          this.updateSnapshot({
            room,
            yourColor,
            seatToken,
            playerId,
            searchingQuickMatch: false,
            incomingInvite: null,
            serverOffsetMs: room.serverNow - Date.now(),
          });
        }
        break;
      }

      case 'room:state': {
        const room = msg.room as XiangqiOnlineRoomState | undefined;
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
        clearXiangqiOnlineSession();
        this.updateSnapshot({
          room: null,
          yourColor: null,
          seatToken: null,
          searchingQuickMatch: false,
          lastNotice: {
            id: this.msgSeq++,
            message: 'Phòng chơi đã được chủ phòng đóng hoặc hết thời gian chờ.',
          },
        });
        break;
      }

      case 'invite:incoming': {
        const invite = msg.invite as XiangqiMachineInvite | undefined;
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

      case 'quickmatch:searching': {
        this.updateSnapshot({ searchingQuickMatch: true });
        break;
      }

      case 'quickmatch:cancelled': {
        this.updateSnapshot({ searchingQuickMatch: false });
        break;
      }

      case 'tournaments:list': {
        if (Array.isArray(msg.tournaments)) {
          this.updateSnapshot({ tournaments: msg.tournaments as XiangqiTournament[] });
        }
        break;
      }

      case 'error': {
        const code = typeof msg.code === 'string' ? msg.code : undefined;
        const message =
          typeof msg.message === 'string'
            ? msg.message
            : 'Lỗi kết nối máy chủ Cờ Tướng.';
        if (code === 'REJOIN_EXPIRED') {
          clearXiangqiOnlineSession();
          this.updateSnapshot({ room: null, yourColor: null, seatToken: null });
          return;
        }
        this.updateSnapshot({
          searchingQuickMatch: false,
          lastError: { id: this.msgSeq++, code, message },
        });
        break;
      }
    }
  }

  public createRoom(params: {
    playerName: string;
    elo: number;
    preferredColor: XiangqiColor;
    isPublic: boolean;
    timeConfig: XiangqiTimeConfig;
    rulePreset: XiangqiRulePreset;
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
    elo: number;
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

  public joinQuickMatch(params: {
    playerName: string;
    elo: number;
    timeConfig: XiangqiTimeConfig;
    rulePreset: XiangqiRulePreset;
  }): boolean {
    this.ensureConnected();
    this.updateSnapshot({ searchingQuickMatch: true });
    return this.send(
      {
        type: 'quickmatch:join',
        playerId: this.snapshot.playerId,
        ...params,
      },
      true
    );
  }

  public cancelQuickMatch(): void {
    this.pendingOutboundQueue = this.pendingOutboundQueue.filter(
      (m) => m.type !== 'quickmatch:join'
    );
    this.updateSnapshot({ searchingQuickMatch: false });
    this.send({ type: 'quickmatch:cancel', playerId: this.snapshot.playerId });
  }

  public placeMove(from: XiangqiCoord, to: XiangqiCoord): boolean {
    const { room, playerId, seatToken } = this.snapshot;
    if (!room || !seatToken) return false;
    return this.send({
      type: 'move:place',
      roomId: room.roomId,
      playerId,
      seatToken,
      from,
      to,
    });
  }

  public offerDraw(): boolean {
    const { room, playerId, seatToken } = this.snapshot;
    if (!room || !seatToken) return false;
    return this.send({
      type: 'draw:offer',
      roomId: room.roomId,
      playerId,
      seatToken,
    });
  }

  public requestUndo(): boolean {
    const { room, playerId, seatToken } = this.snapshot;
    if (!room || !seatToken) return false;
    return this.send({
      type: 'undo:request',
      roomId: room.roomId,
      playerId,
      seatToken,
    });
  }

  public respondPendingRequest(accept: boolean): boolean {
    const { room, playerId, seatToken } = this.snapshot;
    if (!room || !seatToken) return false;
    return this.send({
      type: 'request:respond',
      roomId: room.roomId,
      playerId,
      seatToken,
      accept,
    });
  }

  public resign(): boolean {
    const { room, playerId, seatToken } = this.snapshot;
    if (!room || !seatToken) return false;
    return this.send({
      type: 'room:resign',
      roomId: room.roomId,
      playerId,
      seatToken,
    });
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
    clearXiangqiOnlineSession();
    this.updateSnapshot({ room: null, yourColor: null, seatToken: null });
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
    clearXiangqiOnlineSession();
    this.updateSnapshot({ room: null, yourColor: null, seatToken: null });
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

  public clearActiveRoomLocally(): void {
    clearXiangqiOnlineSession();
    this.updateSnapshot({ room: null, yourColor: null, seatToken: null });
  }

  // Tournaments
  public createTournament(params: {
    title: string;
    format: XiangqiTournamentFormat;
    maxPlayers: number;
    timeConfig: XiangqiTimeConfig;
    playerName: string;
    elo: number;
  }): boolean {
    this.ensureConnected();
    return this.send(
      {
        type: 'tournament:create',
        playerId: this.snapshot.playerId,
        ...params,
      },
      true
    );
  }

  public joinTournament(params: {
    tournamentId: string;
    playerName: string;
    elo: number;
  }): boolean {
    this.ensureConnected();
    return this.send(
      {
        type: 'tournament:join',
        playerId: this.snapshot.playerId,
        ...params,
      },
      true
    );
  }

  public startTournament(tournamentId: string): boolean {
    this.ensureConnected();
    return this.send({
      type: 'tournament:start',
      playerId: this.snapshot.playerId,
      tournamentId,
    });
  }

  public launchTournamentMatch(tournamentId: string, matchId: string): boolean {
    this.ensureConnected();
    return this.send({
      type: 'tournament:launch_match',
      playerId: this.snapshot.playerId,
      tournamentId,
      matchId,
    });
  }
}

export const xiangqiWsClient = new XiangqiWsClient();

export async function fetchXiangqiRooms(): Promise<XiangqiRoomSummary[]> {
  const data = await fetchJsonWithRetry<{ ok?: boolean; rooms?: XiangqiRoomSummary[] }>(
    '/api/xiangqi/rooms',
    { fallbackErrorMessage: 'Không thể tải danh sách phòng Cờ Tướng.' }
  );
  if (!data.ok || !Array.isArray(data.rooms)) {
    throw new Error('Không thể tải danh sách phòng Cờ Tướng.');
  }
  return data.rooms;
}

export async function inspectXiangqiRoom(
  roomId: string
): Promise<{ room: XiangqiRoomSummary; joinable: boolean }> {
  const code = roomId.trim().toUpperCase();
  const data = await fetchJsonWithRetry<{
    ok?: boolean;
    room?: XiangqiRoomSummary;
    joinable?: boolean;
    message?: string;
  }>(`/api/xiangqi/rooms/${encodeURIComponent(code)}`, {
    fallbackErrorMessage: `Không tìm thấy phòng "${code}".`,
  });
  if (!data.ok || !data.room) {
    throw new Error(data.message || `Không tìm thấy phòng "${code}".`);
  }
  return { room: data.room, joinable: Boolean(data.joinable) };
}

export async function fetchXiangqiTournaments(): Promise<XiangqiTournament[]> {
  try {
    const data = await fetchJsonWithRetry<{ ok?: boolean; tournaments?: XiangqiTournament[] }>(
      '/api/xiangqi/tournaments',
      { retries: 1 }
    );
    if (!data.ok || !Array.isArray(data.tournaments)) return [];
    return data.tournaments;
  } catch {
    return [];
  }
}

export async function fetchXiangqiOnlineLeaderboard(): Promise<XiangqiLeaderboardEntry[]> {
  try {
    const data = await fetchJsonWithRetry<{ ok?: boolean; leaderboard?: XiangqiLeaderboardEntry[] }>(
      '/api/xiangqi/leaderboard',
      { retries: 1 }
    );
    if (!data.ok || !Array.isArray(data.leaderboard)) return [];
    return data.leaderboard;
  } catch {
    return [];
  }
}
