import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  Bot,
  Check,
  Clock,
  Cpu,
  Flag,
  Globe,
  Handshake,
  History,
  Lightbulb,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Swords,
  Timer,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { loadGlobalRelaxSettings, saveGlobalRelaxSettings } from '../GameStorage';
import { AI_DIFFICULTY_CONFIGS, findBestXiangqiMove, getSmartXiangqiHint } from './XiangqiAI';
import { XiangqiBoard } from './XiangqiBoard';
import {
  applyMoveMutate,
  boardToFen,
  cloneXiangqiBoard,
  createInitialXiangqiBoard,
  evaluateGameStatus,
  formatMoveNotationVN,
  generateLegalMovesForPiece,
  getCheckingPieces,
  getPositionKey,
  isInCheck,
  isLegalXiangqiMove,
  moveToUcci,
  oppositeXiangqiColor,
  XIANGQI_PIECE_NAMES_VN,
} from './XiangqiEngine';
import {
  formatClockMs,
  XiangqiGuideModal,
  XiangqiHistoryReplayModal,
  XiangqiLeaderboardModal,
  XiangqiSettingsModal,
  XiangqiStatsModal,
  XiangqiTimeConfigPicker,
} from './XiangqiModals';
import {
  XiangqiOnlineLobbyView,
  XiangqiOnlineTab,
  XiangqiTournamentView,
} from './XiangqiOnlineViews';
import { xiangqiSound } from './XiangqiSound';
import {
  clearXiangqiOfflineProgress,
  formatXiangqiOutcomeLabel,
  getOrCreateXiangqiPlayerId,
  loadLocalXiangqiTournaments,
  loadXiangqiMatchHistory,
  loadXiangqiOfflineProgress,
  loadXiangqiSettings,
  loadXiangqiStats,
  recordXiangqiMatchResult,
  saveLocalXiangqiTournaments,
  saveXiangqiOfflineProgress,
  saveXiangqiSettings,
} from './XiangqiStorage';
import type {
  XiangqiAIDifficulty,
  XiangqiBoard as XiangqiBoardMatrix,
  XiangqiColor,
  XiangqiCoord,
  XiangqiEndReason,
  XiangqiGameStatus,
  XiangqiHintResult,
  XiangqiMachineOption,
  XiangqiMatchRecord,
  XiangqiMoveRecord,
  XiangqiPlayMode,
  XiangqiSavedOfflineGame,
  XiangqiScreen,
  XiangqiSettings,
  XiangqiStats,
  XiangqiTimeConfig,
  XiangqiWinner,
} from './XiangqiTypes';
import { XiangqiClientSnapshot, xiangqiWsClient } from './xiangqiWsClient';

interface XiangqiGameProps {
  globalSoundEnabled: boolean;
  isSectionActive?: boolean;
  onSyncGlobalSound: (enabled: boolean) => void;
  onPauseStateChange?: (paused: boolean) => void;
  onExitToHub: () => void;
  machines?: XiangqiMachineOption[];
  currentMachineKey?: string | null;
  currentMachineName?: string | null;
  lockedMachineKey?: string | null;
  pendingJoinRoomId?: string | null;
  onConsumePendingJoinRoom?: () => void;
}

interface OfflineGameState {
  matchId: string;
  mode: Exclude<XiangqiPlayMode, 'online'>;
  board: XiangqiBoardMatrix;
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
  status: XiangqiGameStatus;
  paused: boolean;
  winner: XiangqiWinner;
  endReason: XiangqiEndReason;
  inCheckColor: XiangqiColor | null;
  checkingCoords: XiangqiCoord[];
  startedAt: string;
  lastMoveStartMs: number;
  localTournamentRef?: { tournamentId: string; matchId: string };
}

