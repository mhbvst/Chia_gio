import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  Clock,
  Copy,
  Flag,
  Globe,
  Handshake,
  History,
  Link2,
  ListChecks,
  LogOut,
  Palette,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Settings,
  Swords,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { soundManager } from '../GameSound';
import { saveGlobalRelaxSettings, loadGlobalRelaxSettings } from '../GameStorage';
import { BoardSettingsModal } from './BoardSettingsModal';
import {
  GOMOKU_THEMES,
  getBoardThemeConfig,
} from './BoardThemeManager';
import { chooseGomokuAiMove } from './GomokuAI';
import { GomokuBoard } from './GomokuBoard';
import {
  checkWinnerAt,
  cloneBoard,
  createEmptyBoard,
  isBoardFull,
  oppositeMark,
} from './GomokuEngine';
import {
  GomokuGuideModal,
  GomokuHistoryModal,
  GomokuSendInviteConfirmModal,
  GomokuSettingsModal,
} from './GomokuModals';
import { PieceRenderer } from './PieceRenderer';
import {
  clearGomokuHistory,
  clearGomokuOfflineProgress,
  GomokuSettings,
  GomokuStats,
  loadGomokuOfflineProgress,
  loadGomokuSettings,
  loadGomokuStats,
  recordGomokuMatch,
  saveGomokuOfflineProgress,
  saveGomokuSettings,
} from './GomokuStorage';
import type {
  GomokuAiDifficulty,
  GomokuBoardSize,
  GomokuBoardTheme,
  GomokuCell,
  GomokuCoord,
  GomokuMachineOption,
  GomokuMark,
  GomokuMove,
  GomokuRoomSummary,
  GomokuWinReason,
  GomokuWinRule,
} from './GomokuTypes';
import {
  fetchGomokuRooms,
  GomokuClientSnapshot,
  gomokuWsClient,
  inspectGomokuRoom,
} from './gomokuWsClient';

type GomokuScreen =
  | 'HOME'
  | 'AI_SETUP'
  | 'LOCAL_SETUP'
  | 'ONLINE_HUB'
  | 'ROOMS'
  | 'JOIN_CONFIRM'
  | 'WAITING_ROOM'
  | 'PLAYING_OFFLINE'
  | 'PLAYING_ONLINE';

interface GomokuGameProps {
  globalSoundEnabled: boolean;
  isSectionActive?: boolean;
  onSyncGlobalSound: (enabled: boolean) => void;
  onPauseStateChange?: (paused: boolean) => void;
  onExitToHub: () => void;
  machines?: GomokuMachineOption[];
  currentMachineKey?: string | null;
  currentMachineName?: string | null;
  lockedMachineKey?: string | null;
  pendingJoinRoomId?: string | null;
  onConsumePendingJoinRoom?: () => void;
}

