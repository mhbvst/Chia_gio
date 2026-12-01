import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Lightbulb,
  Maximize2,
  Minimize2,
  Palette,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Settings,
  Sparkles,
  Square,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { loadGlobalRelaxSettings, saveGlobalRelaxSettings } from '../GameStorage';
import { SolitaireBoard } from './SolitaireBoard';
import { SolitaireLogo } from './SolitaireCards';
import {
  calculateVictoryBonus,
  canAutoComplete,
  cloneBoardState,
  dealKlondikeGame,
  drawFromStock,
  findFoundationDestinationForCard,
  findNextAutoCompleteMove,
  findSmartHint,
  formatSolitaireTime,
  getDailySolitaireSeed,
  getFoundationProgressCount,
  getSolitaireDailyDateKey,
  isGameWon,
  moveCards,
} from './SolitaireEngine';
import {
  SolitaireAchievementsModal,
  SolitaireGuideModal,
  SolitaireLeaderboardModal,
  SolitaireSettingsModal,
  SolitaireStatsModal,
  SolitaireThemeCollectionModal,
} from './SolitaireModals';
import { solitaireSound } from './SolitaireSound';
import {
  SOLITAIRE_ACHIEVEMENTS,
  clearSolitaireProgress,
  loadSolitaireProgress,
  loadSolitaireSettings,
  loadSolitaireStats,
  recordSolitaireGameStart,
  recordSolitaireLossOrAbandon,
  recordSolitaireWin,
  saveSolitaireProgress,
  saveSolitaireSettings,
} from './SolitaireStorage';
import { getSolitaireTableTheme } from './SolitaireThemes';
import type {
  SolitaireAchievementId,
  SolitaireBoardState,
  SolitaireDrawMode,
  SolitaireGameMode,
  SolitaireGameStatus,
  SolitaireHint,
  SolitaireLocation,
  SolitaireRecycleLimit,
  SolitaireSavedGame,
  SolitaireScreen,
  SolitaireSettings,
  SolitaireStats,
} from './SolitaireTypes';

interface SolitaireGameProps {
  globalSoundEnabled: boolean;
  isSectionActive?: boolean;
  onSyncGlobalSound: (enabled: boolean) => void;
  onPauseStateChange?: (paused: boolean) => void;
  onExitToHub: () => void;
}

const MODE_OPTIONS: {
  id: Exclude<SolitaireGameMode, 'daily'>;
  label: string;
  desc: string;
}[] = [
  { id: 'classic', label: 'Classic', desc: 'Cổ điển không giới hạn thời gian' },
  { id: 'timed', label: 'Tính giờ', desc: 'Hoàn thành trong 10 phút' },
  { id: 'speed', label: 'Tốc độ', desc: 'Thử thách nhanh 4 phút' },
  { id: 'vegas', label: 'Vegas', desc: 'Điểm mô phỏng -$52 & +$5/lá' },
];

function getTimeLimitForMode(mode: SolitaireGameMode): number | null {
  if (mode === 'timed') return 600;
  if (mode === 'speed') return 240;
  return null;
}