function buildInitialOfflineState(params: {
  mode: Exclude<XiangqiPlayMode, 'online'>;
  humanColor: XiangqiColor;
  aiDifficulty: XiangqiAIDifficulty;
  redName: string;
  blackName: string;
  timeConfig: XiangqiTimeConfig;
  faceToFace?: boolean;
  localTournamentRef?: { tournamentId: string; matchId: string };
}): OfflineGameState {
  const board = createInitialXiangqiBoard();
  const baseMs =
    params.timeConfig.baseTimeSec !== null ? params.timeConfig.baseTimeSec * 1000 : null;
  return {
    matchId: `xq_off_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    mode: params.mode,
    board,
    turn: 'red',
    humanColor: params.humanColor,
    aiDifficulty: params.aiDifficulty,
    redName: params.redName,
    blackName: params.blackName,
    moves: [],
    positionKeys: [getPositionKey(board, 'red')],
    noCapturePlies: 0,
    timeConfig: params.timeConfig,
    redTimeMs: baseMs,
    blackTimeMs: baseMs,
    flipped: params.mode === 'ai' && params.humanColor === 'black',
    faceToFace: Boolean(params.faceToFace),
    hintsUsed: 0,
    status: 'PLAYING',
    paused: false,
    winner: null,
    endReason: null,
    inCheckColor: null,
    checkingCoords: [],
    startedAt: new Date().toISOString(),
    lastMoveStartMs: Date.now(),
    localTournamentRef: params.localTournamentRef,
  };
}

const XiangqiClockBadge = React.memo<{
  baseMs: number | null;
  isRunning: boolean;
  turnStartedAt: number | null;
  serverOffsetMs: number;
  isTurn: boolean;
}>(({ baseMs, isRunning, turnStartedAt, serverOffsetMs, isTurn }) => {
  const computeRemaining = useCallback(() => {
    if (baseMs === null) return null;
    if (!isRunning || turnStartedAt === null) return baseMs;
    const nowServer = Date.now() + serverOffsetMs;
    const elapsed = Math.max(0, nowServer - turnStartedAt);
    return Math.max(0, baseMs - elapsed);
  }, [baseMs, isRunning, turnStartedAt, serverOffsetMs]);

  const [displayMs, setDisplayMs] = useState<number | null>(() => computeRemaining());

  useEffect(() => {
    setDisplayMs(computeRemaining());
    if (!isRunning || baseMs === null || turnStartedAt === null) return;
    const id = window.setInterval(() => {
      setDisplayMs(computeRemaining());
    }, 500);
    return () => window.clearInterval(id);
  }, [computeRemaining, isRunning, baseMs, turnStartedAt]);

  const isLow = displayMs !== null && displayMs <= 15000 && isTurn;
  return (
    <div
      className={`font-mono text-sm sm:text-base font-black tabular-nums px-2.5 py-1 rounded-lg border ${
        isLow
          ? 'border-rose-500 bg-rose-500/20 text-rose-300 animate-pulse'
          : isTurn
          ? 'border-amber-400/60 bg-[#2C1810] text-amber-200'
          : 'border-amber-900/50 bg-[#140C09] text-amber-100/70'
      }`}
    >
      {formatClockMs(displayMs)}
    </div>
  );
});
XiangqiClockBadge.displayName = 'XiangqiClockBadge';

export const XiangqiGame: React.FC<XiangqiGameProps> = ({
  globalSoundEnabled,
  isSectionActive = true,
  onSyncGlobalSound,
  onPauseStateChange,
  onExitToHub,
  machines = [],
  currentMachineKey = null,
  currentMachineName = null,
  lockedMachineKey = null,
  pendingJoinRoomId = null,
  onConsumePendingJoinRoom,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerId = useMemo(() => getOrCreateXiangqiPlayerId(), []);

  const [settings, setSettings] = useState<XiangqiSettings>(() => {
    const loaded = loadXiangqiSettings();
    return { ...loaded, soundEnabled: globalSoundEnabled };
  });
  const [stats, setStats] = useState<XiangqiStats>(() => loadXiangqiStats());
  const [history, setHistory] = useState<XiangqiMatchRecord[]>(() =>
    loadXiangqiMatchHistory()
  );

  // Saved offline progress (only auto-open board if user paused beforehand)
  const initialSaved = useMemo(() => loadXiangqiOfflineProgress(), []);
  const [savedOfflineSnapshot, setSavedOfflineSnapshot] =
    useState<XiangqiSavedOfflineGame | null>(initialSaved);

  const [wsSnap, setWsSnap] = useState<XiangqiClientSnapshot>(() =>
    xiangqiWsClient.getSnapshot()
  );

  const [screen, setScreen] = useState<XiangqiScreen>(() => {
    if (pendingJoinRoomId) return 'ONLINE_LOBBY';
    if (initialSaved?.paused) return 'PLAYING';
    return 'MENU';
  });
  const [onlineTab, setOnlineTab] = useState<XiangqiOnlineTab>('create');
  const [lastPendingJoinCode, setLastPendingJoinCode] = useState<string | null>(() =>
    pendingJoinRoomId ? pendingJoinRoomId.trim().toUpperCase() : null
  );

  // Menu inline setup panels
  const [menuPanel, setMenuPanel] = useState<'ai' | 'local' | 'timed'>('ai');
  const [localRedName, setLocalRedName] = useState(settings.playerName || 'Kỳ thủ Đỏ');
  const [localBlackName, setLocalBlackName] = useState('Kỳ thủ Đen');
  const [localFaceToFace, setLocalFaceToFace] = useState(false);
  const [timedOpponent, setTimedOpponent] = useState<'ai' | 'local' | 'online'>('local');
  const [timedConfig, setTimedConfig] = useState<XiangqiTimeConfig>(settings.timeConfig);

  // Active Offline Game
  const [offlineGame, setOfflineGame] = useState<OfflineGameState | null>(() => {
    if (!initialSaved?.paused) return null;
    const redCheck = isInCheck(initialSaved.board, initialSaved.turn);
    return {
      matchId: `xq_res_${Date.now()}`,
      mode: initialSaved.mode,
      board: initialSaved.board,
      turn: initialSaved.turn,
      humanColor: initialSaved.humanColor,
      aiDifficulty: initialSaved.aiDifficulty,
      redName: initialSaved.redName,
      blackName: initialSaved.blackName,
      moves: initialSaved.moves,
      positionKeys: initialSaved.positionKeys,
      noCapturePlies: initialSaved.noCapturePlies,
      timeConfig: initialSaved.timeConfig,
      redTimeMs: initialSaved.redTimeMs,
      blackTimeMs: initialSaved.blackTimeMs,
      flipped: initialSaved.flipped,
      faceToFace: initialSaved.faceToFace,
      hintsUsed: initialSaved.hintsUsed,
      status: initialSaved.paused ? 'PAUSED' : 'PLAYING',
      paused: initialSaved.paused,
      winner: null,
      endReason: null,
      inCheckColor: redCheck ? initialSaved.turn : null,
      checkingCoords: redCheck
        ? getCheckingPieces(initialSaved.board, initialSaved.turn)
        : [],
      startedAt: initialSaved.startedAt,
      lastMoveStartMs: Date.now(),
    };
  });

  // UI Selection, Hint, Modals, Fullscreen, Confirmations
  const [selectedCoord, setSelectedCoord] = useState<XiangqiCoord | null>(null);
  const [hint, setHint] = useState<XiangqiHintResult | null>(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [onlineFlipped, setOnlineFlipped] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'resign' | 'undo' | null>(null);
  const [lastEloDelta, setLastEloDelta] = useState<number | null>(null);
  const [optimisticOnlineMove, setOptimisticOnlineMove] = useState<{
    roomId: string;
    expectedVersion: number;
    from: XiangqiCoord;
    to: XiangqiCoord;
    board: XiangqiBoardMatrix;
    nextTurn: XiangqiColor;
  } | null>(null);
  const lastSelfOnlineMoveKeyRef = useRef<string | null>(null);

  const [showGuide, setShowGuide] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // Sync sound setting
  useEffect(() => {
    xiangqiSound.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  useEffect(() => {
    setSettings((prev) =>
      prev.soundEnabled === globalSoundEnabled
        ? prev
        : { ...prev, soundEnabled: globalSoundEnabled }
    );
  }, [globalSoundEnabled]);

  const updateSettings = useCallback(
    (next: XiangqiSettings) => {
      setSettings(next);
      saveXiangqiSettings(next);
      if (next.soundEnabled !== globalSoundEnabled) {
        onSyncGlobalSound(next.soundEnabled);
        const g = loadGlobalRelaxSettings();
        saveGlobalRelaxSettings({ ...g, soundEnabled: next.soundEnabled });
      }
    },
    [globalSoundEnabled, onSyncGlobalSound]
  );

  const toggleSound = () => {
    const nextSound = !settings.soundEnabled;
    updateSettings({ ...settings, soundEnabled: nextSound });
    if (nextSound) xiangqiSound.playSelect();
  };

  // Subscribe to WebSocket snapshot
  useEffect(() => {
    const unsub = xiangqiWsClient.subscribe((snap) => setWsSnap(snap));
    return unsub;
  }, []);

  // Sync locked workstation presence while Xiangqi view is active
  useEffect(() => {
    const activeLockedName = lockedMachineKey
      ? machines.find((m) => m.key === lockedMachineKey)?.name || currentMachineName || null
      : null;
    xiangqiWsClient.setPresence({
      playerName: settings.playerName,
      elo: stats.elo,
      lockedMachineKey: lockedMachineKey || null,
      lockedMachineName: activeLockedName,
    });
  }, [settings.playerName, stats.elo, lockedMachineKey, machines, currentMachineName]);

  // Auto-join from ?xiangqiRoom=CODE invite link or accepted workstation invite
  useEffect(() => {
    if (!pendingJoinRoomId) return;
    const code = pendingJoinRoomId.trim().toUpperCase();
    const myMachine = machines.find((m) => m.key === (lockedMachineKey || currentMachineKey));
    const activeLockedName = lockedMachineKey
      ? machines.find((m) => m.key === lockedMachineKey)?.name || currentMachineName || null
      : null;
    setLastPendingJoinCode(code);
    xiangqiWsClient.ensureConnected();
    xiangqiWsClient.setPresence({
      playerName: settings.playerName,
      elo: stats.elo,
      lockedMachineKey: lockedMachineKey || null,
      lockedMachineName: activeLockedName,
    });
    xiangqiWsClient.joinRoom({
      roomId: code,
      playerName: settings.playerName,
      elo: stats.elo,
      machineKey: myMachine?.key || currentMachineKey || null,
      machineName: myMachine?.name || currentMachineName || null,
    });
    setScreen('ONLINE_LOBBY');
    setOnlineTab('join');
    onConsumePendingJoinRoom?.();
  }, [
    pendingJoinRoomId,
    onConsumePendingJoinRoom,
    settings.playerName,
    stats.elo,
    machines,
    lockedMachineKey,
    currentMachineKey,
    currentMachineName,
  ]);

  // Switch screen automatically when an Online room starts playing, rematches (color swap), or closes
  const prevRoomStateRef = useRef<{
    roomId: string;
    color: XiangqiColor | null;
    movesLen: number;
  } | null>(null);
  useEffect(() => {
    const room = wsSnap.room;
    if (room && (room.status === 'PLAYING' || room.status === 'FINISHED')) {
      setOfflineGame(null);
      setScreen('PLAYING');
      const prev = prevRoomStateRef.current;
      const isNewRoom = !prev || prev.roomId !== room.roomId;
      const isRematchReset =
        Boolean(prev) &&
        room.status === 'PLAYING' &&
        room.moves.length === 0 &&
        (prev!.movesLen > 0 || prev!.color !== wsSnap.yourColor);
      if (isNewRoom || isRematchReset) {
        setOnlineFlipped(wsSnap.yourColor === 'black');
        setSelectedCoord(null);
        setHint(null);
        setLastEloDelta(null);
        setConfirmAction(null);
      }
      prevRoomStateRef.current = {
        roomId: room.roomId,
        color: wsSnap.yourColor,
        movesLen: room.moves.length,
      };
    } else if (!room && prevRoomStateRef.current) {
      prevRoomStateRef.current = null;
      if (screen === 'PLAYING' && !offlineGame) {
        setScreen('ONLINE_LOBBY');
      }
    }
  }, [wsSnap.room, wsSnap.yourColor, screen, offlineGame]);

  // Notify RelaxMenu pause state for tab-return resume semantics
  useEffect(() => {
    const isOfflinePaused =
      screen === 'PLAYING' && Boolean(offlineGame?.paused);
    const isOnlineActive =
      Boolean(wsSnap.room) &&
      wsSnap.room?.status !== 'FINISHED' &&
      wsSnap.room?.status !== 'CANCELLED';
    onPauseStateChange?.(isOfflinePaused || isOnlineActive);
  }, [screen, offlineGame?.paused, wsSnap.room, onPauseStateChange]);

  // Auto-pause offline timed/active match if user navigates away to hospital work tab
  const prevSectionActiveRef = useRef(isSectionActive);
  useEffect(() => {
    const was = prevSectionActiveRef.current;
    prevSectionActiveRef.current = isSectionActive;
    if (was && !isSectionActive && screen === 'PLAYING' && offlineGame && !offlineGame.paused && offlineGame.status === 'PLAYING') {
      // Keep running state clean; only user Pause button persists paused=true for auto-resume
    }
  }, [isSectionActive, screen, offlineGame]);

  // Fullscreen listener
  useEffect(() => {
    const handler = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  // Web Worker setup for off-thread AI & Hint calculation
  const workerRef = useRef<Worker | null>(null);
  const aiGenRef = useRef<number>(0);

  useEffect(() => {
    try {
      const worker = new Worker(new URL('./xiangqi.worker.ts', import.meta.url), {
        type: 'module',
      });
      workerRef.current = worker;
      return () => {
        worker.terminate();
        workerRef.current = null;
      };
    } catch {
      workerRef.current = null;
    }
  }, []);

  const runWorkerTask = useCallback(
    <T,>(
      payload:
        | { kind: 'ai_move'; board: XiangqiBoardMatrix; color: XiangqiColor; difficulty: XiangqiAIDifficulty }
        | { kind: 'hint'; board: XiangqiBoardMatrix; color: XiangqiColor }
    ): Promise<T> => {
      const w = workerRef.current;
      if (!w) {
        return new Promise((resolve) => {
          window.setTimeout(() => {
            if (payload.kind === 'hint') {
              resolve(getSmartXiangqiHint(payload.board, payload.color) as T);
            } else {
              resolve(
                findBestXiangqiMove(
                  payload.board,
                  payload.color,
                  payload.difficulty
                ) as T
              );
            }
          }, 16);
        });
      }

      return new Promise((resolve, reject) => {
        const requestId = Math.floor(Math.random() * 1_000_000_000);
        const handleMsg = (ev: MessageEvent<{ requestId: number; ok: boolean; result?: unknown; hint?: unknown; error?: string }>) => {
          if (!ev.data || ev.data.requestId !== requestId) return;
          w.removeEventListener('message', handleMsg);
          if (!ev.data.ok) {
            reject(new Error(ev.data.error || 'Worker failed'));
            return;
          }
          resolve((payload.kind === 'hint' ? ev.data.hint : ev.data.result) as T);
        };
        w.addEventListener('message', handleMsg);
        w.postMessage({ requestId, ...payload });
      });
    },
    []
  );

  // Helper to update local tournament if an offline tournament match concludes
  const updateLocalTournamentOnFinish = useCallback(
    (
      tourRef: { tournamentId: string; matchId: string } | undefined,
      winner: XiangqiWinner
    ) => {
      if (!tourRef) return;
      const list = loadLocalXiangqiTournaments();
      const tour = list.find((t) => t.id === tourRef.tournamentId);
      if (!tour) return;
      const match = tour.matches.find((m) => m.id === tourRef.matchId);
      if (!match || match.status === 'finished') return;

      match.status = 'finished';
      const redP = tour.participants.find((p) => p.id === match.redId);
      const blackP = tour.participants.find((p) => p.id === match.blackId);

      if (winner === 'draw') {
        match.winnerId = 'draw';
        if (redP) {
          redP.draws += 1;
          redP.score += 0.5;
        }
        if (blackP) {
          blackP.draws += 1;
          blackP.score += 0.5;
        }
      } else {
        const winP = winner === 'red' ? redP : blackP;
        const loseP = winner === 'red' ? blackP : redP;
        match.winnerId = winP?.id || null;
        if (winP) {
          winP.wins += 1;
          winP.score += 1;
        }
        if (loseP) {
          loseP.losses += 1;
          if (tour.format === 'knockout') loseP.eliminated = true;
        }
      }

      // Advance knockout bracket if current round complete
      const roundMatches = tour.matches.filter((m) => m.round === tour.currentRound);
      if (roundMatches.every((m) => m.status === 'finished')) {
        if (tour.format === 'knockout') {
          const winners = roundMatches
            .map((m) =>
              m.winnerId === 'draw' ? m.redId : m.winnerId
            )
            .filter((id): id is string => Boolean(id));
          if (winners.length <= 1) {
            tour.status = 'completed';
          } else {
            tour.currentRound += 1;
            for (let i = 0; i < winners.length; i += 2) {
              const a = winners[i];
              const b = winners[i + 1] || null;
              tour.matches.push({
                id: `ltm_${tour.currentRound}_${i}`,
                round: tour.currentRound,
                redId: a,
                blackId: b,
                winnerId: b ? null : a,
                roomId: null,
                status: b ? 'pending' : 'finished',
              });
            }
          }
        } else if (tour.matches.every((m) => m.status === 'finished')) {
          tour.status = 'completed';
        }
      }
      saveLocalXiangqiTournaments(list);
    },
    []
  );

  // Record finished matches (Offline & Online) once per match ID
  const recordedMatchIdsRef = useRef<Set<string>>(new Set());

  const finalizeMatchRecord = useCallback(
    (params: {
      recordId: string;
      mode: XiangqiPlayMode;
      aiDifficulty?: XiangqiAIDifficulty;
      redPlayerName: string;
      blackPlayerName: string;
      playerColor: XiangqiColor;
      winner: XiangqiWinner;
      endReason: XiangqiEndReason;
      moves: XiangqiMoveRecord[];
      startedAt: string;
      opponentElo?: number;
      localTournamentRef?: { tournamentId: string; matchId: string };
    }) => {
      if (recordedMatchIdsRef.current.has(params.recordId)) return;
      recordedMatchIdsRef.current.add(params.recordId);

      const endedAt = new Date().toISOString();
      const durationSec = Math.max(
        1,
        Math.round((Date.now() - new Date(params.startedAt).getTime()) / 1000)
      );

      const record: XiangqiMatchRecord = {
        id: params.recordId,
        mode: params.mode,
        aiDifficulty: params.aiDifficulty,
        redPlayerName: params.redPlayerName,
        blackPlayerName: params.blackPlayerName,
        playerColor: params.playerColor,
        winner: params.winner,
        endReason: params.endReason,
        movesCount: params.moves.length,
        moves: params.moves,
        initialFen: boardToFen(createInitialXiangqiBoard(), 'red'),
        startedAt: params.startedAt,
        endedAt,
        durationSec,
      };

      const { stats: nextStats, eloDelta } = recordXiangqiMatchResult({
        record,
        opponentElo: params.opponentElo,
        playerName: settings.playerName,
      });
      setStats(nextStats);
      setHistory(loadXiangqiMatchHistory());
      setLastEloDelta(params.mode === 'online' ? eloDelta : null);

      if (params.mode !== 'online') {
        clearXiangqiOfflineProgress();
        setSavedOfflineSnapshot(null);
      }

      updateLocalTournamentOnFinish(params.localTournamentRef, params.winner);

      if (params.winner === params.playerColor) xiangqiSound.playCheckmate();
      else if (params.winner === 'draw') xiangqiSound.playNotify();
      else if (params.endReason === 'timeout') xiangqiSound.playTimeout();
      else xiangqiSound.playLose();
    },
    [settings.playerName, updateLocalTournamentOnFinish]
  );

  // Watch Online room finish
  useEffect(() => {
    const room = wsSnap.room;
    if (!room || room.status !== 'FINISHED' || !wsSnap.yourColor) return;
    const recordId = `onl_${room.roomId}_${room.updatedAt}`;
    const oppColor = oppositeXiangqiColor(wsSnap.yourColor);
    const oppElo = room.players[oppColor]?.elo ?? 1200;
    finalizeMatchRecord({
      recordId,
      mode: 'online',
      redPlayerName: room.players.red?.name || 'Bên Đỏ',
      blackPlayerName: room.players.black?.name || 'Bên Đen',
      playerColor: wsSnap.yourColor,
      winner: room.winner,
      endReason: room.endReason,
      moves: room.moves,
      startedAt: new Date(room.createdAt).toISOString(),
      opponentElo: oppElo,
    });
  }, [wsSnap.room, wsSnap.yourColor, finalizeMatchRecord]);

  // Clear optimistic move cleanly on authoritative room updates or server errors
  useEffect(() => {
    setOptimisticOnlineMove((prev) => {
      if (!prev) return null;
      const room = wsSnap.room;
      if (!room || room.roomId !== prev.roomId || room.version !== prev.expectedVersion) {
        return null;
      }
      return prev;
    });
  }, [wsSnap.room?.roomId, wsSnap.room?.version]);

  useEffect(() => {
    if (wsSnap.lastError) {
      setOptimisticOnlineMove(null);
      lastSelfOnlineMoveKeyRef.current = null;
    }
  }, [wsSnap.lastError?.id]);

  // Play online move audio feedback (avoid double sound on our own optimistic move)
  const prevOnlineMovesLenRef = useRef<number>(0);
  useEffect(() => {
    const room = wsSnap.room;
    if (!room) {
      prevOnlineMovesLenRef.current = 0;
      lastSelfOnlineMoveKeyRef.current = null;
      return;
    }
    if (room.moves.length > prevOnlineMovesLenRef.current) {
      const last = room.moves[room.moves.length - 1];
      const moveKey = last
        ? `${last.from.row}:${last.from.col}-${last.to.row}:${last.to.col}:${room.moves.length}`
        : null;
      if (moveKey && lastSelfOnlineMoveKeyRef.current === moveKey) {
        lastSelfOnlineMoveKeyRef.current = null;
        if (last?.inCheckAfter) xiangqiSound.playCheck();
      } else {
        if (last?.inCheckAfter) xiangqiSound.playCheck();
        else if (last?.captured) xiangqiSound.playCapture();
        else xiangqiSound.playMove();
      }
    }
    prevOnlineMovesLenRef.current = room.moves.length;
  }, [wsSnap.room]);

  // Persist offline game state cleanly
  const persistOfflineState = useCallback((game: OfflineGameState) => {
    if (game.status === 'FINISHED') {
      clearXiangqiOfflineProgress();
      setSavedOfflineSnapshot(null);
      return;
    }
    const payload: XiangqiSavedOfflineGame = {
      mode: game.mode,
      board: game.board,
      turn: game.turn,
      humanColor: game.humanColor,
      aiDifficulty: game.aiDifficulty,
      redName: game.redName,
      blackName: game.blackName,
      moves: game.moves,
      positionKeys: game.positionKeys,
      noCapturePlies: game.noCapturePlies,
      timeConfig: game.timeConfig,
      redTimeMs: game.redTimeMs,
      blackTimeMs: game.blackTimeMs,
      flipped: game.flipped,
      faceToFace: game.faceToFace,
      hintsUsed: game.hintsUsed,
      status: game.paused ? 'PAUSED' : 'PLAYING',
      paused: game.paused,
      startedAt: game.startedAt,
      savedAt: new Date().toISOString(),
    };
    saveXiangqiOfflineProgress(payload);
    setSavedOfflineSnapshot(payload);
  }, []);

  // Apply a validated offline move
  const commitOfflineMove = useCallback(
    (from: XiangqiCoord, to: XiangqiCoord) => {
      setOfflineGame((prev) => {
        if (!prev || prev.status !== 'PLAYING' || prev.paused) return prev;
        if (!isLegalXiangqiMove(prev.board, from, to, prev.turn)) return prev;

        const nextBoard = cloneXiangqiBoard(prev.board);
        const piece = nextBoard[from.row][from.col]!;
        const notation = formatMoveNotationVN(prev.board, { from, to });
        const captured = applyMoveMutate(nextBoard, from, to);
        const nextTurn = oppositeXiangqiColor(prev.turn);
        const now = Date.now();
        const elapsed = Math.max(0, now - prev.lastMoveStartMs);

        // Apply increment / Fischer bonus after move
        let redTimeMs = prev.redTimeMs;
        let blackTimeMs = prev.blackTimeMs;
        const incMs =
          prev.timeConfig.incrementMode !== 'none'
            ? prev.timeConfig.incrementSec * 1000
            : 0;
        if (prev.turn === 'red' && redTimeMs !== null) {
          redTimeMs = redTimeMs + incMs;
        } else if (prev.turn === 'black' && blackTimeMs !== null) {
          blackTimeMs = blackTimeMs + incMs;
        }

        const inCheckAfter = isInCheck(nextBoard, nextTurn);
        const moveRecord: XiangqiMoveRecord = {
          moveIndex: prev.moves.length + 1,
          color: prev.turn,
          pieceType: piece.type,
          from: { ...from },
          to: { ...to },
          captured: captured ? { ...captured } : null,
          ucci: moveToUcci({ from, to }),
          notation,
          inCheckAfter,
          elapsedMoveMs: elapsed,
          at: now,
        };

        const nextMoves = [...prev.moves, moveRecord];
        const nextKeys = [...prev.positionKeys, getPositionKey(nextBoard, nextTurn)];
        const nextNoCap = captured ? 0 : prev.noCapturePlies + 1;

        const evalRes = evaluateGameStatus({
          board: nextBoard,
          nextTurn,
          positionKeys: nextKeys,
          moveRecords: nextMoves,
          noCapturePlies: nextNoCap,
          rulePreset: settings.rulePreset,
        });

        if (evalRes.finished) {
          finalizeMatchRecord({
            recordId: prev.matchId,
            mode: prev.mode,
            aiDifficulty: prev.aiDifficulty,
            redPlayerName: prev.redName,
            blackPlayerName: prev.blackName,
            playerColor: prev.humanColor,
            winner: evalRes.winner,
            endReason: evalRes.endReason,
            moves: nextMoves,
            startedAt: prev.startedAt,
            localTournamentRef: prev.localTournamentRef,
          });
        } else {
          if (evalRes.inCheck) xiangqiSound.playCheck();
          else if (captured) xiangqiSound.playCapture();
          else xiangqiSound.playMove();
        }

        const nextState: OfflineGameState = {
          ...prev,
          board: nextBoard,
          turn: nextTurn,
          moves: nextMoves,
          positionKeys: nextKeys,
          noCapturePlies: nextNoCap,
          redTimeMs,
          blackTimeMs,
          status: evalRes.finished ? 'FINISHED' : 'PLAYING',
          winner: evalRes.winner,
          endReason: evalRes.endReason,
          inCheckColor: evalRes.inCheck ? nextTurn : null,
          checkingCoords: evalRes.checkingCoords,
          lastMoveStartMs: now,
        };

        persistOfflineState(nextState);
        return nextState;
      });

      setSelectedCoord(null);
      setHint(null);
      setConfirmAction(null);
    },
    [settings.rulePreset, finalizeMatchRecord, persistOfflineState]
  );

  // Offline AI turn runner (via Web Worker)
  useEffect(() => {
    if (
      screen !== 'PLAYING' ||
      !offlineGame ||
      offlineGame.mode !== 'ai' ||
      offlineGame.status !== 'PLAYING' ||
      offlineGame.paused ||
      offlineGame.turn === offlineGame.humanColor
    ) {
      setAiThinking(false);
      return;
    }

    const gen = ++aiGenRef.current;
    setAiThinking(true);
    const boardSnap = cloneXiangqiBoard(offlineGame.board);
    const aiColor = oppositeXiangqiColor(offlineGame.humanColor);
    const diff = offlineGame.aiDifficulty;

    const timer = window.setTimeout(() => {
      runWorkerTask<{ move: { from: XiangqiCoord; to: XiangqiCoord } | null }>({
        kind: 'ai_move',
        board: boardSnap,
        color: aiColor,
        difficulty: diff,
      })
        .then((res) => {
          if (aiGenRef.current !== gen) return;
          setAiThinking(false);
          if (res?.move) {
            commitOfflineMove(res.move.from, res.move.to);
          }
        })
        .catch(() => {
          if (aiGenRef.current === gen) setAiThinking(false);
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      aiGenRef.current++;
    };
  }, [
    screen,
    offlineGame?.status,
    offlineGame?.paused,
    offlineGame?.turn,
    offlineGame?.mode,
    offlineGame?.humanColor,
    offlineGame?.aiDifficulty,
    offlineGame?.moves.length,
    runWorkerTask,
    commitOfflineMove,
  ]);

  // Offline Clock Ticker (250ms accuracy)
  useEffect(() => {
    if (
      screen !== 'PLAYING' ||
      !offlineGame ||
      offlineGame.status !== 'PLAYING' ||
      offlineGame.paused ||
      offlineGame.timeConfig.baseTimeSec === null
    ) {
      return;
    }

    let lastTick = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const delta = now - lastTick;
      lastTick = now;

      setOfflineGame((prev) => {
        if (!prev || prev.status !== 'PLAYING' || prev.paused) return prev;
        if (prev.turn === 'red' && prev.redTimeMs !== null) {
          const nextMs = Math.max(0, prev.redTimeMs - delta);
          if (nextMs === 0) {
            finalizeMatchRecord({
              recordId: prev.matchId,
              mode: prev.mode,
              aiDifficulty: prev.aiDifficulty,
              redPlayerName: prev.redName,
              blackPlayerName: prev.blackName,
              playerColor: prev.humanColor,
              winner: 'black',
              endReason: 'timeout',
              moves: prev.moves,
              startedAt: prev.startedAt,
              localTournamentRef: prev.localTournamentRef,
            });
            return {
              ...prev,
              redTimeMs: 0,
              status: 'FINISHED',
              winner: 'black',
              endReason: 'timeout',
            };
          }
          return { ...prev, redTimeMs: nextMs };
        }
        if (prev.turn === 'black' && prev.blackTimeMs !== null) {
          const nextMs = Math.max(0, prev.blackTimeMs - delta);
          if (nextMs === 0) {
            finalizeMatchRecord({
              recordId: prev.matchId,
              mode: prev.mode,
              aiDifficulty: prev.aiDifficulty,
              redPlayerName: prev.redName,
              blackPlayerName: prev.blackName,
              playerColor: prev.humanColor,
              winner: 'red',
              endReason: 'timeout',
              moves: prev.moves,
              startedAt: prev.startedAt,
              localTournamentRef: prev.localTournamentRef,
            });
            return {
              ...prev,
              blackTimeMs: 0,
              status: 'FINISHED',
              winner: 'red',
              endReason: 'timeout',
            };
          }
          return { ...prev, blackTimeMs: nextMs };
        }
        return prev;
      });
    }, 250);

    return () => window.clearInterval(id);
  }, [
    screen,
    offlineGame?.status,
    offlineGame?.paused,
    offlineGame?.timeConfig.baseTimeSec,
    finalizeMatchRecord,
  ]);

  // Derived active match context (Online takes precedence if active)
  const onlineRoom =
    wsSnap.room &&
    (wsSnap.room.status === 'PLAYING' || wsSnap.room.status === 'FINISHED')
      ? wsSnap.room
      : null;
  const isOnlineMatch = Boolean(onlineRoom);

  const activeOptimisticMove = useMemo(() => {
    if (
      !onlineRoom ||
      !optimisticOnlineMove ||
      onlineRoom.status !== 'PLAYING' ||
      optimisticOnlineMove.roomId !== onlineRoom.roomId ||
      optimisticOnlineMove.expectedVersion !== onlineRoom.version
    ) {
      return null;
    }
    return optimisticOnlineMove;
  }, [onlineRoom, optimisticOnlineMove]);

  const activeBoard: XiangqiBoardMatrix = useMemo(() => {
    if (activeOptimisticMove) return activeOptimisticMove.board;
    if (onlineRoom) return onlineRoom.board;
    if (offlineGame) return offlineGame.board;
    return createInitialXiangqiBoard();
  }, [activeOptimisticMove, onlineRoom, offlineGame]);

  const activeTurn: XiangqiColor = activeOptimisticMove
    ? activeOptimisticMove.nextTurn
    : onlineRoom
    ? onlineRoom.currentTurn
    : offlineGame?.turn || 'red';

  const canInteractWithBoard = useMemo(() => {
    if (onlineRoom) {
      return (
        onlineRoom.status === 'PLAYING' &&
        wsSnap.connectionStatus === 'connected' &&
        wsSnap.yourColor === onlineRoom.currentTurn &&
        activeOptimisticMove === null
      );
    }
    if (!offlineGame) return false;
    if (offlineGame.status !== 'PLAYING' || offlineGame.paused) return false;
    if (offlineGame.mode === 'ai') {
      return offlineGame.turn === offlineGame.humanColor && !aiThinking;
    }
    return true;
  }, [
    onlineRoom,
    wsSnap.connectionStatus,
    wsSnap.yourColor,
    activeOptimisticMove,
    offlineGame,
    aiThinking,
  ]);

  const legalTargets = useMemo(() => {
    if (!selectedCoord) return [];
    const piece = activeBoard[selectedCoord.row]?.[selectedCoord.col];
    if (!piece || piece.color !== activeTurn) return [];
    return generateLegalMovesForPiece(
      activeBoard,
      selectedCoord.row,
      selectedCoord.col
    );
  }, [selectedCoord, activeBoard, activeTurn]);

  const handleCellClick = useCallback(
    (coord: XiangqiCoord) => {
      if (!canInteractWithBoard) return;
      const clickedPiece = activeBoard[coord.row]?.[coord.col];

      // Select friendly piece
      if (clickedPiece && clickedPiece.color === activeTurn) {
        if (
          selectedCoord &&
          selectedCoord.row === coord.row &&
          selectedCoord.col === coord.col
        ) {
          setSelectedCoord(null);
        } else {
          setSelectedCoord(coord);
          xiangqiSound.playSelect();
        }
        return;
      }

      // Attempt move if piece is selected
      if (selectedCoord) {
        const isTarget = legalTargets.some(
          (m) => m.row === coord.row && m.col === coord.col
        );
        if (isTarget) {
          if (onlineRoom) {
            const sent = xiangqiWsClient.placeMove(selectedCoord, coord);
            if (sent) {
              const nextBoard = cloneXiangqiBoard(activeBoard);
              const captured = applyMoveMutate(nextBoard, selectedCoord, coord);
              lastSelfOnlineMoveKeyRef.current = `${selectedCoord.row}:${selectedCoord.col}-${coord.row}:${coord.col}:${onlineRoom.moves.length + 1}`;
              setOptimisticOnlineMove({
                roomId: onlineRoom.roomId,
                expectedVersion: onlineRoom.version,
                from: selectedCoord,
                to: coord,
                board: nextBoard,
                nextTurn: oppositeXiangqiColor(activeTurn),
              });
              if (captured) xiangqiSound.playCapture();
              else xiangqiSound.playMove();
            }
            setSelectedCoord(null);
            setHint(null);
          } else {
            commitOfflineMove(selectedCoord, coord);
          }
          return;
        }
      }

      setSelectedCoord(null);
    },
    [
      canInteractWithBoard,
      activeBoard,
      activeTurn,
      selectedCoord,
      legalTargets,
      onlineRoom,
      commitOfflineMove,
    ]
  );

  // Start modes
  const startAIGame = (customTime?: XiangqiTimeConfig) => {
    const humanColor: XiangqiColor =
      settings.aiPlayerColorChoice === 'random'
        ? Math.random() < 0.5
          ? 'red'
          : 'black'
        : settings.aiPlayerColorChoice;
    const diffCfg = AI_DIFFICULTY_CONFIGS[settings.aiDifficulty];
    const redName =
      humanColor === 'red'
        ? settings.playerName
        : `Máy AI (${diffCfg.label})`;
    const blackName =
      humanColor === 'black'
        ? settings.playerName
        : `Máy AI (${diffCfg.label})`;
    const game = buildInitialOfflineState({
      mode: 'ai',
      humanColor,
      aiDifficulty: settings.aiDifficulty,
      redName,
      blackName,
      timeConfig: customTime || {
        preset: 'unlimited',
        baseTimeSec: null,
        incrementMode: 'none',
        incrementSec: 0,
        reconnectGraceSec: 120,
      },
    });
    setOfflineGame(game);
    persistOfflineState(game);
    setSelectedCoord(null);
    setHint(null);
    setLastEloDelta(null);
    setConfirmAction(null);
    setScreen('PLAYING');
  };

  const startLocalGame = (customTime?: XiangqiTimeConfig) => {
    const tc = customTime || {
      preset: 'unlimited',
      baseTimeSec: null,
      incrementMode: 'none',
      incrementSec: 0,
      reconnectGraceSec: 120,
    };
    const isTimed = tc.baseTimeSec !== null;
    const game = buildInitialOfflineState({
      mode: isTimed ? 'timed_local' : 'local',
      humanColor: 'red',
      aiDifficulty: settings.aiDifficulty,
      redName: localRedName.trim() || 'Kỳ thủ Đỏ',
      blackName: localBlackName.trim() || 'Kỳ thủ Đen',
      timeConfig: tc,
      faceToFace: localFaceToFace,
    });
    setOfflineGame(game);
    persistOfflineState(game);
    setSelectedCoord(null);
    setHint(null);
    setLastEloDelta(null);
    setConfirmAction(null);
    setScreen('PLAYING');
  };

  const resumeSavedOffline = () => {
    if (!savedOfflineSnapshot) return;
    const inChk = isInCheck(savedOfflineSnapshot.board, savedOfflineSnapshot.turn);
    setOfflineGame({
      matchId: `xq_res_${Date.now()}`,
      mode: savedOfflineSnapshot.mode,
      board: savedOfflineSnapshot.board,
      turn: savedOfflineSnapshot.turn,
      humanColor: savedOfflineSnapshot.humanColor,
      aiDifficulty: savedOfflineSnapshot.aiDifficulty,
      redName: savedOfflineSnapshot.redName,
      blackName: savedOfflineSnapshot.blackName,
      moves: savedOfflineSnapshot.moves,
      positionKeys: savedOfflineSnapshot.positionKeys,
      noCapturePlies: savedOfflineSnapshot.noCapturePlies,
      timeConfig: savedOfflineSnapshot.timeConfig,
      redTimeMs: savedOfflineSnapshot.redTimeMs,
      blackTimeMs: savedOfflineSnapshot.blackTimeMs,
      flipped: savedOfflineSnapshot.flipped,
      faceToFace: savedOfflineSnapshot.faceToFace,
      hintsUsed: savedOfflineSnapshot.hintsUsed,
      status: 'PLAYING',
      paused: false,
      winner: null,
      endReason: null,
      inCheckColor: inChk ? savedOfflineSnapshot.turn : null,
      checkingCoords: inChk
        ? getCheckingPieces(savedOfflineSnapshot.board, savedOfflineSnapshot.turn)
        : [],
      startedAt: savedOfflineSnapshot.startedAt,
      lastMoveStartMs: Date.now(),
    });
    setScreen('PLAYING');
  };

  // Smart Hint (Offline modes)
  const handleRequestHint = () => {
    if (isOnlineMatch || !offlineGame || offlineGame.status !== 'PLAYING' || offlineGame.paused) {
      return;
    }
    setHintLoading(true);
    const bSnap = cloneXiangqiBoard(offlineGame.board);
    runWorkerTask<XiangqiHintResult>({
      kind: 'hint',
      board: bSnap,
      color: offlineGame.turn,
    })
      .then((res) => {
        setHint(res);
        setOfflineGame((prev) =>
          prev ? { ...prev, hintsUsed: prev.hintsUsed + 1 } : prev
        );
      })
      .finally(() => setHintLoading(false));
  };

  // Undo (Offline)
  const performOfflineUndo = useCallback(() => {
    setOfflineGame((prev) => {
      if (!prev || prev.status !== 'PLAYING' || prev.moves.length === 0) return prev;
      const stepsToRevert =
        prev.mode === 'ai'
          ? prev.turn === prev.humanColor && prev.moves.length >= 2
            ? 2
            : 1
          : 1;
      const nextCount = Math.max(0, prev.moves.length - stepsToRevert);
      const nextBoard = createInitialXiangqiBoard();
      for (let i = 0; i < nextCount; i++) {
        applyMoveMutate(nextBoard, prev.moves[i].from, prev.moves[i].to);
      }
      const nextTurn: XiangqiColor = nextCount % 2 === 0 ? 'red' : 'black';
      const inChk = isInCheck(nextBoard, nextTurn);
      const updated: OfflineGameState = {
        ...prev,
        board: nextBoard,
        turn: nextTurn,
        moves: prev.moves.slice(0, nextCount),
        positionKeys: prev.positionKeys.slice(0, nextCount + 1),
        noCapturePlies: 0,
        inCheckColor: inChk ? nextTurn : null,
        checkingCoords: inChk ? getCheckingPieces(nextBoard, nextTurn) : [],
        lastMoveStartMs: Date.now(),
      };
      persistOfflineState(updated);
      return updated;
    });
    setSelectedCoord(null);
    setHint(null);
    setConfirmAction(null);
  }, [persistOfflineState]);

  // Pause / Resume Offline
  const toggleOfflinePause = useCallback(() => {
    setOfflineGame((prev) => {
      if (!prev || prev.status === 'FINISHED') return prev;
      const nextPaused = !prev.paused;
      const updated: OfflineGameState = {
        ...prev,
        paused: nextPaused,
        status: nextPaused ? 'PAUSED' : 'PLAYING',
        lastMoveStartMs: Date.now(),
      };
      persistOfflineState(updated);
      onPauseStateChange?.(nextPaused);
      return updated;
    });
  }, [persistOfflineState, onPauseStateChange]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showGuide) setShowGuide(false);
        else if (showSettings) setShowSettings(false);
        else if (showStats) setShowStats(false);
        else if (showLeaderboard) setShowLeaderboard(false);
        else if (showHistory) setShowHistory(false);
        else {
          setSelectedCoord(null);
          setConfirmAction(null);
        }
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (screen === 'PLAYING') {
        if (e.key.toLowerCase() === 'r') {
          if (onlineRoom) setOnlineFlipped((f) => !f);
          else setOfflineGame((p) => (p ? { ...p, flipped: !p.flipped } : p));
        } else if (e.key.toLowerCase() === 'p' && !onlineRoom) {
          toggleOfflinePause();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    onlineRoom,
    showGuide,
    showSettings,
    showStats,
    showLeaderboard,
    showHistory,
    toggleOfflinePause,
  ]);

  const activeMoves = onlineRoom ? onlineRoom.moves : offlineGame?.moves || [];
  const lastMove = useMemo(() => {
    if (activeOptimisticMove) {
      return { from: activeOptimisticMove.from, to: activeOptimisticMove.to };
    }
    if (activeMoves.length > 0) {
      const m = activeMoves[activeMoves.length - 1];
      return { from: m.from, to: m.to };
    }
    return null;
  }, [activeOptimisticMove, activeMoves]);

  const activeInCheckColor = onlineRoom
    ? onlineRoom.inCheckColor
    : offlineGame?.inCheckColor ?? null;
  const activeCheckingCoords = onlineRoom
    ? onlineRoom.checkingCoords
    : offlineGame?.checkingCoords ?? [];

  const isFinished = onlineRoom
    ? onlineRoom.status === 'FINISHED'
    : offlineGame?.status === 'FINISHED';
  const activeWinner: XiangqiWinner = onlineRoom
    ? onlineRoom.winner
    : offlineGame?.winner ?? null;
  const activeEndReason: XiangqiEndReason = onlineRoom
    ? onlineRoom.endReason
    : offlineGame?.endReason ?? null;

  const boardFlipped = onlineRoom ? onlineFlipped : Boolean(offlineGame?.flipped);
  const redName = onlineRoom
    ? onlineRoom.players.red?.name || 'Bên Đỏ'
    : offlineGame?.redName || 'Bên Đỏ';
  const blackName = onlineRoom
    ? onlineRoom.players.black?.name || 'Bên Đen'
    : offlineGame?.blackName || 'Bên Đen';
  const redClockMs = onlineRoom ? onlineRoom.redTimeMs : offlineGame?.redTimeMs ?? null;
  const blackClockMs = onlineRoom ? onlineRoom.blackTimeMs : offlineGame?.blackTimeMs ?? null;

  const topColor: XiangqiColor = boardFlipped ? 'red' : 'black';
  const bottomColor: XiangqiColor = boardFlipped ? 'black' : 'red';

  const renderPlayerCard = (side: XiangqiColor) => {
    const isRed = side === 'red';
    const name = isRed ? redName : blackName;
    const ms = isRed ? redClockMs : blackClockMs;
    const isTurn = !isFinished && activeTurn === side;
    const onlinePlayer = onlineRoom?.players[side];
    const isYou = isOnlineMatch && wsSnap.yourColor === side;

    return (
      <div
        className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
          isTurn
            ? 'border-amber-400 bg-amber-400/15 shadow-sm'
            : 'border-amber-900/50 bg-[#1F120D]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-8 h-8 rounded-full border-2 flex items-center justify-center font-serif font-black text-sm shrink-0 ${
              isRed
                ? 'bg-[#B91C1C] border-amber-300 text-amber-50'
                : 'bg-[#1E293B] border-slate-400 text-slate-100'
            }`}
          >
            {isRed ? '帥' : '將'}
          </span>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-white truncate flex items-center gap-1.5">
              <span>{name}</span>
              {isYou && (
                <span className="text-[10px] font-bold text-amber-300">(Bạn)</span>
              )}
            </div>
            <div className="text-[11px] text-amber-200/75 flex items-center gap-2">
              <span>{isRed ? 'Quân Đỏ (Tiên)' : 'Quân Đen (Hậu)'}</span>
              {onlinePlayer && (
                <>
                  <span>·</span>
                  <span className="font-mono">{onlinePlayer.elo} ELO</span>
                  {onlinePlayer.machineName && (
                    <>
                      <span>·</span>
                      <span className="text-sky-300 font-bold">{onlinePlayer.machineName}</span>
                    </>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 ${
                      onlinePlayer.connectionStatus === 'connected'
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {onlinePlayer.connectionStatus === 'connected' ? (
                      <Wifi className="w-3 h-3" />
                    ) : (
                      <WifiOff className="w-3 h-3" />
                    )}
                  </span>
                </>
              )}
              {!onlineRoom && offlineGame?.mode === 'ai' && side !== offlineGame.humanColor && aiThinking && (
                <span className="text-amber-300 font-bold animate-pulse">
                  AI đang tính nước...
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeInCheckColor === side && !isFinished && (
            <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black animate-pulse">
              BỊ CHIẾU
            </span>
          )}
          <XiangqiClockBadge
            baseMs={ms}
            isRunning={Boolean(
              onlineRoom &&
                onlineRoom.status === 'PLAYING' &&
                onlineRoom.currentTurn === side &&
                onlineRoom.turnStartedAt !== null
            )}
            turnStartedAt={onlineRoom?.turnStartedAt ?? null}
            serverOffsetMs={wsSnap.serverOffsetMs}
            isTurn={isTurn}
          />
        </div>
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      className={`space-y-4 ${
        isFullscreen ? 'bg-[#120906] p-4 sm:p-6 min-h-screen overflow-y-auto' : ''
      }`}
    >
      {/* ===== MENU SCREEN (13 Core Entries) ===== */}
      {screen === 'MENU' && (
        <div className="space-y-4">
          {/* Top Banner Header */}
          <div className="rounded-2xl border border-amber-500/35 bg-gradient-to-r from-[#2A140E] via-[#3A1C12] to-[#1D0F0B] p-5 sm:p-6 text-amber-50 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                Chinese Chess · Xiangqi Master Arena
              </div>
              <h2 className="text-2xl sm:text-3xl font-black font-display text-white tracking-tight">
                CỜ TƯỚNG – CHINESE CHESS ONLINE
              </h2>
              <p className="text-xs sm:text-sm text-amber-100/80 max-w-2xl">
                Đấu trí AI Alpha-Beta 5 cấp độ, 2 người cùng thiết bị, thách đấu trực tuyến 2 thiết bị theo thời gian thực, đồng hồ Fischer và giải đấu chuyên nghiệp.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="px-3.5 py-2 rounded-xl border border-amber-400/40 bg-[#140B08]/90 text-xs">
                <div className="text-[10px] text-amber-300 font-bold uppercase">Xếp hạng Online</div>
                <div className="font-extrabold text-white">
                  {stats.tier} · <span className="font-mono text-amber-300">{stats.elo} ELO</span>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleSound}
                className="p-2.5 rounded-xl border border-amber-800/70 bg-[#23130E] hover:bg-[#331C15] text-amber-200 cursor-pointer"
                aria-label={settings.soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              >
                {settings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="p-2.5 rounded-xl border border-amber-800/70 bg-[#23130E] hover:bg-[#331C15] text-amber-200 cursor-pointer"
                aria-label="Toàn màn hình"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={onExitToHub}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Menu Thư giãn</span>
              </button>
            </div>
          </div>

          {/* Resume Saved Game Banner */}
          {savedOfflineSnapshot && (
            <div className="rounded-2xl border border-emerald-500/40 bg-[#12221B] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-emerald-50">
              <div>
                <div className="text-xs font-extrabold text-emerald-300">
                  Có ván Cờ Tướng chưa hoàn thành ({savedOfflineSnapshot.moves.length} nước)
                </div>
                <div className="text-xs text-emerald-100/80">
                  {savedOfflineSnapshot.redName} vs {savedOfflineSnapshot.blackName} · Lượt:{' '}
                  {savedOfflineSnapshot.turn === 'red' ? 'Đỏ' : 'Đen'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    clearXiangqiOfflineProgress();
                    setSavedOfflineSnapshot(null);
                  }}
                  className="px-3 py-2 rounded-xl border border-emerald-700/60 text-xs font-bold text-emerald-200 hover:bg-emerald-900/40 cursor-pointer"
                >
                  Xóa ván lưu
                </button>
                <button
                  type="button"
                  onClick={resumeSavedOffline}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Tiếp tục ván đang chơi</span>
                </button>
              </div>
            </div>
          )}

          {/* Main Grid: Mode Setup + All 13 Menu Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Column: Primary Modes & Online Quick Navigation */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="rounded-2xl border border-amber-500/30 bg-[#1B100C] p-3.5 space-y-2 text-amber-50">
                <div className="text-[11px] font-extrabold text-amber-300 uppercase px-1">
                  Chọn chế độ chơi
                </div>

                {/* 1. Chơi với máy AI */}
                <button
                  type="button"
                  onClick={() => setMenuPanel('ai')}
                  className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 cursor-pointer ${
                    menuPanel === 'ai'
                      ? 'border-amber-400 bg-amber-400/15'
                      : 'border-amber-900/50 bg-[#251611] hover:border-amber-700'
                  }`}
                >
                  <Bot className="w-5 h-5 text-amber-300 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold text-white">1. Chơi với máy AI</div>
                    <div className="text-[11px] text-amber-200/70">5 cấp độ Alpha-Beta từ Tập sự đến Cao thủ</div>
                  </div>
                </button>

                {/* 2. Hai người cùng thiết bị */}
                <button
                  type="button"
                  onClick={() => setMenuPanel('local')}
                  className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 cursor-pointer ${
                    menuPanel === 'local'
                      ? 'border-amber-400 bg-amber-400/15'
                      : 'border-amber-900/50 bg-[#251611] hover:border-amber-700'
                  }`}
                >
                  <Users className="w-5 h-5 text-sky-300 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold text-white">2. Hai người cùng thiết bị</div>
                    <div className="text-[11px] text-amber-200/70">Đấu trực tiếp, hỗ trợ xoay đối diện mặt đối mặt</div>
                  </div>
                </button>

                {/* 7. Chơi tính giờ */}
                <button
                  type="button"
                  onClick={() => setMenuPanel('timed')}
                  className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 cursor-pointer ${
                    menuPanel === 'timed'
                      ? 'border-amber-400 bg-amber-400/15'
                      : 'border-amber-900/50 bg-[#251611] hover:border-amber-700'
                  }`}
                >
                  <Timer className="w-5 h-5 text-rose-300 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold text-white">7. Chơi tính giờ (Fischer / Blitz)</div>
                    <div className="text-[11px] text-amber-200/70">5p, 10p, 15p, 30p hoặc tùy chỉnh cộng giây</div>
                  </div>
                </button>

                {/* 3, 4, 5, 6 Online Suite */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setOnlineTab('create');
                      setScreen('ONLINE_LOBBY');
                    }}
                    className="p-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
                      <Globe className="w-4 h-4" />
                      <span>3. Chơi Online</span>
                    </div>
                    <div className="text-[10px] text-emerald-100/75 mt-0.5">Sảnh đấu 2 thiết bị</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOnlineTab('create');
                      setScreen('ONLINE_LOBBY');
                    }}
                    className="p-2.5 rounded-xl border border-amber-800/60 bg-[#251611] hover:bg-[#341F18] text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                      <Plus className="w-4 h-4 text-amber-400" />
                      <span>4. Tạo phòng</span>
                    </div>
                    <div className="text-[10px] text-amber-100/70 mt-0.5">Tạo mã & link mời</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOnlineTab('join');
                      setScreen('ONLINE_LOBBY');
                    }}
                    className="p-2.5 rounded-xl border border-amber-800/60 bg-[#251611] hover:bg-[#341F18] text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                      <Search className="w-4 h-4 text-sky-400" />
                      <span>5. Tham gia phòng</span>
                    </div>
                    <div className="text-[10px] text-amber-100/70 mt-0.5">Nhập mã hoặc vào bàn</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOnlineTab('quick');
                      setScreen('ONLINE_LOBBY');
                    }}
                    className="p-2.5 rounded-xl border border-amber-800/60 bg-[#251611] hover:bg-[#341F18] text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                      <Swords className="w-4 h-4 text-rose-400" />
                      <span>6. Chơi nhanh</span>
                    </div>
                    <div className="text-[10px] text-amber-100/70 mt-0.5">Ghép đối thủ thật</div>
                  </button>
                </div>
              </div>

              {/* 8..13 Tools & Records Menu */}
              <div className="rounded-2xl border border-amber-500/30 bg-[#1B100C] p-3.5 text-amber-50">
                <div className="text-[11px] font-extrabold text-amber-300 uppercase px-1 mb-2">
                  Giải đấu, Hồ sơ & Tùy chỉnh
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    {
                      label: '8. Giải đấu',
                      icon: Trophy,
                      onClick: () => setScreen('TOURNAMENT'),
                    },
                    {
                      label: '9. Lịch sử đấu',
                      icon: History,
                      onClick: () => {
                        setHistory(loadXiangqiMatchHistory());
                        setShowHistory(true);
                      },
                    },
                    {
                      label: '10. Thống kê',
                      icon: Award,
                      onClick: () => setShowStats(true),
                    },
                    {
                      label: '11. Bảng xếp hạng',
                      icon: Cpu,
                      onClick: () => setShowLeaderboard(true),
                    },
                    {
                      label: '12. Cài đặt',
                      icon: Settings,
                      onClick: () => setShowSettings(true),
                    },
                    {
                      label: '13. Hướng dẫn',
                      icon: BookOpen,
                      onClick: () => setShowGuide(true),
                    },
                  ].map((btn) => {
                    const Icon = btn.icon;
                    return (
                      <button
                        key={btn.label}
                        type="button"
                        onClick={btn.onClick}
                        className="p-2.5 rounded-xl border border-amber-900/50 bg-[#241510] hover:border-amber-500/60 hover:bg-[#311C15] text-left flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <Icon className="w-4 h-4 text-amber-300 shrink-0" />
                        <span className="text-[11px] font-extrabold text-white truncate">
                          {btn.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Column: Active Mode Configurator */}
            <div className="lg:col-span-7 rounded-2xl border border-amber-500/30 bg-[#1B100C] p-5 text-amber-50 flex flex-col justify-between gap-4">
              {menuPanel === 'ai' && (
                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-bold text-amber-300 uppercase">
                      Thiết lập trận đấu với Máy (AI Alpha-Beta)
                    </div>
                    <h3 className="text-lg font-extrabold text-white mt-0.5">
                      Chọn cấp độ trí tuệ nhân tạo & Quân cầm
                    </h3>
                  </div>

                  <div className="space-y-2">
                    {(
                      Object.entries(AI_DIFFICULTY_CONFIGS) as [
                        XiangqiAIDifficulty,
                        (typeof AI_DIFFICULTY_CONFIGS)[XiangqiAIDifficulty]
                      ][]
                    ).map(([id, cfg]) => {
                      const active = settings.aiDifficulty === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => updateSettings({ ...settings, aiDifficulty: id })}
                          className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer ${
                            active
                              ? 'border-amber-400 bg-amber-400/15'
                              : 'border-amber-900/50 bg-[#241510] hover:border-amber-700'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-extrabold text-white">{cfg.label}</div>
                            <div className="text-[11px] text-amber-200/70">{cfg.description}</div>
                          </div>
                          {active && <Check className="w-4 h-4 text-amber-300 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-amber-200/80">Bạn cầm quân:</div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'red' as const, label: 'Đỏ (Đi trước)' },
                        { id: 'black' as const, label: 'Đen (Đi sau)' },
                        { id: 'random' as const, label: 'Ngẫu nhiên' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateSettings({ ...settings, aiPlayerColorChoice: opt.id })
                          }
                          className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                            settings.aiPlayerColorChoice === opt.id
                              ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                              : 'border-amber-900/50 bg-[#241510] text-amber-100/75'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => startAIGame()}
                    className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-black cursor-pointer shadow-lg"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Bắt đầu đấu với Máy AI</span>
                  </button>
                </div>
              )}

              {menuPanel === 'local' && (
                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-bold text-sky-300 uppercase">
                      Chế độ 2 Người trên cùng thiết bị
                    </div>
                    <h3 className="text-lg font-extrabold text-white mt-0.5">
                      Đấu trực tiếp & Tùy chọn xoay quân đối diện
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-3">
                      <label className="block text-xs font-bold text-red-300 mb-1">
                        Tên Bên Đỏ (Đi trước)
                      </label>
                      <input
                        type="text"
                        maxLength={32}
                        value={localRedName}
                        onChange={(e) => setLocalRedName(e.target.value)}
                        className="w-full bg-[#120A07] border border-amber-800 rounded-lg px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-3">
                      <label className="block text-xs font-bold text-sky-300 mb-1">
                        Tên Bên Đen (Đi sau)
                      </label>
                      <input
                        type="text"
                        maxLength={32}
                        value={localBlackName}
                        onChange={(e) => setLocalBlackName(e.target.value)}
                        className="w-full bg-[#120A07] border border-amber-800 rounded-lg px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>

                  <label className="flex items-center justify-between p-3.5 rounded-xl border border-amber-900/50 bg-[#241510] cursor-pointer">
                    <div>
                      <div className="text-xs font-extrabold text-white">
                        Chế độ ngồi đối diện (Face-to-Face)
                      </div>
                      <div className="text-[11px] text-amber-200/70">
                        Tự động xoay ngược 180° các quân Đen để 2 người ngồi đối diện dễ nhìn
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={localFaceToFace}
                      onChange={(e) => setLocalFaceToFace(e.target.checked)}
                      className="w-4 h-4 accent-amber-400 cursor-pointer"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => startLocalGame()}
                    className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-black cursor-pointer shadow-lg"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Bắt đầu ván 2 người</span>
                  </button>
                </div>
              )}

              {menuPanel === 'timed' && (
                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-bold text-rose-300 uppercase">
                      Chế độ Đồng hồ Tính giờ (Cờ chớp / Cờ nhanh / Tiêu chuẩn)
                    </div>
                    <h3 className="text-lg font-extrabold text-white mt-0.5">
                      Cấu hình thời gian & Đối thủ thi đấu
                    </h3>
                  </div>

                  <XiangqiTimeConfigPicker value={timedConfig} onChange={setTimedConfig} />

                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-amber-200/80">Chọn hình thức:</div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'local' as const, label: '2 người cùng máy' },
                        { id: 'ai' as const, label: 'Đấu với Máy AI' },
                        { id: 'online' as const, label: 'Tạo phòng Online' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTimedOpponent(opt.id)}
                          className={`py-2.5 px-2.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                            timedOpponent === opt.id
                              ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                              : 'border-amber-900/50 bg-[#241510] text-amber-100/75'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      updateSettings({ ...settings, timeConfig: timedConfig });
                      if (timedOpponent === 'online') {
                        setOnlineTab('create');
                        setScreen('ONLINE_LOBBY');
                      } else if (timedOpponent === 'ai') {
                        startAIGame(timedConfig);
                      } else {
                        startLocalGame(timedConfig);
                      }
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-black cursor-pointer shadow-lg"
                  >
                    <Clock className="w-4 h-4" />
                    <span>Vào trận tính giờ ngay</span>
                  </button>
                </div>
              )}

              {/* Compact Bottom Tip */}
              <div className="pt-3 border-t border-amber-900/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-200/70">
                <span>Tổng trận đã đấu: {stats.totalPlayed} · Thắng: {stats.wins}</span>
                <span>Phím tắt khi chơi: [R] Xoay bàn cờ · [P] Tạm dừng</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== ONLINE LOBBY SCREEN ===== */}
      {screen === 'ONLINE_LOBBY' && (
        <XiangqiOnlineLobbyView
          wsSnap={wsSnap}
          settings={settings}
          elo={stats.elo}
          initialTab={onlineTab}
          initialJoinCode={lastPendingJoinCode}
          machines={machines}
          currentMachineKey={currentMachineKey}
          currentMachineName={currentMachineName}
          lockedMachineKey={lockedMachineKey}
          onUpdateSettings={updateSettings}
          onBackToMenu={() => setScreen('MENU')}
        />
      )}

      {/* ===== TOURNAMENT SCREEN ===== */}
      {screen === 'TOURNAMENT' && (
        <XiangqiTournamentView
          wsSnap={wsSnap}
          settings={settings}
          playerId={playerId}
          elo={stats.elo}
          onBackToMenu={() => setScreen('MENU')}
          onLaunchLocalMatch={({ tournamentId, matchId, redName: rName, blackName: bName, timeConfig }) => {
            const game = buildInitialOfflineState({
              mode: timeConfig.baseTimeSec ? 'timed_local' : 'local',
              humanColor: 'red',
              aiDifficulty: settings.aiDifficulty,
              redName: rName,
              blackName: bName,
              timeConfig,
              localTournamentRef: { tournamentId, matchId },
            });
            setOfflineGame(game);
            persistOfflineState(game);
            setSelectedCoord(null);
            setHint(null);
            setScreen('PLAYING');
          }}
        />
      )}

      {/* ===== PLAYING SCREEN (OFFLINE & ONLINE) ===== */}
      {screen === 'PLAYING' && (offlineGame || onlineRoom) && (
        <div className="space-y-3">
          {/* Top Action Bar */}
          <div className="rounded-2xl border border-amber-500/30 bg-[#1B100C] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-amber-50">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (onlineRoom) {
                    xiangqiWsClient.leaveRoom();
                    setScreen('ONLINE_LOBBY');
                  } else {
                    if (offlineGame && !offlineGame.paused && offlineGame.status === 'PLAYING') {
                      onPauseStateChange?.(false);
                    }
                    setScreen('MENU');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-800/70 bg-[#2A1812] hover:bg-[#3A221A] text-xs font-bold cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{onlineRoom ? 'Rời phòng' : 'Menu Cờ Tướng'}</span>
              </button>

              <div className="text-xs font-extrabold text-amber-300 hidden sm:block">
                {onlineRoom
                  ? `Phòng Online #${onlineRoom.roomId}`
                  : offlineGame?.mode === 'ai'
                  ? `Đấu Máy AI (${AI_DIFFICULTY_CONFIGS[offlineGame.aiDifficulty].label})`
                  : '2 Người cùng thiết bị'}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {onlineRoom && wsSnap.connectionStatus !== 'connected' && (
                <button
                  type="button"
                  onClick={() => xiangqiWsClient.forceReconnectNow()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-amber-400/50 bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 text-xs font-extrabold cursor-pointer"
                >
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>Kết nối lại</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (onlineRoom) setOnlineFlipped((f) => !f);
                  else setOfflineGame((p) => (p ? { ...p, flipped: !p.flipped } : p));
                }}
                title="Xoay bàn cờ 180° (Phím R)"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-amber-800/60 bg-[#261611] hover:bg-[#362018] text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Xoay bàn</span>
              </button>

              {!onlineRoom && offlineGame && (
                <button
                  type="button"
                  onClick={toggleOfflinePause}
                  disabled={offlineGame.status === 'FINISHED'}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-amber-800/60 bg-[#261611] hover:bg-[#362018] disabled:opacity-45 text-xs font-bold cursor-pointer"
                >
                  {offlineGame.paused ? (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current text-emerald-400" />
                      <span>Tiếp tục</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5 text-amber-300" />
                      <span>Tạm dừng</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="p-1.5 rounded-xl border border-amber-800/60 bg-[#261611] hover:bg-[#362018] cursor-pointer"
                title="Cài đặt"
              >
                <Settings className="w-4 h-4 text-amber-200" />
              </button>

              <button
                type="button"
                onClick={() => setShowGuide(true)}
                className="p-1.5 rounded-xl border border-amber-800/60 bg-[#261611] hover:bg-[#362018] cursor-pointer"
                title="Hướng dẫn"
              >
                <BookOpen className="w-4 h-4 text-amber-200" />
              </button>

              <button
                type="button"
                onClick={toggleSound}
                className="p-1.5 rounded-xl border border-amber-800/60 bg-[#261611] hover:bg-[#362018] cursor-pointer"
                title="Âm thanh"
              >
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-amber-200" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="p-1.5 rounded-xl border border-amber-800/60 bg-[#261611] hover:bg-[#362018] cursor-pointer"
                title="Toàn màn hình"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4 text-amber-200" />
                ) : (
                  <Maximize2 className="w-4 h-4 text-amber-200" />
                )}
              </button>
            </div>
          </div>

          {/* Pending Online Draw / Undo Negotiation Banner */}
          {onlineRoom?.pendingRequest && onlineRoom.status === 'PLAYING' && (
            <div className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-50">
              {onlineRoom.pendingRequest.fromColor === wsSnap.yourColor ? (
                <span className="font-bold">
                  Đã gửi yêu cầu{' '}
                  {onlineRoom.pendingRequest.type === 'draw' ? 'Cầu hòa' : 'Đi lại'} tới đối thủ. Đang chờ phản hồi...
                </span>
              ) : (
                <>
                  <span className="font-extrabold">
                    {onlineRoom.pendingRequest.fromName} muốn{' '}
                    {onlineRoom.pendingRequest.type === 'draw'
                      ? 'Cầu hòa ván đấu này'
                      : 'Xin đi lại 1 nước'}
                    . Bạn có đồng ý không?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => xiangqiWsClient.respondPendingRequest(true)}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold cursor-pointer"
                    >
                      Đồng ý
                    </button>
                    <button
                      type="button"
                      onClick={() => xiangqiWsClient.respondPendingRequest(false)}
                      className="px-3.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/50 text-rose-200 font-bold cursor-pointer"
                    >
                      Từ chối
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Online Opponent Temporary Disconnect Banner */}
          {(() => {
            if (!onlineRoom || onlineRoom.status !== 'PLAYING' || !wsSnap.yourColor) {
              return null;
            }
            const oppSide: XiangqiColor = wsSnap.yourColor === 'red' ? 'black' : 'red';
            const oppPlayer = onlineRoom.players[oppSide];
            if (!oppPlayer || oppPlayer.connectionStatus !== 'disconnected') return null;
            return (
              <div className="rounded-xl border border-amber-400/50 bg-amber-950/50 px-4 py-2 text-xs font-bold text-amber-200 flex items-center gap-2">
                <WifiOff className="w-4 h-4 shrink-0 text-amber-300" />
                <span>
                  Đối thủ ({oppPlayer.name}) tạm mất kết nối. Phòng được giữ nguyên để chờ kết nối
                  lại...
                </span>
              </div>
            );
          })()}

          {/* Check Alert */}
          {activeInCheckColor && !isFinished && (
            <div className="rounded-xl border border-rose-500/60 bg-rose-950/60 px-4 py-2 text-center text-xs font-black text-rose-200 flex items-center justify-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>
                CHIẾU TƯỚNG! Bên {activeInCheckColor === 'red' ? 'Đỏ' : 'Đen'} đang bị chiếu!
              </span>
            </div>
          )}

          {/* Game Outcome Banner */}
          {isFinished && (
            <div className="rounded-2xl border border-amber-400/60 bg-gradient-to-r from-[#2E1810] via-[#3A1E14] to-[#24130D] p-4 text-amber-50 flex flex-wrap items-center justify-between gap-3 shadow-lg">
              <div>
                <div className="text-xs font-bold text-amber-300 uppercase">
                  Ván đấu kết thúc
                </div>
                <div className="text-lg font-black text-white">
                  {formatXiangqiOutcomeLabel(activeWinner, activeEndReason)}
                </div>
                <div className="text-xs text-amber-200/80">
                  Tổng số nước: {activeMoves.length}
                  {lastEloDelta !== null && (
                    <span className="ml-2 font-mono font-bold text-amber-300">
                      · Thay đổi ELO: {lastEloDelta >= 0 ? `+${lastEloDelta}` : lastEloDelta} ({stats.elo} · {stats.tier})
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onlineRoom ? (
                  (() => {
                    const oppSide: XiangqiColor | null =
                      wsSnap.yourColor === 'red'
                        ? 'black'
                        : wsSnap.yourColor === 'black'
                        ? 'red'
                        : null;
                    const oppLeft = Boolean(oppSide && onlineRoom.players[oppSide]?.leftRoom);
                    const meReady = Boolean(
                      wsSnap.yourColor && onlineRoom.players[wsSnap.yourColor]?.rematchReady
                    );
                    return (
                      <button
                        type="button"
                        onClick={() => xiangqiWsClient.requestRematch()}
                        disabled={oppLeft || meReady}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 text-xs font-extrabold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>
                          {oppLeft
                            ? 'Đối thủ đã rời phòng'
                            : meReady
                            ? 'Đã sẵn sàng đấu lại (Chờ đối thủ)'
                            : 'Đấu lại (Đổi bên)'}
                        </span>
                      </button>
                    );
                  })()
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!offlineGame) return;
                      if (offlineGame.mode === 'ai') startAIGame(offlineGame.timeConfig);
                      else startLocalGame(offlineGame.timeConfig);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Chơi ván mới</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Arena Grid: Board Column + Sidebar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 space-y-2.5">
              {renderPlayerCard(topColor)}

              <XiangqiBoard
                board={activeBoard}
                boardTheme={settings.boardTheme}
                pieceStyle={settings.pieceStyle}
                riverLabelStyle={settings.riverLabelStyle}
                showCoordinates={settings.showCoordinates}
                showValidMoves={settings.showValidMoves}
                animationsEnabled={settings.animationsEnabled}
                flipped={boardFlipped}
                faceToFace={Boolean(offlineGame?.faceToFace)}
                selectedCoord={selectedCoord}
                legalTargets={legalTargets}
                lastMove={lastMove}
                inCheckColor={activeInCheckColor}
                checkingCoords={activeCheckingCoords}
                hint={hint}
                isPaused={Boolean(offlineGame?.paused)}
                interactive={canInteractWithBoard}
                onCellClick={handleCellClick}
                onResume={toggleOfflinePause}
              />

              {renderPlayerCard(bottomColor)}
            </div>

            {/* Right Sidebar: Controls, Hint, Move History */}
            <div className="lg:col-span-5 space-y-3">
              {/* Action Controls */}
              <div className="rounded-2xl border border-amber-500/30 bg-[#1B100C] p-3.5 text-amber-50 space-y-2.5">
                <div className="text-[11px] font-extrabold text-amber-300 uppercase">
                  Thao tác trong ván
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {/* Hint (Offline practice only so Online remains fair) */}
                  <button
                    type="button"
                    disabled={
                      isOnlineMatch ||
                      isFinished ||
                      Boolean(offlineGame?.paused) ||
                      hintLoading
                    }
                    onClick={handleRequestHint}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-200 text-xs font-extrabold cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>
                      {isOnlineMatch
                        ? 'Gợi ý (Offline)'
                        : hintLoading
                        ? 'Đang phân tích...'
                        : 'Gợi ý nước đi'}
                    </span>
                  </button>

                  {/* Undo */}
                  <button
                    type="button"
                    disabled={
                      isFinished ||
                      activeMoves.length === 0 ||
                      Boolean(offlineGame?.paused) ||
                      (offlineGame?.mode !== 'ai' &&
                        !isOnlineMatch &&
                        !settings.allowLocalUndo)
                    }
                    onClick={() => {
                      if (onlineRoom) {
                        xiangqiWsClient.requestUndo();
                      } else if (offlineGame?.mode === 'ai') {
                        performOfflineUndo();
                      } else {
                        setConfirmAction('undo');
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-amber-700/60 bg-[#281711] hover:bg-[#382118] disabled:opacity-40 text-amber-100 text-xs font-extrabold cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>{onlineRoom ? 'Xin đi lại' : 'Đi lại'}</span>
                  </button>

                  {/* Draw Offer */}
                  <button
                    type="button"
                    disabled={isFinished || Boolean(offlineGame?.paused)}
                    onClick={() => {
                      if (onlineRoom) {
                        xiangqiWsClient.offerDraw();
                      } else if (offlineGame) {
                        finalizeMatchRecord({
                          recordId: offlineGame.matchId,
                          mode: offlineGame.mode,
                          aiDifficulty: offlineGame.aiDifficulty,
                          redPlayerName: offlineGame.redName,
                          blackPlayerName: offlineGame.blackName,
                          playerColor: offlineGame.humanColor,
                          winner: 'draw',
                          endReason: 'draw_agreement',
                          moves: offlineGame.moves,
                          startedAt: offlineGame.startedAt,
                          localTournamentRef: offlineGame.localTournamentRef,
                        });
                        setOfflineGame((prev) =>
                          prev
                            ? {
                                ...prev,
                                status: 'FINISHED',
                                winner: 'draw',
                                endReason: 'draw_agreement',
                              }
                            : prev
                        );
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 text-sky-200 text-xs font-extrabold cursor-pointer"
                  >
                    <Handshake className="w-3.5 h-3.5" />
                    <span>{onlineRoom ? 'Cầu hòa' : 'Xử hòa'}</span>
                  </button>

                  {/* Resign */}
                  <button
                    type="button"
                    disabled={isFinished || Boolean(offlineGame?.paused)}
                    onClick={() => setConfirmAction('resign')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 text-rose-200 text-xs font-extrabold cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Đầu hàng</span>
                  </button>
                </div>

                {/* Inline Confirmation Banner */}
                {confirmAction && (
                  <div className="rounded-xl border border-amber-400/50 bg-[#2C1912] p-3 text-xs space-y-2">
                    <div className="font-bold text-amber-200">
                      {confirmAction === 'resign'
                        ? 'Xác nhận đầu hàng ván cờ này?'
                        : 'Cả hai người đồng ý cho phép đi lại nước vừa rồi?'}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmAction === 'undo') {
                            performOfflineUndo();
                            return;
                          }
                          setConfirmAction(null);
                          if (onlineRoom) {
                            xiangqiWsClient.resign();
                          } else if (offlineGame) {
                            const loser =
                              offlineGame.mode === 'ai'
                                ? offlineGame.humanColor
                                : offlineGame.turn;
                            const winColor = oppositeXiangqiColor(loser);
                            finalizeMatchRecord({
                              recordId: offlineGame.matchId,
                              mode: offlineGame.mode,
                              aiDifficulty: offlineGame.aiDifficulty,
                              redPlayerName: offlineGame.redName,
                              blackPlayerName: offlineGame.blackName,
                              playerColor: offlineGame.humanColor,
                              winner: winColor,
                              endReason: 'resign',
                              moves: offlineGame.moves,
                              startedAt: offlineGame.startedAt,
                              localTournamentRef: offlineGame.localTournamentRef,
                            });
                            setOfflineGame((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    status: 'FINISHED',
                                    winner: winColor,
                                    endReason: 'resign',
                                  }
                                : prev
                            );
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-extrabold cursor-pointer"
                      >
                        Xác nhận
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#160D09] text-amber-200 font-bold cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                )}

                {/* Smart Hint Display */}
                {hint && hint.move && (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-3 text-xs text-emerald-100 flex items-start justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-emerald-300">Gợi ý nước đi tối ưu</div>
                      <p className="mt-0.5 leading-relaxed">{hint.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHint(null)}
                      className="p-1 text-emerald-300/70 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Move List */}
              <div className="rounded-2xl border border-amber-500/30 bg-[#1B100C] p-3.5 text-amber-50 space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold text-amber-300">
                  <span>Biên bản nước đi ({activeMoves.length})</span>
                  <span className="text-[11px] font-normal text-amber-200/70">
                    {isFinished
                      ? 'Đã kết thúc'
                      : `Lượt: ${activeTurn === 'red' ? 'Bên Đỏ' : 'Bên Đen'}`}
                  </span>
                </div>

                {activeMoves.length === 0 ? (
                  <div className="py-8 text-center text-xs text-amber-200/60">
                    Bên Đỏ đi trước. Chạm quân cờ trên bàn để bắt đầu ván đấu.
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto space-y-1 pr-1">
                    {activeMoves.map((mv) => (
                      <div
                        key={mv.moveIndex}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#241510] text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[10px] text-amber-300/80 w-6">
                            #{mv.moveIndex}
                          </span>
                          <span
                            className={`font-bold ${
                              mv.color === 'red' ? 'text-red-300' : 'text-sky-300'
                            }`}
                          >
                            {mv.notation}
                          </span>
                          {mv.captured && (
                            <span className="text-[10px] text-amber-200/75">
                              (ăn {XIANGQI_PIECE_NAMES_VN[mv.captured.type]})
                            </span>
                          )}
                          {mv.inCheckAfter && (
                            <span className="text-[10px] font-black text-rose-400">
                              [Chiếu]
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[10px] text-amber-200/60 shrink-0">
                          {mv.ucci}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {showGuide && <XiangqiGuideModal onClose={() => setShowGuide(false)} />}
      {showSettings && (
        <XiangqiSettingsModal
          settings={settings}
          onUpdate={updateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
      {showStats && (
        <XiangqiStatsModal stats={stats} onClose={() => setShowStats(false)} />
      )}
      {showLeaderboard && (
        <XiangqiLeaderboardModal
          stats={stats}
          onClose={() => setShowLeaderboard(false)}
        />
      )}
      {showHistory && (
        <XiangqiHistoryReplayModal
          history={history}
          settings={settings}
          onRefreshHistory={() => setHistory(loadXiangqiMatchHistory())}
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  );
};