const AI_DIFF_LABELS: Record<GomokuAiDifficulty, string> = {
  easy: 'Dễ',
  normal: 'Trung bình',
  hard: 'Khó',
  expert: 'Chuyên gia',
};

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function formatCoordLabel(row: number, col: number): string {
  const colChar = String.fromCharCode(65 + (col >= 8 ? col + 1 : col));
  return `${colChar}${row + 1}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

const GomokuWaitTimer: React.FC<{ createdAt: number }> = React.memo(({ createdAt }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [createdAt]);
  return <>{formatMMSS((now - createdAt) / 1000)}</>;
});

const GomokuTurnCountdown: React.FC<{
  turnDeadlineAt: number;
  serverOffsetMs: number;
}> = React.memo(({ turnDeadlineAt, serverOffsetMs }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [turnDeadlineAt]);
  const leftSec = Math.max(0, Math.ceil((turnDeadlineAt - (now + serverOffsetMs)) / 1000));
  return (
    <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
      <span className="text-slate-300 flex items-center gap-1">
        <Clock className="w-3.5 h-3.5 text-amber-300" />
        <span>Thời gian lượt</span>
      </span>
      <span
        className={`font-mono font-black tabular-nums ${
          leftSec <= 10 ? 'text-rose-400' : 'text-amber-300'
        }`}
      >
        {leftSec}s
      </span>
    </div>
  );
});

export const GomokuGame: React.FC<GomokuGameProps> = ({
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
  const [settings, setSettings] = useState<GomokuSettings>(() => ({
    ...loadGomokuSettings(),
    soundEnabled: globalSoundEnabled,
  }));
  const [stats, setStats] = useState<GomokuStats>(() => loadGomokuStats());
  const [screen, setScreen] = useState<GomokuScreen>('HOME');

  // Modals
  const [guideOpen, setGuideOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [boardSettingsOpen, setBoardSettingsOpen] = useState(false);

  // Match Session Scoreboards & Action Confirmations
  const [offlineSessionScore, setOfflineSessionScore] = useState<{ X: number; O: number }>({
    X: 0,
    O: 0,
  });
  const [onlineSessionScore, setOnlineSessionScore] = useState<{ X: number; O: number }>({
    X: 0,
    O: 0,
  });
  const [confirmDrawPending, setConfirmDrawPending] = useState(false);
  const [confirmSurrenderPending, setConfirmSurrenderPending] = useState(false);
  const [opponentMoveAlert, setOpponentMoveAlert] = useState<string | null>(null);

  // Toast / banner inside Gomoku
  const [banner, setBanner] = useState<{
    tone: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);
  const showBanner = useCallback(
    (tone: 'info' | 'error' | 'success', text: string) => {
      setBanner({ tone, text });
    },
    []
  );

  useEffect(() => {
    setSettings((prev) => ({ ...prev, soundEnabled: globalSoundEnabled }));
    soundManager.setEnabled(globalSoundEnabled);
  }, [globalSoundEnabled]);

  // Keep player presence synced with WebSocket server
  useEffect(() => {
    const activeMachine = machines.find(
      (m) => m.key === (lockedMachineKey || currentMachineKey)
    );
    gomokuWsClient.setPresence({
      playerName: settings.playerName,
      lockedMachineKey: lockedMachineKey || null,
      lockedMachineName: lockedMachineKey
        ? activeMachine?.name || currentMachineName || null
        : null,
    });
  }, [settings.playerName, lockedMachineKey, currentMachineKey, currentMachineName, machines]);

  // Subscribe to WebSocket snapshot
  const [wsSnap, setWsSnap] = useState<GomokuClientSnapshot>(() =>
    gomokuWsClient.getSnapshot()
  );
  const [optimisticOnlineMove, setOptimisticOnlineMove] = useState<{
    roomId: string;
    expectedVersion: number;
    row: number;
    col: number;
    mark: GomokuMark;
  } | null>(null);
  useEffect(() => {
    gomokuWsClient.ensureConnected();
    return gomokuWsClient.subscribe((snap) => {
      setWsSnap(snap);
    });
  }, []);

  // Reconcile / clear optimistic move cleanly on authoritative room updates or server errors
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
    }
  }, [wsSnap.lastError?.id]);

  // Auto-open room if wsSnap enters a room, and fall back cleanly if room is cancelled/expired
  const lastTrackedOnlineMatchIdRef = useRef<string | null>(null);
  const lastOnlineRoomMovesRef = useRef<number>(0);
  useEffect(() => {
    if (!wsSnap.room) {
      lastOnlineRoomMovesRef.current = 0;
      setScreen((prev) =>
        prev === 'WAITING_ROOM' || prev === 'PLAYING_ONLINE' ? 'ONLINE_HUB' : prev
      );
      return;
    }
    if (wsSnap.room.status === 'WAITING') {
      lastOnlineRoomMovesRef.current = 0;
      setScreen('WAITING_ROOM');
    } else if (
      wsSnap.room.status === 'PLAYING' ||
      wsSnap.room.status === 'FINISHED'
    ) {
      if (
        wsSnap.room.status === 'PLAYING' &&
        wsSnap.room.movesCount === 0 &&
        lastOnlineRoomMovesRef.current > 0
      ) {
        setConfirmDrawPending(false);
        setConfirmSurrenderPending(false);
        setOpponentMoveAlert(null);
      }
      lastOnlineRoomMovesRef.current = wsSnap.room.movesCount;
      setScreen('PLAYING_ONLINE');
    }
  }, [wsSnap.room?.roomId, wsSnap.room?.status, wsSnap.room?.movesCount]);

  // Handle incoming server error/notice messages
  const seenErrorIdRef = useRef<number>(0);
  useEffect(() => {
    if (wsSnap.lastError && wsSnap.lastError.id !== seenErrorIdRef.current) {
      seenErrorIdRef.current = wsSnap.lastError.id;
      showBanner('error', wsSnap.lastError.message);
    }
  }, [wsSnap.lastError, showBanner]);

  const seenNoticeIdRef = useRef<number>(0);
  useEffect(() => {
    if (wsSnap.lastNotice && wsSnap.lastNotice.id !== seenNoticeIdRef.current) {
      seenNoticeIdRef.current = wsSnap.lastNotice.id;
      showBanner('info', wsSnap.lastNotice.message);
    }
  }, [wsSnap.lastNotice, showBanner]);

  // Auto-join when launched from an accepted machine invite notification or ?gomokuRoom= link
  useEffect(() => {
    if (!pendingJoinRoomId) return;
    const cleanCode = pendingJoinRoomId.trim().toUpperCase();
    setJoinCodeInput(cleanCode);
    setScreen('ONLINE_HUB');
    const activeMachine = machines.find(
      (m) => m.key === (lockedMachineKey || currentMachineKey)
    );
    gomokuWsClient.joinRoom({
      roomId: cleanCode,
      playerName: settings.playerName,
      machineKey: lockedMachineKey || currentMachineKey,
      machineName: activeMachine?.name || currentMachineName,
    });
    onConsumePendingJoinRoom?.();
  }, [
    pendingJoinRoomId,
    settings.playerName,
    lockedMachineKey,
    currentMachineKey,
    currentMachineName,
    machines,
    onConsumePendingJoinRoom,
  ]);

  // Notify briefly when opponent places a move in Online match
  const lastSeenOnlineMoveRef = useRef<string | null>(null);
  useEffect(() => {
    const room = wsSnap.room;
    if (!room || !room.lastMove) return;
    const moveKey = `${room.roomId}:${room.lastMove.moveIndex}:${room.lastMove.at}`;
    if (lastSeenOnlineMoveRef.current === moveKey) return;
    lastSeenOnlineMoveRef.current = moveKey;
    if (wsSnap.yourMark && room.lastMove.mark !== wsSnap.yourMark) {
      soundManager.playSelect();
      setOpponentMoveAlert(
        `Đối thủ vừa đánh tại ${formatCoordLabel(room.lastMove.row, room.lastMove.col)}`
      );
      const t = window.setTimeout(() => setOpponentMoveAlert(null), 2600);
      return () => window.clearTimeout(t);
    }
  }, [wsSnap.room?.roomId, wsSnap.room?.lastMove, wsSnap.yourMark]);

  // Reset online session score only when entering a brand new room ID
  const lastOnlineScoreRoomIdRef = useRef<string | null>(null);
  useEffect(() => {
    const rid = wsSnap.room?.roomId || null;
    if (rid && rid !== lastOnlineScoreRoomIdRef.current) {
      lastOnlineScoreRoomIdRef.current = rid;
      setOnlineSessionScore({ X: 0, O: 0 });
      setConfirmDrawPending(false);
      setConfirmSurrenderPending(false);
      setIsOnlinePaused(false);
    } else if (!rid) {
      lastOnlineScoreRoomIdRef.current = null;
      setIsOnlinePaused(false);
    }
  }, [wsSnap.room?.roomId]);

  useEffect(() => {
    if (wsSnap.room && wsSnap.room.status !== 'PLAYING') {
      setIsOnlinePaused(false);
    }
  }, [wsSnap.room?.status]);

  // Record finished online matches cleanly once per round
  useEffect(() => {
    const room = wsSnap.room;
    if (!room || room.status !== 'FINISHED' || !room.winner) return;
    const matchKey = `${room.roomId}:${room.movesCount}:${room.winner}:${room.updatedAt}`;
    if (lastTrackedOnlineMatchIdRef.current === matchKey) return;
    lastTrackedOnlineMatchIdRef.current = matchKey;

    if (room.winner === 'X' || room.winner === 'O') {
      const winnerMark = room.winner;
      setOnlineSessionScore((prev) => ({
        ...prev,
        [winnerMark]: prev[winnerMark] + 1,
      }));
    }

    if (wsSnap.yourMark) {
      if (room.winner === 'DRAW') {
        soundManager.playHint();
      } else if (room.winner === wsSnap.yourMark) {
        soundManager.playWin();
      } else {
        soundManager.playGameOver();
      }
    }

    const durSec = Math.max(
      1,
      Math.round((room.updatedAt - room.createdAt) / 1000)
    );
    const updatedStats = recordGomokuMatch({
      id: matchKey,
      mode: 'online',
      boardSize: room.boardSize,
      playerXName: room.players.X?.name || 'Người chơi X',
      playerOName: room.players.O?.name || 'Người chơi O',
      winner: room.winner,
      winReason: room.winReason,
      movesCount: room.movesCount,
      durationSec: durSec,
      myMark: wsSnap.yourMark || undefined,
      roomId: room.roomId,
      playedAt: new Date().toISOString(),
    });
    setStats(updatedStats);
  }, [wsSnap.room, wsSnap.yourMark]);

  // ===== Offline (AI & Local) State =====
  const [offlineMode, setOfflineMode] = useState<'ai' | 'local'>('ai');
  const [offlineSize, setOfflineSize] = useState<GomokuBoardSize>(settings.boardSize);
  const [offlineTheme, setOfflineTheme] = useState<GomokuBoardTheme>(settings.boardTheme);
  const [offlineWinRule, setOfflineWinRule] = useState<GomokuWinRule>(settings.winRule);
  const [offlineTurnLimit, setOfflineTurnLimit] = useState<number | null>(
    settings.turnTimeLimitSec
  );
  const [aiDifficulty, setAiDifficulty] = useState<GomokuAiDifficulty>(
    settings.aiDifficulty
  );
  const [playerAiMark, setPlayerAiMark] = useState<GomokuMark>('X');
  const [board, setBoard] = useState<GomokuCell[][]>(() =>
    createEmptyBoard(settings.boardSize)
  );
  const [movesHistory, setMovesHistory] = useState<GomokuMove[]>([]);
  const [currentTurn, setCurrentTurn] = useState<GomokuMark>('X');
  const [offlineWinner, setOfflineWinner] = useState<GomokuMark | 'DRAW' | null>(null);
  const [offlineWinReason, setOfflineWinReason] = useState<GomokuWinReason>(null);
  const [winningLine, setWinningLine] = useState<GomokuCoord[] | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [offlineMatchStartedAt, setOfflineMatchStartedAt] = useState<number>(Date.now());
  const [offlineTurnRemaining, setOfflineTurnRemaining] = useState<number | null>(
    settings.turnTimeLimitSec
  );
  const [isOfflinePaused, setIsOfflinePaused] = useState(false);
  const [isOnlinePaused, setIsOnlinePaused] = useState(false);
  const offlineElapsedBaseRef = useRef<number>(0);
  const offlineActiveSegmentStartRef = useRef<number>(Date.now());
  const hasHydratedOfflineRef = useRef<boolean>(false);

  const getOfflineElapsedSec = useCallback(() => {
    const activeExtra =
      isOfflinePaused || offlineWinner !== null
        ? 0
        : Math.max(0, Math.round((Date.now() - offlineActiveSegmentStartRef.current) / 1000));
    return Math.max(1, offlineElapsedBaseRef.current + activeExtra);
  }, [isOfflinePaused, offlineWinner]);

  const handlePauseOffline = useCallback(() => {
    if (screen !== 'PLAYING_OFFLINE' || offlineWinner !== null || isOfflinePaused) return;
    offlineElapsedBaseRef.current += Math.max(
      0,
      Math.round((Date.now() - offlineActiveSegmentStartRef.current) / 1000)
    );
    setConfirmDrawPending(false);
    setConfirmSurrenderPending(false);
    setAiThinking(false);
    setIsOfflinePaused(true);
  }, [screen, offlineWinner, isOfflinePaused]);

  const handleResumeOffline = useCallback(() => {
    if (!isOfflinePaused) return;
    offlineActiveSegmentStartRef.current = Date.now();
    setIsOfflinePaused(false);
  }, [isOfflinePaused]);

  const isMatchPaused =
    (screen === 'PLAYING_OFFLINE' && isOfflinePaused && offlineWinner === null) ||
    (screen === 'PLAYING_ONLINE' && isOnlinePaused && wsSnap.room?.status === 'PLAYING');

  useEffect(() => {
    onPauseStateChange?.(isMatchPaused);
  }, [isMatchPaused, onPauseStateChange]);

  // Restore saved offline match only if it was explicitly paused beforehand
  useEffect(() => {
    if (hasHydratedOfflineRef.current) return;
    hasHydratedOfflineRef.current = true;
    if (pendingJoinRoomId || gomokuWsClient.getSnapshot().room) return;

    const saved = loadGomokuOfflineProgress();
    if (!saved) return;
    if (!saved.paused) {
      clearGomokuOfflineProgress();
      return;
    }

    setOfflineMode(saved.mode);
    setOfflineSize(saved.boardSize);
    setOfflineWinRule(saved.winRule);
    setOfflineTurnLimit(saved.turnTimeLimitSec);
    setAiDifficulty(saved.aiDifficulty);
    setPlayerAiMark(saved.playerAiMark);
    setBoard(saved.board);
    setMovesHistory(saved.movesHistory);
    setCurrentTurn(saved.currentTurn);
    setOfflineWinner(null);
    setOfflineWinReason(null);
    setWinningLine(null);
    setAiThinking(false);
    offlineElapsedBaseRef.current = saved.elapsedSec;
    offlineActiveSegmentStartRef.current = Date.now();
    setOfflineMatchStartedAt(Date.now() - saved.elapsedSec * 1000);
    setOfflineTurnRemaining(saved.turnRemaining);
    setOfflineSessionScore(saved.sessionScore);
    setIsOfflinePaused(Boolean(saved.paused));
    setScreen('PLAYING_OFFLINE');
  }, [pendingJoinRoomId]);

  // Persist active/paused offline match so switching tabs or reloading preserves Pause screen
  useEffect(() => {
    if (!hasHydratedOfflineRef.current) return;
    if (screen !== 'PLAYING_OFFLINE') return;
    if (offlineWinner !== null) {
      clearGomokuOfflineProgress();
      return;
    }
    if (movesHistory.length === 0 && !isOfflinePaused) {
      return;
    }
    const elapsedSec = isOfflinePaused
      ? offlineElapsedBaseRef.current
      : offlineElapsedBaseRef.current +
        Math.max(0, Math.round((Date.now() - offlineActiveSegmentStartRef.current) / 1000));

    saveGomokuOfflineProgress({
      mode: offlineMode,
      boardSize: offlineSize,
      winRule: offlineWinRule,
      turnTimeLimitSec: offlineTurnLimit,
      aiDifficulty,
      playerAiMark,
      board,
      movesHistory,
      currentTurn,
      turnRemaining: offlineTurnRemaining,
      elapsedSec,
      sessionScore: offlineSessionScore,
      paused: isOfflinePaused,
      savedAt: Date.now(),
    });
  }, [
    screen,
    offlineWinner,
    offlineMode,
    offlineSize,
    offlineWinRule,
    offlineTurnLimit,
    aiDifficulty,
    playerAiMark,
    board,
    movesHistory,
    currentTurn,
    offlineTurnRemaining,
    offlineSessionScore,
    isOfflinePaused,
  ]);

  // Keyboard shortcut: Escape toggles Pause during an offline match
  useEffect(() => {
    if (
      !isSectionActive ||
      screen !== 'PLAYING_OFFLINE' ||
      offlineWinner !== null ||
      guideOpen ||
      historyOpen ||
      settingsOpen ||
      boardSettingsOpen
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (isOfflinePaused) handleResumeOffline();
        else handlePauseOffline();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isSectionActive,
    screen,
    offlineWinner,
    guideOpen,
    historyOpen,
    settingsOpen,
    boardSettingsOpen,
    isOfflinePaused,
    handlePauseOffline,
    handleResumeOffline,
  ]);

  // ===== Online Setup / Room Browser / Join Confirm State =====
  const [onlinePreferredMark, setOnlinePreferredMark] = useState<GomokuMark>('X');
  const [onlineBoardSize, setOnlineBoardSize] = useState<GomokuBoardSize>(
    settings.boardSize
  );
  const [onlineBoardTheme, setOnlineBoardTheme] = useState<GomokuBoardTheme>(
    settings.boardTheme
  );
  const [onlineTurnLimit, setOnlineTurnLimit] = useState<number | null>(
    settings.turnTimeLimitSec
  );
  const [onlineWinRule, setOnlineWinRule] = useState<GomokuWinRule>(settings.winRule);
  const [targetInviteMachineKey, setTargetInviteMachineKey] = useState<string>('');
  const [inviteConfirmOpen, setInviteConfirmOpen] = useState(false);

  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joinInspectLoading, setJoinInspectLoading] = useState(false);
  const [joinCandidate, setJoinCandidate] = useState<{
    room: GomokuRoomSummary;
    joinable: boolean;
  } | null>(null);

  const [roomList, setRoomList] = useState<GomokuRoomSummary[]>([]);
  const [roomListLoading, setRoomListLoading] = useState(false);

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Offline turn countdown timer
  useEffect(() => {
    if (
      !isSectionActive ||
      screen !== 'PLAYING_OFFLINE' ||
      isOfflinePaused ||
      offlineWinner !== null ||
      offlineTurnLimit === null ||
      aiThinking
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setOfflineTurnRemaining((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          const victor = oppositeMark(currentTurn);
          setOfflineWinner(victor);
          setOfflineWinReason('timeout');
          soundManager.playGameOver();
          const updated = recordGomokuMatch({
            id: `off_to_${Date.now()}`,
            mode: offlineMode,
            boardSize: offlineSize,
            playerXName:
              offlineMode === 'ai'
                ? playerAiMark === 'X'
                  ? settings.playerName
                  : `AI (${AI_DIFF_LABELS[aiDifficulty]})`
                : 'Người chơi 1',
            playerOName:
              offlineMode === 'ai'
                ? playerAiMark === 'O'
                  ? settings.playerName
                  : `AI (${AI_DIFF_LABELS[aiDifficulty]})`
                : 'Người chơi 2',
            winner: victor,
            winReason: 'timeout',
            movesCount: movesHistory.length,
            durationSec: getOfflineElapsedSec(),
            myMark: offlineMode === 'ai' ? playerAiMark : undefined,
            aiDifficulty: offlineMode === 'ai' ? aiDifficulty : undefined,
            playedAt: new Date().toISOString(),
          });
          setStats(updated);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    isSectionActive,
    screen,
    isOfflinePaused,
    offlineWinner,
    offlineTurnLimit,
    aiThinking,
    currentTurn,
    offlineMode,
    offlineSize,
    playerAiMark,
    settings.playerName,
    aiDifficulty,
    movesHistory.length,
    getOfflineElapsedSec,
  ]);

  const startOfflineMatch = useCallback(
    (opts: {
      mode: 'ai' | 'local';
      size: GomokuBoardSize;
      theme: GomokuBoardTheme;
      winRule: GomokuWinRule;
      turnLimit: number | null;
      diff?: GomokuAiDifficulty;
      humanMark?: GomokuMark;
    }) => {
      setOfflineMode(opts.mode);
      setOfflineSize(opts.size);
      setOfflineTheme(opts.theme);
      setOfflineWinRule(opts.winRule);
      setOfflineTurnLimit(opts.turnLimit);
      if (opts.diff) setAiDifficulty(opts.diff);
      if (opts.humanMark) setPlayerAiMark(opts.humanMark);

      setBoard(createEmptyBoard(opts.size));
      setMovesHistory([]);
      setCurrentTurn('X');
      setOfflineWinner(null);
      setOfflineWinReason(null);
      setWinningLine(null);
      setAiThinking(false);
      setOfflineMatchStartedAt(Date.now());
      offlineElapsedBaseRef.current = 0;
      offlineActiveSegmentStartRef.current = Date.now();
      setIsOfflinePaused(false);
      clearGomokuOfflineProgress();
      setOfflineTurnRemaining(opts.turnLimit);
      setConfirmDrawPending(false);
      setConfirmSurrenderPending(false);
      setOpponentMoveAlert(null);
      setBanner(null);
      setScreen('PLAYING_OFFLINE');
    },
    []
  );

  const commitOfflineMove = useCallback(
    (row: number, col: number, mark: GomokuMark) => {
      setBoard((prevBoard) => {
        if (prevBoard[row]?.[col] !== null) return prevBoard;
        const nextBoard = cloneBoard(prevBoard);
        nextBoard[row][col] = mark;

        const nextMove: GomokuMove = {
          row,
          col,
          mark,
          moveIndex: movesHistory.length + 1,
          at: Date.now(),
        };
        const nextMoves = [...movesHistory, nextMove];
        setMovesHistory(nextMoves);
        setConfirmDrawPending(false);
        setConfirmSurrenderPending(false);
        soundManager.playSelect();

        if (offlineMode === 'ai' && mark !== playerAiMark) {
          setOpponentMoveAlert(`AI vừa đánh tại ${formatCoordLabel(row, col)}`);
          window.setTimeout(() => setOpponentMoveAlert(null), 2400);
        }

        const win = checkWinnerAt(nextBoard, row, col, offlineWinRule);
        if (win) {
          setOfflineWinner(win.winner);
          setOfflineWinReason('five');
          setWinningLine(win.winningLine);
          setOfflineSessionScore((prev) => ({
            ...prev,
            [win.winner]: prev[win.winner] + 1,
          }));
          if (offlineMode === 'ai') {
            if (win.winner === playerAiMark) soundManager.playWin();
            else soundManager.playGameOver();
          } else {
            soundManager.playWin();
          }
          const updated = recordGomokuMatch({
            id: `off_${Date.now()}_${nextMoves.length}`,
            mode: offlineMode,
            boardSize: offlineSize,
            playerXName:
              offlineMode === 'ai'
                ? playerAiMark === 'X'
                  ? settings.playerName
                  : `AI (${AI_DIFF_LABELS[aiDifficulty]})`
                : 'Người chơi 1',
            playerOName:
              offlineMode === 'ai'
                ? playerAiMark === 'O'
                  ? settings.playerName
                  : `AI (${AI_DIFF_LABELS[aiDifficulty]})`
                : 'Người chơi 2',
            winner: win.winner,
            winReason: 'five',
            movesCount: nextMoves.length,
            durationSec: getOfflineElapsedSec(),
            myMark: offlineMode === 'ai' ? playerAiMark : undefined,
            aiDifficulty: offlineMode === 'ai' ? aiDifficulty : undefined,
            playedAt: new Date().toISOString(),
          });
          setStats(updated);
        } else if (isBoardFull(nextBoard)) {
          setOfflineWinner('DRAW');
          setOfflineWinReason('draw');
          soundManager.playHint();
          const updated = recordGomokuMatch({
            id: `off_draw_${Date.now()}`,
            mode: offlineMode,
            boardSize: offlineSize,
            playerXName:
              offlineMode === 'ai'
                ? playerAiMark === 'X'
                  ? settings.playerName
                  : `AI (${AI_DIFF_LABELS[aiDifficulty]})`
                : 'Người chơi 1',
            playerOName:
              offlineMode === 'ai'
                ? playerAiMark === 'O'
                  ? settings.playerName
                  : `AI (${AI_DIFF_LABELS[aiDifficulty]})`
                : 'Người chơi 2',
            winner: 'DRAW',
            winReason: 'draw',
            movesCount: nextMoves.length,
            durationSec: getOfflineElapsedSec(),
            myMark: offlineMode === 'ai' ? playerAiMark : undefined,
            aiDifficulty: offlineMode === 'ai' ? aiDifficulty : undefined,
            playedAt: new Date().toISOString(),
          });
          setStats(updated);
        } else {
          setCurrentTurn(oppositeMark(mark));
          setOfflineTurnRemaining(offlineTurnLimit);
        }

        return nextBoard;
      });
    },
    [
      movesHistory,
      offlineWinRule,
      offlineMode,
      playerAiMark,
      offlineSize,
      settings.playerName,
      aiDifficulty,
      getOfflineElapsedSec,
      offlineTurnLimit,
    ]
  );

  // Trigger AI move automatically when it's AI's turn
  useEffect(() => {
    if (
      !isSectionActive ||
      screen !== 'PLAYING_OFFLINE' ||
      isOfflinePaused ||
      offlineMode !== 'ai' ||
      offlineWinner !== null
    ) {
      return;
    }
    const aiMark = oppositeMark(playerAiMark);
    if (currentTurn !== aiMark) return;

    setAiThinking(true);
    const delayMs = aiDifficulty === 'expert' ? 320 : 240;
    const timer = window.setTimeout(() => {
      const move = chooseGomokuAiMove(board, aiMark, aiDifficulty, offlineWinRule);
      setAiThinking(false);
      if (move) {
        commitOfflineMove(move.row, move.col, aiMark);
      }
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
      setAiThinking(false);
    };
  }, [
    isSectionActive,
    screen,
    isOfflinePaused,
    offlineMode,
    offlineWinner,
    playerAiMark,
    currentTurn,
    aiDifficulty,
    board,
    offlineWinRule,
    commitOfflineMove,
  ]);

  const handleOfflineUndo = () => {
    if (offlineWinner !== null || aiThinking || movesHistory.length === 0) return;
    const stepsToUndo =
      offlineMode === 'ai' ? (movesHistory.length >= 2 ? 2 : 0) : 1;
    if (stepsToUndo === 0) return;

    const nextMoves = movesHistory.slice(0, movesHistory.length - stepsToUndo);
    const rebuilt = createEmptyBoard(offlineSize);
    for (const m of nextMoves) {
      rebuilt[m.row][m.col] = m.mark;
    }
    setBoard(rebuilt);
    setMovesHistory(nextMoves);
    const nextTurn: GomokuMark =
      nextMoves.length % 2 === 0 ? 'X' : 'O';
    setCurrentTurn(nextTurn);
    setOfflineTurnRemaining(offlineTurnLimit);
    soundManager.playSelect();
  };

  // ===== Online Helpers =====
  const myActiveMachine = useMemo(
    () =>
      machines.find((m) => m.key === (lockedMachineKey || currentMachineKey)) ||
      null,
    [machines, lockedMachineKey, currentMachineKey]
  );

  const otherMachines = useMemo(
    () =>
      machines.filter((m) => m.key !== (lockedMachineKey || currentMachineKey)),
    [machines, lockedMachineKey, currentMachineKey]
  );

  const hasInitializedInviteTargetRef = useRef<boolean>(false);

  // Initialize default invite target once when entering ONLINE_HUB without overriding explicit '' ("Chỉ tạo mã phòng")
  useEffect(() => {
    if (screen !== 'ONLINE_HUB') return;
    if (!hasInitializedInviteTargetRef.current && otherMachines.length > 0) {
      hasInitializedInviteTargetRef.current = true;
      setTargetInviteMachineKey(otherMachines[0].key);
      return;
    }
    if (
      targetInviteMachineKey !== '' &&
      !otherMachines.some((m) => m.key === targetInviteMachineKey)
    ) {
      setTargetInviteMachineKey(otherMachines[0]?.key || '');
    }
  }, [screen, targetInviteMachineKey, otherMachines]);

  const loadRoomBrowser = useCallback(async () => {
    setRoomListLoading(true);
    try {
      const list = await fetchGomokuRooms();
      setRoomList(list);
    } catch (err) {
      showBanner(
        'error',
        err instanceof Error ? err.message : 'Không thể tải danh sách phòng.'
      );
    } finally {
      setRoomListLoading(false);
    }
  }, [showBanner]);

  const handleCreateOnlineRoomClick = () => {
    if (targetInviteMachineKey) {
      setInviteConfirmOpen(true);
      return;
    }
    executeCreateOnlineRoom(null, null);
  };

  const executeCreateOnlineRoom = (
    inviteKey: string | null,
    inviteName: string | null
  ) => {
    setInviteConfirmOpen(false);
    setBanner(null);
    const ok = gomokuWsClient.createRoom({
      playerName: settings.playerName,
      preferredMark: onlinePreferredMark,
      boardSize: onlineBoardSize,
      boardTheme: onlineBoardTheme,
      winRule: onlineWinRule,
      turnTimeLimitSec: onlineTurnLimit,
      fromMachineKey: myActiveMachine?.key || currentMachineKey || null,
      fromMachineName: myActiveMachine?.name || currentMachineName || null,
      targetMachineKey: inviteKey,
      targetMachineName: inviteName,
    });
    if (!ok) {
      showBanner(
        'info',
        'Đang kết nối lại máy chủ thời gian thực, vui lòng bấm tạo lại sau giây lát...'
      );
    }
  };

  const handleInspectJoinCode = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      showBanner('error', 'Vui lòng nhập mã phòng cần tham gia.');
      return;
    }
    setJoinInspectLoading(true);
    setBanner(null);
    try {
      const info = await inspectGomokuRoom(code);
      setJoinCandidate(info);
      setScreen('JOIN_CONFIRM');
    } catch (err) {
      showBanner(
        'error',
        err instanceof Error ? err.message : 'Mã phòng không hợp lệ.'
      );
    } finally {
      setJoinInspectLoading(false);
    }
  };

  const handleConfirmJoinRoom = () => {
    if (!joinCandidate) return;
    if (!joinCandidate.joinable) {
      showBanner('error', 'Phòng này đã đủ 2 người hoặc đã bắt đầu trận đấu.');
      return;
    }
    const ok = gomokuWsClient.joinRoom({
      roomId: joinCandidate.room.roomId,
      playerName: settings.playerName,
      machineKey: myActiveMachine?.key || currentMachineKey || null,
      machineName: myActiveMachine?.name || currentMachineName || null,
    });
    if (!ok) {
      showBanner('error', 'Chưa kết nối được máy chủ Realtime. Đang thử kết nối lại...');
    }
  };

  const handleToggleSound = () => {
    const next = !settings.soundEnabled;
    const updated = { ...settings, soundEnabled: next };
    setSettings(updated);
    saveGomokuSettings(updated);
    soundManager.setEnabled(next);
    onSyncGlobalSound(next);
    const global = loadGlobalRelaxSettings();
    saveGlobalRelaxSettings({ ...global, soundEnabled: next });
    if (next) soundManager.playSelect();
  };

  const handleOfflineOfferDraw = () => {
    if (offlineWinner !== null) return;
    if (!confirmDrawPending) {
      setConfirmDrawPending(true);
      setConfirmSurrenderPending(false);
      return;
    }
    setConfirmDrawPending(false);
    setOfflineWinner('DRAW');
    setOfflineWinReason('draw');
    soundManager.playHint();
    const updated = recordGomokuMatch({
      id: `off_draw_${Date.now()}`,
      mode: offlineMode,
      boardSize: offlineSize,
      playerXName:
        offlineMode === 'ai'
          ? playerAiMark === 'X'
            ? settings.playerName
            : `AI (${AI_DIFF_LABELS[aiDifficulty]})`
          : 'Người chơi 1',
      playerOName:
        offlineMode === 'ai'
          ? playerAiMark === 'O'
            ? settings.playerName
            : `AI (${AI_DIFF_LABELS[aiDifficulty]})`
          : 'Người chơi 2',
      winner: 'DRAW',
      winReason: 'draw',
      movesCount: movesHistory.length,
      durationSec: getOfflineElapsedSec(),
      myMark: offlineMode === 'ai' ? playerAiMark : undefined,
      aiDifficulty: offlineMode === 'ai' ? aiDifficulty : undefined,
      playedAt: new Date().toISOString(),
    });
    setStats(updated);
  };

  const handleOfflineSurrender = () => {
    if (offlineWinner !== null) return;
    if (!confirmSurrenderPending) {
      setConfirmSurrenderPending(true);
      setConfirmDrawPending(false);
      return;
    }
    setConfirmSurrenderPending(false);
    const loserMark: GomokuMark =
      offlineMode === 'ai' ? playerAiMark : currentTurn;
    const victor = oppositeMark(loserMark);
    setOfflineWinner(victor);
    setOfflineWinReason('forfeit');
    setOfflineSessionScore((prev) => ({
      ...prev,
      [victor]: prev[victor] + 1,
    }));
    soundManager.playGameOver();
    const updated = recordGomokuMatch({
      id: `off_forfeit_${Date.now()}`,
      mode: offlineMode,
      boardSize: offlineSize,
      playerXName:
        offlineMode === 'ai'
          ? playerAiMark === 'X'
            ? settings.playerName
            : `AI (${AI_DIFF_LABELS[aiDifficulty]})`
          : 'Người chơi 1',
      playerOName:
        offlineMode === 'ai'
          ? playerAiMark === 'O'
            ? settings.playerName
            : `AI (${AI_DIFF_LABELS[aiDifficulty]})`
          : 'Người chơi 2',
      winner: victor,
      winReason: 'forfeit',
      movesCount: movesHistory.length,
      durationSec: getOfflineElapsedSec(),
      myMark: offlineMode === 'ai' ? playerAiMark : undefined,
      aiDifficulty: offlineMode === 'ai' ? aiDifficulty : undefined,
      playedAt: new Date().toISOString(),
    });
    setStats(updated);
  };

  // Live theme/appearance update: NEVER resets board, moves, turn, or online match
  const handleApplyBoardAppearance = (patch: {
    boardTheme: GomokuBoardTheme;
    pieceStyle: GomokuSettings['pieceStyle'];
    showLastMoveHighlight: boolean;
    glowEffectsEnabled: boolean;
    animationsEnabled: boolean;
    soundEnabled: boolean;
  }) => {
    const updated: GomokuSettings = {
      ...settings,
      ...patch,
    };
    setSettings(updated);
    saveGomokuSettings(updated);
    soundManager.setEnabled(patch.soundEnabled);
    onSyncGlobalSound(patch.soundEnabled);
    const global = loadGlobalRelaxSettings();
    saveGlobalRelaxSettings({ ...global, soundEnabled: patch.soundEnabled });
    setOfflineTheme(patch.boardTheme);
    setOnlineBoardTheme(patch.boardTheme);
    const themeInfo = getBoardThemeConfig(patch.boardTheme);
    showBanner('success', `Đã áp dụng giao diện ${themeInfo.name} (${themeInfo.subtitle}).`);
  };

  const handleSaveSettings = (next: GomokuSettings) => {
    setSettings(next);
    saveGomokuSettings(next);
    soundManager.setEnabled(next.soundEnabled);
    onSyncGlobalSound(next.soundEnabled);
    const global = loadGlobalRelaxSettings();
    saveGlobalRelaxSettings({
      ...global,
      soundEnabled: next.soundEnabled,
      playerName: next.playerName,
    });
    setOfflineTheme(next.boardTheme);
    setOnlineBoardTheme(next.boardTheme);
    if (screen !== 'PLAYING_OFFLINE') {
      setOfflineSize(next.boardSize);
      setOfflineWinRule(next.winRule);
      setOfflineTurnLimit(next.turnTimeLimitSec);
      setAiDifficulty(next.aiDifficulty);
      setOnlineBoardSize(next.boardSize);
      setOnlineWinRule(next.winRule);
      setOnlineTurnLimit(next.turnTimeLimitSec);
    }
    showBanner('success', 'Đã lưu cài đặt Cờ Caro.');
  };

  // Connection badge helper
  const renderConnectionBadge = () => {
    switch (wsSnap.connectionStatus) {
      case 'connected':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
            <Wifi className="w-3.5 h-3.5" />
            <span>Đã kết nối</span>
          </span>
        );
      case 'connecting':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-300">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Đang kết nối</span>
          </span>
        );
      case 'reconnecting':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Đang kết nối lại</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-300">
            <WifiOff className="w-3.5 h-3.5" />
            <span>Mất kết nối</span>
          </span>
        );
    }
  };

  // ===== Render Screens =====
  const onlineRoom = wsSnap.room;
  const yourMark = wsSnap.yourMark;

  const activeOnlineOptimistic = useMemo(() => {
    if (
      !onlineRoom ||
      !optimisticOnlineMove ||
      optimisticOnlineMove.roomId !== onlineRoom.roomId ||
      optimisticOnlineMove.expectedVersion !== onlineRoom.version ||
      onlineRoom.status !== 'PLAYING' ||
      onlineRoom.board[optimisticOnlineMove.row]?.[optimisticOnlineMove.col] !== null
    ) {
      return null;
    }
    return optimisticOnlineMove;
  }, [onlineRoom, optimisticOnlineMove]);

  const onlineDisplayBoard = useMemo(() => {
    if (!onlineRoom) return [];
    if (!activeOnlineOptimistic) return onlineRoom.board;
    return onlineRoom.board.map((rowArr, rIdx) =>
      rIdx === activeOnlineOptimistic.row
        ? rowArr.map((cVal, cIdx) =>
            cIdx === activeOnlineOptimistic.col ? activeOnlineOptimistic.mark : cVal
          )
        : rowArr
    );
  }, [onlineRoom, activeOnlineOptimistic]);

  const onlineDisplayLastMove = useMemo<GomokuMove | null>(() => {
    if (!onlineRoom) return null;
    if (activeOnlineOptimistic) {
      return {
        row: activeOnlineOptimistic.row,
        col: activeOnlineOptimistic.col,
        mark: activeOnlineOptimistic.mark,
        moveIndex: onlineRoom.movesCount + 1,
        at: Date.now(),
      };
    }
    return onlineRoom.lastMove;
  }, [onlineRoom, activeOnlineOptimistic]);

  const onlineDisplayTurn: GomokuMark = useMemo(() => {
    if (activeOnlineOptimistic) return oppositeMark(activeOnlineOptimistic.mark);
    return onlineRoom?.currentTurn || 'X';
  }, [activeOnlineOptimistic, onlineRoom?.currentTurn]);

  const handleOfflineCellClick = useCallback(
    (r: number, c: number) => {
      commitOfflineMove(r, c, currentTurn);
    },
    [commitOfflineMove, currentTurn]
  );

  const handleRestartOfflineBoard = useCallback(() => {
    startOfflineMatch({
      mode: offlineMode,
      size: offlineSize,
      theme: settings.boardTheme,
      winRule: offlineWinRule,
      turnLimit: offlineTurnLimit,
      diff: aiDifficulty,
      humanMark: playerAiMark,
    });
  }, [
    startOfflineMatch,
    offlineMode,
    offlineSize,
    settings.boardTheme,
    offlineWinRule,
    offlineTurnLimit,
    aiDifficulty,
    playerAiMark,
  ]);

  const handleResumeOnline = useCallback(() => {
    setIsOnlinePaused(false);
  }, []);

  const handleOnlineCellClick = useCallback(
    (r: number, c: number) => {
      if (!onlineRoom || !yourMark || activeOnlineOptimistic) return;
      const sent = gomokuWsClient.placeMove(r, c);
      if (sent) {
        setOptimisticOnlineMove({
          roomId: onlineRoom.roomId,
          expectedVersion: onlineRoom.version,
          row: r,
          col: c,
          mark: yourMark,
        });
        soundManager.playSelect();
      } else {
        showBanner(
          'error',
          'Mất kết nối tạm thời, đang thử kết nối lại máy chủ...'
        );
      }
    },
    [onlineRoom, yourMark, activeOnlineOptimistic, showBanner]
  );

  const offlineLastMove = useMemo(
    () => movesHistory[movesHistory.length - 1] || null,
    [movesHistory]
  );

  const targetMachineObj = machines.find((m) => m.key === targetInviteMachineKey) || null;

  return (
    <div className="rounded-2xl border border-[#1B3558] bg-[#071120] text-slate-100 shadow-2xl overflow-hidden">
      {/* Top Bar */}
      <header className="px-4 sm:px-6 py-3.5 border-b border-[#172F4F] bg-[#091629] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center font-mono font-black text-base shadow-md shrink-0">
            XO
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold font-display tracking-tight text-white truncate">
              GOMOKU CLASSIC
            </h2>
            <p className="text-[11px] font-bold tracking-wider text-sky-300 uppercase truncate">
              Cờ Caro Online Battle · 5 Quân Liên Tiếp
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#1B3558] bg-[#0C1D35]">
            {renderConnectionBadge()}
            {wsSnap.connectionStatus !== 'connected' && (
              <button
                type="button"
                onClick={() => gomokuWsClient.forceReconnectNow()}
                className="text-[11px] font-extrabold text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
              >
                Kết nối lại
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={settings.soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#1E3A5F] bg-[#0D1E36] text-slate-200 hover:bg-[#152E52] transition-colors cursor-pointer"
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-sky-300" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {screen !== 'HOME' && screen !== 'WAITING_ROOM' && screen !== 'PLAYING_ONLINE' && (
            <button
              type="button"
              onClick={() => {
                setBanner(null);
                if (screen === 'PLAYING_OFFLINE') {
                  setIsOfflinePaused(false);
                  clearGomokuOfflineProgress();
                }
                setScreen('HOME');
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-bold rounded-lg border border-[#1E3A5F] bg-[#0D1E36] text-slate-200 hover:bg-[#152E52] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Sảnh Caro</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExitToHub}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold rounded-lg border border-[#24436D] bg-[#0E2442] hover:bg-[#173660] text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại Menu thư giãn</span>
          </button>
        </div>
      </header>

      {/* Alert Banner */}
      {banner && (
        <div
          className={`px-4 sm:px-6 py-2.5 text-xs font-bold flex items-center justify-between gap-3 border-b ${
            banner.tone === 'error'
              ? 'bg-rose-950/60 border-rose-700/50 text-rose-200'
              : banner.tone === 'success'
              ? 'bg-emerald-950/60 border-emerald-700/50 text-emerald-200'
              : 'bg-sky-950/60 border-sky-700/50 text-sky-200'
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-current/80 hover:text-current cursor-pointer shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Body */}
      <div className="p-4 sm:p-6">
        {/* ==================== 1. MAIN HOME SCREEN ==================== */}
        {screen === 'HOME' && (
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Hero Banner */}
            <div className="rounded-2xl border border-[#1E3A5F] bg-gradient-to-br from-[#0D213D] via-[#09182E] to-[#071222] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-3 max-w-xl">
                <div className="text-xs font-extrabold tracking-wider text-amber-300 uppercase">
                  Đấu trí chiến thuật · Thời gian thực
                </div>
                <h1 className="text-2xl sm:text-4xl font-black font-display tracking-tight text-white [text-wrap:balance]">
                  GOMOKU CLASSIC – ONLINE BATTLE
                </h1>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Chinh phục bàn cờ Caro cổ điển với AI 4 cấp độ (Alpha-Beta), đối kháng 2 người
                  trên cùng máy hoặc thách đấu trực tuyến thời gian thực giữa các thiết bị và máy
                  trạm khác nhau.
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      startOfflineMatch({
                        mode: 'ai',
                        size: settings.boardSize,
                        theme: settings.boardTheme,
                        winRule: settings.winRule,
                        turnLimit: settings.turnTimeLimitSec,
                        diff: settings.aiDifficulty,
                        humanMark: 'X',
                      })
                    }
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Chơi ngay</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBanner(null);
                      setScreen('ONLINE_HUB');
                    }}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-extrabold rounded-xl bg-[#0D4EA6] hover:bg-[#1360C8] text-white border border-sky-400/35 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Globe className="w-4 h-4" />
                    <span>Chơi Online</span>
                  </button>
                </div>
              </div>

              {/* Personal Summary Card */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
                <div className="rounded-xl border border-[#1E3A5F] bg-[#0B1B31] px-4 py-3.5 text-center min-w-[92px]">
                  <div className="text-[11px] font-bold text-slate-400">Số trận</div>
                  <div className="mt-1 font-mono text-xl font-extrabold tabular-nums text-white">
                    {stats.totalPlayed}
                  </div>
                </div>
                <div className="rounded-xl border border-[#1E3A5F] bg-[#0B1B31] px-4 py-3.5 text-center min-w-[92px]">
                  <div className="text-[11px] font-bold text-slate-400">Thắng</div>
                  <div className="mt-1 font-mono text-xl font-extrabold tabular-nums text-emerald-400">
                    {stats.wins}
                  </div>
                </div>
                <div className="rounded-xl border border-[#1E3A5F] bg-[#0B1B31] px-4 py-3.5 text-center min-w-[92px]">
                  <div className="text-[11px] font-bold text-slate-400">Thắng Online</div>
                  <div className="mt-1 font-mono text-xl font-extrabold tabular-nums text-amber-300">
                    {stats.onlineWins}
                  </div>
                </div>
              </div>
            </div>

            {/* Primary Mode Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <button
                type="button"
                onClick={() => setScreen('AI_SETUP')}
                className="group text-left rounded-2xl border border-[#1E3A5F] bg-[#0B192E] hover:border-amber-400/60 hover:bg-[#102340] p-5 transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-400/15 text-amber-300 flex items-center justify-center mb-3">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="text-base font-extrabold text-white">Chơi với máy</div>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  4 cấp độ AI từ Dễ đến Chuyên gia với thuật toán phân tích thế cờ thông minh.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setScreen('LOCAL_SETUP')}
                className="group text-left rounded-2xl border border-[#1E3A5F] bg-[#0B192E] hover:border-sky-400/60 hover:bg-[#102340] p-5 transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-sky-400/15 text-sky-300 flex items-center justify-center mb-3">
                  <Users className="w-5 h-5" />
                </div>
                <div className="text-base font-extrabold text-white">Hai người cùng thiết bị</div>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  Đấu trực tiếp X – O trên cùng máy tính, tablet hoặc điện thoại.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBanner(null);
                  setScreen('ONLINE_HUB');
                }}
                className="group text-left rounded-2xl border border-[#1E3A5F] bg-[#0B192E] hover:border-emerald-400/60 hover:bg-[#102340] p-5 transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-400/15 text-emerald-300 flex items-center justify-center mb-3">
                  <Swords className="w-5 h-5" />
                </div>
                <div className="text-base font-extrabold text-white">Chơi Online</div>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  Tạo phòng, gửi lời mời máy trạm khác hoặc nhập mã thi đấu qua Internet.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBanner(null);
                  setScreen('ROOMS');
                  void loadRoomBrowser();
                }}
                className="group text-left rounded-2xl border border-[#1E3A5F] bg-[#0B192E] hover:border-amber-400/60 hover:bg-[#102340] p-5 transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-300 flex items-center justify-center mb-3">
                  <ListChecks className="w-5 h-5" />
                </div>
                <div className="text-base font-extrabold text-white">Phòng chơi</div>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  Xem danh sách phòng trực tuyến đang mở và xác nhận tham gia ngay.
                </p>
              </button>
            </div>

            {/* Utility Action Row: Hướng dẫn, Lịch sử, Cài đặt, Quay lại Menu thư giãn */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#152B49]">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#0B192E] hover:bg-[#132948] text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4 text-amber-300" />
                  <span>Hướng dẫn</span>
                </button>

                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#0B192E] hover:bg-[#132948] text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <History className="w-4 h-4 text-sky-300" />
                  <span>Lịch sử</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBoardSettingsOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl border border-amber-400/45 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Palette className="w-4 h-4 text-amber-300" />
                  <span>Giao diện bàn cờ (8 mẫu)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#0B192E] hover:bg-[#132948] text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-4 h-4 text-emerald-300" />
                  <span>Cài đặt</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onExitToHub}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl border border-[#24436D] bg-[#0E223D] hover:bg-[#16345C] text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Quay lại Menu thư giãn</span>
              </button>
            </div>
          </div>
        )}

        {/* ==================== 2. AI SETUP ==================== */}
        {screen === 'AI_SETUP' && (
          <div className="max-w-xl mx-auto rounded-2xl border border-[#1E3A5F] bg-[#0B192E] p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400/15 text-amber-300 flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold font-display text-white">
                  Chơi với máy (AI)
                </h3>
                <p className="text-xs text-slate-400">
                  Chọn độ khó AI, quân cờ và kích thước bàn cờ
                </p>
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-300 mb-2">Độ khó AI</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['easy', 'normal', 'hard', 'expert'] as GomokuAiDifficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setAiDifficulty(d)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${
                      aiDifficulty === d
                        ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                        : 'border-[#1E3A5F] bg-[#071220] text-slate-300 hover:border-sky-500/60'
                    }`}
                  >
                    {AI_DIFF_LABELS[d]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-bold text-slate-300 mb-2">Bạn cầm quân</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPlayerAiMark('X')}
                    className={`py-2.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                      playerAiMark === 'X'
                        ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                        : 'border-[#1E3A5F] bg-[#071220] text-slate-300'
                    }`}
                  >
                    Quân X (Đi trước)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayerAiMark('O')}
                    className={`py-2.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                      playerAiMark === 'O'
                        ? 'border-sky-400 bg-sky-400/20 text-sky-300'
                        : 'border-[#1E3A5F] bg-[#071220] text-slate-300'
                    }`}
                  >
                    Quân O (Đi sau)
                  </button>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-300 mb-2">Kích thước bàn</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {([10, 13, 15, 19] as GomokuBoardSize[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setOfflineSize(sz)}
                      className={`py-2.5 rounded-xl border text-xs font-mono font-extrabold cursor-pointer ${
                        offlineSize === sz
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-[#1E3A5F] bg-[#071220] text-slate-300'
                      }`}
                    >
                      {sz}×{sz}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setScreen('HOME')}
                className="px-4 py-2.5 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#071220] text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={() =>
                  startOfflineMatch({
                    mode: 'ai',
                    size: offlineSize,
                    theme: settings.boardTheme,
                    winRule: settings.winRule,
                    turnLimit: offlineTurnLimit,
                    diff: aiDifficulty,
                    humanMark: playerAiMark,
                  })
                }
                className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Bắt đầu đấu với máy</span>
              </button>
            </div>
          </div>
        )}

        {/* ==================== 3. LOCAL 2P SETUP ==================== */}
        {screen === 'LOCAL_SETUP' && (
          <div className="max-w-xl mx-auto rounded-2xl border border-[#1E3A5F] bg-[#0B192E] p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-400/15 text-sky-300 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold font-display text-white">
                  Hai người cùng thiết bị
                </h3>
                <p className="text-xs text-slate-400">
                  Người chơi 1 cầm X, Người chơi 2 cầm O
                </p>
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-300 mb-2">Kích thước bàn cờ</div>
              <div className="grid grid-cols-4 gap-2">
                {([10, 13, 15, 19] as GomokuBoardSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setOfflineSize(sz)}
                    className={`py-2.5 rounded-xl border text-xs font-mono font-extrabold cursor-pointer ${
                      offlineSize === sz
                        ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                        : 'border-[#1E3A5F] bg-[#071220] text-slate-300'
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-300 mb-2">Đồng hồ đếm ngược mỗi lượt</div>
              <div className="grid grid-cols-4 gap-2">
                {[null, 30, 45, 60].map((sec) => (
                  <button
                    key={String(sec)}
                    type="button"
                    onClick={() => setOfflineTurnLimit(sec)}
                    className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                      offlineTurnLimit === sec
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-[#1E3A5F] bg-[#071220] text-slate-300'
                    }`}
                  >
                    {sec === null ? 'Tắt đồng hồ' : `${sec} giây`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setScreen('HOME')}
                className="px-4 py-2.5 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#071220] text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={() =>
                  startOfflineMatch({
                    mode: 'local',
                    size: offlineSize,
                    theme: settings.boardTheme,
                    winRule: settings.winRule,
                    turnLimit: offlineTurnLimit,
                  })
                }
                className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Bắt đầu ván đấu</span>
              </button>
            </div>
          </div>
        )}

        {/* ==================== 4. ONLINE HUB (CREATE / JOIN) ==================== */}
        {screen === 'ONLINE_HUB' && (
          <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* A. Create Room */}
            <div className="rounded-2xl border border-[#1E3A5F] bg-[#0B192E] p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-extrabold font-display text-white">
                    Tạo phòng chơi mới
                  </h3>
                  <p className="text-xs text-slate-400">
                    Lấy mã phòng hoặc gửi lời mời trực tiếp sang máy trạm khác
                  </p>
                </div>
                {renderConnectionBadge()}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xs font-bold text-slate-300 mb-1.5">Chọn quân cờ</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(['X', 'O'] as GomokuMark[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setOnlinePreferredMark(m)}
                        className={`py-2 rounded-xl border text-xs font-extrabold cursor-pointer ${
                          onlinePreferredMark === m
                            ? m === 'X'
                              ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                              : 'border-sky-400 bg-sky-400/20 text-sky-300'
                            : 'border-[#1E3A5F] bg-[#071220] text-slate-300'
                        }`}
                      >
                        {m} {m === 'X' ? '(Đi trước)' : '(Đi sau)'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-300 mb-1.5">Kích thước bàn</div>
                  <div className="grid grid-cols-4 gap-1">
                    {([10, 13, 15, 19] as GomokuBoardSize[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setOnlineBoardSize(sz)}
                        className={`py-2 rounded-xl border text-[11px] font-mono font-extrabold cursor-pointer ${
                          onlineBoardSize === sz
                            ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                            : 'border-[#1E3A5F] bg-[#071220] text-slate-300'
                        }`}
                      >
                        {sz}×{sz}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xs font-bold text-slate-300 mb-1.5">Giao diện bàn cờ</div>
                  <select
                    value={onlineBoardTheme}
                    onChange={(e) => setOnlineBoardTheme(e.target.value as GomokuBoardTheme)}
                    className="w-full px-3 py-2 rounded-xl border border-[#1E3A5F] bg-[#071220] text-xs font-bold text-white"
                  >
                    {GOMOKU_THEMES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.subtitle})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-300 mb-1.5">Thời gian mỗi lượt</div>
                  <select
                    value={onlineTurnLimit === null ? 'none' : String(onlineTurnLimit)}
                    onChange={(e) =>
                      setOnlineTurnLimit(
                        e.target.value === 'none' ? null : Number(e.target.value)
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#1E3A5F] bg-[#071220] text-xs font-bold text-white"
                  >
                    <option value="none">Không giới hạn</option>
                    <option value="20">20 giây</option>
                    <option value="30">30 giây</option>
                    <option value="45">45 giây</option>
                    <option value="60">60 giây</option>
                  </select>
                </div>
              </div>

              {/* Target Workstation Invitation */}
              {otherMachines.length > 0 && (
                <div>
                  <div className="text-xs font-bold text-slate-300 mb-1.5">
                    Gửi lời mời trực tiếp đến máy phụ trách khác
                  </div>
                  <div className="space-y-1.5">
                    {otherMachines.map((m) => {
                      const isMachineOnline = wsSnap.onlineMachines.includes(m.key);
                      return (
                        <label
                          key={m.key}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border cursor-pointer text-xs ${
                            targetInviteMachineKey === m.key
                              ? 'border-amber-400 bg-amber-400/10 text-amber-200'
                              : 'border-[#1E3A5F] bg-[#071220] text-slate-300'
                          }`}
                        >
                          <span className="flex items-center gap-2 font-bold min-w-0">
                            <input
                              type="radio"
                              name="targetInviteMachine"
                              checked={targetInviteMachineKey === m.key}
                              onChange={() => setTargetInviteMachineKey(m.key)}
                              className="accent-amber-400"
                            />
                            <span className="truncate">Mời máy {m.name}</span>
                            <span
                              className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                                isMachineOnline
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {isMachineOnline ? 'Online' : 'Offline'}
                            </span>
                          </span>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            {m.supervisor}
                          </span>
                        </label>
                      );
                    })}
                    <label
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer text-xs ${
                        targetInviteMachineKey === ''
                          ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                          : 'border-[#1E3A5F] bg-[#071220] text-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="targetInviteMachine"
                        checked={targetInviteMachineKey === ''}
                        onChange={() => setTargetInviteMachineKey('')}
                        className="accent-sky-400"
                      />
                      <span className="font-bold">Chỉ tạo mã phòng (tự chia sẻ cho bạn bè)</span>
                    </label>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleCreateOnlineRoomClick}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {targetMachineObj
                    ? `Tạo phòng & Mời ${targetMachineObj.name}`
                    : 'Tạo mã phòng chơi ngay'}
                </span>
              </button>
            </div>

            {/* B. Join Room by Code */}
            <div className="rounded-2xl border border-[#1E3A5F] bg-[#0B192E] p-6 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-extrabold font-display text-white">
                    Tham gia bằng mã phòng
                  </h3>
                  <p className="text-xs text-slate-400">
                    Nhập mã phòng 6 ký tự bạn nhận được từ người tạo phòng
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Mã phòng
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={12}
                      value={joinCodeInput}
                      onChange={(e) =>
                        setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && joinCodeInput.trim() && !joinInspectLoading) {
                          e.preventDefault();
                          void handleInspectJoinCode(joinCodeInput);
                        }
                      }}
                      placeholder="VD: AB48K2"
                      className="flex-1 px-4 py-2.5 rounded-xl border border-[#24436D] bg-[#071220] font-mono text-base font-extrabold tracking-widest text-amber-300 uppercase focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      disabled={joinInspectLoading}
                      onClick={() => void handleInspectJoinCode(joinCodeInput)}
                      className="px-5 py-2.5 text-xs font-extrabold rounded-xl bg-[#0D4EA6] hover:bg-[#1360C8] text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      {joinInspectLoading ? 'Đang kiểm tra...' : 'Kiểm tra & Tham gia'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#173052] bg-[#081325] p-4 space-y-2.5">
                <div className="text-xs font-bold text-sky-300">
                  Hoặc xem danh sách phòng đang chờ
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Bạn có thể mở danh sách phòng công khai để tham gia nhanh với các người chơi đang
                  chờ đối thủ.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setScreen('ROOMS');
                    void loadRoomBrowser();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#0E223D] hover:bg-[#153156] text-white cursor-pointer"
                >
                  <ListChecks className="w-4 h-4 text-amber-300" />
                  <span>Mở danh sách phòng chơi</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 5. ROOM BROWSER ==================== */}
        {screen === 'ROOMS' && (
          <div className="max-w-4xl mx-auto rounded-2xl border border-[#1E3A5F] bg-[#0B192E] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold font-display text-white">
                  Danh sách phòng chơi trực tuyến
                </h3>
                <p className="text-xs text-slate-400">
                  Chọn một phòng đang chờ để xác nhận tham gia
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadRoomBrowser()}
                  disabled={roomListLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#071220] hover:bg-[#122643] text-slate-200 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${roomListLoading ? 'animate-spin' : ''}`} />
                  <span>Làm mới</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('ONLINE_HUB')}
                  className="px-4 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
                >
                  + Tạo phòng
                </button>
              </div>
            </div>

            {roomListLoading ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Đang tải danh sách phòng...
              </div>
            ) : roomList.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <div className="text-sm text-slate-400">
                  Hiện chưa có phòng nào đang hoạt động.
                </div>
                <button
                  type="button"
                  onClick={() => setScreen('ONLINE_HUB')}
                  className="px-5 py-2.5 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
                >
                  Tạo phòng đầu tiên
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {roomList.map((rm) => {
                  const joinable = rm.status === 'WAITING' && rm.playerCount < 2;
                  return (
                    <div
                      key={rm.roomId}
                      className="rounded-xl border border-[#1E3A5F] bg-[#081426] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-black text-amber-300">
                            #{rm.roomId}
                          </span>
                          <span className="text-sm font-bold text-white truncate">
                            {rm.hostName}
                            {rm.hostMachineName ? ` (${rm.hostMachineName})` : ''}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                          <span className="font-mono">
                            Bàn {rm.boardSize}×{rm.boardSize}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {rm.turnTimeLimitSec ? `${rm.turnTimeLimitSec}s/lượt` : 'Tự do'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{rm.playerCount}/2 người chơi</span>
                          <span aria-hidden="true">·</span>
                          <span className={joinable ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                            {joinable ? 'Đang chờ đối thủ' : 'Đang thi đấu'}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!joinable}
                        onClick={() => void handleInspectJoinCode(rm.roomId)}
                        className={`px-4 py-2 text-xs font-extrabold rounded-xl transition-colors ${
                          joinable
                            ? 'bg-[#0D4EA6] hover:bg-[#1360C8] text-white cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {joinable ? 'Xác nhận tham gia' : 'Đã đủ người'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== 6. JOIN CONFIRMATION ==================== */}
        {screen === 'JOIN_CONFIRM' && joinCandidate && (
          <div className="max-w-md mx-auto rounded-2xl border border-[#1E3A5F] bg-[#0B192E] p-6 space-y-5">
            <div>
              <h3 className="text-lg font-extrabold font-display text-white">
                Xác nhận tham gia phòng
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Kiểm tra thông tin phòng trước khi bước vào trận đấu
              </p>
            </div>

            <div className="rounded-xl border border-[#1E3A5F] bg-[#071220] p-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Mã phòng</span>
                <span className="font-mono font-black text-amber-300">
                  {joinCandidate.room.roomId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Chủ phòng</span>
                <span className="font-bold text-white">
                  {joinCandidate.room.hostName}
                  {joinCandidate.room.hostMachineName
                    ? ` (${joinCandidate.room.hostMachineName})`
                    : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Kích thước bàn cờ</span>
                <span className="font-mono font-bold text-sky-300">
                  {joinCandidate.room.boardSize}×{joinCandidate.room.boardSize}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Thời gian mỗi lượt</span>
                <span className="font-bold text-white">
                  {joinCandidate.room.turnTimeLimitSec
                    ? `${joinCandidate.room.turnTimeLimitSec} giây`
                    : 'Không giới hạn'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Số người trong phòng</span>
                <span className="font-mono font-bold text-emerald-300">
                  {joinCandidate.room.playerCount}/2
                </span>
              </div>
            </div>

            {!joinCandidate.joinable && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs font-bold text-rose-200">
                Phòng này đã đủ người hoặc trận đấu đã bắt đầu.
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setJoinCandidate(null);
                  setScreen('ONLINE_HUB');
                }}
                className="px-4 py-2.5 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#071220] text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={!joinCandidate.joinable}
                onClick={handleConfirmJoinRoom}
                className="px-5 py-2.5 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer disabled:opacity-50"
              >
                Tham gia
              </button>
            </div>
          </div>
        )}

        {/* ==================== 7. ONLINE WAITING ROOM ==================== */}
        {screen === 'WAITING_ROOM' && onlineRoom && (
          <div className="max-w-lg mx-auto rounded-2xl border border-[#1E3A5F] bg-[#0B192E] p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-amber-300">Trạng thái: Đang chờ đối thủ</div>
                <h3 className="text-xl font-extrabold font-display text-white mt-0.5">
                  Phòng đấu trực tuyến
                </h3>
              </div>
              <div className="text-right font-mono">
                <div className="text-[11px] text-slate-400">Thời gian chờ</div>
                <div className="text-sm font-extrabold text-sky-300 tabular-nums">
                  <GomokuWaitTimer createdAt={onlineRoom.createdAt} />
                </div>
              </div>
            </div>

            {/* Room Code Box */}
            <div className="rounded-2xl border border-amber-400/40 bg-[#071220] p-4 text-center space-y-3">
              <div className="text-xs font-bold text-slate-400">Mã phòng chia sẻ</div>
              <div className="font-mono text-3xl sm:text-4xl font-black tracking-[0.25em] text-amber-300">
                {onlineRoom.roomId}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    void copyTextSafely(onlineRoom.roomId).then((ok) => {
                      if (ok) {
                        setCopiedCode(true);
                        setTimeout(() => setCopiedCode(false), 1800);
                      } else {
                        showBanner('info', `Mã phòng của bạn: ${onlineRoom.roomId}`);
                      }
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#0F2038] hover:bg-[#173154] text-white cursor-pointer"
                >
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>{copiedCode ? 'Đã sao chép mã' : 'Sao chép mã phòng'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const url = new URL(window.location.origin + window.location.pathname);
                    url.searchParams.set('gomokuRoom', onlineRoom.roomId);
                    void copyTextSafely(url.toString()).then((ok) => {
                      if (ok) {
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 1800);
                      } else {
                        showBanner('info', `Link mời: ${url.toString()}`);
                      }
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#0F2038] hover:bg-[#173154] text-sky-200 cursor-pointer"
                >
                  {copiedLink ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5 text-sky-300" />
                  )}
                  <span>{copiedLink ? 'Đã sao chép link' : 'Sao chép link mời'}</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Gửi mã phòng hoặc link mời cho bạn bè để tham gia trực tiếp từ bất kỳ máy tính hay mạng Internet nào.
              </p>
            </div>

            {/* Room Metadata */}
            <div className="rounded-xl border border-[#1E3A5F] bg-[#071220] p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Người tạo phòng</span>
                <span className="font-bold text-white">
                  {onlineRoom.players[yourMark || 'X']?.name || settings.playerName} (Quân{' '}
                  {yourMark || 'X'})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Số người trong phòng</span>
                <span className="font-mono font-bold text-amber-300">1/2</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Cấu hình bàn cờ</span>
                <span className="font-mono font-bold text-sky-300">
                  {onlineRoom.boardSize}×{onlineRoom.boardSize} ·{' '}
                  {onlineRoom.turnTimeLimitSec
                    ? `${onlineRoom.turnTimeLimitSec}s/lượt`
                    : 'Không giới hạn'}
                </span>
              </div>
              {onlineRoom.targetMachineName ? (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Đã gửi thông báo tới</span>
                  <span className="font-bold text-emerald-300 text-right">
                    Máy {onlineRoom.targetMachineName}
                    {onlineRoom.targetMachineKey &&
                      !wsSnap.onlineMachines.includes(onlineRoom.targetMachineKey) &&
                      ' (đang offline — chia sẻ mã/link mời)'}
                  </span>
                </div>
              ) : (
                <div className="flex justify-between">
                  <span className="text-slate-400">Hình thức mời</span>
                  <span className="font-bold text-sky-300">
                    Tự chia sẻ mã phòng / link mời
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  gomokuWsClient.cancelWaitingRoom();
                  setScreen('ONLINE_HUB');
                }}
                className="px-5 py-2.5 text-xs font-extrabold rounded-xl border border-rose-500/45 bg-rose-950/40 hover:bg-rose-950/70 text-rose-200 cursor-pointer"
              >
                Hủy phòng
              </button>
            </div>
          </div>
        )}

        {/* ==================== 8. PLAYING OFFLINE (AI / LOCAL) ==================== */}
        {screen === 'PLAYING_OFFLINE' &&
          (() => {
            const activeThemeCfg = getBoardThemeConfig(settings.boardTheme);
            const playerXName =
              offlineMode === 'ai'
                ? playerAiMark === 'X'
                  ? settings.playerName
                  : `AI (${AI_DIFF_LABELS[aiDifficulty]})`
                : 'Người chơi 1';
            const playerOName =
              offlineMode === 'ai'
                ? playerAiMark === 'O'
                  ? settings.playerName
                  : `AI (${AI_DIFF_LABELS[aiDifficulty]})`
                : 'Người chơi 2';

            const renderOfflinePlayerCard = (mk: GomokuMark, compact = false) => {
              const name = mk === 'X' ? playerXName : playerOName;
              const active = offlineWinner === null && currentTurn === mk;
              const score = offlineSessionScore[mk];
              const isAiSeat = offlineMode === 'ai' && mk !== playerAiMark;

              return (
                <div
                  key={mk}
                  className={`rounded-2xl border transition-colors ${
                    compact ? 'p-2.5' : 'p-4 space-y-3'
                  } ${
                    active
                      ? mk === 'X'
                        ? 'border-amber-400 bg-amber-400/10'
                        : 'border-sky-400 bg-sky-400/10'
                      : 'border-[#1B3558] bg-[#0B192E]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`${
                          compact ? 'w-9 h-9' : 'w-11 h-11'
                        } rounded-xl flex items-center justify-center font-display font-black text-xs shrink-0 border ${
                          mk === 'X'
                            ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                            : 'bg-sky-400/20 border-sky-400/50 text-sky-300'
                        }`}
                      >
                        {isAiSeat ? 'AI' : getInitials(name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <div className="w-4 h-4 shrink-0">
                            <PieceRenderer
                              mark={mk}
                              theme={activeThemeCfg}
                              pieceStyle={settings.pieceStyle}
                              glowEnabled={false}
                            />
                          </div>
                          <span className="text-xs sm:text-sm font-extrabold text-white truncate">
                            {name}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                          {offlineWinner === mk
                            ? 'Người thắng ván'
                            : active
                            ? isOfflinePaused
                              ? 'Đang tạm dừng'
                              : isAiSeat
                              ? 'AI đang suy nghĩ...'
                              : 'Đang đến lượt'
                            : 'Đang chờ lượt'}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[10px] font-bold text-slate-400">Điểm</div>
                      <div className="font-mono text-base sm:text-lg font-black tabular-nums text-white">
                        {score}
                      </div>
                    </div>
                  </div>

                  {active && offlineTurnRemaining !== null && (
                    <div
                      className={`${
                        compact ? 'mt-2 pt-1.5 border-t border-white/10' : 'pt-2 border-t border-white/10'
                      } flex items-center justify-between text-xs`}
                    >
                      <span className="text-slate-300 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-amber-300" />
                        <span>Thời gian lượt</span>
                      </span>
                      <span className="font-mono font-black tabular-nums text-amber-300">
                        {offlineTurnRemaining}s
                      </span>
                    </div>
                  )}
                </div>
              );
            };

            return (
              <div className="max-w-6xl mx-auto space-y-4">
                {/* Mobile & Tablet Top Player Strip (above board) */}
                <div className="grid grid-cols-2 gap-2.5 lg:hidden">
                  {renderOfflinePlayerCard('X', true)}
                  {renderOfflinePlayerCard('O', true)}
                </div>

                {/* Match Status / Opponent Move Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl border border-[#1B3558] bg-[#0B192E] text-xs">
                  <div className="flex items-center gap-2 text-sky-300 font-bold">
                    <span>
                      {offlineMode === 'ai'
                        ? `Đấu với AI · ${AI_DIFF_LABELS[aiDifficulty]}`
                        : 'Hai người cùng thiết bị'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-300">
                      Nước {movesHistory.length}
                    </span>
                  </div>
                  <div className="text-amber-300 font-bold">
                    {isOfflinePaused && offlineWinner === null
                      ? 'Đang tạm dừng'
                      : opponentMoveAlert
                      ? opponentMoveAlert
                      : offlineWinner
                      ? offlineWinner === 'DRAW'
                        ? 'Kết quả: Hòa cờ'
                        : `Kết quả: ${offlineWinner} chiến thắng`
                      : `Lượt hiện tại: Quân ${currentTurn}`}
                  </div>
                </div>

                {/* Desktop 3-Column Arena: Left X | Center Board | Right O */}
                <div className="grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)_230px] gap-4 items-start">
                  <aside className="hidden lg:block space-y-3">
                    {renderOfflinePlayerCard('X')}
                    <div className="rounded-2xl border border-[#1B3558] bg-[#0B192E] p-3.5 text-xs space-y-1.5">
                      <div className="font-bold text-slate-400">Thông tin bàn</div>
                      <div className="flex justify-between text-slate-200">
                        <span>Kích thước</span>
                        <span className="font-mono font-bold">
                          {offlineSize}×{offlineSize}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-200">
                        <span>Giao diện</span>
                        <span className="font-bold text-sky-300">{activeThemeCfg.subtitle}</span>
                      </div>
                      <div className="flex justify-between text-slate-200">
                        <span>Luật</span>
                        <span className="font-bold">
                          {offlineWinRule === 'exact5' ? 'Đúng 5 quân' : '5+ quân'}
                        </span>
                      </div>
                    </div>
                  </aside>

                  {/* Center Board + Bottom Controls */}
                  <div className="space-y-3.5 min-w-0">
                    <GomokuBoard
                      board={board}
                      boardSize={offlineSize}
                      boardTheme={settings.boardTheme}
                      pieceStyle={settings.pieceStyle}
                      currentTurn={currentTurn}
                      interactive={
                        offlineWinner === null &&
                        !aiThinking &&
                        !isOfflinePaused &&
                        (offlineMode === 'local' || currentTurn === playerAiMark)
                      }
                      lastMove={offlineLastMove}
                      winningLine={winningLine}
                      showLastMoveHighlight={settings.showLastMoveHighlight}
                      glowEffectsEnabled={settings.glowEffectsEnabled}
                      animationsEnabled={settings.animationsEnabled}
                      paused={isOfflinePaused && offlineWinner === null}
                      pauseDescription="Bộ đếm thời gian đã được dừng lại. Bạn có thể chuyển sang làm việc và nhấn Tiếp tục khi quay lại."
                      onResume={handleResumeOffline}
                      onRestart={handleRestartOfflineBoard}
                      onExitToHub={onExitToHub}
                      onCellClick={handleOfflineCellClick}
                    />

                    {/* Winner Banner (when round finished) */}
                    {offlineWinner && (
                      <div className="rounded-xl border border-amber-400/50 bg-amber-400/15 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm font-extrabold text-amber-300">
                          <Trophy className="w-4 h-4 shrink-0" />
                          <span>
                            {offlineWinner === 'DRAW'
                              ? 'Trận đấu hòa!'
                              : offlineMode === 'ai'
                              ? offlineWinner === playerAiMark
                                ? 'Bạn đã chiến thắng!'
                                : 'AI đã chiến thắng!'
                              : `Người chơi ${offlineWinner} chiến thắng!`}
                          </span>
                        </div>
                        <span className="text-xs text-slate-200">
                          {offlineWinReason === 'timeout'
                            ? 'Hết thời gian lượt đi'
                            : offlineWinReason === 'forfeit'
                            ? 'Một bên đầu hàng'
                            : offlineWinReason === 'draw'
                            ? 'Hòa cờ'
                            : 'Hoàn thành chuỗi 5 quân liên tiếp'}
                        </span>
                      </div>
                    )}

                    {/* Bottom Action Bar */}
                    <div className="rounded-2xl border border-[#1E3A5F] bg-[#0B192E] p-3 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        disabled={offlineWinner !== null}
                        onClick={() =>
                          isOfflinePaused ? handleResumeOffline() : handlePauseOffline()
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-sky-400/45 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      >
                        {isOfflinePaused ? (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Pause className="w-3.5 h-3.5" />
                        )}
                        <span>{isOfflinePaused ? 'Tiếp tục' : 'Tạm dừng'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          startOfflineMatch({
                            mode: offlineMode,
                            size: offlineSize,
                            theme: settings.boardTheme,
                            winRule: offlineWinRule,
                            turnLimit: offlineTurnLimit,
                            diff: aiDifficulty,
                            humanMark: playerAiMark,
                          })
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Chơi lại</span>
                      </button>

                      <button
                        type="button"
                        disabled={
                          offlineWinner !== null ||
                          aiThinking ||
                          isOfflinePaused ||
                          (offlineMode === 'ai'
                            ? movesHistory.length < 2
                            : movesHistory.length < 1)
                        }
                        onClick={handleOfflineUndo}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#071220] hover:bg-[#132948] text-slate-200 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        <span>Đi lại</span>
                      </button>

                      <button
                        type="button"
                        disabled={offlineWinner !== null || isOfflinePaused}
                        onClick={handleOfflineOfferDraw}
                        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                          confirmDrawPending
                            ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                            : 'border-[#1E3A5F] bg-[#071220] hover:bg-[#132948] text-slate-200'
                        }`}
                      >
                        <Handshake className="w-3.5 h-3.5 text-sky-300" />
                        <span>{confirmDrawPending ? 'Xác nhận hòa?' : 'Xin hòa'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={offlineWinner !== null || isOfflinePaused}
                        onClick={handleOfflineSurrender}
                        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                          confirmSurrenderPending
                            ? 'border-rose-400 bg-rose-500/25 text-rose-200'
                            : 'border-rose-500/40 bg-rose-950/30 hover:bg-rose-950/55 text-rose-200'
                        }`}
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>{confirmSurrenderPending ? 'Xác nhận đầu hàng?' : 'Đầu hàng'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBoardSettingsOpen(true)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-amber-400/45 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 cursor-pointer whitespace-nowrap"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        <span>Cài đặt</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsOfflinePaused(false);
                          clearGomokuOfflineProgress();
                          setScreen('HOME');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#071220] hover:bg-[#132948] text-slate-300 cursor-pointer whitespace-nowrap"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Thoát trận</span>
                      </button>
                    </div>
                  </div>

                  <aside className="hidden lg:block space-y-3">
                    {renderOfflinePlayerCard('O')}
                    <button
                      type="button"
                      onClick={() => setBoardSettingsOpen(true)}
                      className="w-full rounded-2xl border border-[#1B3558] bg-[#0B192E] hover:border-amber-400/60 p-3.5 text-left transition-colors cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs font-extrabold text-amber-300">
                        <span>Đổi giao diện bàn cờ</span>
                        <Palette className="w-4 h-4" />
                      </div>
                      <p className="text-[11px] text-slate-400">
                        8 phong cách &amp; 6 kiểu quân cờ, áp dụng ngay không mất nước đi.
                      </p>
                    </button>
                  </aside>
                </div>
              </div>
            );
          })()}

        {/* ==================== 9. PLAYING ONLINE ==================== */}
        {screen === 'PLAYING_ONLINE' &&
          onlineRoom &&
          (() => {
            const activeThemeCfg = getBoardThemeConfig(settings.boardTheme);
            const oppMark = yourMark ? oppositeMark(yourMark) : null;
            const oppPlayer = oppMark ? onlineRoom.players[oppMark] : undefined;

            const renderOnlinePlayerCard = (mk: GomokuMark, compact = false) => {
              const p = onlineRoom.players[mk];
              const isMe = yourMark === mk;
              const isTurn =
                onlineRoom.status === 'PLAYING' && onlineDisplayTurn === mk;
              const score = onlineSessionScore[mk];
              const displayName = p?.name || 'Đang chờ';

              return (
                <div
                  key={mk}
                  className={`rounded-2xl border transition-colors ${
                    compact ? 'p-2.5' : 'p-4 space-y-3'
                  } ${
                    isTurn
                      ? mk === 'X'
                        ? 'border-amber-400 bg-amber-400/10'
                        : 'border-sky-400 bg-sky-400/10'
                      : 'border-[#1B3558] bg-[#0B192E]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`${
                          compact ? 'w-9 h-9' : 'w-11 h-11'
                        } rounded-xl flex items-center justify-center font-display font-black text-xs shrink-0 border ${
                          mk === 'X'
                            ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                            : 'bg-sky-400/20 border-sky-400/50 text-sky-300'
                        }`}
                      >
                        {getInitials(displayName)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <div className="w-4 h-4 shrink-0">
                            <PieceRenderer
                              mark={mk}
                              theme={activeThemeCfg}
                              pieceStyle={settings.pieceStyle}
                              glowEnabled={false}
                            />
                          </div>
                          <span className="text-xs sm:text-sm font-extrabold text-white truncate">
                            {displayName} {isMe ? '(Bạn)' : ''}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                          {p?.machineName && (
                            <>
                              <span className="text-sky-300">{p.machineName}</span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span
                            className={
                              p?.connectionStatus === 'connected'
                                ? 'text-emerald-400 font-semibold'
                                : 'text-rose-400 font-semibold'
                            }
                          >
                            {p?.connectionStatus === 'connected'
                              ? isTurn
                                ? 'Đang chơi'
                                : 'Đã kết nối'
                              : 'Mất kết nối'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[10px] font-bold text-slate-400">Điểm</div>
                      <div className="font-mono text-base sm:text-lg font-black tabular-nums text-white">
                        {score}
                      </div>
                    </div>
                  </div>

                  {isTurn && onlineRoom.turnDeadlineAt !== null && (
                    <div className={compact ? 'mt-2' : ''}>
                      <GomokuTurnCountdown
                        turnDeadlineAt={onlineRoom.turnDeadlineAt}
                        serverOffsetMs={wsSnap.serverOffsetMs}
                      />
                    </div>
                  )}
                </div>
              );
            };

            return (
              <div className="max-w-6xl mx-auto space-y-4">
                {/* Reconnect / Disconnect Alert if opponent dropped temporarily */}
                {onlineRoom.status === 'PLAYING' &&
                  oppPlayer &&
                  oppPlayer.connectionStatus === 'disconnected' && (
                    <div className="rounded-xl border border-amber-400/50 bg-amber-950/50 px-4 py-2.5 text-xs font-bold text-amber-200 flex items-center gap-2">
                      <WifiOff className="w-4 h-4 shrink-0 text-amber-300" />
                      <span>
                        Đối thủ ({oppPlayer.name}) tạm mất kết nối. Bàn cờ được giữ nguyên chờ kết
                        nối lại...
                      </span>
                    </div>
                  )}

                {/* Mobile & Tablet Top Player Strip (above board) */}
                <div className="grid grid-cols-2 gap-2.5 lg:hidden">
                  {renderOnlinePlayerCard('X', true)}
                  {renderOnlinePlayerCard('O', true)}
                </div>

                {/* Match Status / Opponent Move Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl border border-[#1B3558] bg-[#0B192E] text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-amber-300">
                      Phòng #{onlineRoom.roomId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-300">
                      Nước {onlineRoom.movesCount}
                    </span>
                  </div>
                  <div className="text-amber-300 font-bold">
                    {opponentMoveAlert
                      ? opponentMoveAlert
                      : onlineRoom.status === 'FINISHED'
                      ? 'Trận đấu đã kết thúc'
                      : onlineRoom.currentTurn === yourMark
                      ? 'Đến lượt của bạn'
                      : `Đang chờ ${onlineRoom.currentTurn} đánh...`}
                  </div>
                </div>

                {/* Desktop 3-Column Arena */}
                <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)_240px] gap-4 items-start">
                  <aside className="hidden lg:block space-y-3">
                    {renderOnlinePlayerCard('X')}
                    <div className="rounded-2xl border border-[#1B3558] bg-[#0B192E] p-3.5 text-xs space-y-1.5">
                      <div className="font-bold text-slate-400">Thông tin phòng</div>
                      <div className="flex justify-between text-slate-200">
                        <span>Mã phòng</span>
                        <span className="font-mono font-black text-amber-300">
                          {onlineRoom.roomId}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-200">
                        <span>Bàn cờ</span>
                        <span className="font-mono font-bold">
                          {onlineRoom.boardSize}×{onlineRoom.boardSize}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-200">
                        <span>Giao diện</span>
                        <span className="font-bold text-sky-300">{activeThemeCfg.subtitle}</span>
                      </div>
                    </div>
                  </aside>

                  {/* Center Board + Bottom Controls */}
                  <div className="space-y-3.5 min-w-0">
                    <GomokuBoard
                      board={onlineDisplayBoard}
                      boardSize={onlineRoom.boardSize}
                      boardTheme={settings.boardTheme}
                      pieceStyle={settings.pieceStyle}
                      currentTurn={onlineDisplayTurn}
                      interactive={
                        onlineRoom.status === 'PLAYING' &&
                        !isOnlinePaused &&
                        wsSnap.connectionStatus === 'connected' &&
                        yourMark !== null &&
                        onlineDisplayTurn === yourMark &&
                        activeOnlineOptimistic === null
                      }
                      lastMove={onlineDisplayLastMove}
                      winningLine={onlineRoom.winningLine}
                      showLastMoveHighlight={settings.showLastMoveHighlight}
                      glowEffectsEnabled={settings.glowEffectsEnabled}
                      animationsEnabled={settings.animationsEnabled}
                      paused={isOnlinePaused && onlineRoom.status === 'PLAYING'}
                      pauseDescription="Bàn cờ đang tạm ẩn trên máy bạn để quay lại làm việc. Kết nối phòng vẫn được giữ nguyên (đồng hồ lượt Online tiếp tục chạy trên máy chủ)."
                      onResume={handleResumeOnline}
                      onExitToHub={onExitToHub}
                      onCellClick={handleOnlineCellClick}
                    />

                    {/* Match Result Box */}
                    {onlineRoom.status === 'FINISHED' && onlineRoom.winner && (
                      <div className="rounded-xl border border-amber-400/50 bg-amber-400/15 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm font-extrabold text-amber-300">
                          <Trophy className="w-4 h-4 shrink-0" />
                          <span>
                            {onlineRoom.winner === 'DRAW'
                              ? 'Hòa cờ!'
                              : onlineRoom.winner === yourMark
                              ? 'Bạn đã chiến thắng!'
                              : 'Đối thủ đã chiến thắng!'}
                          </span>
                        </div>
                        <span className="text-xs text-slate-200">
                          {onlineRoom.winReason === 'timeout'
                            ? 'Hết thời gian lượt đi'
                            : onlineRoom.winReason === 'forfeit'
                            ? 'Một bên rời phòng / đầu hàng'
                            : onlineRoom.winReason === 'draw'
                            ? 'Toàn bộ bàn cờ đã đầy'
                            : `Quân ${onlineRoom.winner} tạo đủ 5 quân liên tiếp`}
                        </span>
                      </div>
                    )}

                    {/* Opponent Left Room Notice */}
                    {onlineRoom.status === 'FINISHED' && oppPlayer?.leftRoom && (
                      <div className="rounded-xl border border-slate-600/60 bg-slate-900/70 px-4 py-2.5 text-xs font-bold text-slate-300 flex items-center gap-2">
                        <LogOut className="w-4 h-4 shrink-0 text-slate-400" />
                        <span>Đối thủ ({oppPlayer.name}) đã rời khỏi phòng đấu.</span>
                      </div>
                    )}

                    {/* Bottom Action Bar */}
                    <div className="rounded-2xl border border-[#1E3A5F] bg-[#0B192E] p-3 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        disabled={onlineRoom.status !== 'PLAYING'}
                        onClick={() => setIsOnlinePaused((p) => !p)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-sky-400/45 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      >
                        {isOnlinePaused ? (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Pause className="w-3.5 h-3.5" />
                        )}
                        <span>{isOnlinePaused ? 'Tiếp tục' : 'Tạm dừng'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={
                          onlineRoom.status !== 'FINISHED' ||
                          Boolean(oppPlayer?.leftRoom) ||
                          Boolean(yourMark && onlineRoom.players[yourMark]?.rematchReady)
                        }
                        onClick={() => gomokuWsClient.requestRematch()}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>
                          {oppPlayer?.leftRoom
                            ? 'Đối thủ đã rời phòng'
                            : yourMark && onlineRoom.players[yourMark]?.rematchReady
                            ? 'Chờ đối thủ đấu lại...'
                            : 'Chơi lại'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={onlineRoom.status !== 'PLAYING'}
                        onClick={() =>
                          showBanner(
                            'info',
                            'Trong trận Online, hệ thống tự xử hòa khi toàn bộ bàn cờ kín ô.'
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#071220] hover:bg-[#132948] text-slate-200 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      >
                        <Handshake className="w-3.5 h-3.5 text-sky-300" />
                        <span>Xin hòa</span>
                      </button>

                      <button
                        type="button"
                        disabled={onlineRoom.status !== 'PLAYING'}
                        onClick={() => {
                          if (!confirmSurrenderPending) {
                            setConfirmSurrenderPending(true);
                            return;
                          }
                          setConfirmSurrenderPending(false);
                          gomokuWsClient.leaveRoom();
                          setScreen('HOME');
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                          confirmSurrenderPending
                            ? 'border-rose-400 bg-rose-500/25 text-rose-200'
                            : 'border-rose-500/40 bg-rose-950/30 hover:bg-rose-950/55 text-rose-200'
                        }`}
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>
                          {confirmSurrenderPending ? 'Xác nhận đầu hàng?' : 'Đầu hàng'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBoardSettingsOpen(true)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-amber-400/45 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 cursor-pointer whitespace-nowrap"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        <span>Cài đặt</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          gomokuWsClient.leaveRoom();
                          setScreen('HOME');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-[#1E3A5F] bg-[#071220] hover:bg-[#132948] text-slate-300 cursor-pointer whitespace-nowrap"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Thoát trận</span>
                      </button>
                    </div>
                  </div>

                  <aside className="hidden lg:block space-y-3">
                    {renderOnlinePlayerCard('O')}
                    <button
                      type="button"
                      onClick={() => setBoardSettingsOpen(true)}
                      className="w-full rounded-2xl border border-[#1B3558] bg-[#0B192E] hover:border-amber-400/60 p-3.5 text-left transition-colors cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs font-extrabold text-amber-300">
                        <span>Đổi giao diện bàn cờ</span>
                        <Palette className="w-4 h-4" />
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Đổi theme &amp; quân cờ ngay trong trận Online mà không ảnh hưởng đồng bộ.
                      </p>
                    </button>
                  </aside>
                </div>
              </div>
            );
          })()}
      </div>

      {/* Modals */}
      <GomokuGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      <GomokuHistoryModal
        open={historyOpen}
        stats={stats}
        onClose={() => setHistoryOpen(false)}
        onClearHistory={() => {
          setStats(clearGomokuHistory());
          showBanner('info', 'Đã xóa lịch sử trận đấu.');
        }}
      />

      <GomokuSettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
        onOpenBoardAppearance={() => setBoardSettingsOpen(true)}
      />

      <BoardSettingsModal
        open={boardSettingsOpen}
        settings={settings}
        onClose={() => setBoardSettingsOpen(false)}
        onApplyBoardAppearance={handleApplyBoardAppearance}
      />

      <GomokuSendInviteConfirmModal
        open={inviteConfirmOpen && Boolean(targetMachineObj)}
        fromMachineName={myActiveMachine?.name || currentMachineName || 'Máy trạm hiện tại'}
        targetMachineName={targetMachineObj?.name || ''}
        targetMachineOnline={
          targetMachineObj ? wsSnap.onlineMachines.includes(targetMachineObj.key) : undefined
        }
        boardSize={onlineBoardSize}
        turnTimeLimitSec={onlineTurnLimit}
        onCancel={() => setInviteConfirmOpen(false)}
        onConfirm={() => {
          if (targetMachineObj) {
            executeCreateOnlineRoom(targetMachineObj.key, targetMachineObj.name);
          }
        }}
      />
    </div>
  );
};