export const SolitaireGame: React.FC<SolitaireGameProps> = ({
  globalSoundEnabled,
  isSectionActive = true,
  onSyncGlobalSound,
  onPauseStateChange,
  onExitToHub,
}) => {
  const [settings, setSettings] = useState<SolitaireSettings>(() => ({
    ...loadSolitaireSettings(),
    soundEnabled: globalSoundEnabled,
  }));
  const [stats, setStats] = useState<SolitaireStats>(() => loadSolitaireStats());
  const [savedSnapshot, setSavedSnapshot] = useState<SolitaireSavedGame | null>(() =>
    loadSolitaireProgress()
  );

  const [screen, setScreen] = useState<SolitaireScreen>('MENU');
  const [selectedMode, setSelectedMode] = useState<Exclude<SolitaireGameMode, 'daily'>>(
    settings.lastGameMode
  );

  // Active match state
  const [gameMode, setGameMode] = useState<SolitaireGameMode>('classic');
  const [drawMode, setDrawMode] = useState<SolitaireDrawMode>(settings.drawMode);
  const [recycleLimit, setRecycleLimit] = useState<SolitaireRecycleLimit>(
    settings.recycleLimit
  );
  const [dailyDateKey, setDailyDateKey] = useState<string | null>(null);
  const [seed, setSeed] = useState<number>(0);
  const [initialDeal, setInitialDeal] = useState<SolitaireBoardState>(() =>
    dealKlondikeGame({ seed: 101, gameMode: 'classic' }).state
  );
  const [board, setBoard] = useState<SolitaireBoardState>(() =>
    dealKlondikeGame({ seed: 101, gameMode: 'classic' }).state
  );
  const [undoStack, setUndoStack] = useState<SolitaireBoardState[]>([]);
  const [redoStack, setRedoStack] = useState<SolitaireBoardState[]>([]);
  const [hasStartedAction, setHasStartedAction] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [timeLimitSec, setTimeLimitSec] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState<string>(() => new Date().toISOString());
  const [status, setStatus] = useState<SolitaireGameStatus>('READY');

  const [selectedLocation, setSelectedLocation] = useState<SolitaireLocation | null>(
    null
  );
  const [activeHint, setActiveHint] = useState<SolitaireHint | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [isAutoCompleting, setIsAutoCompleting] = useState<boolean>(false);

  const [winSummary, setWinSummary] = useState<{
    timeBonus: number;
    modeBonus: number;
    finalScore: number;
    newlyUnlocked: SolitaireAchievementId[];
  } | null>(null);

  // Modals & fullscreen
  const [showStats, setShowStats] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const resultRecordedRef = useRef<boolean>(false);

  const supportsFullscreen =
    typeof document !== 'undefined' &&
    Boolean(document.documentElement.requestFullscreen);

  const todayDailyKey = useMemo(() => getSolitaireDailyDateKey(), []);
  const isTodayDailyDone = stats.dailyCompletedDates.includes(todayDailyKey);
  const activeTableTheme = useMemo(
    () => getSolitaireTableTheme(settings.tableTheme),
    [settings.tableTheme]
  );

  // Sync sound engine with global sound prop
  useEffect(() => {
    setSettings((prev) => ({ ...prev, soundEnabled: globalSoundEnabled }));
    solitaireSound.setEnabled(globalSoundEnabled);
  }, [globalSoundEnabled]);

  useEffect(() => {
    solitaireSound.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  // Notify RelaxMenu when explicitly paused
  useEffect(() => {
    onPauseStateChange?.(screen === 'PLAYING' && status === 'PAUSED');
  }, [screen, status, onPauseStateChange]);

  // On mount: auto-restore directly into PLAYING only if user paused beforehand
  useEffect(() => {
    const saved = loadSolitaireProgress();
    if (saved && saved.paused) {
      setGameMode(saved.gameMode);
      setDrawMode(saved.drawMode);
      setRecycleLimit(saved.recycleLimit);
      setDailyDateKey(saved.dailyDateKey);
      setSeed(saved.seed);
      setInitialDeal(saved.initialDeal);
      setBoard(saved.state);
      setUndoStack(saved.undoStack);
      setRedoStack(saved.redoStack);
      setHasStartedAction(saved.hasStartedAction);
      setElapsedSec(saved.elapsedSec);
      setTimeLimitSec(saved.timeLimitSec);
      setStartedAt(saved.startedAt);
      setStatus('PAUSED');
      setScreen('PLAYING');
      resultRecordedRef.current = false;
    }
  }, []);

  // Fullscreen listener
  useEffect(() => {
    const handler = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  const handleToggleFullscreen = async () => {
    if (!supportsFullscreen) return;
    try {
      if (!document.fullscreenElement) {
        await (containerRef.current ?? document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen rejection
    }
  };

  const handleUpdateSettings = useCallback(
    (next: SolitaireSettings) => {
      setSettings(next);
      saveSolitaireSettings(next);
      solitaireSound.setEnabled(next.soundEnabled);
      if (next.soundEnabled !== globalSoundEnabled) {
        onSyncGlobalSound(next.soundEnabled);
        const g = loadGlobalRelaxSettings();
        saveGlobalRelaxSettings({ ...g, soundEnabled: next.soundEnabled });
      }
    },
    [globalSoundEnabled, onSyncGlobalSound]
  );

  const handleToggleSound = () => {
    const nextSound = !settings.soundEnabled;
    handleUpdateSettings({ ...settings, soundEnabled: nextSound });
    if (nextSound) solitaireSound.playCardSelect();
  };

  const persistActiveMatch = useCallback(
    (overrides?: Partial<SolitaireSavedGame>) => {
      if (status === 'WON' || status === 'LOST') return;
      const snapshot: SolitaireSavedGame = {
        gameMode,
        drawMode,
        recycleLimit,
        dailyDateKey,
        seed,
        initialDeal,
        state: board,
        undoStack,
        redoStack,
        hasStartedAction,
        elapsedSec,
        timeLimitSec,
        paused: status === 'PAUSED',
        startedAt,
        savedAt: new Date().toISOString(),
        ...overrides,
      };
      saveSolitaireProgress(snapshot);
      setSavedSnapshot(snapshot);
    },
    [
      status,
      gameMode,
      drawMode,
      recycleLimit,
      dailyDateKey,
      seed,
      initialDeal,
      board,
      undoStack,
      redoStack,
      hasStartedAction,
      elapsedSec,
      timeLimitSec,
      startedAt,
    ]
  );

  // Auto-save active match state on meaningful changes
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    if (status === 'WON' || status === 'LOST') return;
    persistActiveMatch();
  }, [screen, status, board, undoStack, redoStack, hasStartedAction, persistActiveMatch]);

  // Game clock: runs ONLY after player starts moving & while PLAYING & tab/section active
  useEffect(() => {
    if (
      screen !== 'PLAYING' ||
      status !== 'PLAYING' ||
      !hasStartedAction ||
      !isSectionActive
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (timeLimitSec !== null && next >= timeLimitSec) {
          window.clearInterval(timer);
          setIsAutoCompleting(false);
          setStatus('LOST');
          clearSolitaireProgress();
          setSavedSnapshot(null);
          if (!resultRecordedRef.current) {
            resultRecordedRef.current = true;
            const nextStats = recordSolitaireLossOrAbandon({
              gameMode,
              vegasBalance: board.vegasBalance,
            });
            setStats(nextStats);
          }
          solitaireSound.playInvalid();
          return timeLimitSec;
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    screen,
    status,
    hasStartedAction,
    isSectionActive,
    timeLimitSec,
    gameMode,
    board.vegasBalance,
  ]);

  // Start a new match
  const startNewMatch = useCallback(
    (opts: {
      mode: SolitaireGameMode;
      draw: SolitaireDrawMode;
      recycle?: SolitaireRecycleLimit;
      customSeed?: number;
      dailyKey?: string | null;
    }) => {
      const nextRecycle = opts.recycle ?? settings.recycleLimit;
      const dealRes = dealKlondikeGame({
        seed: opts.customSeed,
        gameMode: opts.mode,
      });

      const limit = getTimeLimitForMode(opts.mode);
      const nowIso = new Date().toISOString();

      // Update settings preference when launching non-daily
      if (opts.mode !== 'daily') {
        const nextSettings: SolitaireSettings = {
          ...settings,
          drawMode: opts.draw,
          recycleLimit: nextRecycle,
          lastGameMode: opts.mode,
        };
        setSettings(nextSettings);
        saveSolitaireSettings(nextSettings);
      }

      const nextStats = recordSolitaireGameStart(opts.draw);
      setStats(nextStats);

      setGameMode(opts.mode);
      setDrawMode(opts.draw);
      setRecycleLimit(nextRecycle);
      setDailyDateKey(opts.dailyKey ?? null);
      setSeed(dealRes.seed);
      setInitialDeal(cloneBoardState(dealRes.state));
      setBoard(dealRes.state);
      setUndoStack([]);
      setRedoStack([]);
      setHasStartedAction(false);
      setElapsedSec(0);
      setTimeLimitSec(limit);
      setStartedAt(nowIso);
      setSelectedLocation(null);
      setActiveHint(null);
      setStatusBanner(null);
      setWinSummary(null);
      setIsAutoCompleting(false);
      resultRecordedRef.current = false;
      setStatus('PLAYING');
      setScreen('PLAYING');

      const snap: SolitaireSavedGame = {
        gameMode: opts.mode,
        drawMode: opts.draw,
        recycleLimit: nextRecycle,
        dailyDateKey: opts.dailyKey ?? null,
        seed: dealRes.seed,
        initialDeal: cloneBoardState(dealRes.state),
        state: dealRes.state,
        undoStack: [],
        redoStack: [],
        hasStartedAction: false,
        elapsedSec: 0,
        timeLimitSec: limit,
        paused: false,
        startedAt: nowIso,
        savedAt: nowIso,
      };
      saveSolitaireProgress(snap);
      setSavedSnapshot(snap);
      solitaireSound.playCardFlip();
    },
    [settings]
  );

  const handleResumeSaved = () => {
    const saved = loadSolitaireProgress();
    if (!saved) return;
    setGameMode(saved.gameMode);
    setDrawMode(saved.drawMode);
    setRecycleLimit(saved.recycleLimit);
    setDailyDateKey(saved.dailyDateKey);
    setSeed(saved.seed);
    setInitialDeal(saved.initialDeal);
    setBoard(saved.state);
    setUndoStack(saved.undoStack);
    setRedoStack(saved.redoStack);
    setHasStartedAction(saved.hasStartedAction);
    setElapsedSec(saved.elapsedSec);
    setTimeLimitSec(saved.timeLimitSec);
    setStartedAt(saved.startedAt);
    setSelectedLocation(null);
    setActiveHint(null);
    setStatusBanner(null);
    setWinSummary(null);
    setIsAutoCompleting(false);
    resultRecordedRef.current = false;
    setStatus('PLAYING');
    setScreen('PLAYING');
    saveSolitaireProgress({ ...saved, paused: false });
    solitaireSound.playCardSelect();
  };

  const handleRestartCurrentDeal = () => {
    const fresh = cloneBoardState(initialDeal);
    setBoard(fresh);
    setUndoStack([]);
    setRedoStack([]);
    setHasStartedAction(false);
    setElapsedSec(0);
    setSelectedLocation(null);
    setActiveHint(null);
    setStatusBanner('Đã xếp lại đúng bộ bài ban đầu của ván này.');
    setWinSummary(null);
    setIsAutoCompleting(false);
    resultRecordedRef.current = false;
    setStatus('PLAYING');
    solitaireSound.playCardFlip();
  };

  // Handle Win Detection cleanly whenever board updates
  const triggerVictoryIfWon = useCallback(
    (candidateBoard: SolitaireBoardState) => {
      if (!isGameWon(candidateBoard)) return false;
      setIsAutoCompleting(false);
      setStatus('WON');
      clearSolitaireProgress();
      setSavedSnapshot(null);

      if (!resultRecordedRef.current) {
        resultRecordedRef.current = true;
        const bonus = calculateVictoryBonus({
          baseScore: candidateBoard.score,
          elapsedSec,
          drawMode,
          gameMode,
          vegasBalance: candidateBoard.vegasBalance,
        });
        const { stats: nextStats, newlyUnlocked } = recordSolitaireWin({
          playerName: settings.playerName,
          gameMode,
          drawMode,
          finalScore: bonus.finalScore,
          vegasBalance: candidateBoard.vegasBalance,
          elapsedSec,
          moves: candidateBoard.moves,
          hintsUsed: candidateBoard.hintsUsed,
          undosUsed: candidateBoard.undosUsed,
          dailyDateKey,
        });
        setStats(nextStats);
        setWinSummary({
          ...bonus,
          newlyUnlocked,
        });
        solitaireSound.playWinFanfare();
      }
      return true;
    },
    [elapsedSec, drawMode, gameMode, settings.playerName, dailyDateKey]
  );

  // Player actions
  const handleDrawStock = useCallback(() => {
    if (status !== 'PLAYING' || isAutoCompleting) return;
    const res = drawFromStock(board, drawMode, recycleLimit, gameMode);
    if (!res.changed) {
      setStatusBanner('Đã đạt giới hạn số vòng lật lại Stock trong chế độ này.');
      solitaireSound.playInvalid();
      return;
    }
    setUndoStack((prev) => [...prev.slice(-149), cloneBoardState(board)]);
    setRedoStack([]);
    setBoard(res.nextState);
    setHasStartedAction(true);
    setSelectedLocation(null);
    setActiveHint(null);
    setStatusBanner(null);
    solitaireSound.playCardFlip();
  }, [status, isAutoCompleting, board, drawMode, recycleLimit, gameMode]);

  const handleMoveCards = useCallback(
    (from: SolitaireLocation, to: SolitaireLocation): boolean => {
      if (status !== 'PLAYING') return false;
      const res = moveCards(board, from, to, gameMode);
      if (!res.changed) return false;

      setUndoStack((prev) => [...prev.slice(-149), cloneBoardState(board)]);
      setRedoStack([]);
      setBoard(res.nextState);
      setHasStartedAction(true);
      setSelectedLocation(null);
      setActiveHint(null);
      setStatusBanner(null);

      if (res.toFoundation) {
        solitaireSound.playFoundation();
      } else if (res.flippedCard) {
        solitaireSound.playCardFlip();
      } else {
        solitaireSound.playCardPlace();
      }

      triggerVictoryIfWon(res.nextState);
      return true;
    },
    [status, board, gameMode, triggerVictoryIfWon]
  );

  const handleDoubleClickCard = useCallback(
    (loc: SolitaireLocation) => {
      if (status !== 'PLAYING' || isAutoCompleting) return;
      const fDest = findFoundationDestinationForCard(board, loc);
      if (fDest) {
        handleMoveCards(loc, fDest);
      } else {
        solitaireSound.playInvalid();
      }
    },
    [status, isAutoCompleting, board, handleMoveCards]
  );

  const handleUndo = useCallback(() => {
    if (status !== 'PLAYING' || undoStack.length === 0 || isAutoCompleting) return;
    const prevSnapshot = undoStack[undoStack.length - 1];
    const restored: SolitaireBoardState = {
      ...cloneBoardState(prevSnapshot),
      undosUsed: board.undosUsed + 1,
    };
    setRedoStack((prev) => [...prev.slice(-149), cloneBoardState(board)]);
    setUndoStack((prev) => prev.slice(0, -1));
    setBoard(restored);
    setSelectedLocation(null);
    setActiveHint(null);
    setStatusBanner(null);
    solitaireSound.playUndo();
  }, [status, undoStack, isAutoCompleting, board]);

  const handleRedo = useCallback(() => {
    if (status !== 'PLAYING' || redoStack.length === 0 || isAutoCompleting) return;
    const nextSnapshot = redoStack[redoStack.length - 1];
    setUndoStack((prev) => [...prev.slice(-149), cloneBoardState(board)]);
    setRedoStack((prev) => prev.slice(0, -1));
    setBoard(cloneBoardState(nextSnapshot));
    setSelectedLocation(null);
    setActiveHint(null);
    solitaireSound.playCardPlace();
    triggerVictoryIfWon(nextSnapshot);
  }, [status, redoStack, isAutoCompleting, board, triggerVictoryIfWon]);

  const handleHint = useCallback(() => {
    if (status !== 'PLAYING' || isAutoCompleting) return;
    const hint = findSmartHint(board, drawMode, recycleLimit, gameMode);
    setActiveHint(hint);
    setStatusBanner(hint.description);
    setBoard((prev) => ({ ...prev, hintsUsed: prev.hintsUsed + 1 }));
    setHasStartedAction(true);
    if (hint.kind === 'none') solitaireSound.playInvalid();
    else solitaireSound.playHint();
  }, [status, isAutoCompleting, board, drawMode, recycleLimit, gameMode]);

  const handlePause = useCallback(() => {
    if (screen !== 'PLAYING' || status !== 'PLAYING') return;
    setIsAutoCompleting(false);
    setStatus('PAUSED');
    persistActiveMatch({ paused: true });
  }, [screen, status, persistActiveMatch]);

  const handleResumeFromPause = useCallback(() => {
    if (status !== 'PAUSED') return;
    setStatus('PLAYING');
    persistActiveMatch({ paused: false });
    solitaireSound.playCardSelect();
  }, [status, persistActiveMatch]);

  // Auto-complete animated sequence
  const autoCompleteReady = useMemo(
    () => status === 'PLAYING' && canAutoComplete(board),
    [status, board]
  );

  useEffect(() => {
    if (!isAutoCompleting || status !== 'PLAYING') return;
    const timer = window.setTimeout(() => {
      const nextMove = findNextAutoCompleteMove(board);
      if (!nextMove) {
        setIsAutoCompleting(false);
        return;
      }
      const res = moveCards(board, nextMove.from, nextMove.to, gameMode);
      if (!res.changed) {
        setIsAutoCompleting(false);
        return;
      }
      setBoard(res.nextState);
      solitaireSound.playFoundation();
      if (isGameWon(res.nextState)) {
        triggerVictoryIfWon(res.nextState);
      }
    }, 90);
    return () => window.clearTimeout(timer);
  }, [isAutoCompleting, status, board, gameMode, triggerVictoryIfWon]);

  // Keyboard shortcuts
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        showStats ||
        showAchievements ||
        showLeaderboard ||
        showThemes ||
        showSettings ||
        showGuide
      ) {
        if (e.key === 'Escape') {
          setShowStats(false);
          setShowAchievements(false);
          setShowLeaderboard(false);
          setShowThemes(false);
          setShowSettings(false);
          setShowGuide(false);
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        handleHint();
        return;
      }
      if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (status === 'PAUSED') handleResumeFromPause();
        else handlePause();
        return;
      }
      if (e.key === ' ' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDrawStock();
        return;
      }
      if (e.key === 'Escape') {
        setSelectedLocation(null);
        setActiveHint(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    status,
    showStats,
    showAchievements,
    showLeaderboard,
    showThemes,
    showSettings,
    showGuide,
    handleUndo,
    handleRedo,
    handleHint,
    handlePause,
    handleResumeFromPause,
    handleDrawStock,
  ]);

  const foundationCount = getFoundationProgressCount(board);
  const displayedTime =
    timeLimitSec !== null
      ? Math.max(0, timeLimitSec - elapsedSec)
      : elapsedSec;
  const isTimeLow = timeLimitSec !== null && displayedTime <= 45;

  const modeBadgeLabel: Record<SolitaireGameMode, string> = {
    classic: 'Classic',
    timed: 'Tính giờ',
    speed: 'Tốc độ',
    vegas: 'Vegas',
    daily: 'Daily Challenge',
  };

  const renderModals = () => (
    <>
      {showStats && (
        <SolitaireStatsModal stats={stats} onClose={() => setShowStats(false)} />
      )}
      {showAchievements && (
        <SolitaireAchievementsModal
          stats={stats}
          onClose={() => setShowAchievements(false)}
        />
      )}
      {showLeaderboard && (
        <SolitaireLeaderboardModal
          stats={stats}
          onClose={() => setShowLeaderboard(false)}
        />
      )}
      {showThemes && (
        <SolitaireThemeCollectionModal
          settings={settings}
          onApplyTheme={(patch) =>
            handleUpdateSettings({
              ...settings,
              ...patch,
            })
          }
          onClose={() => setShowThemes(false)}
        />
      )}
      {showSettings && (
        <SolitaireSettingsModal
          settings={settings}
          onUpdate={handleUpdateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
      {showGuide && (
        <SolitaireGuideModal onClose={() => setShowGuide(false)} />
      )}
    </>
  );

  // ====================== MAIN MENU SCREEN (14 ITEMS) ======================
  if (screen === 'MENU') {
    return (
      <div ref={containerRef} className="space-y-5">
        {/* Top Utility Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl px-4 sm:px-5 py-3.5 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <SolitaireLogo className="w-11 h-11 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-extrabold font-display tracking-tight text-white">
                SOLITAIRE CLASSIC
              </h1>
              <p className="text-xs text-amber-300/90 font-semibold">
                THE CARD PUZZLE · Klondike 52 lá chuẩn cổ điển
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleSound}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              {settings.soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
              <span>{settings.soundEnabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}</span>
            </button>

            {supportsFullscreen && (
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label="Toàn màn hình"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onExitToHub}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại Menu Thư giãn</span>
            </button>
          </div>
        </div>

        {/* Classic Parlor Hero + Primary Actions */}
        <div
          className={`rounded-2xl border ${activeTableTheme.borderClass} p-5 sm:p-7 text-white shadow-xl`}
          style={{ background: activeTableTheme.tableGradientStyle }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Primary Modes & Play Triggers */}
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-1.5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  Klondike Solitaire · 52 Lá Bài Hoàng Gia
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight">
                  Chọn chế độ và bắt đầu ván bài mới
                </h2>
                <p className="text-sm text-emerald-100/85 leading-relaxed">
                  Hỗ trợ Rút 1 lá, Rút 3 lá, Vegas, Thử thách tốc độ, Daily Challenge, kéo thả mượt mà và tự động lưu tiến trình.
                </p>
              </div>

              {/* Game Mode Selector */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-emerald-100/80 uppercase tracking-wide">
                  Luật &amp; kiểu tính điểm cho nút Chơi mới
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MODE_OPTIONS.map((opt) => {
                    const active = selectedMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedMode(opt.id)}
                        className={`text-left rounded-xl border p-2.5 transition-all cursor-pointer ${
                          active
                            ? 'border-amber-300 bg-amber-400/20 ring-1 ring-amber-300'
                            : 'border-white/15 bg-black/25 hover:bg-black/40'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-white">
                          {opt.label}
                        </div>
                        <div className="mt-0.5 text-[10.5px] text-emerald-100/75 leading-snug">
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary CTA Row: Chơi mới, Tiếp tục, Rút 1 lá, Rút 3 lá, Daily Challenge */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    startNewMatch({
                      mode: selectedMode,
                      draw: settings.drawMode,
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm shadow-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    Chơi mới ({MODE_OPTIONS.find((m) => m.id === selectedMode)?.label} · Rút{' '}
                    {settings.drawMode})
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!savedSnapshot}
                  onClick={handleResumeSaved}
                  className={`inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-extrabold text-sm border transition-colors whitespace-nowrap ${
                    savedSnapshot
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-300 shadow-lg cursor-pointer'
                      : 'bg-black/25 text-white/40 border-white/10 cursor-not-allowed'
                  }`}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>
                    {savedSnapshot
                      ? `Tiếp tục (${formatSolitaireTime(savedSnapshot.elapsedSec)} · ${getFoundationProgressCount(savedSnapshot.state)}/52)`
                      : 'Tiếp tục (Chưa có ván lưu)'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    startNewMatch({
                      mode: selectedMode,
                      draw: 1,
                    })
                  }
                  className="rounded-xl border border-white/20 bg-black/30 hover:bg-black/45 px-4 py-3 text-left transition-colors cursor-pointer"
                >
                  <div className="text-xs font-extrabold text-amber-300">
                    Chế độ Rút 1 lá
                  </div>
                  <div className="mt-0.5 text-[11px] text-emerald-100/80">
                    Cổ điển dễ tiếp cận · Tỷ lệ thắng cao
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    startNewMatch({
                      mode: selectedMode,
                      draw: 3,
                    })
                  }
                  className="rounded-xl border border-white/20 bg-black/30 hover:bg-black/45 px-4 py-3 text-left transition-colors cursor-pointer"
                >
                  <div className="text-xs font-extrabold text-sky-300">
                    Chế độ Rút 3 lá
                  </div>
                  <div className="mt-0.5 text-[11px] text-emerald-100/80">
                    Thử thách chiến thuật chuẩn quốc tế
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    startNewMatch({
                      mode: 'daily',
                      draw: 1,
                      recycle: 'unlimited',
                      customSeed: getDailySolitaireSeed(todayDailyKey),
                      dailyKey: todayDailyKey,
                    })
                  }
                  className="rounded-xl border border-amber-300/45 bg-amber-400/15 hover:bg-amber-400/25 px-4 py-3 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1 text-xs font-extrabold text-amber-200">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Daily Challenge
                    </span>
                    {isTodayDailyDone && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-emerald-100/80">
                    {isTodayDailyDone
                      ? `Đã hoàn thành (${todayDailyKey})`
                      : `Thử thách hôm nay (${todayDailyKey})`}
                  </div>
                </button>
              </div>
            </div>

            {/* Right: Stats Summary + Menu Tools (Items 8..13) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-white/15 bg-black/30 p-4 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  Hồ sơ bài thủ · {settings.playerName}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-black/35 p-2.5 text-center">
                    <div className="text-[10.5px] font-bold text-slate-300">Ván thắng</div>
                    <div className="mt-0.5 font-mono text-lg font-extrabold tabular-nums text-emerald-300">
                      {stats.totalWins}
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/35 p-2.5 text-center">
                    <div className="text-[10.5px] font-bold text-slate-300">Điểm cao</div>
                    <div className="mt-0.5 font-mono text-lg font-extrabold tabular-nums text-amber-300">
                      {stats.bestScore.toLocaleString('vi-VN')}
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/35 p-2.5 text-center">
                    <div className="text-[10.5px] font-bold text-slate-300">Nhanh nhất</div>
                    <div className="mt-0.5 font-mono text-lg font-extrabold tabular-nums text-sky-300">
                      {stats.bestTimeSec !== null
                        ? formatSolitaireTime(stats.bestTimeSec)
                        : '--:--'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowStats(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/15 bg-black/30 hover:bg-black/45 text-xs font-bold text-white cursor-pointer"
                >
                  <BarChart3 className="w-4 h-4 text-sky-300 shrink-0" />
                  <span>Thống kê</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAchievements(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/15 bg-black/30 hover:bg-black/45 text-xs font-bold text-white cursor-pointer"
                >
                  <Award className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    Thành tựu ({stats.unlockedAchievements.length}/{SOLITAIRE_ACHIEVEMENTS.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLeaderboard(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/15 bg-black/30 hover:bg-black/45 text-xs font-bold text-white cursor-pointer"
                >
                  <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Bảng xếp hạng</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowThemes(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/15 bg-black/30 hover:bg-black/45 text-xs font-bold text-white cursor-pointer"
                >
                  <Palette className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>Bộ sưu tập giao diện</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/15 bg-black/30 hover:bg-black/45 text-xs font-bold text-white cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-slate-300 shrink-0" />
                  <span>Cài đặt</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuide(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-white/15 bg-black/30 hover:bg-black/45 text-xs font-bold text-white cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-sky-300 shrink-0" />
                  <span>Hướng dẫn</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {renderModals()}
      </div>
    );
  }

  // ====================== PLAYING SCREEN ======================
  return (
    <div ref={containerRef} className="space-y-3">
      {/* Top Game HUD Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl px-3.5 sm:px-5 py-2.5 text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <SolitaireLogo className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-extrabold font-display tracking-tight text-white truncate">
              SOLITAIRE CLASSIC
            </div>
            <div className="text-[11px] font-semibold text-amber-300/90 truncate">
              {modeBadgeLabel[gameMode]} · Rút {drawMode} lá · {foundationCount}/52 lá
            </div>
          </div>
        </div>

        {/* Live Telemetry Metrics */}
        {settings.showTimerAndScore && (
          <div className="flex flex-wrap items-center gap-3 sm:gap-5 font-mono tabular-nums">
            <div className="text-center">
              <div className="text-[10px] font-sans font-bold uppercase text-slate-400">
                {gameMode === 'vegas' ? 'Vegas ($)' : 'Điểm'}
              </div>
              <div
                className={`text-sm sm:text-base font-extrabold ${
                  gameMode === 'vegas'
                    ? board.vegasBalance >= 0
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                    : 'text-amber-300'
                }`}
              >
                {gameMode === 'vegas'
                  ? board.vegasBalance >= 0
                    ? `+$${board.vegasBalance}`
                    : `-$${Math.abs(board.vegasBalance)}`
                  : board.score.toLocaleString('vi-VN')}
              </div>
            </div>

            <div className="text-center">
              <div className="text-[10px] font-sans font-bold uppercase text-slate-400">
                {timeLimitSec !== null ? 'Còn lại' : 'Thời gian'}
              </div>
              <div
                className={`inline-flex items-center gap-1 text-sm sm:text-base font-extrabold ${
                  isTimeLow ? 'text-rose-400' : 'text-sky-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {formatSolitaireTime(displayedTime)}
              </div>
            </div>

            <div className="text-center">
              <div className="text-[10px] font-sans font-bold uppercase text-slate-400">
                Nước đi
              </div>
              <div className="text-sm sm:text-base font-extrabold text-white">
                {board.moves}
              </div>
            </div>
          </div>
        )}

        {/* Right Quick Controls */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowThemes(true)}
            aria-label="Đổi giao diện bàn và bài"
            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5 text-emerald-300" />
            <span className="hidden sm:inline">Giao diện</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            aria-label="Cài đặt"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={settings.soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>

          {supportsFullscreen && (
            <button
              type="button"
              onClick={handleToggleFullscreen}
              aria-label="Toàn màn hình"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setIsAutoCompleting(false);
              setScreen('MENU');
            }}
            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="bg-slate-900/95 border border-slate-800 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-white">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            disabled={undoStack.length === 0 || status !== 'PLAYING' || isAutoCompleting}
            onClick={handleUndo}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Hoàn tác</span>
          </button>

          <button
            type="button"
            disabled={redoStack.length === 0 || status !== 'PLAYING' || isAutoCompleting}
            onClick={handleRedo}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>Làm lại</span>
          </button>

          <button
            type="button"
            disabled={status !== 'PLAYING' || isAutoCompleting}
            onClick={handleHint}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-sky-600/90 hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Gợi ý</span>
          </button>

          {autoCompleteReady && !isAutoCompleting && (
            <button
              type="button"
              onClick={() => {
                setSelectedLocation(null);
                setActiveHint(null);
                setHasStartedAction(true);
                setIsAutoCompleting(true);
              }}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shadow cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Tự động hoàn thành</span>
            </button>
          )}

          {isAutoCompleting && (
            <button
              type="button"
              onClick={() => setIsAutoCompleting(false)}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Dừng tự động</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {status === 'PAUSED' ? (
            <button
              type="button"
              onClick={handleResumeFromPause}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Tiếp tục</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={status !== 'PLAYING'}
              onClick={handlePause}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 disabled:opacity-40 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Tạm dừng</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleRestartCurrentDeal}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Xếp lại ván</span>
          </button>

          <button
            type="button"
            onClick={() =>
              startNewMatch({
                mode: gameMode === 'daily' ? 'classic' : gameMode,
                draw: drawMode,
                recycle: recycleLimit,
              })
            }
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold text-white cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Ván mới</span>
          </button>
        </div>
      </div>

      {/* Hint / Feedback Line */}
      {statusBanner && (
        <div className="rounded-xl border border-sky-400/35 bg-sky-950/60 px-4 py-2 text-xs sm:text-sm font-semibold text-sky-100 flex items-center justify-between gap-2">
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={() => {
              setStatusBanner(null);
              setActiveHint(null);
            }}
            className="text-xs font-bold text-sky-300 hover:text-white cursor-pointer shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      {/* KLONDIKE BOARD */}
      <SolitaireBoard
        board={board}
        drawMode={drawMode}
        recycleLimit={recycleLimit}
        gameMode={gameMode}
        tableTheme={settings.tableTheme}
        cardBack={settings.cardBack}
        cardFaceStyle={settings.cardFaceStyle}
        cardShadowIntensity={settings.cardShadowIntensity}
        cardEffectsEnabled={settings.cardEffectsEnabled}
        highlightValidTargets={settings.highlightValidTargets}
        doubleClickAutoMove={settings.doubleClickAutoMove}
        animationsEnabled={settings.animationsEnabled}
        selectedLocation={selectedLocation}
        activeHint={activeHint}
        isPaused={status === 'PAUSED'}
        isDisabled={status !== 'PLAYING' || isAutoCompleting}
        onResume={handleResumeFromPause}
        onDrawStock={handleDrawStock}
        onSelectLocation={(loc) => {
          setSelectedLocation(loc);
          if (loc) solitaireSound.playCardSelect();
        }}
        onMoveCards={handleMoveCards}
        onDoubleClickCard={handleDoubleClickCard}
        onInvalidDrop={() => solitaireSound.playInvalid()}
      />

      {/* VICTORY MODAL */}
      {status === 'WON' && winSummary && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/45 bg-slate-900 p-6 text-white shadow-2xl space-y-5">
            <div className="text-center space-y-2">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                <Trophy className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-extrabold font-display text-white">
                Chiến thắng tuyệt đối!
              </h3>
              <p className="text-xs sm:text-sm text-slate-300">
                Bạn đã hoàn thành đủ 52 lá bài trong{' '}
                <strong className="text-sky-300">{formatSolitaireTime(elapsedSec)}</strong> với{' '}
                <strong className="text-emerald-300">{board.moves} nước đi</strong>.
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="font-sans text-slate-400">Điểm xếp bài:</span>
                <span className="font-bold text-white">{board.score.toLocaleString('vi-VN')}</span>
              </div>
              {winSummary.timeBonus > 0 && (
                <div className="flex justify-between">
                  <span className="font-sans text-slate-400">Thưởng tốc độ:</span>
                  <span className="font-bold text-sky-300">+{winSummary.timeBonus.toLocaleString('vi-VN')}</span>
                </div>
              )}
              {winSummary.modeBonus > 0 && (
                <div className="flex justify-between">
                  <span className="font-sans text-slate-400">Thưởng chế độ:</span>
                  <span className="font-bold text-emerald-300">+{winSummary.modeBonus.toLocaleString('vi-VN')}</span>
                </div>
              )}
              <div className="pt-2 border-t border-slate-800 flex justify-between text-sm">
                <span className="font-sans font-extrabold text-amber-300">Tổng điểm cuối:</span>
                <span className="font-extrabold text-amber-300">
                  {winSummary.finalScore.toLocaleString('vi-VN')}
                </span>
              </div>
            </div>

            {winSummary.newlyUnlocked.length > 0 && (
              <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/40 p-3 space-y-1">
                <div className="text-[11px] font-extrabold uppercase text-emerald-300">
                  Thành tựu mới mở khóa
                </div>
                {winSummary.newlyUnlocked.map((id) => {
                  const ach = SOLITAIRE_ACHIEVEMENTS.find((a) => a.id === id);
                  return (
                    <div key={id} className="text-xs font-bold text-white">
                      • {ach?.title ?? id}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  startNewMatch({
                    mode: gameMode === 'daily' ? 'classic' : gameMode,
                    draw: drawMode,
                    recycle: recycleLimit,
                  })
                }
                className="py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                Chơi ván mới
              </button>
              <button
                type="button"
                onClick={() => setScreen('MENU')}
                className="py-2.5 px-4 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
              >
                Về Menu Solitaire
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TIME EXPIRED LOSS MODAL */}
      {status === 'LOST' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-400/40 bg-slate-900 p-6 text-white shadow-2xl space-y-5 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-300">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xl font-extrabold font-display text-white">
                Đã hết thời gian!
              </h3>
              <p className="text-xs sm:text-sm text-slate-300">
                Bạn đã hoàn thành {foundationCount}/52 lá bài trước khi đồng hồ đếm ngược kết thúc.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleRestartCurrentDeal}
                className="py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                Thử lại ván này
              </button>
              <button
                type="button"
                onClick={() =>
                  startNewMatch({
                    mode: gameMode === 'daily' ? 'classic' : gameMode,
                    draw: drawMode,
                    recycle: recycleLimit,
                  })
                }
                className="py-2.5 px-4 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
              >
                Ván mới
              </button>
            </div>
          </div>
        </div>
      )}

      {renderModals()}
    </div>
  );
};
